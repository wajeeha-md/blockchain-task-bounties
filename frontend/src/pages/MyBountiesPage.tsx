import { formatEther } from "ethers";
import { Link } from "react-router";
import { StatusBadge } from "../components/StatusBadge";
import { useHunterSubmissions, useTasks } from "../hooks/queries";
import { useWallet } from "../wallet/WalletProvider";

export function MyBountiesPage() {
  const { account } = useWallet();
  const { data: posted, isLoading: loadingPosted } = useTasks(undefined, account);
  const { data: subs, isLoading: loadingSubs } = useHunterSubmissions(account);

  if (!account) return <p className="muted">Connect your wallet to see your posted bounties and submissions.</p>;

  return (
    <>
      <h1>My Bounties</h1>

      <div className="card">
        <h2>Tasks I Posted</h2>
        {loadingPosted && <p className="muted">Loading…</p>}
        {posted && posted.items.length === 0 && <p className="muted">You haven&apos;t posted any tasks yet.</p>}
        {posted && posted.items.length > 0 && (
          <ul className="list">
            {posted.items.map((t) => (
              <li key={t.id} className="row" style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
                <Link to={`/tasks/${t.id}`}>{t.title}</Link>
                <span>
                  <StatusBadge status={t.status} /> · {formatEther(BigInt(t.rewardWei))} ETH · {t.submissionCount} submission
                  {t.submissionCount === 1 ? "" : "s"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <h2>My Work Submissions</h2>
        {loadingSubs && <p className="muted">Loading…</p>}
        {subs && subs.length === 0 && <p className="muted">You haven&apos;t submitted work to any tasks yet.</p>}
        {subs && subs.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Task</th>
                <th>Reward</th>
                <th>Work Link</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {subs.map((s) => (
                <tr key={s.id}>
                  <td>
                    <Link to={`/tasks/${s.taskId}`}>{s.taskTitle}</Link>
                  </td>
                  <td>{formatEther(BigInt(s.taskRewardWei))} ETH</td>
                  <td>
                    <a href={s.workUrl} target="_blank" rel="noreferrer">
                      Link
                    </a>
                  </td>
                  <td>{s.approved ? <span className="ok">✔ Paid</span> : s.confirmed ? s.taskStatus.toLowerCase() : "⏳ pending"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

