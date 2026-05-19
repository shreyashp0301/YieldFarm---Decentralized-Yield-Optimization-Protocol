import "./styles/global.css";
import { useState, useEffect, useCallback, useRef } from "react";
import { ethers } from "ethers";

const CONTRACTS = {
  stakeToken:  "0x5FbDB2315678afecb367f032d93F642f64180aa3",
  rewardToken: "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0",
  yieldFarm:   "0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9",
};
const HARDHAT_CHAIN_ID  = "0x7a69";
const SECONDS_PER_YEAR  = 365 * 24 * 3600;

const STAKE_ABI  = ["function balanceOf(address) view returns (uint256)", "function approve(address,uint256) returns (bool)"];
const REWARD_ABI = ["function balanceOf(address) view returns (uint256)"];
const FARM_ABI   = [
  "function pools(uint256) view returns (string,uint256,uint256,uint256)",
  "function stake(uint256,uint256)",
  "function unstake(uint256)",
  "function claimRewards(uint256)",
  "function emergencyWithdraw(uint256)",
  "function getStakeInfo(address,uint256) view returns (uint256,uint256,uint256,uint256,bool)",
  "function totalValueLocked() view returns (uint256)",
  "function remainingLockTime(address,uint256) view returns (uint256)",
];

// ─── POOL CONFIG ───────────────────────────────────────────────────────────────
const POOLS = [
  {
    id: 0, name: "Conservative", full: "Conservative Strategy",
    apy: 4.5, apyStr: "4.5%", lock: "No Lock", lockDays: 0,
    tag: "LIQUID", risk: "Low",
    desc: "Instant withdrawals, no lock period. Ideal for capital preservation and short-term liquidity.",
    color: "#22c55e",
    dimBg: "rgba(34,197,94,0.08)",
    dimBorder: "rgba(34,197,94,0.18)",
    bar: "linear-gradient(90deg,#22c55e,#16a34a)",
    btn: "linear-gradient(135deg,#22c55e 0%,#16a34a 100%)",
  },
  {
    id: 1, name: "Balanced", full: "Balanced Strategy",
    apy: 11, apyStr: "11%", lock: "30-Day Lock", lockDays: 30,
    tag: "POPULAR", risk: "Medium",
    desc: "Stable mid-range yield with a 30-day commitment. Best for medium-term compounding positions.",
    color: "#a855f7",
    dimBg: "rgba(168,85,247,0.08)",
    dimBorder: "rgba(168,85,247,0.18)",
    bar: "linear-gradient(90deg,#a855f7,#7c3aed)",
    btn: "linear-gradient(135deg,#a855f7 0%,#7c3aed 100%)",
  },
  {
    id: 2, name: "Aggressive", full: "Aggressive Strategy",
    apy: 22, apyStr: "22%", lock: "90-Day Lock", lockDays: 90,
    tag: "MAX YIELD", risk: "High",
    desc: "Maximum yield via a 90-day lock. For long-horizon capital seeking full compounding power.",
    color: "#f59e0b",
    dimBg: "rgba(245,158,11,0.08)",
    dimBorder: "rgba(245,158,11,0.18)",
    bar: "linear-gradient(90deg,#f59e0b,#d97706)",
    btn: "linear-gradient(135deg,#f59e0b 0%,#d97706 100%)",
  },
];

