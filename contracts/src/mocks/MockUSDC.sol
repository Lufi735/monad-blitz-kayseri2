// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @title MockUSDC
/// @notice 6-decimal test USDC token for TrustInvoice on Monad Testnet.
contract MockUSDC is ERC20, Ownable2Step {
    uint256 public constant MAX_FAUCET_AMOUNT = 100_000 * 1e6;

    error InvalidFaucetAmount(uint256 amount);
    error ZeroAddress();

    constructor(address initialOwner) ERC20("Mock USDC", "mUSDC") Ownable(initialOwner) {
        if (initialOwner == address(0)) revert ZeroAddress();
    }

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 amount) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        _mint(to, amount);
    }

    function faucet(uint256 amount) external {
        if (amount == 0 || amount > MAX_FAUCET_AMOUNT) {
            revert InvalidFaucetAmount(amount);
        }
        _mint(msg.sender, amount);
    }
}
