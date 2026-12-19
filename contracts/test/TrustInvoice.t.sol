// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

// Local specification only. No production contracts exist in main at 319d468.
interface Vm {
    function warp(uint256) external;
    function prank(address) external;
    function expectRevert(bytes4) external;
}

contract InvoiceModel {
    error Duplicate();
    error Unauthorized();
    error InvalidState();
    error Limit();
    error TooEarly();

    struct Invoice {
        address supplier;
        uint256 amount;
        uint256 due;
        uint256 bid;
        address bidder;
        uint8 state;
    }

    mapping(bytes32 => Invoice) internal invoices;
    mapping(address => uint256) public balance;
    mapping(address => bool) internal paid;
    uint256 public settledCount;
    uint256 public uniqueSuppliers;
    uint256 public exposure;
    uint256 public limit = 5000;
    uint256 public immutable grace;
    address immutable buyer;

    constructor(uint256 period, address first, address second) {
        buyer = msg.sender;
        grace = period;
        balance[first] = balance[second] = 10000;
    }

    function mint(bytes32 id, uint256 amount) external {
        if (invoices[id].state != 0) revert Duplicate();
        invoices[id] = Invoice(msg.sender, amount, block.timestamp + 60, 0, address(0), 1);
    }

    function verify(bytes32 id) external {
        if (msg.sender != buyer) revert Unauthorized();
        if (invoices[id].state != 1) revert InvalidState();
        invoices[id].state = 2;
    }

    function list(bytes32 id) external {
        Invoice storage i = invoices[id];
        if (msg.sender != i.supplier) revert Unauthorized();
        if (i.state != 2) revert InvalidState();
        if (exposure + i.amount > limit) revert Limit();
        i.state = 3;
    }

    function bid(bytes32 id, uint256 discount) external {
        Invoice storage i = invoices[id];
        uint256 offer = i.amount - discount;
        if (i.state != 3 || offer <= i.bid) revert InvalidState();
        balance[msg.sender] -= offer;
        balance[i.bidder] += i.bid;
        i.bid = offer;
        i.bidder = msg.sender;
    }

    function finalizeAuction(bytes32 id) external {
        Invoice storage i = invoices[id];
        if (msg.sender != i.supplier) revert Unauthorized();
        if (i.state != 3 || i.bid == 0) revert InvalidState();
        if (exposure + i.amount > limit) revert Limit();
        exposure += i.amount;
        balance[i.supplier] += i.bid;
        i.state = 4;
    }

    function settle(bytes32 id) external {
        Invoice storage i = invoices[id];
        if (msg.sender != buyer) revert Unauthorized();
        if (i.state != 4 || block.timestamp > i.due) revert InvalidState();
        exposure -= i.amount;
        i.state = 5;
        settledCount++;
        if (!paid[i.supplier]) {
            paid[i.supplier] = true;
            uniqueSuppliers++;
            if (limit != 0) limit += 1; // Only monotonicity, no proposed tier formula.
        }
    }

    function reportDefault(bytes32 id) external {
        Invoice storage i = invoices[id];
        if (i.state != 4) revert InvalidState();
        if (block.timestamp < i.due + grace) revert TooEarly();
        i.state = 6;
        limit = 0;
    }
}

contract TrustInvoiceTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    address constant supplier = address(1);
    address constant first = address(2);
    address constant second = address(3);
    bytes32 constant a = keccak256("A");
    bytes32 constant b = keccak256("B");
    InvoiceModel market;

    function setUp() public {
        market = new InvoiceModel(30 seconds, first, second);
    }

    function open(bytes32 id, address owner) internal {
        vm.prank(owner);
        market.mint(id, 3000);
        market.verify(id);
        vm.prank(owner);
        market.list(id);
        vm.prank(first);
        market.bid(id, 100);
    }

    function finish(bytes32 id, address owner) internal {
        vm.prank(owner);
        market.finalizeAuction(id);
    }

    function testFingerprintVectorAndDuplicate() public {
        bytes32 id = keccak256(abi.encode(supplier, keccak256("INV-42")));
        assert(id == 0xd6eb06aba41a6ad21393a9206cb327fa5481a49087bae008506a666d4e3b3806);
        open(id, supplier);
        vm.expectRevert(InvoiceModel.Duplicate.selector);
        vm.prank(supplier);
        market.mint(id, 2000);
    }

    function testListingAuthorization() public {
        vm.prank(supplier);
        market.mint(a, 3000);
        vm.expectRevert(InvoiceModel.InvalidState.selector);
        vm.prank(supplier);
        market.list(a);
        market.verify(a);
        vm.expectRevert(InvoiceModel.Unauthorized.selector);
        vm.prank(first);
        market.list(a);
    }

    function testListingLimit() public {
        vm.prank(supplier);
        market.mint(a, 5001);
        market.verify(a);
        vm.expectRevert(InvoiceModel.Limit.selector);
        vm.prank(supplier);
        market.list(a);
    }

    function testConcurrentLimit() public {
        open(a, supplier);
        open(b, supplier);
        finish(a, supplier);
        vm.expectRevert(InvoiceModel.Limit.selector);
        finish(b, supplier);
        assert(market.exposure() == 3000 && market.balance(supplier) == 2900);
    }

    function testImmediateRefund() public {
        open(a, supplier);
        assert(market.balance(first) == 7100);
        vm.prank(second);
        market.bid(a, 50);
        assert(market.balance(first) == 10000 && market.balance(second) == 7050);
    }

    function testSettlementAndRepeatedSupplier() public {
        open(a, supplier);
        finish(a, supplier);
        market.settle(a);
        assert(market.limit() > 5000 && market.uniqueSuppliers() == 1);
        open(b, supplier);
        finish(b, supplier);
        market.settle(b);
        assert(market.uniqueSuppliers() == 1 && market.settledCount() == 2);
        open(keccak256("C"), address(4));
        finish(keccak256("C"), address(4));
        market.settle(keccak256("C"));
        assert(market.uniqueSuppliers() == 2);
    }

    function checkGrace(uint256 period) internal {
        market = new InvoiceModel(period, first, second);
        open(a, supplier);
        finish(a, supplier);
        uint256 deadline = block.timestamp + 60 + period;
        vm.warp(deadline - 1);
        vm.expectRevert(InvoiceModel.TooEarly.selector);
        market.reportDefault(a);
        vm.warp(deadline);
        market.reportDefault(a);
        assert(market.limit() == 0);
    }

    function testDemoGrace() public { checkGrace(30 seconds); }
    function testStandardGrace() public { checkGrace(7 days); }
}
