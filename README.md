# YieldFarm: Yield Optimization Protocol

**A Decentralized, Permissionless Multi-Pool Yield Aggregator**

![Status](https://img.shields.io/badge/status-production-ready-brightgreen) ![Solidity](https://img.shields.io/badge/solidity-%5E0.8.20-blue) ![License](https://img.shields.io/badge/license-MIT-yellow)

---

## 🎯 Overview

YieldFarm is a professional-grade DeFi protocol enabling permissionless yield optimization with multiple risk tiers. Users deposit STK tokens to earn RWD rewards across three distinct strategies: **Conservative (4.5% APY)**, **Balanced (11% APY)**, and **Aggressive (22% APY)**.

### Key Features

✅ **Permissionless Access** — No KYC, no credit checks, no intermediaries  
✅ **3 Risk-Tiered Pools** — Flexible, locked, and maximum-yield strategies  
✅ **Real-Time Rewards** — Per-block reward accrual with live dashboard  
✅ **Auto-Compounding** — Claim and restake in a single transaction  
✅ **Emergency Exit** — Withdraw anytime (with lock penalties)  
✅ **AI Strategy Advisor** — ML-based pool recommendations  
✅ **Full Transparency** — On-chain verification, no hidden fees  

---

## 📊 Pool Specifications

| Pool | Name | APY | Lock Duration | Risk Level | Best For |
|------|------|-----|-------------------|-----------|----------|
| **0** | Conservative | 4.5% | No lock | Low | Capital preservation, short-term liquidity |
| **1** | Balanced | 11% | 30 days | Medium | Balanced risk/reward, medium-term positions |
| **2** | Aggressive | 22% | 90 days | High | Maximum returns, long-horizon capital |

---

## 🏗️ Project Structure

```
ETH Project (20 May 2026)/
├── contracts/
│   ├── YieldFarm.sol          # Core staking protocol
│   ├── StakeToken.sol         # ERC20 staking token (STK)
│   └── RewardToken.sol        # ERC20 reward token (RWD)
├── frontend/
│   ├── src/
│   │   ├── App.jsx            # Main UI application
│   │   ├── main.jsx           # React entry point
│   │   └── styles/
│   │       └── global.css     # Professional styling
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── scripts/
│   └── deploy.js              # Deployment automation
├── hardhat.config.js
├── package.json
├── deployed-addresses.json    # Post-deployment addresses
└── README.md                  # This file
```

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** v18+
- **MetaMask** or compatible Web3 wallet
- **Hardhat Local** (Ethereum fork) running locally

### Installation

```bash
# Install dependencies
npm install

# Compile smart contracts
npx hardhat compile

# Run local node
npx hardhat node

# In another terminal, deploy contracts
npx hardhat run scripts/deploy.js --network localhost
```

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Visit `http://localhost:5173` and connect MetaMask to the local Hardhat node.

---

## 📝 Smart Contract API

### YieldFarm Core Functions

#### `stake(uint256 poolId, uint256 amount)`
Stake STK tokens in a specified pool.
- **poolId**: 0 (Flexible), 1 (Silver), 2 (Gold)
- **amount**: Amount of STK to stake (in wei)
- **Emits**: `Staked(address user, uint256 poolId, uint256 amount)`

#### `unstake(uint256 poolId)`
Withdraw staked STK and claim pending rewards.
- **Requires**: Lock period has expired
- **Emits**: `Unstaked`, `RewardClaimed`

#### `claimRewards(uint256 poolId)`
Claim accumulated rewards without unstaking.
- **Emits**: `RewardClaimed(address user, uint256 poolId, uint256 reward)`

#### `emergencyWithdraw(uint256 poolId)`
Withdraw staked tokens and forfeit all pending rewards.
- **Emits**: `EmergencyWithdraw`

#### View Functions
- `getStakeInfo(address user, uint256 poolId)` → User's stake details
- `pendingRewards(address user, uint256 poolId)` → Claimable rewards
- `remainingLockTime(address user, uint256 poolId)` → Seconds until unlock
- `totalValueLocked()` → Total TVL across all pools
- `totalPendingRewards(address user)` → Total pending rewards across all pools

---

## 🎨 Frontend Features

### Dashboard
- **Live Analytics** — Real-time TVL, balance, and earnings tracking
- **Pool Comparison** — Side-by-side risk/APY analysis
- **Strategy Advisor** — AI-powered pool recommendations based on balance
- **Transaction History** — Session-based tx tracking

### User Interface
- **Animated Tickers** — Smooth decimal animations for values
- **Live RPS Display** — Real-time rewards per second
- **Mobile Responsive** — Fully responsive on all screen sizes
- **Dark Theme** — Professional, eye-friendly design

### Smart Interactions
- **Auto-Approve** — Automatic token approval flow
- **Error Recovery** — Contextual error messages with recovery actions
- **Lock Status** — Visual countdown timers for locked positions
- **1-Click Compounding** — Claim → Restake in single transaction

---

## 🔐 Security Features

✅ **ReentrancyGuard** — Prevents reentrancy attacks  
✅ **SafeERC20** — Safe token interactions  
✅ **Pausable** — Emergency circuit breaker  
✅ **Ownable** — Access control for admin functions  
✅ **Input Validation** — All parameters validated on entry  
✅ **Event Logging** — Comprehensive event emissions for on-chain verification  

---

## 📊 Deployment Info

### Testnet Addresses (Hardhat Local - Chain 31337)

After running `npx hardhat run scripts/deploy.js --network localhost`, addresses are saved in `deployed-addresses.json`:

```json
{
  "stakeToken": "0x5FbDB2315678afecb367f032d93F642f64180aa3",
  "rewardToken": "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0",
  "yieldFarm": "0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9"
}
```

### Initial Supply

- **STK**: 10,000,000 tokens (minted to deployer)
- **RWD**: 10,000,000 tokens (minted to deployer)

---

## 💡 How It Works

### Step-by-Step Flow

```
1. User connects MetaMask wallet
   ↓
2. Frontend fetches user's STK balance
   ↓
3. User selects pool and amount to stake
   ↓
4. Approve transaction (STK → YieldFarm contract)
   ↓
5. Stake transaction confirmed on-chain
   ↓
6. Rewards accrue per Ethereum block
   ↓
7. User can:
   - Claim rewards without unstaking
   - Auto-compound (claim + restake)
   - Unstake (if lock period expired)
```

### Reward Calculation

```
reward = (stakedAmount × apyBps × timeElapsed) / (10000 × secondsPerYear)
```

- **apyBps** = APY in basis points (e.g., 4.5% = 450 bps)
- **timeElapsed** = Seconds since last claim
- **secondsPerYear** = 31,536,000

---

## 🧪 Testing

### Run Smart Contract Tests

```bash
npx hardhat test
```

### Test Coverage

- Stake/Unstake mechanics
- Reward calculations
- Lock period enforcement
- Emergency withdraw logic
- Token transfer security

---

## 🎓 Educational Value

This project demonstrates:

- **DeFi Protocol Design** — Multi-pool architecture, reward mechanisms
- **Smart Contract Security** — Reentrancy guards, safe math, access control
- **Full-Stack Web3** — React frontend + ethers.js + Hardhat backend
- **UX/UI Best Practices** — Professional design, accessibility, responsiveness
- **Blockchain Integration** — Real-time on-chain data, wallet connectivity

---

## 📱 Browser Support

- ✅ Chrome 90+
- ✅ Firefox 88+
- ✅ Safari 15+
- ✅ Edge 90+

Requires **MetaMask** or compatible Web3 browser extension.

---

## 🔄 Future Enhancements

- [ ] Multi-chain deployment (Polygon, Arbitrum)
- [ ] Governance token (FARM)
- [ ] Community-controlled treasury
- [ ] Advanced analytics dashboard
- [ ] Mobile app
- [ ] Yield boosters and NFT perks

---

## 📄 License

MIT License — See [LICENSE](LICENSE) for details.

---

## 👨‍💻 Author

**Shreyash Parmale**  
Savitribai Phule Pune University (SPPU)  

---

## 📞 Support & Documentation

For questions or issues:
1. Review [deployed-addresses.json](deployed-addresses.json) for current contract addresses
2. Check [frontend/DOCUMENTATION.md](frontend/DOCUMENTATION.md) for UI guide
3. Inspect smart contract NatSpec comments

---

## ⚡ Quick Reference

| Action | Command |
|--------|---------|
| Compile contracts | `npx hardhat compile` |
| Deploy locally | `npx hardhat run scripts/deploy.js --network localhost` |
| Run tests | `npx hardhat test` |
| Start frontend | `cd frontend && npm run dev` |
| Format code | `npx prettier --write .` |
| Check coverage | `npx hardhat coverage` |

---

**Last Updated**: May 2026  
**Status**: Production-Ready  
**Version**: 1.0.0

<img width="1899" height="906" alt="Screenshot 2026-05-20 021207" src="https://github.com/user-attachments/assets/baf0bfd0-6d7c-4753-8de8-176dbd15e077" />
