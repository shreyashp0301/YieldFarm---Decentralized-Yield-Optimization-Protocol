const hre = require("hardhat");
const fs = require("fs");

const LOG_PREFIX = "  ✓ ";

async function main() {
  console.log("\n" + "=".repeat(60));
  console.log("  YieldFarm Protocol — Deployment Script");
  console.log("=".repeat(60) + "\n");

  const [deployer] = await hre.ethers.getSigners();
  console.log(`${LOG_PREFIX}Deployer: ${deployer.address}`);
  console.log(`${LOG_PREFIX}Network: ${hre.network.name}\n`);

  const deployments = {};

  try {
    // ─────────────────────────────
    // 1. Deploy StakeToken (STK)
    // ─────────────────────────────
    console.log("Deploying StakeToken (STK)...");
    const StakeToken = await hre.ethers.getContractFactory("StakeToken");
    const stakeToken = await StakeToken.deploy(deployer.address);
    await stakeToken.waitForDeployment();
    const stakeAddr = await stakeToken.getAddress();
    deployments.stakeToken = stakeAddr;
    console.log(`${LOG_PREFIX}StakeToken deployed: ${stakeAddr}\n`);

    // ─────────────────────────────
    // 2. Deploy RewardToken (RWD)
    // ─────────────────────────────
    console.log("Deploying RewardToken (RWD)...");
    const RewardToken = await hre.ethers.getContractFactory("RewardToken");
    const rewardToken = await RewardToken.deploy(deployer.address);
    await rewardToken.waitForDeployment();
    const rewardAddr = await rewardToken.getAddress();
    deployments.rewardToken = rewardAddr;
    console.log(`${LOG_PREFIX}RewardToken deployed: ${rewardAddr}\n`);

    // ─────────────────────────────
    // 3. Deploy YieldFarm (Core)
    // ─────────────────────────────
    console.log("Deploying YieldFarm protocol...");
    const YieldFarm = await hre.ethers.getContractFactory("YieldFarm");
    const yieldFarm = await YieldFarm.deploy(
      stakeAddr,
      rewardAddr,
      deployer.address
    );
    await yieldFarm.waitForDeployment();
    const farmAddr = await yieldFarm.getAddress();
    deployments.yieldFarm = farmAddr;
    console.log(`${LOG_PREFIX}YieldFarm deployed: ${farmAddr}\n`);

    // ─────────────────────────────
    // 4. Fund Reward Pool
    // ─────────────────────────────
    console.log("Funding reward treasury...");
    const fundAmount = hre.ethers.parseEther("5000000");
    const fundTx = await rewardToken.transfer(farmAddr, fundAmount);
    await fundTx.wait();
    console.log(`${LOG_PREFIX}YieldFarm funded with 5,000,000 RWD\n`);

    // ─────────────────────────────
    // 5. Verify Deployments
    // ─────────────────────────────
    console.log("Verifying deployments...");
    
    const stkBal = await stakeToken.balanceOf(deployer.address);
    const rwdBal = await rewardToken.balanceOf(farmAddr);
    const tvl = await yieldFarm.totalValueLocked();
    
    console.log(`${LOG_PREFIX}Deployer STK balance: ${hre.ethers.formatEther(stkBal)} STK`);
    console.log(`${LOG_PREFIX}Farm RWD balance: ${hre.ethers.formatEther(rwdBal)} RWD`);
    console.log(`${LOG_PREFIX}Initial TVL: ${hre.ethers.formatEther(tvl)} STK\n`);

    // ─────────────────────────────
    // 6. Save Deployment Info
    // ─────────────────────────────
    const deploymentInfo = {
      network: hre.network.name,
      chainId: Number((await hre.ethers.provider.getNetwork()).chainId),
      deployer: deployer.address,
      timestamp: new Date().toISOString(),
      contracts: {
        stakeToken: stakeAddr,
        rewardToken: rewardAddr,
        yieldFarm: farmAddr,
      },
      initialState: {
        deployerSTKBalance: hre.ethers.formatEther(stkBal),
        farmRWDBalance: hre.ethers.formatEther(rwdBal),
        totalValueLocked: hre.ethers.formatEther(tvl),
      },
    };

    fs.writeFileSync(
      "./deployed-addresses.json",
      JSON.stringify(deploymentInfo, null, 2)
    );

    console.log("=".repeat(60));
    console.log("  ✅ DEPLOYMENT SUCCESSFUL");
    console.log("=".repeat(60));
    console.log("\n📝 Configuration saved to: deployed-addresses.json\n");
    console.log("Next steps:");
    console.log("  1. Update frontend CONTRACTS in App.jsx with addresses");
    console.log("  2. Start frontend: cd frontend && npm run dev");
    console.log("  3. Connect MetaMask to Hardhat Local (Chain 31337)\n");

  } catch (error) {
    console.error("\n❌ DEPLOYMENT FAILED");
    console.error("Error:", error.message);
    console.error("\nFull Error:", error);
    process.exitCode = 1;
  }
}

main();