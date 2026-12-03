import { NavLink, Outlet } from "react-router";
import { formatEther } from "ethers";
import { useStats } from "../hooks/queries";
import { useWallet } from "../wallet/WalletProvider";
import { ConnectButton } from "./ConnectButton";

export function Layout() {
  const { account, error } = useWallet();
  const { data: stats } = useStats();
  return (
    <div className="app">
      <header>
        <NavLink to="/" className="brand">
          ✅ Task Bounties
        </NavLink>
        <nav>
          <NavLink to="/" end>
            Bounties
          </NavLink>
          <NavLink to="/post">Post Task</NavLink>
          {account && <NavLink to="/me">My Bounties</NavLink>}
        </nav>
        <ConnectButton />
      </header>
      {error && <p className="error banner">{error}</p>}
      <main>
        <Outlet />
      </main>
      <footer className="muted">
        {stats
          ? `${stats.tasks} tasks (${stats.openTasks} open, ${stats.paidTasks} paid) · ${stats.submissions} submissions · ${formatEther(BigInt(stats.totalPaidWei))} ETH paid · indexed to block ${stats.sync.lastConfirmedBlock}${stats.sync.lagBlocks !== null ? ` (${stats.sync.lagBlocks} behind head)` : ""}`
          : "connecting to backend…"}
      </footer>
    </div>
  );
}
