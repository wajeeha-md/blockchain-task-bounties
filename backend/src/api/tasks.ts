import { Router } from "express";
import { isAddress } from "ethers";
import { z } from "zod";
import type { Db } from "../lib/db.ts";

const taskIdSchema = z.coerce.number().int().positive();
const statusFilterSchema = z.enum(["open", "paid", "cancelled"]).optional();
const addressSchema = z
  .string()
  .refine((a) => isAddress(a), "invalid address")
  .transform((a) => a.toLowerCase());

export function tasksRouter(db: Db) {
  const r = Router();

  // GET /api/tasks?status=open|paid|cancelled&poster=0x...
  r.get("/", async (req, res) => {
    const statusParam = statusFilterSchema.parse(req.query.status);
    const posterParam = req.query.poster ? addressSchema.parse(req.query.poster) : undefined;

    const where = {
      ...(statusParam ? { status: statusParam.toUpperCase() } : {}),
      ...(posterParam ? { poster: posterParam } : {}),
    };

    const tasks = await db.task.findMany({
      where,
      include: {
        createdEvent: { select: { confirmed: true } },
        _count: { select: { submissions: true } },
      },
      orderBy: { id: "desc" },
    });

    const items = tasks.map((t) => ({
      id: t.id,
      poster: t.poster,
      title: t.title,
      description: t.description,
      rewardWei: t.rewardWei,
      deadline: t.deadline.toISOString(),
      status: t.status,
      winner: t.winner,
      createdAt: t.createdAt.toISOString(),
      submissionCount: t._count.submissions,
      confirmed: t.createdEvent.confirmed,
    }));

    res.json({ items, total: items.length });
  });

  // GET /api/tasks/hunter/:address -> submissions by a specific hunter
  r.get("/hunter/:address", async (req, res) => {
    const hunter = addressSchema.parse(req.params.address);
    const submissions = await db.submission.findMany({
      where: { hunter },
      include: {
        event: { select: { confirmed: true } },
        task: { select: { id: true, title: true, rewardWei: true, status: true, poster: true } },
      },
      orderBy: { submittedAt: "desc" },
    });

    res.json(
      submissions.map((s) => ({
        id: s.id,
        taskId: s.taskId,
        taskTitle: s.task.title,
        taskRewardWei: s.task.rewardWei,
        taskStatus: s.task.status,
        taskPoster: s.task.poster,
        hunter: s.hunter,
        workUrl: s.workUrl,
        approved: s.approved,
        submittedAt: s.submittedAt.toISOString(),
        confirmed: s.event.confirmed,
      })),
    );
  });

  // GET /api/tasks/:id -> task details + all submissions
  r.get("/:id", async (req, res) => {
    const id = taskIdSchema.parse(req.params.id);
    const task = await db.task.findUnique({
      where: { id },
      include: {
        createdEvent: { select: { confirmed: true, txHash: true } },
        resolvedEvent: { select: { confirmed: true, txHash: true } },
        submissions: {
          include: { event: { select: { confirmed: true, txHash: true } } },
          orderBy: { id: "asc" },
        },
      },
    });

    if (!task) {
      res.status(404).json({ error: "task not found" });
      return;
    }

    res.json({
      id: task.id,
      poster: task.poster,
      title: task.title,
      description: task.description,
      rewardWei: task.rewardWei,
      deadline: task.deadline.toISOString(),
      status: task.status,
      winner: task.winner,
      createdAt: task.createdAt.toISOString(),
      confirmed: task.createdEvent.confirmed,
      txHash: task.createdEvent.txHash,
      resolvedConfirmed: task.resolvedEvent?.confirmed ?? null,
      submissions: task.submissions.map((s) => ({
        id: s.id,
        taskId: s.taskId,
        hunter: s.hunter,
        workUrl: s.workUrl,
        approved: s.approved,
        submittedAt: s.submittedAt.toISOString(),
        confirmed: s.event.confirmed,
        txHash: s.event.txHash,
      })),
    });
  });

  return r;
}

