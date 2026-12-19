// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {ReputationRegistry} from "../src/ReputationRegistry.sol";
import {InvoiceNFT} from "../src/InvoiceNFT.sol";
import {FactoringMarket} from "../src/FactoringMarket.sol";

/// @title DeployTrustInvoice
/// @notice Deploys TrustInvoice contracts to Monad Testnet in exact order:
///         MockUSDC -> ReputationRegistry -> InvoiceNFT -> FactoringMarket -> setMarket bindings.
///         Seeds initial DAO buyer snapshot TWAB (250,000 USDC) and demo MockUSDC balances.
/// @dev Run dry-run: forge script script/Deploy.s.sol
///      Broadcast:   forge script script/Deploy.s.sol --rpc-url monad_testnet --broadcast
contract DeployTrustInvoice is Script {
    uint256 public constant MONAD_TESTNET_CHAIN_ID = 10143;
    uint128 public constant DEMO_DAO_TWAB_USDC = 250_000 * 1e6;
    uint256 public constant DEMO_USDC_MINT = 250_000 * 1e6;

    function run()
        external
        returns (
            MockUSDC usdc,
            ReputationRegistry registry,
            InvoiceNFT invoiceNFT,
            FactoringMarket market
        )
    {
        uint256 deployerKey = vm.envOr(
            "PRIVATE_KEY",
            uint256(0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80)
        );
        address deployer = vm.addr(deployerKey);

        // Configurable grace period: defaults to 30 seconds for Monad Testnet live demo.
        uint64 gracePeriod = uint64(vm.envOr("GRACE_PERIOD", uint256(30)));

        address demoBuyer = vm.envOr("DEMO_BUYER", deployer);
        address demoFinancier1 = vm.envOr("DEMO_FINANCIER_1", address(0));
        address demoFinancier2 = vm.envOr("DEMO_FINANCIER_2", address(0));

        vm.startBroadcast(deployerKey);

        usdc = new MockUSDC(deployer);
        registry = new ReputationRegistry(deployer);
        invoiceNFT = new InvoiceNFT(deployer);
        market = new FactoringMarket(
            address(usdc),
            address(invoiceNFT),
            address(registry),
            gracePeriod,
            deployer
        );

        registry.setMarket(address(market));
        invoiceNFT.setMarket(address(market));

        // Seed verified DAO buyer profile with MVP snapshot TWAB balance.
        registry.registerBuyer(demoBuyer, DEMO_DAO_TWAB_USDC);
        usdc.mint(demoBuyer, DEMO_USDC_MINT);

        if (demoFinancier1 != address(0)) {
            usdc.mint(demoFinancier1, DEMO_USDC_MINT);
        }
        if (demoFinancier2 != address(0)) {
            usdc.mint(demoFinancier2, DEMO_USDC_MINT);
        }

        vm.stopBroadcast();

        console2.log("=== TrustInvoice Deployed ===");
        console2.log("Chain ID:           ", block.chainid);
        console2.log("Deployer:           ", deployer);
        console2.log("Grace Period (sec): ", gracePeriod);
        console2.log("MockUSDC:           ", address(usdc));
        console2.log("ReputationRegistry: ", address(registry));
        console2.log("InvoiceNFT:         ", address(invoiceNFT));
        console2.log("FactoringMarket:    ", address(market));
        console2.log("Seeded Demo Buyer:  ", demoBuyer);

        bool shouldWrite = block.chainid == MONAD_TESTNET_CHAIN_ID ||
            vm.envOr("WRITE_DEPLOYMENT", uint256(0)) == 1;

        if (shouldWrite) {
            string memory root = "deployment";
            vm.serializeUint(root, "chainId", block.chainid);
            vm.serializeString(root, "network", "monad-testnet");
            vm.serializeString(root, "rpcUrl", "https://testnet-rpc.monad.xyz");
            vm.serializeString(root, "explorerUrl", "https://testnet.monadvision.com");
            vm.serializeUint(root, "gracePeriodSeconds", gracePeriod);
            vm.serializeBool(root, "twabIsSnapshotMVP", true);

            string memory addrs = "addresses";
            vm.serializeAddress(addrs, "MockUSDC", address(usdc));
            vm.serializeAddress(addrs, "ReputationRegistry", address(registry));
            vm.serializeAddress(addrs, "InvoiceNFT", address(invoiceNFT));
            string memory addrsJson = vm.serializeAddress(addrs, "FactoringMarket", address(market));

            string memory finalJson = vm.serializeString(root, "addresses", addrsJson);
            vm.writeJson(finalJson, "../deployments/monad-testnet.json");
            console2.log("Wrote addresses to ../deployments/monad-testnet.json");
        }
    }
}