// ─── HELPERS ───────────────────────────────────────────────────────────────────
const fmt = (v, d = 2) => v ? parseFloat(ethers.formatEther(v)).toFixed(d) : "0.00";
const shortAddr = a => a ? `${a.slice(0,6)}···${a.slice(-4)}` : "";
const fmtLock = s => {
  if (!s || s === 0n) return null;
  const n = Number(s), d = Math.floor(n/86400), h = Math.floor((n%86400)/3600), m = Math.floor((n%3600)/60);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
};
const timeAgo = ts => {
  const s = Math.floor(Date.now()/1000) - ts;
  return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s/60)}m ago` : s < 86400 ? `${Math.floor(s/3600)}h ago` : `${Math.floor(s/86400)}d ago`;
};
const getErr = (e, fb) =>
  e.code === 4001 || e.code === "ACTION_REJECTED" ? "Transaction rejected" :
  (e.reason||e.message||"").toLowerCase().includes("insufficient") ? "Insufficient STK balance" :
  e.reason || fb;

// ─── TICKER ───────────────────────────────────────────────────────────────────
function Ticker({ val, dec = 2 }) {
  const [d, setD] = useState(parseFloat(val||0));
  const ref = useRef(d);
  useEffect(() => {
    const t = parseFloat(val||0);
    if (Math.abs(t - ref.current) < 1e-9) return;
    const diff = t - ref.current; let i = 0;
    const id = setInterval(() => {
      i++; const e = 1 - Math.pow(1 - i/40, 3);
      setD(ref.current + diff * e);
      if (i >= 40) { clearInterval(id); ref.current = t; }
    }, 14);
    return () => clearInterval(id);
  }, [val]);
  return <span>{d.toFixed(dec)}</span>;
}

// ─── LIVE PENDING ─────────────────────────────────────────────────────────────
function LivePending({ basePending, stakedWei, apy, anchorTs }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const base   = parseFloat(basePending||"0")||0;
  const staked = stakedWei ? parseFloat(ethers.formatEther(stakedWei)) : 0;
  const rps    = (staked * (apy/100)) / SECONDS_PER_YEAR;
  const elapsed = Math.max(0, (now - (anchorTs||Date.now())) / 1000);
  return <span className="mono">{(base + rps * elapsed).toFixed(6)}</span>;
}

// ─── RECOMMENDATION ───────────────────────────────────────────────────────────
function getRec(bal) {
  const b = parseFloat(bal||"0")||0;
  if (b < 500)  return { id: 0, reason: "Preserve capital with full liquidity." };
  if (b < 3000) return { id: 1, reason: "Balanced risk/reward for your position." };
  return { id: 2, reason: "Larger capital benefits from max-APY compounding." };
}

// ─── YIELD CALC ───────────────────────────────────────────────────────────────
function YieldCalc({ recId }) {
  const [input, setInput] = useState("1000");
  const amt  = parseFloat(input)||0;
  const rows = POOLS.map(p => ({ ...p, yearly: amt*p.apy/100, daily: (amt*p.apy/100)/365, monthly: (amt*p.apy/100)/12 }));
  const best = rows.reduce((m,r) => r.yearly > m.yearly ? r : m, rows[0]);
  return (
    <div className="calc-wrap">
      <div className="calc-head">
        <div className="calc-label">Simulation</div>
        <div className="calc-title">Yield Calculator</div>
      </div>
      <div className="calc-body">
        <div className="calc-input">
          <label className="field-lbl">Stake Amount (STK)</label>
          <input className="pool-input" type="number" value={input} placeholder="1000" onChange={e => setInput(e.target.value)} />
        </div>
        <div className="calc-rows">
          {rows.map(r => (
            <div key={r.id} className={`calc-row${best.id===r.id?" best":""}`}>
              <div className="calc-pool-nm">
                <span style={{color:r.color}}>{r.name}</span>
                {recId===r.id && <span className="tag tag-ai">AI Pick</span>}
                {best.id===r.id && <span className="tag tag-top">Best Return</span>}
              </div>
              <div className="calc-cells">
                <div className="calc-cell"><span className="cell-lbl">Daily</span><span className="mono">{r.daily.toFixed(4)}</span></div>
                <div className="calc-cell"><span className="cell-lbl">Monthly</span><span className="mono">{r.monthly.toFixed(4)}</span></div>
                <div className="calc-cell"><span className="cell-lbl">Yearly</span><span className="mono" style={{color:r.color}}>{r.yearly.toFixed(4)} RWD</span></div>
              </div>
            </div>
          ))}
        </div>
        <div className="calc-tip">
          💡 For <strong>{amt} STK</strong>, <span style={{color:best.color}}>{best.name}</span> returns the most —
          approximately <strong style={{color:"var(--amber)"}}>{best.yearly.toFixed(2)} RWD/year</strong>.
        </div>
      </div>
    </div>
  );
}

// ─── APP ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [wallet, setWallet]   = useState(null);
  const [signer, setSigner]   = useState(null);
  const [wrongNet, setWrongNet] = useState(false);

  const [tvl,    setTvl]    = useState("0.00");
  const [stkBal, setStkBal] = useState("0.00");
  const [rwdBal, setRwdBal] = useState("0.00");
  const [pd,     setPd]     = useState([null,null,null]);
  const [syncTs, setSyncTs] = useState(Date.now());

  const [amt,     setAmt]     = useState(["","",""]);
  const [loading, setLoading] = useState({});
  const [toast,   setToast]   = useState(null);
  const [txs,     setTxs]     = useState([]);
  const [showTx,  setShowTx]  = useState(false);
  const [showCalc,setShowCalc]= useState(false);
  const [ddOpen,  setDdOpen]  = useState(false);
  const [tick,    setTick]    = useState(0);
  const [activeTab, setActiveTab] = useState("pools");

  const poolsRef     = useRef(null);
  const analyticsRef = useRef(null);
  const lastReady    = useRef(false);

  useEffect(() => { const t = setInterval(() => setTick(x=>x+1), 5000); return () => clearInterval(t); }, []);
  useEffect(() => { const h = () => setDdOpen(false); document.addEventListener("click", h); return () => document.removeEventListener("click", h); }, []);
  useEffect(() => {
    const onScroll = () => {
      const aTop = analyticsRef.current?.getBoundingClientRect().top ?? Infinity;
      const pTop = poolsRef.current?.getBoundingClientRect().top ?? Infinity;
      if (wallet) setActiveTab(Math.abs(aTop) < Math.abs(pTop) ? "analytics" : "pools");
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [wallet]);

  const showToast = (msg, type="ok") => { setToast({msg, type}); setTimeout(() => setToast(null), 4500); };
  const addTx = (type, pool, amount) => setTxs(h => [{ type, pool, amount, time: Math.floor(Date.now()/1000) }, ...h.slice(0,14)]);

  const scrollTo = section => {
    if (section==="pools")     poolsRef.current?.scrollIntoView({ behavior:"smooth", block:"start" });
    if (section==="analytics") analyticsRef.current?.scrollIntoView({ behavior:"smooth", block:"start" });
    setActiveTab(section);
  };

  const connect = async () => {
    if (!window.ethereum) { showToast("MetaMask not found", "err"); return; }
    try {
      const prov = new ethers.BrowserProvider(window.ethereum);
      await prov.send("eth_requestAccounts", []);
      const net  = await prov.getNetwork(); setWrongNet(net.chainId !== 31337n);
      const sign = await prov.getSigner(); setWallet(await sign.getAddress()); setSigner(sign);
      showToast("Wallet connected", "info");
    } catch(e) { showToast(getErr(e,"Connection failed"), "err"); }
  };

  const disconnect = e => {
    e.stopPropagation();
    setWallet(null); setSigner(null);
    setTvl("0.00"); setStkBal("0.00"); setRwdBal("0.00");
    setPd([null,null,null]); setTxs([]); setDdOpen(false);
    showToast("Wallet disconnected");
  };

  const switchNet = async () => {
    try { await window.ethereum.request({ method:"wallet_switchEthereumChain", params:[{ chainId: HARDHAT_CHAIN_ID }] }); setWrongNet(false); }
    catch { showToast("Switch to Hardhat Local (Chain 31337)", "err"); }
  };

  const load = useCallback(async () => {
    if (!signer || !wallet) return;
    try {
      const farm = new ethers.Contract(CONTRACTS.yieldFarm,  FARM_ABI,   signer);
      const stk  = new ethers.Contract(CONTRACTS.stakeToken, STAKE_ABI,  signer);
      const rwd  = new ethers.Contract(CONTRACTS.rewardToken,REWARD_ABI, signer);
      const [tvlR, sb, rb] = await Promise.all([farm.totalValueLocked(), stk.balanceOf(wallet), rwd.balanceOf(wallet)]);
      setTvl(fmt(tvlR)); setStkBal(fmt(sb)); setRwdBal(fmt(rb));
      const data = await Promise.all([0,1,2].map(async i => {
        const [pool, info, lock] = await Promise.all([farm.pools(i), farm.getStakeInfo(wallet,i), farm.remainingLockTime(wallet,i)]);
        return { pool, info, lock };
      }));
      setPd(data); setSyncTs(Date.now());
    } catch(e) { console.error(e); }
  }, [signer, wallet, tick]);
  useEffect(() => { load(); }, [load]);

  const doStake = async id => {
    const a = amt[id]; if (!a || isNaN(a) || +a <= 0) { showToast("Enter a valid amount","err"); return; }
    setLoading(l => ({...l,[`s${id}`]:true}));
    try {
      const farm = new ethers.Contract(CONTRACTS.yieldFarm, FARM_ABI, signer);
      const stk  = new ethers.Contract(CONTRACTS.stakeToken, STAKE_ABI, signer);
      const p    = ethers.parseEther(a);
      await (await stk.approve(CONTRACTS.yieldFarm, p)).wait();
      await (await farm.stake(id, p)).wait();
      showToast(`Staked ${a} STK → ${POOLS[id].name}`);
      addTx("Stake", POOLS[id].name, a);
      setAmt(x => { const n=[...x]; n[id]=""; return n; }); load();
    } catch(e) { showToast(getErr(e,"Stake failed"),"err"); }
    setLoading(l => ({...l,[`s${id}`]:false}));
  };

  const doUnstake = async id => {
    setLoading(l => ({...l,[`u${id}`]:true}));
    try {
      const farm   = new ethers.Contract(CONTRACTS.yieldFarm, FARM_ABI, signer);
      const staked = pd[id]?.info?.[0];
      await (await farm.unstake(id)).wait();
      showToast("Unstaked successfully"); addTx("Unstake", POOLS[id].name, staked ? fmt(staked) : "—"); load();
    } catch(e) { showToast(getErr(e,"Still locked"),"err"); }
    setLoading(l => ({...l,[`u${id}`]:false}));
  };

  const doClaim = async id => {
    setLoading(l => ({...l,[`c${id}`]:true}));
    try {
      const farm    = new ethers.Contract(CONTRACTS.yieldFarm, FARM_ABI, signer);
      const pending = pd[id]?.info?.[3];
      await (await farm.claimRewards(id)).wait();
      const claimed = pending ? fmt(pending,4) : "?";
      showToast(`Claimed ${claimed} RWD`); addTx("Claim", POOLS[id].name, claimed); load();
    } catch(e) { showToast(getErr(e,"Nothing to claim"),"err"); }
    setLoading(l => ({...l,[`c${id}`]:false}));
  };

  const doCompound = async id => {
    setLoading(l => ({...l,[`ac${id}`]:true}));
    try {
      const farm    = new ethers.Contract(CONTRACTS.yieldFarm, FARM_ABI, signer);
      const stk     = new ethers.Contract(CONTRACTS.stakeToken, STAKE_ABI, signer);
      const pending = pd[id]?.info?.[3];
      await (await farm.claimRewards(id)).wait();
      if (pending && pending > 0n) {
        await (await stk.approve(CONTRACTS.yieldFarm, pending)).wait();
        await (await farm.stake(id, pending)).wait();
        showToast(`Compounded ${fmt(pending,4)} RWD → STK`, "info");
      } else { showToast("No rewards to compound yet", "err"); }
      load();
    } catch(e) { showToast(getErr(e,"Auto-compound failed"),"err"); }
    setLoading(l => ({...l,[`ac${id}`]:false}));
  };

  const doEmergency = async id => {
    if (!window.confirm("Emergency withdraw forfeits all pending rewards. Proceed?")) return;
    setLoading(l => ({...l,[`ew${id}`]:true}));
    try {
      const farm = new ethers.Contract(CONTRACTS.yieldFarm, FARM_ABI, signer);
      await (await farm.emergencyWithdraw(id)).wait();
      showToast("Emergency withdrawal — rewards forfeited","err");
      addTx("Emergency", POOLS[id].name, "—"); load();
    } catch(e) { showToast(getErr(e,"Emergency withdraw failed"),"err"); }
    setLoading(l => ({...l,[`ew${id}`]:false}));
  };

  // ── Derived ──────────────────────────────────────────────────────────────────
  const totalStaked  = pd.reduce((a,d) => a + (d?.info?.[4] ? parseFloat(fmt(d.info[0])) : 0), 0);
  const totalPending = pd.reduce((a,d) => a + (d?.info?.[4] ? parseFloat(fmt(d.info[3],6)) : 0), 0);
  const activePools  = pd.filter(d => d?.info?.[4]).length;
  const rewardsReady = totalPending > 0;
  const activeNames  = POOLS.filter((_,i) => pd[i]?.info?.[4]).map(p => p.name);
  const globalRps    = pd.reduce((acc,d,i) => {
    if (!d?.info?.[4]) return acc;
    const st = parseFloat(ethers.formatEther(d.info[0]||0n));
    return acc + (st * (POOLS[i].apy/100)) / SECONDS_PER_YEAR;
  }, 0);

  const rec     = getRec(stkBal);
  const recPool = POOLS[rec.id];

  useEffect(() => {
    if (!wallet) return;
    if (rewardsReady && !lastReady.current) showToast("Rewards available — claim now", "warn");
    lastReady.current = rewardsReady;
  }, [rewardsReady, wallet]);

  const TX_COLOR = {
    Stake:     { bg:"rgba(34,197,94,0.07)",  bd:"rgba(34,197,94,0.2)",  cl:"var(--green)" },
    Unstake:   { bg:"rgba(168,85,247,0.07)", bd:"rgba(168,85,247,0.2)", cl:"var(--purple)" },
    Claim:     { bg:"rgba(245,158,11,0.07)", bd:"rgba(245,158,11,0.2)", cl:"var(--amber)" },
    Emergency: { bg:"rgba(239,68,68,0.07)",  bd:"rgba(239,68,68,0.2)",  cl:"var(--red)" },
  };

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="app-shell">

      {/* ── NAVBAR ──────────────────────────────────────────────────────────── */}
      <nav className="navbar">
        <div className="navbar-inner">
          <div className="nav-brand">
            <div className="nav-logo">⚡</div>
            <div>
              <div className="nav-name">YieldFarm</div>
              <div className="nav-tag">Yield Protocol</div>
            </div>
          </div>

          {wallet && (
            <div className="nav-tabs">
              <button className={`nav-tab${activeTab==="pools"?" active":""}`} onClick={() => scrollTo("pools")}>Pools</button>
              <button className={`nav-tab${activeTab==="analytics"?" active":""}`} onClick={() => scrollTo("analytics")}>Analytics</button>
            </div>
          )}

          <div className="nav-spacer" />

          <div className="nav-right">
            {wallet && (
              <div className="live-pill">
                <span className="pulse-dot" />Live
              </div>
            )}
            {wallet ? (
              <div className="wallet-chip-wrap" onClick={e => e.stopPropagation()}>
                <button className="wallet-chip" onClick={() => setDdOpen(o => !o)}>
                  <span className="chip-dot" />
                  {shortAddr(wallet)}
                  <span className="chip-caret">{ddOpen?"▲":"▼"}</span>
                </button>
                {ddOpen && (
                  <div className="wallet-dropdown">
                    <div className="dd-header">
                      <div className="dd-addr">{wallet}</div>
                      <div className="dd-bal">{stkBal} STK · {rwdBal} RWD</div>
                    </div>
                    <button className="dd-item" onClick={() => { navigator.clipboard.writeText(wallet); showToast("Address copied"); setDdOpen(false); }}>
                      📋 Copy Address
                    </button>
                    <button className="dd-item danger" onClick={disconnect}>⏏ Disconnect</button>
                  </div>
                )}
              </div>
            ) : (
              <button className="btn-connect" onClick={connect}>Connect Wallet</button>
            )}
          </div>
        </div>
      </nav>

      {/* ── NETWORK WARNING ─────────────────────────────────────────────────── */}
      {wrongNet && (
        <div className="net-banner">
          <span>⚠ Wrong network — requires Hardhat Local (Chain 31337)</span>
          <button className="btn-net-switch" onClick={switchNet}>Switch Network</button>
        </div>
      )}

      {/* ── PAGE ────────────────────────────────────────────────────────────── */}
      <div className="page-wrapper">

        {/* ── HERO ──────────────────────────────────────────────────────────── */}
        <section className="hero">
          <div className="hero-left">
            <div className="hero-eyebrow">⬡ Decentralized Yield Protocol</div>

            <h1 className="hero-title">
              Stake STK.<br />
              <span className="g">Earn On&#8209;Chain.</span>
            </h1>

            <p className="hero-sub">
              A permissionless yield optimization protocol with three risk-tiered strategies.
              Choose your lock period, earn RWD rewards transparently — no banks, no middlemen.
            </p>

            {/* Protocol metrics — always public, no wallet needed */}
            <div className="hero-metrics">
              <div className="hero-metric">
                <div className="hero-metric-val" style={{color:"var(--green)"}}>
                  <Ticker val={tvl} /><span style={{fontSize:14,color:"var(--txt-muted)",fontFamily:"var(--font)",fontWeight:500,marginLeft:4}}>STK</span>
                </div>
                <div className="hero-metric-lbl">Total Value Locked</div>
              </div>
              <div className="hero-metric-sep" />
              <div className="hero-metric">
                <div className="hero-metric-val" style={{color:"var(--amber)"}}>22%</div>
                <div className="hero-metric-lbl">Max APY</div>
              </div>
              <div className="hero-metric-sep" />
              <div className="hero-metric">
                <div className="hero-metric-val" style={{color:"var(--purple)"}}>3</div>
                <div className="hero-metric-lbl">Risk Tiers</div>
              </div>
              <div className="hero-metric-sep" />
              <div className="hero-metric">
                <div className="hero-metric-val" style={{color:"var(--brand-light)"}}>4.5%</div>
                <div className="hero-metric-lbl">Entry APY</div>
              </div>
            </div>
          </div>

          {/* APY showcase card — always visible */}
          <div className="hero-right">
            <div className="apy-card">
              <div className="apy-card-header">
                <div className="apy-card-title">Annual Percentage Yield</div>
              </div>
              <div className="apy-rows">
                {POOLS.map(p => (
                  <div key={p.id} className="apy-row">
                    <div className="apy-row-left">
                      <div className="apy-row-name" style={{color:p.color}}>{p.name}</div>
                      <div className="apy-row-lock">{p.lock}</div>
                    </div>
                    <div className="apy-row-val" style={{color:p.color}}>{p.apyStr}</div>
                  </div>
                ))}
              </div>
              <div className="apy-card-footer">
                {!wallet ? (
                  <button onClick={connect} style={{background:"none",border:"none",cursor:"pointer"}} className="apy-cta-link">
                    Connect wallet to start earning →
                  </button>
                ) : (
                  <button onClick={() => scrollTo("pools")} style={{background:"none",border:"none",cursor:"pointer"}} className="apy-cta-link">
                    View your positions →
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        <div className="section-divider" />

        {/* ── POST-WALLET CONTENT ───────────────────────────────────────────── */}
        {wallet && (
          <>
            {/* AI Advisor */}
            <div className="banner banner-advisor">
              <div className="banner-dot" style={{background:"var(--brand)",boxShadow:"0 0 8px var(--brand)"}} />
              <span className="bw" style={{color:"var(--brand-light)"}}>AI Advisor</span>
              <span className="banner-pool" style={{color:recPool.color}}>{recPool.full}</span>
              <span className="banner-reason">{rec.reason}</span>
              <span className="banner-yield">
                Est. yearly: <strong style={{color:"var(--amber)"}}>{(Math.max(parseFloat(stkBal)||0,0)*recPool.apy/100).toFixed(2)} RWD</strong>
              </span>
            </div>

            {/* Live earnings */}
            {activePools > 0 && (
              <div className="banner banner-earnings">
                <span className="banner-dot" style={{background:"var(--green)",boxShadow:"0 0 8px var(--green)"}} />
                <span className="banner-live-lbl">Live earnings rate</span>
                <span className="banner-rate mono">+{globalRps.toFixed(10)} RWD/sec</span>
                <span className="banner-sub">across {activePools} active pool{activePools>1?"s":""}</span>
              </div>
            )}

            {/* Stats bar */}
            <div className="stats-row">
              <div className="stat-tile">
                <div className="stat-lbl">Total Value Locked</div>
                <div className="stat-val" style={{color:"var(--green)"}}><Ticker val={tvl} /><span className="stat-unit">STK</span></div>
              </div>
              <div className="stat-tile">
                <div className="stat-lbl">Your STK Balance</div>
                <div className="stat-val" style={{color:"var(--purple)"}}><Ticker val={stkBal} /><span className="stat-unit">STK</span></div>
              </div>
              <div className="stat-tile">
                <div className="stat-lbl">Your RWD Balance</div>
                <div className="stat-val" style={{color:"var(--amber)"}}><Ticker val={rwdBal} /><span className="stat-unit">RWD</span></div>
              </div>
            </div>

            {/* Position strip */}
            {totalStaked > 0 && (
              <div className="position-strip">
                <div className="pos-accent" />
                <div className="pos-cell"><div className="pos-lbl">Total Staked</div><div className="pos-val" style={{color:"var(--green)"}}>{totalStaked.toFixed(2)} STK</div></div>
                <div className="pos-cell"><div className="pos-lbl">Pending Rewards</div><div className="pos-val" style={{color:"var(--amber)"}}>{totalPending.toFixed(6)} RWD</div></div>
                <div className="pos-cell"><div className="pos-lbl">Active Pools</div><div className="pos-val" style={{color:"var(--purple)"}}>{activePools} / 3</div></div>
                <div className="pos-cell"><div className="pos-lbl">Status</div><div className="pos-val" style={{color:rewardsReady?"var(--amber)":"var(--green)"}}>{rewardsReady?"Rewards Ready":"Earning Live"}</div></div>
              </div>
            )}
          </>
        )}

        {/* ── POOLS ─────────────────────────────────────────────────────────── */}
        {/* Always visible — Lido/Beefy/Aave pattern */}
        <div ref={poolsRef}>
          <div className="sec-head">
            <div>
              <div className="sec-label">Yield Strategies</div>
              <div className="sec-title">Staking Pools</div>
            </div>
            {wallet && (
              <div className="sec-actions">
                {txs.length > 0 && (
                  <button className={`sec-btn${showTx?" active":""}`} onClick={() => setShowTx(h=>!h)}>
                    {showTx?"Hide":"View"} History ({txs.length})
                  </button>
                )}
                <button className={`sec-btn${showCalc?" active":""}`} onClick={() => setShowCalc(h=>!h)}>
                  📈 Calculator
                </button>
              </div>
            )}
          </div>

          <div className="pools-grid">
            {POOLS.map(p => {
              const d       = pd[p.id];
              const info    = d?.info;
              const active  = info?.[4];
              const lockStr = fmtLock(d?.lock);
              const poolTvl = d ? parseFloat(fmt(d.pool[3])) : 0;
              const tvlPct  = Math.min((poolTvl/10000)*100, 100);
              const isRec   = recPool.id === p.id;

              return (
                <div key={p.id} className={`pool-card${active?" is-active":""}`}>
                  {/* Accent bar */}
                  <div className="pool-bar" style={{background:p.bar}} />

                  {/* Header */}
                  <div className="pool-head">
                    <div className="pool-head-top">
                      <div className="pool-badge" style={{color:p.color, borderColor:`${p.color}40`, background:p.dimBg}}>
                        {p.tag}
                      </div>
                      <div className="pool-lock-tag">{p.lock}</div>
                    </div>

                    <div className="pool-strat">{p.full}</div>
                    <div className="pool-apy"  style={{color:p.color}}>{p.apyStr}</div>
                    <div className="pool-apy-sub">Annual Percentage Yield</div>
                    <div className="pool-desc">{p.desc}</div>

                    {isRec && wallet && (
                      <div className="ai-badge">✦ AI Recommended · Best for your balance</div>
                    )}

                    {/* TVL bar */}
                    <div className="tvl-section">
                      <div className="tvl-bar-wrap">
                        <div className="tvl-bar-fill" style={{width:`${tvlPct}%`, background:p.bar}} />
                      </div>
                      <div className="tvl-row">
                        <span className="tvl-label">Pool TVL</span>
                        <span className="tvl-val mono">{poolTvl.toFixed(2)} STK</span>
                      </div>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="pool-body">

                    {/* Active + connected: show live data */}
                    {wallet && active && (
                      <>
                        <div className="live-earn-row">
                          <span className="le-dot" style={{background:p.color}} />
                          <span className="le-lbl">Earning live</span>
                          <span className="le-val" style={{color:p.color}}>
                            +{((parseFloat(ethers.formatEther(info[0]||0n))*p.apy/100)/SECONDS_PER_YEAR).toFixed(8)} RWD/sec
                          </span>
                        </div>
                        <div className="data-grid">
                          <div className="data-cell">
                            <div className="dc-label">Staked</div>
                            <div className="dc-val">{fmt(info[0])}<span className="dc-unit">STK</span></div>
                          </div>
                          <div className="data-cell">
                            <div className="dc-label">Rewards</div>
                            <div className="dc-val">
                              <LivePending basePending={fmt(info[3],6)} stakedWei={info[0]} apy={p.apy} anchorTs={syncTs} />
                              <span className="dc-unit">RWD</span>
                            </div>
                          </div>
                        </div>
                        {lockStr && (
                          <div className="lock-row">🔒 Locked · {lockStr} remaining</div>
                        )}
                      </>
                    )}

                    {/* 3 action states */}
                    {!wallet ? (
                      /* Pre-wallet: CTA */
                      <button className="btn-card-connect" onClick={connect}>
                        🔗 Connect Wallet to Stake
                      </button>
                    ) : !active ? (
                      /* Connected, not staked */
                      <>
                        <input
                          className="pool-input"
                          type="number"
                          placeholder="0.00 STK"
                          value={amt[p.id]}
                          onChange={e => setAmt(a => { const n=[...a]; n[p.id]=e.target.value; return n; })}
                        />
                        <button
                          className="btn-stake"
                          style={{background:p.btn}}
                          onClick={() => doStake(p.id)}
                          disabled={loading[`s${p.id}`]}
                        >
                          {loading[`s${p.id}`] ? <><span className="spin">↻</span>Confirming…</> : `Stake in ${p.name} Pool`}
                        </button>
                      </>
                    ) : (
                      /* Connected, staked */
                      <>
                        <div className="action-pair">
                          <button className={`act-btn act-claim${rewardsReady?" ready":""}`} onClick={() => doClaim(p.id)} disabled={loading[`c${p.id}`]}>
                            {loading[`c${p.id}`] ? <><span className="spin">↻</span>Claiming…</> : "⚡ Claim RWD"}
                          </button>
                          <button className="act-btn act-unstake" onClick={() => doUnstake(p.id)} disabled={loading[`u${p.id}`]}>
                            {loading[`u${p.id}`] ? <><span className="spin">↻</span>Unstaking…</> : "↑ Unstake"}
                          </button>
                        </div>
                        <div className="action-row">
                          <button className="act-btn act-compound" onClick={() => doCompound(p.id)} disabled={loading[`ac${p.id}`]}>
                            {loading[`ac${p.id}`] ? <><span className="spin">↻</span>…</> : "🔄 Auto-Compound"}
                          </button>
                          <button className="act-btn act-emergency" onClick={() => doEmergency(p.id)} disabled={loading[`ew${p.id}`]}>
                            {loading[`ew${p.id}`] ? <><span className="spin">↻</span>…</> : "⚠ Emergency Exit"}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── TX HISTORY ────────────────────────────────────────────────────── */}
        {wallet && showTx && (
          <>
            <div className="sec-head">
              <div><div className="sec-label">Recent Activity</div><div className="sec-title">Transaction History</div></div>
            </div>
            <div className="tx-wrap">
              {txs.length === 0
                ? <div className="tx-empty">No transactions this session</div>
                : txs.map((tx,i) => {
                    const c = TX_COLOR[tx.type] || TX_COLOR.Unstake;
                    return (
                      <div key={i} className="tx-row">
                        <div className="tx-left">
                          <span className="tx-badge" style={{background:c.bg,borderColor:c.bd,color:c.cl}}>{tx.type}</span>
                          <span className="tx-pool">{tx.pool} Pool</span>
                          <span className="tx-amt">{tx.amount} {tx.type==="Claim"?"RWD":"STK"}</span>
                        </div>
                        <span className="tx-time">{timeAgo(tx.time)}</span>
                      </div>
                    );
                  })}
            </div>
          </>
        )}

        {/* ── CALCULATOR ────────────────────────────────────────────────────── */}
        {wallet && showCalc && <YieldCalc recId={recPool.id} />}

        {/* ── ANALYTICS ─────────────────────────────────────────────────────── */}
        {wallet && (
          <div ref={analyticsRef}>
            <div className="sec-head">
              <div><div className="sec-label">Performance</div><div className="sec-title">Analytics &amp; Positions</div></div>
            </div>
            <div className="analytics-wrap">
              <div className="analytics-top">
                <div className="analytics-title">Strategy Overview</div>
                <div className="analytics-sub">Your live positions, pending rewards, and pool comparison — synced in real time from the blockchain.</div>
              </div>
              <div className="kpi-row">
                <div className="kpi-card kpi-card-a">
                  <div className="kpi-lbl">Best APY Available</div>
                  <div className="kpi-val" style={{color:"var(--amber)"}}>22%</div>
                  <div className="kpi-hint">Aggressive · High Risk · 90-Day Lock</div>
                </div>
                <div className="kpi-card kpi-card-g">
                  <div className="kpi-lbl">Active Earning</div>
                  <div className="kpi-val" style={{color:"var(--green)"}}>{activePools===0?"Not earning":activeNames.join(", ")}</div>
                  <div className="kpi-hint">{activePools>0?`+${globalRps.toFixed(8)} RWD/sec`:"Open a pool to start accruing."}</div>
                </div>
                <div className="kpi-card kpi-card-p">
                  <div className="kpi-lbl">Pending Rewards</div>
                  <div className="kpi-val" style={{color:"var(--purple)"}}>{totalPending.toFixed(6)} RWD</div>
                  <div className="kpi-hint">{rewardsReady?"Claimable now via pool actions.":"Accruing from active stakes."}</div>
                </div>
              </div>
              <div className="analytics-body">
                <div>
                  <div className="sec-label" style={{marginBottom:12}}>Pool Comparison</div>
                  <div className="compare-wrap">
                    <div className="compare-hd">
                      <span>Strategy</span><span>APY</span><span>Risk</span><span>Lock</span>
                    </div>
                    {POOLS.map(p => {
                      const isTop = p.id === 2;
                      const isRec = p.id === recPool.id;
                      return (
                        <div key={p.id} className={`compare-row${isTop?" top":isRec?" rec":""}`}>
                          <div>
                            <div className="cr-name" style={{color:p.color}}>
                              {p.name}
                              {isRec && <span className="tag tag-ai" style={{marginLeft:8}}>AI Pick</span>}
                              {isTop && <span className="tag tag-top" style={{marginLeft:8}}>Top APY</span>}
                            </div>
                            <div className="cr-sub">{p.full}</div>
                          </div>
                          <div className="cr-apy" style={{color:p.color}}>{p.apyStr}</div>
                          <div className="cr-risk" style={{color:p.color}}>{p.risk}</div>
                          <div className="cr-lock">{p.lock}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <div className="sec-label" style={{marginBottom:12}}>Your Insights</div>
                  <div className="insights-wrap">
                    <div className="ins-row"><div className="ins-lbl">Total Staked</div><div className="ins-val">{totalStaked.toFixed(2)} STK</div></div>
                    <div className="ins-row"><div className="ins-lbl">Active Pool(s)</div><div className="ins-val">{activeNames.length?activeNames.join(" · "):"None"}</div></div>
                    <div className="ins-row"><div className="ins-lbl">Last Sync</div><div className="ins-val ins-sm">{timeAgo(Math.floor(syncTs/1000))}</div></div>
                    <div className="ins-row"><div className="ins-lbl">Session Earnings</div><div className="ins-val ins-sm">{activePools>0?`+${globalRps.toFixed(8)} RWD/sec`:"No active stakes"}</div></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── WHY ───────────────────────────────────────────────────────────── */}
        <div className="why-section">
          <div className="why-top">
            <div>
              <div className="sec-label" style={{color:"var(--purple)",marginBottom:8}}>Why It Matters</div>
              <div className="why-title">Full Control. Full Transparency.</div>
              <div className="why-sub">Traditional finance locks your money in opaque systems with middlemen taking fees. YieldFarm puts you in control — your funds, your rules, verified on-chain.</div>
            </div>
            <div className="why-cmp">
              Comparable to:<br />
              <span style={{color:"var(--green)"}}>Yearn Finance</span> · <span style={{color:"var(--purple)"}}>Beefy Finance</span><br />
              <span style={{color:"var(--amber)"}}>Convex</span> · <span style={{color:"var(--brand-light)"}}>Lido</span>
            </div>
          </div>
          <div className="why-grid">
            {[
              { ico:"🏛️", title:"No Intermediaries", desc:"Smart contracts enforce every rule. Funds only move when on-chain conditions are met — no bank, no broker, no custodian." },
              { ico:"🔍", title:"Full Transparency",  desc:"Every transaction is public and verifiable. Anyone can audit the contract, check TVL, and verify rewards are paid correctly." },
              { ico:"🌐", title:"Permissionless",     desc:"No account, no KYC, no credit check. Anyone with a wallet can participate — global access to yield, 24/7." },
            ].map(w => (
              <div key={w.title} className="why-card">
                <span className="why-ico">{w.ico}</span>
                <div className="why-card-title">{w.title}</div>
                <div className="why-card-desc">{w.desc}</div>
              </div>
            ))}
          </div>
        </div>

        {/* ── HOW IT WORKS ──────────────────────────────────────────────────── */}
        <div className="sec-head">
          <div><div className="sec-label">Protocol Mechanics</div><div className="sec-title">How It Works</div></div>
        </div>
        <div className="how-grid">
          {[
            { n:"01", color:"var(--green)",       title:"Choose Strategy",  desc:"Three risk tiers from 4.5% to 22% APY. Flexible for daily liquidity. Balanced for mid-term. Aggressive for max returns." },
            { n:"02", color:"var(--purple)",      title:"Deposit & Lock",   desc:"Stake STK on-chain. Lock enforcement is automatic — the contract enforces rules with zero human intervention." },
            { n:"03", color:"var(--amber)",       title:"Earn Per-Block",   desc:"Rewards accrue every Ethereum block. Watch your RWD balance grow in real time on the dashboard above." },
            { n:"04", color:"var(--brand-light)", title:"Compound or Exit", desc:"Claim anytime, auto-compound for maximum returns, or emergency exit if needed. Unstake the moment lock expires." },
          ].map(s => (
            <div key={s.n} className="how-card">
              <div className="how-num" style={{color:s.color}}>— {s.n}</div>
              <div className="how-title">{s.title}</div>
              <div className="how-desc">{s.desc}</div>
            </div>
          ))}
        </div>

        {/* ── FOOTER ────────────────────────────────────────────────────────── */}
        <footer className="footer">
          <span>YieldFarm Protocol v1.0</span>
          <span className="footer-sep" />
          <span>Solidity 0.8.20</span>
          <span className="footer-sep" />
          <span>Hardhat Local</span>
          <span className="footer-sep" />
          <span>Ethereum EVM</span>
          <span className="footer-sep" />
          <span>SPPU 2024–25</span>
        </footer>

      </div>{/* end page-wrapper */}

      {/* ── TOAST ───────────────────────────────────────────────────────────── */}
      {toast && (
        <div className={`toast toast-${toast.type}`}>
          <div className="toast-icon">
            {toast.type==="err"?"⚠":toast.type==="warn"?"★":toast.type==="info"?"ℹ":"✓"}
          </div>
          {toast.msg}
        </div>
      )}
    </div>
  );
}