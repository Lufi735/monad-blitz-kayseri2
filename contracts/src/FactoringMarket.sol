// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

import {InvoiceNFT} from "./InvoiceNFT.sol";
import {ReputationRegistry} from "./ReputationRegistry.sol";

/// @title FactoringMarket
/// @notice Real-time reverse auction market for verified InvoiceNFTs with instant USDC refunds,
///         atomic financing, concurrent credit-limit enforcement, and configurable gracePeriod
///         (7 days mainnet default, 30 seconds Monad Testnet demo).
/// @dev Struct fields are packed into contiguous 32-byte slots for Monad MIP-8 storage page efficiency.
///      Uses Ownable2Step (no hardcoded ecrecover) for post-quantum key-rotation readiness.
contract FactoringMarket is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint16 public constant MAX_DISCOUNT_BPS = 5_000; // 50%
    uint16 public constant BPS_DENOMINATOR = 10_000;
    uint64 public constant MIN_AUCTION_DURATION = 30;
    uint64 public constant MAX_AUCTION_DURATION = 30 days;

    IERC20 public immutable usdc;
    InvoiceNFT public immutable invoiceNFT;
    ReputationRegistry public immutable reputationRegistry;
    uint64 public immutable gracePeriod;

    /// @dev MIP-8 packed across 2 contiguous 32-byte slots (64 bytes total).
    struct Auction {
        // Slot 0 (32 bytes: 20 + 8 + 2 + 2)
        address seller;
        uint64 endTime;
        uint16 maxDiscountBps;
        uint16 bestDiscountBps;
        // Slot 1 (32 bytes: 20 + 11 + 1)
        address bestBidder;
        uint88 bestBidAmount;
        bool active;
    }

    mapping(uint256 => Auction) public auctions;

    event InvoiceListed(
        uint256 indexed tokenId,
        address indexed seller,
        address indexed buyer,
        uint128 faceValue,
        uint16 maxDiscountBps,
        uint64 endTime
    );
    event BidPlaced(
        uint256 indexed tokenId,
        address indexed bidder,
        uint16 discountBps,
        uint128 bidAmount
    );
    event BidderRefunded(uint256 indexed tokenId, address indexed bidder, uint128 amount);
    event AuctionFinalized(
        uint256 indexed tokenId,
        address indexed seller,
        address indexed winner,
        uint16 winningDiscountBps,
        uint128 payoutAmount
    );
    event AuctionCancelled(uint256 indexed tokenId, string reason);
    event InvoiceSettled(
        uint256 indexed tokenId,
        address indexed buyer,
        address indexed holder,
        uint128 faceValue
    );
    event InvoiceDefaulted(
        uint256 indexed tokenId,
        address indexed buyer,
        address indexed reporter,
        uint128 faceValue
    );

    error ZeroAddress();
    error InvalidGracePeriod();
    error NotInvoiceOwner();
    error InvoiceNotVerified();
    error InvoiceExpired();
    error InvalidMaxDiscount();
    error InvalidDuration();
    error CreditLimitExceeded(address buyer, uint256 faceValue, uint256 available);
    error AuctionNotActive(uint256 tokenId);
    error AuctionEnded(uint256 tokenId);
    error AuctionStillActive(uint256 tokenId);
    error UnauthorizedBidder();
    error BidTooHigh(uint16 submitted, uint16 requiredMax);
    error HasActiveBids(uint256 tokenId);
    error NotSeller();
    error NotBuyer();
    error InvoiceNotFinanced();
    error UnauthorizedDefaultReporter();
    error GracePeriodNotElapsed(uint256 unlockTime, uint256 currentTime);

    constructor(
        address _usdc,
        address _invoiceNFT,
        address _reputationRegistry,
        uint64 _gracePeriod,
        address initialOwner
    ) Ownable(initialOwner) {
        if (
            _usdc == address(0) ||
            _invoiceNFT == address(0) ||
            _reputationRegistry == address(0) ||
            initialOwner == address(0)
        ) {
            revert ZeroAddress();
        }
        if (_gracePeriod == 0) revert InvalidGracePeriod();

        usdc = IERC20(_usdc);
        invoiceNFT = InvoiceNFT(_invoiceNFT);
        reputationRegistry = ReputationRegistry(_reputationRegistry);
        gracePeriod = _gracePeriod;
    }

    function listInvoice(
        uint256 tokenId,
        uint16 maxDiscountBps,
        uint64 duration
    ) external nonReentrant {
        if (invoiceNFT.ownerOf(tokenId) != msg.sender) revert NotInvoiceOwner();

        InvoiceNFT.Invoice memory inv = invoiceNFT.getInvoice(tokenId);
        if (inv.status != InvoiceNFT.InvoiceStatus.Verified) revert InvoiceNotVerified();
        if (block.timestamp >= inv.dueDate) revert InvoiceExpired();
        if (maxDiscountBps == 0 || maxDiscountBps > MAX_DISCOUNT_BPS) revert InvalidMaxDiscount();
        if (duration < MIN_AUCTION_DURATION || duration > MAX_AUCTION_DURATION) {
            revert InvalidDuration();
        }

        if (!reputationRegistry.canFinance(inv.buyer, inv.faceValue)) {
            revert CreditLimitExceeded(
                inv.buyer,
                inv.faceValue,
                reputationRegistry.getAvailableCredit(inv.buyer)
            );
        }

        uint64 endTime = uint64(block.timestamp) + duration;
        auctions[tokenId] = Auction({
            seller: msg.sender,
            endTime: endTime,
            maxDiscountBps: maxDiscountBps,
            bestDiscountBps: 0,
            bestBidder: address(0),
            bestBidAmount: 0,
            active: true
        });

        invoiceNFT.setStatus(tokenId, InvoiceNFT.InvoiceStatus.Listed);

        emit InvoiceListed(tokenId, msg.sender, inv.buyer, inv.faceValue, maxDiscountBps, endTime);
    }

    /// @notice Places a strictly lower discount bid in the reverse auction and immediately refunds
    ///         the previous best bidder's escrowed USDC.
    function placeBid(uint256 tokenId, uint16 discountBps) external nonReentrant {
        Auction storage a = auctions[tokenId];
        if (!a.active) revert AuctionNotActive(tokenId);
        if (block.timestamp >= a.endTime) revert AuctionEnded(tokenId);

        InvoiceNFT.Invoice memory inv = invoiceNFT.getInvoice(tokenId);
        if (msg.sender == a.seller || msg.sender == inv.buyer) revert UnauthorizedBidder();

        if (a.bestBidder == address(0)) {
            if (discountBps > a.maxDiscountBps) {
                revert BidTooHigh(discountBps, a.maxDiscountBps);
            }
        } else {
            if (discountBps >= a.bestDiscountBps) {
                revert BidTooHigh(discountBps, a.bestDiscountBps - 1);
            }
        }

        uint256 payout = (uint256(inv.faceValue) * (BPS_DENOMINATOR - discountBps)) / BPS_DENOMINATOR;

        address prevBidder = a.bestBidder;
        uint88 prevAmount = a.bestBidAmount;

        // Effects before interactions (CEI)
        a.bestBidder = msg.sender;
        a.bestDiscountBps = discountBps;
        a.bestBidAmount = uint88(payout);

        usdc.safeTransferFrom(msg.sender, address(this), payout);

        if (prevBidder != address(0) && prevAmount > 0) {
            usdc.safeTransfer(prevBidder, prevAmount);
            emit BidderRefunded(tokenId, prevBidder, prevAmount);
        }

        emit BidPlaced(tokenId, msg.sender, discountBps, uint128(payout));
    }

    /// @notice Finalizes the auction (early by seller or after endTime by anyone). Safely cancels
    ///         and refunds the winning bidder if concurrent auctions exhausted buyer credit limit.
    function finalizeAuction(uint256 tokenId) external nonReentrant {
        Auction storage a = auctions[tokenId];
        if (!a.active) revert AuctionNotActive(tokenId);
        if (msg.sender != a.seller && block.timestamp < a.endTime) {
            revert AuctionStillActive(tokenId);
        }

        address seller = a.seller;
        address winner = a.bestBidder;
        uint16 winningDiscount = a.bestDiscountBps;
        uint88 winningAmount = a.bestBidAmount;

        // Effects before interactions (CEI)
        a.active = false;

        InvoiceNFT.Invoice memory inv = invoiceNFT.getInvoice(tokenId);

        if (winner == address(0)) {
            invoiceNFT.setStatus(tokenId, InvoiceNFT.InvoiceStatus.Verified);
            emit AuctionCancelled(tokenId, "NO_BIDS");
            return;
        }

        if (!reputationRegistry.canFinance(inv.buyer, inv.faceValue)) {
            invoiceNFT.setStatus(tokenId, InvoiceNFT.InvoiceStatus.Verified);
            usdc.safeTransfer(winner, winningAmount);
            emit BidderRefunded(tokenId, winner, winningAmount);
            emit AuctionCancelled(tokenId, "CREDIT_LIMIT_EXCEEDED");
            return;
        }

        reputationRegistry.reserveExposure(inv.buyer, uint128(inv.faceValue));
        invoiceNFT.setStatus(tokenId, InvoiceNFT.InvoiceStatus.Financed);
        invoiceNFT.marketTransfer(seller, winner, tokenId);
        usdc.safeTransfer(seller, winningAmount);

        emit AuctionFinalized(tokenId, seller, winner, winningDiscount, winningAmount);
    }

    function cancelAuction(uint256 tokenId) external nonReentrant {
        Auction storage a = auctions[tokenId];
        if (!a.active) revert AuctionNotActive(tokenId);
        if (msg.sender != a.seller) revert NotSeller();
        if (a.bestBidder != address(0)) revert HasActiveBids(tokenId);

        a.active = false;
        invoiceNFT.setStatus(tokenId, InvoiceNFT.InvoiceStatus.Verified);
        emit AuctionCancelled(tokenId, "SELLER_CANCELLED");
    }

    /// @notice Buyer pays the face value directly to the current InvoiceNFT holder and upgrades reputation.
    function settleInvoice(uint256 tokenId) external nonReentrant {
        InvoiceNFT.Invoice memory inv = invoiceNFT.getInvoice(tokenId);
        if (inv.status != InvoiceNFT.InvoiceStatus.Financed) revert InvoiceNotFinanced();
        if (msg.sender != inv.buyer) revert NotBuyer();

        address holder = invoiceNFT.ownerOf(tokenId);

        // Effects before interactions (CEI)
        invoiceNFT.setStatus(tokenId, InvoiceNFT.InvoiceStatus.Settled);
        reputationRegistry.recordSettlement(inv.buyer, inv.supplier, uint128(inv.faceValue));

        usdc.safeTransferFrom(msg.sender, holder, inv.faceValue);

        emit InvoiceSettled(tokenId, inv.buyer, holder, inv.faceValue);
    }

    /// @notice Reports a defaulted invoice after dueDate + gracePeriod and blacklists the buyer.
    function reportDefault(uint256 tokenId) external nonReentrant {
        InvoiceNFT.Invoice memory inv = invoiceNFT.getInvoice(tokenId);
        if (inv.status != InvoiceNFT.InvoiceStatus.Financed) revert InvoiceNotFinanced();

        address holder = invoiceNFT.ownerOf(tokenId);
        if (msg.sender != holder && msg.sender != owner()) revert UnauthorizedDefaultReporter();

        uint256 unlockTime = uint256(inv.dueDate) + uint256(gracePeriod);
        if (block.timestamp <= unlockTime) {
            revert GracePeriodNotElapsed(unlockTime, block.timestamp);
        }

        invoiceNFT.setStatus(tokenId, InvoiceNFT.InvoiceStatus.Defaulted);
        reputationRegistry.recordDefault(inv.buyer, uint128(inv.faceValue));

        emit InvoiceDefaulted(tokenId, inv.buyer, msg.sender, inv.faceValue);
    }

    function getAuction(uint256 tokenId) external view returns (Auction memory) {
        return auctions[tokenId];
    }
}
