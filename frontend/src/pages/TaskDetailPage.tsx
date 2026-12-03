import { formatEther } from "ethers";
import { useState, type FormEvent } from "react";
import { useParams } from "react-router";
import { StatusBadge } from "../components/StatusBadge";
import { TxStatus } from "../components/TxStatus";
import { useTask } from "../hooks/queries";
import { useTransaction } from "../hooks/useTransaction";
import { appContract } from "../lib/contract";
import { useWallet } from "../wallet/WalletProvider";

const short = (addr: string) => `${addr.slice(0, 6)}…${addr.slice(-4)}`;

export function TaskDetailPage() {
  const { id } = useParams();
  const taskId = Number(id);
  const { data: task, isLoading, error } = useTask(taskId);
  const { account, chainOk, getSigner } = useWallet();
  const submitTx = useTransaction();
  const actionTx = useTransaction();
  const [workUrl, setWorkUrl] = useState("");

  if (isLoading) return <p className="muted">Loading task…</p>;
  if (error) return <p className="error">{error.message}</p>;
  if (!task) return <p className="error">Task not found.</p>;

  const isPoster = !!account && account.toLowerCase() === task.poster;
  const deadlinePassed = Date.now() > new Date(task.deadline).getTime();
  const alreadySubmitted = !!account && task.submissions.some((s) => s.hunter === account.toLowerCase());
  const canSubmit = !!account && chainOk && task.status === "OPEN" && !isPoster && !deadlinePassed && !alreadySubmitted;

  const submitWork = (e: FormEvent) => {
    e.preventDefault();
    void submitTx.run(async () => {
      const c = appContract(await getSigner());
      return c.getFunction("submitWork")(task.id, workUrl.trim());
    });
  };

  const approve = (submissionId: number) =>
    void actionTx.run(async () => {
      const c = appContract(await getSigner());
      return c.getFunction("approveSubmission")(task.id, submissionId);
    });

  const cancelAndRefund = () =>
    void actionTx.run(async () => {
      const c = appContract(await getSigner());
      return c.getFunction("cancelAndRefund")(task.id);
    });

  return (
    <>
      <div className="card">
        <div className="row" style={{ marginBottom: 10 }}>
          <StatusBadge status={task.status} />
          <strong>{formatEther(BigInt(task.rewardWei))} ETH</strong>
        </div>
        <h1>{task.title}</h1>
        <p>{task.description}</p>
        <div className="row muted" style={{ fontSize: 13 }}>
          <span>Poster: {task.poster}</span>
          <span>Deadline: {new Date(task.deadline).toLocaleString()}</span>
          <span>{task.confirmed ? "✔ confirmed on-chain" : "⏳ pending confirmation"}</span>
        </div>
        {task.winner && (
          <p className="ok" style={{ marginTop: 10 }}>
            Winner paid: {task.winner}
          </p>
        )}

        {isPoster && task.status === "OPEN" && deadlinePassed && (
          <div style={{ marginTop: 14 }}>
            <button type="button" className="warn" disabled={!chainOk || actionTx.state.kind === "wallet" || actionTx.state.kind === "pending"} onClick={cancelAndRefund}>
              Cancel &amp; Refund ETH
            </button>
          </div>
        )}
        <TxStatus state={actionTx.state} />
      </div>

      {task.status === "OPEN" && !isPoster && (
        <div className="card">
          <h2>Submit Work</h2>
          {!account && <p className="muted">Connect your MetaMask wallet on Sepolia to submit work.</p>}
          {account && deadlinePassed && <p className="error">The deadline for this task has passed.</p>}
          {account && alreadySubmitted && <p className="ok">You have already submitted work for this task.</p>}
          <form onSubmit={submitWork}>
            <label>
              Proof of work URL (GitHub PR, demo link, etc.)
              <input
                required
                maxLength={300}
                value={workUrl}
                onChange={(e) => setWorkUrl(e.target.value)}
                placeholder="https://github.com/..."
                disabled={!canSubmit}
              />
            </label>
            <button type="submit" disabled={!canSubmit || !workUrl.trim() || submitTx.state.kind === "wallet" || submitTx.state.kind === "pending"}>
              Submit Work
            </button>
          </form>
          <TxStatus state={submitTx.state} />
        </div>
      )}

      <div className="card">
        <h2>Submissions ({task.submissions.length})</h2>
        {task.submissions.length === 0 ? (
          <p className="muted">No submissions yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Hunter</th>
                <th>Work Link</th>
                <th>Submitted</th>
                <th>Status</th>
                {isPoster && task.status === "OPEN" && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {task.submissions.map((s) => (
                <tr key={s.id}>
                  <td>{short(s.hunter)}</td>
                  <td>
                    <a href={s.workUrl} target="_blank" rel="noreferrer">
                      {s.workUrl.length > 45 ? `${s.workUrl.slice(0, 45)}…` : s.workUrl}
                    </a>
                  </td>
                  <td>{new Date(s.submittedAt).toLocaleString()}</td>
                  <td>{s.approved ? <span className="ok">✔ Approved</span> : s.confirmed ? "✔ final" : "⏳ pending"}</td>
                  {isPoster && task.status === "OPEN" && (
                    <td>
                      <button
                        type="button"
                        disabled={!chainOk || actionTx.state.kind === "wallet" || actionTx.state.kind === "pending"}
                        onClick={() => approve(s.id)}
                      >
                        Approve &amp; Pay
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

