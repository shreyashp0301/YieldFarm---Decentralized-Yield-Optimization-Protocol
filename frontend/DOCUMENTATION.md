# Decentralized Multi-Pool Yield Aggregator
## Project Documentation

**Student:** Shreyash Parmale  
**Course:** Blockchain Technology — SPPU  
**Academic Year:** 2024–25

---

## Abstract

This project presents the design and implementation of a **Decentralized Multi-Pool Yield Aggregator** on the Ethereum blockchain. Users stake ERC-20 tokens across three distinct liquidity pools — each offering different APY rates and lock durations — and earn reward tokens as yield. The protocol operates through Solidity smart contracts with no intermediary. All financial rules including interest accrual, lock enforcement, and reward distribution are executed autonomously by the blockchain. This project replicates core mechanics of industry protocols such as Yearn Finance, Beefy Finance, and Compound.

---

## Chapter 1: Introduction

### 1.1 Background

Traditional finance operates through centralized intermediaries — banks and asset managers — who control user funds and set interest rates. This centralization introduces risks: fund freezes, opaque fee structures, and geographic exclusion.

Decentralized Finance (DeFi) emerged as an alternative paradigm. In DeFi, financial services are encoded as smart contracts — self-executing programs that run exactly as written. Users interact directly using cryptocurrency wallets. No bank account, no KYC, no permission needed.

### 1.2 Problem Statement

1. **Low yields in traditional savings**: Bank FD rates average 6–7% per annum. DeFi protocols offer higher yields by efficiently deploying pooled liquidity.
2. **Opacity of yield products**: Users have no visibility into how funds are used. Smart contracts solve this — every transaction is publicly verifiable on-chain.

### 1.3 Project Objectives

- Design and deploy three staking pools with distinct APY and lock configurations
- Implement accurate time-based reward distribution using Solidity
- Enforce lock periods autonomously via smart contract logic
- Build a responsive Web3 frontend for user interaction
- Demonstrate TVL tracking, reward accumulation, and lock enforcement

---

## Chapter 2: Literature Review

### 2.1 DeFi Overview

DeFi refers to financial applications built on public blockchains without centralized intermediaries. Total value locked in DeFi peaked at over $180 billion in 2021. Core DeFi primitives: DEXes (Uniswap), Lending (Aave, Compound), Yield Aggregators (Yearn Finance).

### 2.2 Yield Farming

Yield farming is a DeFi mechanism where users stake tokens in return for yield. Popularized by Compound in 2020, it triggered the "DeFi Summer" and introduced billions into the ecosystem.

### 2.3 ERC-20 Token Standard

