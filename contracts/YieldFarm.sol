// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title YieldFarm
 * @author Shreyash Parmale
 * @notice Decentralized Multi-Pool Yield Aggregator
 * @dev Users stake STK tokens across 3 pools with different lock periods
 *      and earn RWD tokens as yield rewards.
 *
 *  Pool 0 — Flexible : 4.5% APY, no lock
 *  Pool 1 — Silver   : 11% APY, 30-day lock
 *  Pool 2 — Gold     : 22% APY, 90-day lock
 */
contract YieldFarm is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    IERC20 public immutable stakeToken;
    IERC20 public immutable rewardToken;

    uint256 public constant PRECISION = 1e18;
    uint256 public constant SECONDS_PER_YEAR = 365 days;

    event RewardTokensRecovered(uint256 indexed amount);

    struct Pool {
        string  name;
        uint256 apyBps;
        uint256 lockDuration;
        uint256 totalStaked;
    }

    struct StakeInfo {
        uint256 amount;
        uint256 stakedAt;
        uint256 lastClaimed;
        bool    active;
    }

    Pool[3] public pools;
    mapping(address => mapping(uint256 => StakeInfo)) public stakes;

    uint256 public totalRewardsPaid;

    event Staked(address indexed user, uint256 indexed poolId, uint256 amount);
    event Unstaked(address indexed user, uint256 indexed poolId, uint256 amount);
    event RewardClaimed(address indexed user, uint256 indexed poolId, uint256 reward);
    event EmergencyWithdraw(address indexed user, uint256 indexed poolId, uint256 amount);

    constructor(
        address _stakeToken,
        address _rewardToken,
        address initialOwner
    ) Ownable(initialOwner) {
        require(_stakeToken != address(0), "Invalid stake token");
        require(_rewardToken != address(0), "Invalid reward token");
        require(initialOwner != address(0), "Invalid owner");

        stakeToken  = IERC20(_stakeToken);
        rewardToken = IERC20(_rewardToken);

        // ✅ UPDATED REALISTIC APY VALUES

        pools[0] = Pool({
            name: "Flexible",
            apyBps: 450,
            lockDuration: 0,
            totalStaked: 0
        });

        pools[1] = Pool({
            name: "Silver",
            apyBps: 1100,
            lockDuration: 30 days,
            totalStaked: 0
        });

        pools[2] = Pool({
            name: "Gold",
            apyBps: 2200,
            lockDuration: 90 days,
            totalStaked: 0
        });
    }

    function stake(uint256 poolId, uint256 amount)
        external
        nonReentrant
        whenNotPaused
    {
        require(poolId < 3, "Invalid pool");
        require(amount > 0, "Amount must be > 0");
        require(!stakes[msg.sender][poolId].active, "Already staking in this pool");

        stakeToken.safeTransferFrom(msg.sender, address(this), amount);

        stakes[msg.sender][poolId] = StakeInfo({
            amount:      amount,
            stakedAt:    block.timestamp,
            lastClaimed: block.timestamp,
            active:      true
        });

        pools[poolId].totalStaked += amount;

        emit Staked(msg.sender, poolId, amount);
    }

    function unstake(uint256 poolId) external nonReentrant {
        StakeInfo storage info = stakes[msg.sender][poolId];
        require(info.active, "No active stake in this pool");

        Pool storage pool = pools[poolId];

        uint256 unlockTime = info.stakedAt + pool.lockDuration;
        require(block.timestamp >= unlockTime, "Tokens are still locked");

        uint256 reward = _calculateReward(msg.sender, poolId);
        if (reward > 0) {
            _transferReward(msg.sender, reward);
            emit RewardClaimed(msg.sender, poolId, reward);
        }

        uint256 amount = info.amount;
        pool.totalStaked -= amount;

        delete stakes[msg.sender][poolId];

        stakeToken.safeTransfer(msg.sender, amount);

        emit Unstaked(msg.sender, poolId, amount);
    }

    function claimRewards(uint256 poolId) external nonReentrant whenNotPaused {
        StakeInfo storage info = stakes[msg.sender][poolId];
        require(info.active, "No active stake");

        uint256 reward = _calculateReward(msg.sender, poolId);
        require(reward > 0, "No rewards to claim");

        info.lastClaimed = block.timestamp;
        _transferReward(msg.sender, reward);

        emit RewardClaimed(msg.sender, poolId, reward);
    }

    function emergencyWithdraw(uint256 poolId) external nonReentrant {
        StakeInfo storage info = stakes[msg.sender][poolId];
        require(info.active, "No active stake");

        uint256 amount = info.amount;
        pools[poolId].totalStaked -= amount;

        delete stakes[msg.sender][poolId];
        stakeToken.safeTransfer(msg.sender, amount);

        emit EmergencyWithdraw(msg.sender, poolId, amount);
    }

    function pendingRewards(address user, uint256 poolId)
        external
        view
        returns (uint256)
    {
        return _calculateReward(user, poolId);
    }

    function getStakeInfo(address user, uint256 poolId)
        external
        view
        returns (
            uint256 amount,
            uint256 stakedAt,
            uint256 unlockAt,
            uint256 pending,
            bool    active
        )
    {
        StakeInfo storage info = stakes[user][poolId];
        amount   = info.amount;
        stakedAt = info.stakedAt;
        unlockAt = info.stakedAt + pools[poolId].lockDuration;
        pending  = _calculateReward(user, poolId);
        active   = info.active;
    }

    function totalValueLocked() external view returns (uint256) {
        return pools[0].totalStaked + pools[1].totalStaked + pools[2].totalStaked;
    }

    function remainingLockTime(address user, uint256 poolId)
        external
        view
        returns (uint256)
    {
        StakeInfo storage info = stakes[user][poolId];
        if (!info.active) return 0;

        uint256 unlockTime = info.stakedAt + pools[poolId].lockDuration;
        if (block.timestamp >= unlockTime) return 0;

        return unlockTime - block.timestamp;
    }

    function _calculateReward(address user, uint256 poolId)
        internal
        view
        returns (uint256)
    {
        StakeInfo storage info = stakes[user][poolId];
        if (!info.active || info.amount == 0) return 0;

        uint256 timeElapsed = block.timestamp - info.lastClaimed;
        uint256 apyBps      = pools[poolId].apyBps;

        return (info.amount * apyBps * timeElapsed) / (10_000 * SECONDS_PER_YEAR);
    }

    function _transferReward(address to, uint256 amount) internal {
        totalRewardsPaid += amount;
        rewardToken.safeTransfer(to, amount);
    }

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    function recoverRewardTokens(uint256 amount) external onlyOwner {
        require(amount > 0, "Amount must be > 0");
        rewardToken.safeTransfer(owner(), amount);
        emit RewardTokensRecovered(amount);
    }

    function hasActiveStake(address user, uint256 poolId) external view returns (bool) {
        return stakes[user][poolId].active;
    }

    function totalPendingRewards(address user) external view returns (uint256) {
        uint256 total = 0;
        for (uint256 i = 0; i < 3; i++) {
            total += _calculateReward(user, i);
        }
        return total;
    }
}