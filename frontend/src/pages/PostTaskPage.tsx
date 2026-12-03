import { parseEther } from "ethers";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { TxStatus } from "../components/TxStatus";
import { useTransaction } from "../hooks/useTransaction";
import { appContract } from "../lib/contract";
import { useWallet } from "../wallet/WalletProvider";

export function PostTaskPage() {
  const { account, chainOk, getSigner } = useWallet();
  const tx = useTransaction();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [rewardEth, setRewardEth] = useState("0.01");
  const [hours, setHours] = useState("24");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const deadlineSec = Math.floor(Date.now() / 1000) + Math.max(1, Number(hours)) * 3600;
    void tx.run(async () => {
      const c = appContract(await getSigner());
      return c.getFunction("postTask")(title.trim(), description.trim(), deadlineSec, {
        value: parseEther(rewardEth),
      });
    });
  };

  return (
    <div className="card narrow">
      <h1>Post a Task Bounty</h1>
      <p className="muted">Lock an ETH reward in the smart contract. You can approve a submission to pay out, or cancel and refund after the deadline.</p>
      {!account && <p className="error">Connect your MetaMask wallet to post a task.</p>}
      <form onSubmit={submit}>
        <label>
          Title
          <input required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Build a unit test suite" />
        </label>
        <label>
          Description
          <textarea
            required
            maxLength={1000}
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the deliverable and acceptance criteria..."
          />
        </label>
        <label>
          Reward (ETH)
          <input required type="number" step="0.0001" min="0.0001" value={rewardEth} onChange={(e) => setRewardEth(e.target.value)} />
        </label>
        <label>
          Deadline (hours from now)
          <input required type="number" min="1" max="720" value={hours} onChange={(e) => setHours(e.target.value)} />
        </label>
        <button type="submit" disabled={!account || !chainOk || tx.state.kind === "wallet" || tx.state.kind === "pending"}>
          Post Bounty
        </button>
      </form>
      <TxStatus state={tx.state} />
      {tx.state.kind === "confirmed" && (
        <p style={{ marginTop: 10 }}>
          <Link to="/">View all bounties →</Link>
        </p>
      )}
    </div>
  );
}

