import { network } from "hardhat";

const CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

async function main() {
  const { ethers, networkHelpers } = await network.connect();
  const [poster, hunter1, hunter2] = await ethers.getSigners();
  const bounties = await ethers.getContractAt("TaskBounties", CONTRACT_ADDRESS);
  const now = await networkHelpers.time.latest();

  // Task 1: Posted, submitted, and paid
  await (
    await bounties
      .connect(poster)
      .postTask(
        "Build a Responsive Portfolio Website",
        "Create a clean, mobile-friendly React portfolio with dark mode and project showcase.",
        now + 48 * 3600,
        { value: ethers.parseEther("0.25") },
      )
  ).wait();
  await (await bounties.connect(hunter1).submitWork(1, "https://github.com/wajeeha-md/portfolio-demo")).wait();
  await (await bounties.connect(poster).approveSubmission(1, 1)).wait();

  // Task 2: Open with 2 submissions (ready to approve in demo)
  await (
    await bounties
      .connect(poster)
      .postTask(
        "Write Unit Tests for ERC-20 Token",
        "Add Hardhat Mocha tests covering minting, transfers, approvals, and revert cases.",
        now + 72 * 3600,
        { value: ethers.parseEther("0.15") },
      )
  ).wait();
  await (await bounties.connect(hunter1).submitWork(2, "https://github.com/example/erc20-tests-pr")).wait();
  await (await bounties.connect(hunter2).submitWork(2, "https://github.com/example/token-suite")).wait();

  // Task 3: Open with 0 submissions (ready to submit work in demo)
  await (
    await bounties
      .connect(poster)
      .postTask(
        "Design Smart Contract Architecture Diagram",
        "Provide a clear Mermaid or Figma diagram showing contract, indexer, and frontend flow.",
        now + 24 * 3600,
        { value: ethers.parseEther("0.10") },
      )
  ).wait();

  console.log("Seeded 3 demo tasks (1 PAID, 2 OPEN) and 3 submissions.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
