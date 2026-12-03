import { formatEther } from "ethers";
import { useState } from "react";
import { Link } from "react-router";
import { StatusBadge } from "../components/StatusBadge";
import { useTasks } from "../hooks/queries";

const FILTERS: { label: string; value?: "open" | "paid" | "cancelled" }[] = [
  { label: "All" },
  { label: "Open", value: "open" },
  { label: "Paid", value: "paid" },
  { label: "Cancelled", value: "cancelled" },
];

const short = (addr: string) => `${addr.slice(0, 6)}…${addr.slice(-4)}`;

export function TasksPage() {
  const [status, setStatus] = useState<"open" | "paid" | "cancelled" | undefined>(undefined);
  const { data, isLoading, error } = useTasks(status);

  return (
    <>
      <div className="row" style={{ marginBottom: 16 }}>
        <h1 style={{ margin: 0 }}>Task Bounties</h1>
        <div className="filters">
          {FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              className={`chip${status === f.value ? " active" : ""}`}
              onClick={() => setStatus(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading && <p className="muted">Loading bounties…</p>}
      {error && <p className="error">{error.message}</p>}
      {data && data.items.length === 0 && (
        <div className="card">
          <p className="muted">No tasks found. Be the first to post a bounty!</p>
          <Link className="button" to="/post">
            Post a Task
          </Link>
        </div>
      )}

      <div className="cards">
        {data?.items.map((t) => (
          <Link key={t.id} to={`/tasks/${t.id}`} className="card election-card">
            <div className="row" style={{ marginBottom: 8 }}>
              <StatusBadge status={t.status} />
              <strong>{formatEther(BigInt(t.rewardWei))} ETH</strong>
            </div>
            <h3>{t.title}</h3>
            <p className="muted" style={{ margin: "8px 0" }}>
              {t.description.length > 100 ? `${t.description.slice(0, 100)}…` : t.description}
            </p>
            <div className="row muted" style={{ fontSize: 13 }}>
              <span>Poster: {short(t.poster)}</span>
              <span>
                {t.submissionCount} submission{t.submissionCount === 1 ? "" : "s"}
              </span>
            </div>
            <div className="row muted" style={{ fontSize: 12, marginTop: 6 }}>
              <span>Deadline: {new Date(t.deadline).toLocaleString()}</span>
              <span>{t.confirmed ? "✔ final" : "⏳ pending"}</span>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}