ERC-20 (Ethereum Request for Comment #20) is the standard interface for fungible tokens on Ethereum. Both tokens in this project implement this standard for full wallet and explorer compatibility.

### 2.4 OpenZeppelin Contracts

This project uses OpenZeppelin's audited contract library — industry standard for secure development. Used: ERC20, Ownable, ReentrancyGuard, Pausable, SafeERC20.

---

## Chapter 3: System Architecture

### 3.1 Architecture Overview

```
[User Wallet / MetaMask]
         |  ethers.js
         v
[React Frontend DApp]
         |  JSON-RPC
         v
[Polygon Amoy Testnet]
    |              |
[StakeToken]  [RewardToken]
    |              |
       [YieldFarm.sol]
    Pool 0: Flexible  12% APY  No lock
    Pool 1: Silver    35% APY  30-day lock
    Pool 2: Gold      80% APY  90-day lock
```

### 3.2 Pool Configuration

| Pool | Name     | APY  | Lock Duration |
|------|----------|------|---------------|
| 0    | Flexible | 12%  | None          |
| 1    | Silver   | 35%  | 30 days       |
| 2    | Gold     | 80%  | 90 days       |

### 3.3 Smart Contracts

- **StakeToken.sol**: ERC-20 token users deposit. 1,000,000 STK supply.
- **RewardToken.sol**: ERC-20 reward token. 10,000,000 RWD supply.
- **YieldFarm.sol**: Core contract. Manages pools, stakes, rewards, lock enforcement.

---

## Chapter 4: Technical Implementation

### 4.1 Core Reward Formula

```
reward = (stakedAmount × apyBps × timeElapsed) / (10,000 × SECONDS_PER_YEAR)
```

**Example:** 1000 STK staked in Gold Pool (80% APY) for 30 days:
- reward = (1000 × 8000 × 2,592,000) / (10,000 × 31,536,000)
- reward = **65.75 RWD**

### 4.2 APY vs APR

- **APR**: Simple annual rate = (reward / principal) × (365/days) × 100
- **APY**: Compounded rate = ((1 + APR/n)^n - 1) × 100

DeFi protocols universally quote APY. This project implements continuous distribution consistent with industry practice.

### 4.3 Security Patterns

| Pattern | Purpose | Threat Prevented |
|---------|---------|-----------------|
| ReentrancyGuard | Locks function during execution | Reentrancy attacks (DAO hack) |
| SafeERC20 | Safe token transfer wrapper | Silent transfer failures |
| Checks-Effects-Interactions | State changes before transfers | Reentrancy |
| Ownable | Admin access control | Unauthorized admin calls |
| Pausable | Emergency stop | Live vulnerability response |

### 4.4 Technology Stack

| Tool | Version | Purpose |
|------|---------|---------|
| Solidity | 0.8.20 | Smart contract language |
| Hardhat | 2.19 | Compile/test/deploy |
| OpenZeppelin | 5.0 | Security library |
| ethers.js | 6.9 | Frontend blockchain calls |
| React | 18.2 | Frontend framework |
| Vite | 5.0 | Build tool |
| Polygon Amoy | Testnet | Deployment network |

---

## Chapter 5: DeFi Concepts Covered

### 5.1 Total Value Locked (TVL)
TVL = sum of all tokens staked across pools. Primary DeFi health metric. Displayed live on the dashboard.

### 5.2 Liquidity Incentives
Protocols offer yield to attract TVL. More TVL = more credibility and security. Longer lock commitment = higher APY in this model.

### 5.3 Tokenomics
Two-token model: STK (deposit token) and RWD (inflationary reward). Emission rate controlled by APY basis points. Gold pool at full capacity emits ~10,958 RWD/day.

### 5.4 Lock Period Economics
Modeled after traditional fixed deposits. Higher lock duration = higher reward = mirrors real FD interest rate tiers. Smart contract enforces this autonomously.

---

## Chapter 6: Results & Demo

### 6.1 Demo Walkthrough

1. Connect MetaMask wallet → address shown in header
2. Stake 100 STK in Flexible pool → approve + stake transactions
3. Watch pending rewards counter increment live every 3 seconds
4. Stake 500 STK in Gold pool → 90-day lock shown on card
5. Attempt early unstake from Gold → contract rejects: "Tokens are still locked"
6. Claim rewards from Flexible pool → RWD balance increases

The lock rejection in Step 5 is the key demo moment — it proves autonomous financial rule enforcement with no human involvement.

---

## Chapter 7: Conclusion

### 7.1 Summary
A fully functional Decentralized Multi-Pool Yield Aggregator was implemented demonstrating core DeFi primitives: staking, yield generation, lock enforcement, and reward distribution — with zero human intermediaries.

### 7.2 Future Scope

1. **Dynamic APY** via Chainlink oracle integration
2. **Auto-compounding** — harvest and restake function
3. **Cross-chain deployment** — Arbitrum, BNB Chain
4. **DAO Governance** — token-weighted APY voting
5. **Formal Audit** — CertiK or OpenZeppelin Audits

---

## Chapter 8: References

1. Buterin, V. (2013). Ethereum Whitepaper.
2. OpenZeppelin. (2024). Contracts v5.0 Docs. https://docs.openzeppelin.com
3. Compound Finance. (2020). Compound Whitepaper. https://compound.finance
4. Ethereum Foundation. ERC-20 Standard (EIP-20). https://eips.ethereum.org/EIPS/eip-20
5. Yearn Finance. (2021). Vaults v2 Docs. https://docs.yearn.fi
6. DeFi Llama. (2024). TVL Rankings. https://defillama.com
7. Wood, G. (2014). Ethereum Yellow Paper.
8. Polygon. (2024). Amoy Testnet Docs. https://docs.polygon.technology
