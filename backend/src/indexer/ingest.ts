// Idempotent event ingestion + projection into read-models.
// Safe to call many times with the same log (webhook retries, reconciler re-scans).
import type { Db } from "../lib/db.ts";
import { logger } from "../lib/logger.ts";
import type { DecodedLog } from "./decode.ts";

export type IngestSource = "WEBHOOK" | "RECONCILER";
export type IngestResult = "applied" | "deferred";

type Tx = Parameters<Parameters<Db["$transaction"]>[0]>[0];

export async function ingest(db: Db, ev: DecodedLog, source: IngestSource): Promise<IngestResult> {
  return db.$transaction(async (tx) => {
    const existing = await tx.chainEvent.findUnique({ where: { id: ev.id } });
    if (existing && existing.blockHash !== ev.blockHash) {
      // Same tx re-included in a different block after a reorg: drop the stale version (cascades to read-models).
      await tx.chainEvent.delete({ where: { id: ev.id } });
    }
    const confirmed = source === "RECONCILER";
    await tx.chainEvent.upsert({
      where: { id: ev.id },
      create: {
        id: ev.id,
        eventName: ev.name,
        blockNumber: ev.blockNumber,
        blockHash: ev.blockHash,
        blockTimestamp: new Date(ev.blockTimestamp * 1000),
        txHash: ev.txHash,
        logIndex: ev.logIndex,
        args: ev.args,
        source,
        confirmed,
      },
      update: confirmed ? { confirmed: true } : {},
    });
    return project(tx, ev);
  });
}

async function project(tx: Tx, ev: DecodedLog): Promise<IngestResult> {
  switch (ev.name) {
    case "TaskPosted": {
      const a = ev.args;
      const data = {
        poster: a.poster,
        title: a.title,
        description: a.description,
        rewardWei: a.rewardWei,
        deadline: new Date(a.deadline * 1000),
        createdAt: new Date(ev.blockTimestamp * 1000),
        createdEventId: ev.id,
      };
      await tx.task.upsert({
        where: { id: a.taskId },
        create: { id: a.taskId, status: "OPEN", ...data },
        update: data,
      });
      return "applied";
    }
    case "WorkSubmitted": {
      const a = ev.args;
      if (!(await tx.task.findUnique({ where: { id: a.taskId } }))) return defer(ev);
      await tx.submission.upsert({
        where: { id: a.submissionId },
        create: {
          id: a.submissionId,
          taskId: a.taskId,
          hunter: a.hunter,
          workUrl: a.workUrl,
          submittedAt: new Date(ev.blockTimestamp * 1000),
          eventId: ev.id,
        },
        update: {},
      });
      return "applied";
    }
    case "BountyApproved": {
      const a = ev.args;
      const task = await tx.task.findUnique({ where: { id: a.taskId } });
      if (!task) return defer(ev);
      const sub = await tx.submission.findUnique({ where: { id: a.submissionId } });
      if (!sub) return defer(ev);

      await tx.task.update({
        where: { id: a.taskId },
        data: { status: "PAID", winner: a.winner, resolvedEventId: ev.id },
      });
      await tx.submission.update({
        where: { id: a.submissionId },
        data: { approved: true },
      });
      return "applied";
    }
    case "TaskCancelled": {
      const a = ev.args;
      const updated = await tx.task.updateMany({
        where: { id: a.taskId },
        data: { status: "CANCELLED", resolvedEventId: ev.id },
      });
      return updated.count ? "applied" : defer(ev);
    }
  }
}

function defer(ev: DecodedLog): IngestResult {
  // The parent record this event refers to is not indexed yet - out-of-order delivery.
  // The raw event is stored; the reconciler re-applies it when it processes the block range in order.
  logger.warn({ event: ev.name, id: ev.id, args: ev.args }, "projection deferred: parent record not indexed yet");
  return "deferred";
}
