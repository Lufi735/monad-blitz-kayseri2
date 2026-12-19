// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @title ReputationRegistry
/// @notice Stores verified DAO/Safe buyer snapshot TWAB balances, tiered credit limits (2% / 8% / 20%),
///         unique-supplier reputation (anti-wash factoring), and default blacklisting.
/// @dev Struct fields are packed into contiguous 32-byte slots for Monad MIP-8 storage page efficiency.
///      Uses Ownable2Step (no hardcoded ecrecover) for post-quantum key-rotation readiness.
contract ReputationRegistry is Ownable2Step {
    uint256 public constant TIER_1_BPS = 200; // 2%
    uint256 public constant TIER_2_BPS = 800; // 8%
    uint256 public constant TIER_3_BPS = 2000; // 20%
    uint256 public constant BPS_DENOMINATOR = 10_000;

    /// @dev MIP-8 packed across 2 contiguous storage slots (64 bytes total).
    struct BuyerProfile {
        // Slot 0 (32 bytes)
        uint128 twabSnapshotUSDC;
        uint128 activeExposureUSDC;
        // Slot 1 (22 bytes used, packed cleanly in 1 slot)
        uint64 twabUpdatedAt;
        uint32 settledCount;
        uint32 uniqueSuppliers;
        uint32 defaultCount;
        bool isVerifiedDAO;
        bool isBlacklisted;
    }

    address public market;

    mapping(address => BuyerProfile) public profiles;
    mapping(address => mapping(address => bool)) public hasSettledWithSupplier;

    event MarketUpdated(address indexed newMarket);
    event BuyerRegistered(address indexed buyer, uint128 twabSnapshotUSDC, uint64 updatedAt);
    event TWABSnapshotUpdated(address indexed buyer, uint128 twabSnapshotUSDC, uint64 updatedAt);
    event ExposureReserved(address indexed buyer, uint128 amount, uint128 newExposure);
    event SettlementRecorded(
        address indexed buyer,
        address indexed supplier,
        uint128 amount,
        uint32 settledCount,
        uint32 uniqueSuppliers
    );
    event DefaultRecorded(address indexed buyer, uint128 amount, uint32 defaultCount);

    error ZeroAddress();
    error OnlyMarket();
    error BuyerNotRegistered(address buyer);
    error BuyerBlacklisted(address buyer);
    error CreditLimitExceeded(address buyer, uint256 requested, uint256 available);

    modifier onlyMarket() {
        if (msg.sender != market) revert OnlyMarket();
        _;
    }

    constructor(address initialOwner) Ownable(initialOwner) {
        if (initialOwner == address(0)) revert ZeroAddress();
    }

    function setMarket(address _market) external onlyOwner {
        if (_market == address(0)) revert ZeroAddress();
        market = _market;
        emit MarketUpdated(_market);
    }

    /// @notice Registers a verified DAO/Safe buyer with an initial admin/oracle snapshot TWAB balance.
    function registerBuyer(address buyer, uint128 twabSnapshotUSDC) external onlyOwner {
        if (buyer == address(0)) revert ZeroAddress();
        BuyerProfile storage p = profiles[buyer];
        p.twabSnapshotUSDC = twabSnapshotUSDC;
        p.twabUpdatedAt = uint64(block.timestamp);
        p.isVerifiedDAO = true;
        emit BuyerRegistered(buyer, twabSnapshotUSDC, p.twabUpdatedAt);
    }

    /// @notice Updates the MVP admin/oracle TWAB snapshot for a registered buyer.
    function updateTWABSnapshot(address buyer, uint128 twabSnapshotUSDC) external onlyOwner {
        BuyerProfile storage p = profiles[buyer];
        if (!p.isVerifiedDAO) revert BuyerNotRegistered(buyer);
        p.twabSnapshotUSDC = twabSnapshotUSDC;
        p.twabUpdatedAt = uint64(block.timestamp);
        emit TWABSnapshotUpdated(buyer, twabSnapshotUSDC, p.twabUpdatedAt);
    }

    function reserveExposure(address buyer, uint128 amount) external onlyMarket {
        BuyerProfile storage p = profiles[buyer];
        if (!p.isVerifiedDAO) revert BuyerNotRegistered(buyer);
        if (p.isBlacklisted) revert BuyerBlacklisted(buyer);

        uint256 available = getAvailableCredit(buyer);
        if (amount > available) {
            revert CreditLimitExceeded(buyer, amount, available);
        }

        p.activeExposureUSDC += amount;
        emit ExposureReserved(buyer, amount, p.activeExposureUSDC);
    }

    function recordSettlement(address buyer, address supplier, uint128 amount) external onlyMarket {
        BuyerProfile storage p = profiles[buyer];
        if (amount >= p.activeExposureUSDC) {
            p.activeExposureUSDC = 0;
        } else {
            p.activeExposureUSDC -= amount;
        }

        p.settledCount += 1;

        if (!hasSettledWithSupplier[buyer][supplier]) {
            hasSettledWithSupplier[buyer][supplier] = true;
            p.uniqueSuppliers += 1;
        }

        emit SettlementRecorded(buyer, supplier, amount, p.settledCount, p.uniqueSuppliers);
    }

    function recordDefault(address buyer, uint128 amount) external onlyMarket {
        BuyerProfile storage p = profiles[buyer];
        if (amount >= p.activeExposureUSDC) {
            p.activeExposureUSDC = 0;
        } else {
            p.activeExposureUSDC -= amount;
        }

        p.defaultCount += 1;
        p.isBlacklisted = true;

        emit DefaultRecorded(buyer, amount, p.defaultCount);
    }

    function getTier(address buyer) public view returns (uint8) {
        BuyerProfile memory p = profiles[buyer];
        if (!p.isVerifiedDAO || p.isBlacklisted || p.twabSnapshotUSDC == 0) {
            return 0;
        }
        if (p.settledCount >= 3 && p.uniqueSuppliers >= 2) {
            return 3;
        }
        if (p.settledCount >= 1 && p.uniqueSuppliers >= 1) {
            return 2;
        }
        return 1;
    }

    function getTierBps(address buyer) public view returns (uint256) {
        uint8 tier = getTier(buyer);
        if (tier == 3) return TIER_3_BPS;
        if (tier == 2) return TIER_2_BPS;
        if (tier == 1) return TIER_1_BPS;
        return 0;
    }

    function getCreditLimit(address buyer) public view returns (uint256) {
        uint256 bps = getTierBps(buyer);
        if (bps == 0) return 0;
        return (uint256(profiles[buyer].twabSnapshotUSDC) * bps) / BPS_DENOMINATOR;
    }

    function getAvailableCredit(address buyer) public view returns (uint256) {
        uint256 limit = getCreditLimit(buyer);
        uint256 exposure = profiles[buyer].activeExposureUSDC;
        if (exposure >= limit) return 0;
        return limit - exposure;
    }

    function canFinance(address buyer, uint256 amount) external view returns (bool) {
        if (amount == 0) return false;
        return amount <= getAvailableCredit(buyer);
    }

    function getBuyerProfile(address buyer) external view returns (BuyerProfile memory) {
        return profiles[buyer];
    }
}
