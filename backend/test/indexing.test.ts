// End-to-end backend tests: Alchemy webhook -> PostgreSQL -> REST API, plus reconciler confirmation and reorg handling.
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { Reconciler } from "../src/indexer/reconciler.ts";
import { blockHash, db, encodeLog, FakeChain, now, resetDb, txHash, webhookDelivery } from "./helpers.ts";

const POSTER = "0x00000000000000000000000000000000000000a1";
const HUNTER = "0x00000000000000000000000000000000000000b2";
const REWARD = 10n ** 17n; // 0.1 ETH

function setup() {
  const chain = new FakeChain();
  const reconciler = new Reconciler(db, chain, { deployBlock: 100, confirmations: 2, logChunkBlocks: 10, maxBlocksPerTick: 1000, intervalMs: 1000 });
  const app = createApp({ db, chain, getLastConfirmedBlock: () => reconciler.lastConfirmedBlock() });
  return { chain, reconciler, app };
}

const taskPosted = (id: number, block: number) =>
  encodeLog("TaskPosted", [id, POSTER, "Fix Bug", "Fix the navbar bug", REWARD, now() + 3600], block);

async function deliver(app: ReturnType<typeof setup>["app"], id: string, block: number, logs: ReturnType<typeof encodeLog>[], hash?: string) {
  const { body, signature } = webhookDelivery(id, block, logs, hash);
  return request(app).post("/webhooks/alchemy").set("content-type", "application/json").set("x-alchemy-signature", signature).send(body);
}

beforeEach(resetDb);
afterAll(() => db.$disconnect());

describe("Alchemy webhook ingestion", () => {
  it("indexes TaskPosted, WorkSubmitted, and BountyApproved and serves them via API", async () => {
    const { app } = setup();
    expect((await deliver(app, "whevt_1", 101, [taskPosted(1, 101)])).status).toBe(200);
    expect((await deliver(app, "whevt_2", 102, [encodeLog("WorkSubmitted", [1, 1, HUNTER, "https://github.com/pr/1"], 102)])).status).toBe(200);
    expect((await deliver(app, "whevt_3", 103, [encodeLog("BountyApproved", [1, 1, HUNTER, REWARD], 103)])).status).toBe(200);

    const list = await request(app).get("/api/tasks?status=paid");
    expect(list.body.total).toBe(1);
    expect(list.body.items[0]).toMatchObject({ id: 1, title: "Fix Bug", status: "PAID", winner: HUNTER, submissionCount: 1 });

    const detail = await request(app).get("/api/tasks/1");
    expect(detail.body.confirmed).toBe(false);
    expect(detail.body.submissions).toHaveLength(1);
    expect(detail.body.submissions[0]).toMatchObject({ id: 1, hunter: HUNTER, approved: true });

    const hunterSubs = await request(app).get(`/api/tasks/hunter/${HUNTER}`);
    expect(hunterSubs.body).toHaveLength(1);
    expect(hunterSubs.body[0]).toMatchObject({ taskId: 1, taskTitle: "Fix Bug", approved: true });
  });

  it("indexes TaskCancelled", async () => {
    const { app } = setup();
    await deliver(app, "whevt_1", 101, [taskPosted(1, 101)]);
    await deliver(app, "whevt_2", 102, [encodeLog("TaskCancelled", [1, POSTER, REWARD], 102)]);

    const detail = await request(app).get("/api/tasks/1");
    expect(detail.body.status).toBe("CANCELLED");
  });

  it("rejects forged deliveries", async () => {
    const { app } = setup();
    const { body } = webhookDelivery("whevt_x", 101, [taskPosted(1, 101)]);
    const res = await request(app).post("/webhooks/alchemy").set("content-type", "application/json").set("x-alchemy-signature", "00".repeat(32)).send(body);
    expect(res.status).toBe(401);
    expect(await db.task.count()).toBe(0);
  });

  it("is idempotent: a retried delivery changes nothing", async () => {
    const { app } = setup();
    const logs = [taskPosted(1, 101)];
    await deliver(app, "whevt_1", 101, logs);
    const again = await deliver(app, "whevt_1", 101, logs);
    expect(again.body).toEqual({ ok: true, duplicate: true });
    expect(await db.chainEvent.count()).toBe(1);
  });

  it("defers a submission that arrives before its task, and the reconciler repairs it", async () => {
    const { app, chain, reconciler } = setup();
    const task = taskPosted(1, 101);
    const sub = encodeLog("WorkSubmitted", [1, 1, HUNTER, "https://example.com"], 102);
    await deliver(app, "whevt_sub", 102, [sub]); // out of order
    expect(await db.submission.count()).toBe(0);

    chain.logs = [task, sub];
    chain.head = 110;
    await reconciler.tick();
    expect(await db.submission.count()).toBe(1);
  });
});

describe("Reconciler", () => {
  it("backfills history from the deploy block and confirms events", async () => {
    const { chain, reconciler, app } = setup();
    chain.logs = [taskPosted(1, 101), encodeLog("WorkSubmitted", [1, 1, HUNTER, "https://example.com"], 105), taskPosted(2, 130)];
    chain.head = 131; // confirmations = 2 -> safe head 129
    const r = await reconciler.tick();
    expect(r).toMatchObject({ from: 100, to: 129 });
    expect(await db.task.count()).toBe(1); // block 130 not final yet
    expect(await db.chainEvent.count({ where: { confirmed: false } })).toBe(0);

    chain.head = 140;
    await reconciler.tick();
    const list = await request(app).get("/api/tasks");
    expect(list.body.total).toBe(2);
    const stats = await request(app).get("/api/stats");
    expect(stats.body).toMatchObject({ tasks: 2, openTasks: 2, submissions: 1, uniqueHunters: 1 });
  });

  it("removes a webhook event that was reorged out of the canonical chain", async () => {
    const { app, chain, reconciler } = setup();
    const droppedTx = txHash();
    await deliver(app, "whevt_reorg", 105, [encodeLog("TaskPosted", [1, POSTER, "Ghost Task", "Dropped", REWARD, now() + 1000], 105, 0, blockHash(105, "b"), droppedTx)], blockHash(105, "b"));
    expect(await db.task.count()).toBe(1);

    chain.logs = []; // canonical chain has no logs at block 105
    chain.head = 110;
    await reconciler.tick();
    expect(await db.task.count()).toBe(0);
  });
});
