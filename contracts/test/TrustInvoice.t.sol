// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {ReputationRegistry} from "../src/ReputationRegistry.sol";
import {InvoiceNFT} from "../src/InvoiceNFT.sol";
import {FactoringMarket} from "../src/FactoringMarket.sol";

contract TrustInvoiceTest is Test {
    MockUSDC internal usdc;
    ReputationRegistry internal registry;
    InvoiceNFT internal invoiceNFT;
    FactoringMarket internal market;

    address internal owner = makeAddr("owner");
    address internal newOwner = makeAddr("newOwner");
    address internal buyer = makeAddr("buyerDAO");
    address internal supplier1 = makeAddr("supplier1");
    address internal supplier2 = makeAddr("supplier2");
    address internal financier1 = makeAddr("financier1");
    address internal financier2 = makeAddr("financier2");
    address internal stranger = makeAddr("stranger");

    uint128 internal constant BUYER_TWAB = 250_000 * 1e6; // 250,000 USDC (Tier 1 = 5,000 USDC, Tier 2 = 20,000 USDC, Tier 3 = 50,000 USDC)
    uint64 internal constant DEFAULT_DEMO_GRACE = 30 seconds;
    uint64 internal constant MAINNET_GRACE = 7 days;

    function setUp() public {
        vm.startPrank(owner);
        usdc = new MockUSDC(owner);
        registry = new ReputationRegistry(owner);
        invoiceNFT = new InvoiceNFT(owner);
        market = new FactoringMarket(
            address(usdc),
            address(invoiceNFT),
            address(registry),
            DEFAULT_DEMO_GRACE,
            owner
        );

        registry.setMarket(address(market));
        invoiceNFT.setMarket(address(market));
        registry.registerBuyer(buyer, BUYER_TWAB);

        usdc.mint(buyer, 500_000 * 1e6);
        usdc.mint(financier1, 500_000 * 1e6);
        usdc.mint(financier2, 500_000 * 1e6);
        vm.stopPrank();

        vm.prank(buyer);
        usdc.approve(address(market), type(uint256).max);
        vm.prank(financier1);
        usdc.approve(address(market), type(uint256).max);
        vm.prank(financier2);
        usdc.approve(address(market), type(uint256).max);
    }

    function _mintAndVerify(
        address supplier,
        string memory invNo,
        uint128 faceValue,
        uint64 dueDate
    ) internal returns (uint256 tokenId) {
        bytes32 fp = invoiceNFT.computeFingerprint(supplier, buyer, invNo, faceValue, dueDate);
        vm.prank(supplier);
        tokenId = invoiceNFT.mintInvoice(buyer, faceValue, dueDate, fp);
        vm.prank(buyer);
        invoiceNFT.verifyInvoice(tokenId);
    }

    function _financeInvoice(
        address supplier,
        string memory invNo,
        uint128 faceValue,
        uint64 dueDate,
        uint16 discountBps
    ) internal returns (uint256 tokenId) {
        tokenId = _mintAndVerify(supplier, invNo, faceValue, dueDate);
        vm.prank(supplier);
        market.listInvoice(tokenId, 1000, 1 hours);
        vm.prank(financier1);
        market.placeBid(tokenId, discountBps);
        vm.prank(supplier);
        market.finalizeAuction(tokenId);
    }

    function test_FrontendFingerprintVector() public view {
        bytes32 digest = invoiceNFT.computeFingerprint(address(1), address(2), "INV-42", 2_000e6, 1_900_000_000);
        assertEq(digest, 0x5359ea49409a133b30d9a9cc41a3bb4c30c89ba2d21fe6cb2ac83da5dd287ca8);
    }

    function test_OnlyOwnerCanListVerifiedInvoice() public {
        uint256 id = _mintAndVerify(supplier1, "OWNER", 100e6, uint64(block.timestamp + 1 days));
        vm.expectRevert(FactoringMarket.NotInvoiceOwner.selector);
        vm.prank(stranger);
        market.listInvoice(id, 1000, 1 hours);
        vm.prank(supplier1);
        market.listInvoice(id, 1000, 1 hours);
    }

    function test_OnlyDesignatedBuyerCanVerify() public {
        uint64 due = uint64(block.timestamp + 1 days);
        bytes32 fp = invoiceNFT.computeFingerprint(supplier1, buyer, "VERIFY", 100e6, due);
        vm.prank(supplier1);
        uint256 id = invoiceNFT.mintInvoice(buyer, 100e6, due, fp);
        vm.expectRevert(InvoiceNFT.OnlyBuyerCanVerify.selector);
        vm.prank(stranger);
        invoiceNFT.verifyInvoice(id);
        vm.prank(buyer);
        invoiceNFT.verifyInvoice(id);
    }

    function test_DuplicateFingerprintReverts() public {
        uint64 dueDate = uint64(block.timestamp + 30 days);
        uint128 amount = 2_000 * 1e6;
        bytes32 fp = invoiceNFT.computeFingerprint(supplier1, buyer, "INV-2026-001", amount, dueDate);

        vm.prank(supplier1);
        invoiceNFT.mintInvoice(buyer, amount, dueDate, fp);

        vm.prank(supplier1);
        vm.expectRevert(abi.encodeWithSelector(InvoiceNFT.DuplicateInvoiceFingerprint.selector, fp));
        invoiceNFT.mintInvoice(buyer, amount, dueDate, fp);
    }

    function test_CannotListWithoutBuyerVerification() public {
        uint64 dueDate = uint64(block.timestamp + 30 days);
        uint128 amount = 2_000 * 1e6;
        bytes32 fp = invoiceNFT.computeFingerprint(supplier1, buyer, "INV-UNVERIFIED", amount, dueDate);

        vm.prank(supplier1);
        uint256 tokenId = invoiceNFT.mintInvoice(buyer, amount, dueDate, fp);

        vm.prank(supplier1);
        vm.expectRevert(FactoringMarket.InvoiceNotVerified.selector);
        market.listInvoice(tokenId, 500, 1 hours);
    }

    function test_CreditLimitBlocksOversizedListing() public {
        // Tier 1 limit on 250,000 USDC TWAB is 2% = 5,000 USDC
        assertEq(registry.getTier(buyer), 1);
        assertEq(registry.getCreditLimit(buyer), 5_000 * 1e6);

        uint64 dueDate = uint64(block.timestamp + 30 days);
        uint128 oversized = 6_000 * 1e6;
        uint256 tokenId = _mintAndVerify(supplier1, "INV-TOO-BIG", oversized, dueDate);

        vm.prank(supplier1);
        vm.expectRevert(
            abi.encodeWithSelector(
                FactoringMarket.CreditLimitExceeded.selector,
                buyer,
                oversized,
                5_000 * 1e6
            )
        );
        market.listInvoice(tokenId, 500, 1 hours);
    }

    function test_ConcurrentAuctionsSafelyCancelAndRefundOnLimitBreach() public {
        uint64 dueDate = uint64(block.timestamp + 30 days);
        uint128 amount = 4_000 * 1e6; // Two 4,000 USDC invoices exceed 5,000 USDC Tier 1 limit

        uint256 token1 = _mintAndVerify(supplier1, "INV-CONC-1", amount, dueDate);
        uint256 token2 = _mintAndVerify(supplier2, "INV-CONC-2", amount, dueDate);

        // Both list while available credit is 5,000 USDC
        vm.prank(supplier1);
        market.listInvoice(token1, 500, 1 hours);
        vm.prank(supplier2);
        market.listInvoice(token2, 500, 1 hours);

        // Financier1 bids on #1, Financier2 bids on #2
        vm.prank(financier1);
        market.placeBid(token1, 400); // 3,840 USDC

        uint256 f2BalanceBefore = usdc.balanceOf(financier2);
        vm.prank(financier2);
        market.placeBid(token2, 400); // 3,840 USDC

        // Finalize #1 succeeds, leaving only 1,000 USDC available
        vm.prank(supplier1);
        market.finalizeAuction(token1);
        assertEq(uint8(invoiceNFT.getInvoice(token1).status), uint8(InvoiceNFT.InvoiceStatus.Financed));
        assertEq(registry.getAvailableCredit(buyer), 1_000 * 1e6);

        // Finalize #2 safely cancels, restores status to Verified, and refunds Financier2
        vm.prank(supplier2);
        market.finalizeAuction(token2);
        assertEq(uint8(invoiceNFT.getInvoice(token2).status), uint8(InvoiceNFT.InvoiceStatus.Verified));
        assertEq(usdc.balanceOf(financier2), f2BalanceBefore);
        assertEq(invoiceNFT.ownerOf(token2), supplier2);
    }

    function test_ReverseAuctionInstantRefundToPreviousBidder() public {
        uint64 dueDate = uint64(block.timestamp + 30 days);
        uint128 amount = 5_000 * 1e6;
        uint256 tokenId = _mintAndVerify(supplier1, "INV-AUCTION", amount, dueDate);

        vm.prank(supplier1);
        market.listInvoice(tokenId, 1000, 1 hours); // max 10% discount

        uint256 f1Before = usdc.balanceOf(financier1);
        uint256 f2Before = usdc.balanceOf(financier2);

        // Financier1 bids 8% discount -> pays 4,600 USDC
        vm.prank(financier1);
        market.placeBid(tokenId, 800);
        assertEq(usdc.balanceOf(financier1), f1Before - 4_600 * 1e6);

        // Financier2 outbids with 4% discount -> pays 4,800 USDC, Financier1 refunded instantly
        vm.prank(financier2);
        market.placeBid(tokenId, 400);
        assertEq(usdc.balanceOf(financier1), f1Before);
        assertEq(usdc.balanceOf(financier2), f2Before - 4_800 * 1e6);

        // Equal or worse bid must revert
        vm.prank(financier1);
        vm.expectRevert(abi.encodeWithSelector(FactoringMarket.BidTooHigh.selector, 400, 399));
        market.placeBid(tokenId, 400);

        // Supplier finalizes atomically: USDC -> supplier, NFT -> financier2
        uint256 s1Before = usdc.balanceOf(supplier1);
        vm.prank(supplier1);
        market.finalizeAuction(tokenId);

        assertEq(usdc.balanceOf(supplier1), s1Before + 4_800 * 1e6);
        assertEq(invoiceNFT.ownerOf(tokenId), financier2);
        assertEq(uint8(invoiceNFT.getInvoice(tokenId).status), uint8(InvoiceNFT.InvoiceStatus.Financed));
    }

    function test_SettlementIncreasesReputationAndCreditLimit() public {
        uint64 dueDate = uint64(block.timestamp + 30 days);
        uint256 tokenId = _financeInvoice(supplier1, "INV-SETTLE-1", 4_000 * 1e6, dueDate, 500);

        uint256 f1Before = usdc.balanceOf(financier1);
        vm.prank(buyer);
        market.settleInvoice(tokenId);

        assertEq(usdc.balanceOf(financier1), f1Before + 4_000 * 1e6);
        assertEq(uint8(invoiceNFT.getInvoice(tokenId).status), uint8(InvoiceNFT.InvoiceStatus.Settled));

        ReputationRegistry.BuyerProfile memory p = registry.getBuyerProfile(buyer);
        assertEq(p.settledCount, 1);
        assertEq(p.uniqueSuppliers, 1);
        assertEq(p.activeExposureUSDC, 0);
        assertEq(registry.getTier(buyer), 2);
        assertEq(registry.getCreditLimit(buyer), 20_000 * 1e6); // 8% of 250,000 USDC
    }

    function test_WashFactoringBlockedSameSupplierDoesNotUnlockTier3() public {
        uint64 dueDate = uint64(block.timestamp + 30 days);

        // 3 consecutive invoices with the SAME supplier1
        for (uint256 i = 1; i <= 3; i++) {
            string memory invNo = string.concat("INV-WASH-", vm.toString(i));
            uint256 tid = _financeInvoice(supplier1, invNo, 2_000 * 1e6, dueDate, 300);
            vm.prank(buyer);
            market.settleInvoice(tid);
        }

        ReputationRegistry.BuyerProfile memory p = registry.getBuyerProfile(buyer);
        assertEq(p.settledCount, 3);
        assertEq(p.uniqueSuppliers, 1);
        // Must remain Tier 2 (8%) because uniqueSuppliers < 2
        assertEq(registry.getTier(buyer), 2);
        assertEq(registry.getCreditLimit(buyer), 20_000 * 1e6);

        // One clean invoice with a DIFFERENT supplier2 unlocks Tier 3 (20% = 50,000 USDC)
        uint256 tid2 = _financeInvoice(supplier2, "INV-LEGIT-2", 2_000 * 1e6, dueDate, 300);
        vm.prank(buyer);
        market.settleInvoice(tid2);

        p = registry.getBuyerProfile(buyer);
        assertEq(p.settledCount, 4);
        assertEq(p.uniqueSuppliers, 2);
        assertEq(registry.getTier(buyer), 3);
        assertEq(registry.getCreditLimit(buyer), 50_000 * 1e6);
    }

    function test_ReportDefaultTestnet30SecondsGracePeriod() public {
        uint64 dueDate = uint64(block.timestamp + 60);
        uint256 tokenId = _financeInvoice(supplier1, "INV-DEFAULT-DEMO", 3_000 * 1e6, dueDate, 500);

        // Right at dueDate + 30s (not yet strictly elapsed) -> reverts
        vm.warp(dueDate + DEFAULT_DEMO_GRACE);
        vm.prank(financier1);
        vm.expectRevert(
            abi.encodeWithSelector(
                FactoringMarket.GracePeriodNotElapsed.selector,
                dueDate + DEFAULT_DEMO_GRACE,
                block.timestamp
            )
        );
        market.reportDefault(tokenId);

        // 1 second later -> succeeds and blacklists buyer
        vm.warp(dueDate + DEFAULT_DEMO_GRACE + 1);
        vm.prank(financier1);
        market.reportDefault(tokenId);

        assertEq(uint8(invoiceNFT.getInvoice(tokenId).status), uint8(InvoiceNFT.InvoiceStatus.Defaulted));
        ReputationRegistry.BuyerProfile memory p = registry.getBuyerProfile(buyer);
        assertTrue(p.isBlacklisted);
        assertEq(p.defaultCount, 1);
        assertEq(registry.getTier(buyer), 0);
        assertEq(registry.getCreditLimit(buyer), 0);
        assertFalse(registry.canFinance(buyer, 1));
    }

    function test_ReportDefaultMainnet7DaysGracePeriod() public {
        // Deploy separate market configured with mainnet 7-day grace period
        vm.startPrank(owner);
        ReputationRegistry reg7 = new ReputationRegistry(owner);
        InvoiceNFT nft7 = new InvoiceNFT(owner);
        FactoringMarket mkt7 = new FactoringMarket(
            address(usdc),
            address(nft7),
            address(reg7),
            MAINNET_GRACE,
            owner
        );
        reg7.setMarket(address(mkt7));
        nft7.setMarket(address(mkt7));
        reg7.registerBuyer(buyer, BUYER_TWAB);
        vm.stopPrank();

        vm.prank(financier1);
        usdc.approve(address(mkt7), type(uint256).max);

        uint64 dueDate = uint64(block.timestamp + 1 days);
        bytes32 fp = nft7.computeFingerprint(supplier1, buyer, "INV-MAINNET-DEF", 3_000 * 1e6, dueDate);
        vm.prank(supplier1);
        uint256 tokenId = nft7.mintInvoice(buyer, 3_000 * 1e6, dueDate, fp);
        vm.prank(buyer);
        nft7.verifyInvoice(tokenId);
        vm.prank(supplier1);
        mkt7.listInvoice(tokenId, 500, 1 hours);
        vm.prank(financier1);
        mkt7.placeBid(tokenId, 300);
        vm.prank(supplier1);
        mkt7.finalizeAuction(tokenId);

        // After 6 days -> must revert
        vm.warp(dueDate + 6 days);
        vm.prank(financier1);
        vm.expectRevert(
            abi.encodeWithSelector(
                FactoringMarket.GracePeriodNotElapsed.selector,
                dueDate + MAINNET_GRACE,
                block.timestamp
            )
        );
        mkt7.reportDefault(tokenId);

        // After 7 days + 1s -> succeeds and resets limit to 0
        vm.warp(dueDate + MAINNET_GRACE + 1);
        vm.prank(financier1);
        mkt7.reportDefault(tokenId);

        assertTrue(reg7.getBuyerProfile(buyer).isBlacklisted);
        assertEq(reg7.getCreditLimit(buyer), 0);
    }

    function test_Ownable2StepKeyRotation() public {
        vm.prank(owner);
        registry.transferOwnership(newOwner);
        // Old owner still holds control until accepted
        assertEq(registry.owner(), owner);
        assertEq(registry.pendingOwner(), newOwner);

        vm.prank(stranger);
        vm.expectRevert();
        registry.acceptOwnership();

        vm.prank(newOwner);
        registry.acceptOwnership();
        assertEq(registry.owner(), newOwner);
    }

    function test_InvoiceLockedWhileListedInAuction() public {
        uint64 dueDate = uint64(block.timestamp + 30 days);
        uint256 tokenId = _mintAndVerify(supplier1, "INV-LOCKED", 2_000 * 1e6, dueDate);

        vm.prank(supplier1);
        market.listInvoice(tokenId, 500, 1 hours);

        vm.prank(supplier1);
        vm.expectRevert(abi.encodeWithSelector(InvoiceNFT.InvoiceLockedInAuction.selector, tokenId));
        invoiceNFT.transferFrom(supplier1, stranger, tokenId);

        // Cancel auction with no bids unlocks the NFT
        vm.prank(supplier1);
        market.cancelAuction(tokenId);

        vm.prank(supplier1);
        invoiceNFT.transferFrom(supplier1, stranger, tokenId);
        assertEq(invoiceNFT.ownerOf(tokenId), stranger);
    }
}
