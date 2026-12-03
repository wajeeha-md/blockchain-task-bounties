import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create();

describe("TaskBounties", function () {
  const REWARD = ethers.parseEther("0.1");

  async function deployFixture() {
    const [poster, hunter1, hunter2] = await ethers.getSigners();
    const bounties = await ethers.deployContract("TaskBounties");
    const now = await networkHelpers.time.latest();
    const deadline = now + 3600;
    await bounties.connect(poster).postTask("Build Landing Page", "Create a responsive landing page", deadline, { value: REWARD });
    return { bounties, poster, hunter1, hunter2, now, deadline };
  }

  it("posts a task and emits TaskPosted", async function () {
    const { bounties, poster } = await networkHelpers.loadFixture(deployFixture);
    const now = await networkHelpers.time.latest();
    const deadline = now + 7200;

    await expect(bounties.connect(poster).postTask("Write Docs", "Document the API", deadline, { value: REWARD }))
      .to.emit(bounties, "TaskPosted")
      .withArgs(2n, poster.address, "Write Docs", "Document the API", REWARD, BigInt(deadline));

    const task = await bounties.tasks(2);
    expect(task.poster).to.equal(poster.address);
    expect(task.rewardWei).to.equal(REWARD);
    expect(task.status).to.equal(0n); // Open
  });

  it("rejects posting a task with zero reward", async function () {
    const { bounties, poster, deadline } = await networkHelpers.loadFixture(deployFixture);
    await expect(bounties.connect(poster).postTask("Free Task", "No ETH", deadline, { value: 0 }))
      .to.be.revertedWithCustomError(bounties, "ZeroReward");
  });

  it("rejects posting a task with invalid title or past deadline", async function () {
    const { bounties, poster, now } = await networkHelpers.loadFixture(deployFixture);
    await expect(bounties.connect(poster).postTask("", "Desc", now + 100, { value: REWARD }))
      .to.be.revertedWithCustomError(bounties, "InvalidTitle");
    await expect(bounties.connect(poster).postTask("Title", "Desc", now, { value: REWARD }))
      .to.be.revertedWithCustomError(bounties, "InvalidDeadline");
  });

  it("allows hunters to submit work and emits WorkSubmitted", async function () {
    const { bounties, hunter1 } = await networkHelpers.loadFixture(deployFixture);
    await expect(bounties.connect(hunter1).submitWork(1, "https://github.com/example/pr/1"))
      .to.emit(bounties, "WorkSubmitted")
      .withArgs(1n, 1n, hunter1.address, "https://github.com/example/pr/1");

    const sub = await bounties.submissions(1);
    expect(sub.taskId).to.equal(1n);
    expect(sub.hunter).to.equal(hunter1.address);
    expect(sub.approved).to.equal(false);
  });

  it("prevents poster from submitting and prevents duplicate submissions", async function () {
    const { bounties, poster, hunter1 } = await networkHelpers.loadFixture(deployFixture);
    await expect(bounties.connect(poster).submitWork(1, "https://example.com"))
      .to.be.revertedWithCustomError(bounties, "PosterCannotSubmit");

    await bounties.connect(hunter1).submitWork(1, "https://example.com/1");
    await expect(bounties.connect(hunter1).submitWork(1, "https://example.com/2"))
      .to.be.revertedWithCustomError(bounties, "AlreadySubmitted");
  });

  it("rejects submissions after the deadline", async function () {
    const { bounties, hunter1 } = await networkHelpers.loadFixture(deployFixture);
    await networkHelpers.time.increase(3601);
    await expect(bounties.connect(hunter1).submitWork(1, "https://example.com"))
      .to.be.revertedWithCustomError(bounties, "DeadlinePassed");
  });

  it("allows poster to approve a submission and pays out ETH", async function () {
    const { bounties, poster, hunter1 } = await networkHelpers.loadFixture(deployFixture);
    await bounties.connect(hunter1).submitWork(1, "https://github.com/example/pr/1");

    const tx = await bounties.connect(poster).approveSubmission(1, 1);
    await expect(tx)
      .to.emit(bounties, "BountyApproved")
      .withArgs(1n, 1n, hunter1.address, REWARD);
    await expect(tx).to.changeEtherBalance(ethers, hunter1, REWARD);

    const task = await bounties.tasks(1);
    expect(task.status).to.equal(1n); // Paid
    expect(task.winner).to.equal(hunter1.address);
  });

  it("rejects approval from non-poster or on already paid task", async function () {
    const { bounties, poster, hunter1, hunter2 } = await networkHelpers.loadFixture(deployFixture);
    await bounties.connect(hunter1).submitWork(1, "https://example.com");

    await expect(bounties.connect(hunter2).approveSubmission(1, 1))
      .to.be.revertedWithCustomError(bounties, "NotTaskPoster");

    await bounties.connect(poster).approveSubmission(1, 1);
    await expect(bounties.connect(poster).approveSubmission(1, 1))
      .to.be.revertedWithCustomError(bounties, "TaskNotOpen");
  });

  it("allows poster to cancel and refund after deadline", async function () {
    const { bounties, poster } = await networkHelpers.loadFixture(deployFixture);
    await expect(bounties.connect(poster).cancelAndRefund(1))
      .to.be.revertedWithCustomError(bounties, "DeadlineNotReached");

    await networkHelpers.time.increase(3601);
    const tx = await bounties.connect(poster).cancelAndRefund(1);
    await expect(tx)
      .to.emit(bounties, "TaskCancelled")
      .withArgs(1n, poster.address, REWARD);
    await expect(tx).to.changeEtherBalance(ethers, poster, REWARD);

    const task = await bounties.tasks(1);
    expect(task.status).to.equal(2n); // Cancelled
  });

  it("rejects cancellation by non-poster", async function () {
    const { bounties, hunter1 } = await networkHelpers.loadFixture(deployFixture);
    await networkHelpers.time.increase(3601);
    await expect(bounties.connect(hunter1).cancelAndRefund(1))
      .to.be.revertedWithCustomError(bounties, "NotTaskPoster");
  });
});

