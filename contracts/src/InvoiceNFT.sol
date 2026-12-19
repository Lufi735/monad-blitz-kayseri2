// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @title InvoiceNFT
/// @notice ERC-721 invoice token enforcing canonical keccak256 fingerprint uniqueness to prevent
///         duplicate invoice financing, with buyer verification and auction transfer locking.
/// @dev Struct fields are packed into contiguous 32-byte slots for Monad MIP-8 storage page efficiency.
///      Uses Ownable2Step (no hardcoded ecrecover) for post-quantum key-rotation readiness.
contract InvoiceNFT is ERC721, Ownable2Step {
    enum InvoiceStatus {
        Created,
        Verified,
        Listed,
        Financed,
        Settled,
        Defaulted
    }

    /// @dev MIP-8 packed across 3 contiguous 32-byte slots (96 bytes total).
    struct Invoice {
        // Slot 0 (32 bytes)
        bytes32 fingerprint;
        // Slot 1 (32 bytes: 20 + 8 + 4)
        address supplier;
        uint64 dueDate;
        uint32 createdAt;
        // Slot 2 (32 bytes: 20 + 11 + 1)
        address buyer;
        uint88 faceValue;
        InvoiceStatus status;
    }

    uint256 public nextTokenId = 1;
    address public market;

    mapping(uint256 => Invoice) public invoices;
    mapping(bytes32 => bool) public fingerprintUsed;

    event MarketUpdated(address indexed newMarket);
    event InvoiceMinted(
        uint256 indexed tokenId,
        address indexed supplier,
        address indexed buyer,
        uint128 faceValue,
        uint64 dueDate,
        bytes32 fingerprint
    );
    event InvoiceVerified(uint256 indexed tokenId, address indexed buyer);
    event InvoiceStatusUpdated(uint256 indexed tokenId, InvoiceStatus status);

    error ZeroAddress();
    error OnlyMarket();
    error SelfInvoicingNotAllowed();
    error InvalidFaceValue();
    error InvalidDueDate();
    error EmptyFingerprint();
    error DuplicateInvoiceFingerprint(bytes32 fingerprint);
    error InvoiceNotFound(uint256 tokenId);
    error OnlyBuyerCanVerify();
    error InvalidInvoiceStatus(InvoiceStatus current, InvoiceStatus expected);
    error InvoiceLockedInAuction(uint256 tokenId);
    error InvalidTransferOwner(address expected, address actual);

    modifier onlyMarket() {
        if (msg.sender != market) revert OnlyMarket();
        _;
    }

    constructor(address initialOwner) ERC721("TrustInvoice", "TINV") Ownable(initialOwner) {
        if (initialOwner == address(0)) revert ZeroAddress();
    }

    function setMarket(address _market) external onlyOwner {
        if (_market == address(0)) revert ZeroAddress();
        market = _market;
        emit MarketUpdated(_market);
    }

    /// @notice Canonical fingerprint helper matching frontend/src/lib/fingerprint.ts.
    function computeFingerprint(
        address supplier,
        address buyer,
        string calldata normalizedInvoiceNumber,
        uint128 faceValue,
        uint64 dueDate
    ) public pure returns (bytes32) {
        return keccak256(
            abi.encode(supplier, buyer, keccak256(bytes(normalizedInvoiceNumber)), faceValue, dueDate)
        );
    }

    function mintInvoice(
        address buyer,
        uint128 faceValue,
        uint64 dueDate,
        bytes32 fingerprint
    ) external returns (uint256 tokenId) {
        if (buyer == address(0)) revert ZeroAddress();
        if (buyer == msg.sender) revert SelfInvoicingNotAllowed();
        if (faceValue == 0 || faceValue > type(uint88).max) revert InvalidFaceValue();
        if (dueDate <= block.timestamp) revert InvalidDueDate();
        if (fingerprint == bytes32(0)) revert EmptyFingerprint();
        if (fingerprintUsed[fingerprint]) revert DuplicateInvoiceFingerprint(fingerprint);

        fingerprintUsed[fingerprint] = true;

        tokenId = nextTokenId++;
        invoices[tokenId] = Invoice({
            fingerprint: fingerprint,
            supplier: msg.sender,
            dueDate: dueDate,
            createdAt: uint32(block.timestamp),
            buyer: buyer,
            faceValue: uint88(faceValue),
            status: InvoiceStatus.Created
        });

        _safeMint(msg.sender, tokenId);

        emit InvoiceMinted(tokenId, msg.sender, buyer, faceValue, dueDate, fingerprint);
    }

    function verifyInvoice(uint256 tokenId) external {
        Invoice storage inv = invoices[tokenId];
        if (inv.supplier == address(0)) revert InvoiceNotFound(tokenId);
        if (msg.sender != inv.buyer) revert OnlyBuyerCanVerify();
        if (inv.status != InvoiceStatus.Created) {
            revert InvalidInvoiceStatus(inv.status, InvoiceStatus.Created);
        }

        inv.status = InvoiceStatus.Verified;
        emit InvoiceVerified(tokenId, msg.sender);
    }

    function setStatus(uint256 tokenId, InvoiceStatus newStatus) external onlyMarket {
        Invoice storage inv = invoices[tokenId];
        if (inv.supplier == address(0)) revert InvoiceNotFound(tokenId);
        inv.status = newStatus;
        emit InvoiceStatusUpdated(tokenId, newStatus);
    }

    function marketTransfer(address from, address to, uint256 tokenId) external onlyMarket {
        address currentOwner = ownerOf(tokenId);
        if (currentOwner != from) revert InvalidTransferOwner(from, currentOwner);
        _update(to, tokenId, address(0));
    }

    function getInvoice(uint256 tokenId) external view returns (Invoice memory) {
        if (invoices[tokenId].supplier == address(0)) revert InvoiceNotFound(tokenId);
        return invoices[tokenId];
    }

    function totalInvoices() external view returns (uint256) {
        return nextTokenId - 1;
    }

    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        address from = _ownerOf(tokenId);
        if (
            from != address(0) &&
            to != address(0) &&
            msg.sender != market &&
            invoices[tokenId].status == InvoiceStatus.Listed
        ) {
            revert InvoiceLockedInAuction(tokenId);
        }
        return super._update(to, tokenId, auth);
    }
}
