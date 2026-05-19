// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title RewardToken
 * @dev ERC-20 token distributed as yield rewards to stakers
 */
contract RewardToken is ERC20, Ownable {
    constructor(address initialOwner)
        ERC20("Reward Token", "RWD")
        Ownable(initialOwner)
    {
        // Mint 10,000,000 RWD — this is the reward treasury
        _mint(initialOwner, 10_000_000 * 10 ** decimals());
    }

    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}
