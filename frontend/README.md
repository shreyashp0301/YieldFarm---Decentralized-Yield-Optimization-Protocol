# YieldFarm — Decentralized Multi-Pool Yield Aggregator

> Stake STK tokens. Earn RWD rewards. No bank. No middleman.

## Project Structure

```
yieldfarm/
├── contracts/
│   ├── StakeToken.sol       # ERC-20 deposit token
│   ├── RewardToken.sol      # ERC-20 reward token
│   └── YieldFarm.sol        # Core farming contract (3 pools)
├── scripts/
│   └── deploy.js            # Deployment script
├── frontend/
│   ├── src/
│   │   ├── App.jsx          # Main React application
│   │   └── main.jsx         # Entry point
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── docs/
│   └── DOCUMENTATION.md     # Full academic documentation
├── hardhat.config.js
└── package.json
```

## Pool Structure

| Pool     | APY | Lock     |
|----------|-----|----------|
| Flexible | 12% | No lock  |
| Silver   | 35% | 30 days  |
| Gold     | 80% | 90 days  |

## Setup & Run

### 1. Install contract dependencies
```bash
npm install
```

### 2. Compile contracts
```bash
npx hardhat compile
```

### 3. Deploy locally
```bash
npx hardhat node          # Terminal 1
npx hardhat run scripts/deploy.js --network localhost  # Terminal 2
```

### 4. Deploy to testnet (Polygon Amoy)
```bash
# Create .env file:
# PRIVATE_KEY=your_wallet_private_key
# AMOY_RPC_URL=https://rpc-amoy.polygon.technology

npx hardhat run scripts/deploy.js --network amoy
```

### 5. Update frontend with deployed addresses
Open `frontend/src/App.jsx` and update the `CONTRACTS` object with addresses from `deployed-addresses.json`

### 6. Run frontend
```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 in browser with MetaMask installed.

## Smart Contract Addresses (Amoy Testnet)
After deployment, update this section with actual addresses.

## Security Features
- ReentrancyGuard on all state-changing functions
- SafeERC20 for token transfers
- Ownable admin access control
- Pausable emergency stop
- Checks-Effects-Interactions pattern
