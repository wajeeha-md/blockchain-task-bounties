import { contractInterface, type RawLog } from "../lib/chain.ts";

export type AppEvent =
  | {
      name: "TaskPosted";
      args: {
        taskId: number;
        poster: string;
        title: string;
        description: string;
        rewardWei: string;
        deadline: number;
      };
    }
  | {
      name: "WorkSubmitted";
      args: {
        taskId: number;
        submissionId: number;
        hunter: string;
        workUrl: string;
      };
    }
  | {
      name: "BountyApproved";
      args: {
        taskId: number;
        submissionId: number;
        winner: string;
        rewardWei: string;
      };
    }
  | {
      name: "TaskCancelled";
      args: {
        taskId: number;
        poster: string;
        refundWei: string;
      };
    };

export type DecodedLog = AppEvent & {
  id: string; // `${txHash}:${logIndex}`
  blockNumber: number;
  blockHash: string;
  blockTimestamp: number;
  txHash: string;
  logIndex: number;
};

/** Decode one of TaskBounties' events; returns null for anything else. */
export function decodeLog(log: RawLog, blockTimestamp: number): DecodedLog | null {
  let parsed;
  try {
    parsed = contractInterface.parseLog({ topics: log.topics, data: log.data });
  } catch {
    return null;
  }
  if (!parsed) return null;

  const base = {
    id: `${log.transactionHash.toLowerCase()}:${log.logIndex}`,
    blockNumber: log.blockNumber,
    blockHash: log.blockHash.toLowerCase(),
    blockTimestamp,
    txHash: log.transactionHash.toLowerCase(),
    logIndex: log.logIndex,
  };
  const a = parsed.args;
  switch (parsed.name) {
    case "TaskPosted":
      return {
        ...base,
        name: "TaskPosted",
        args: {
          taskId: Number(a.taskId),
          poster: String(a.poster).toLowerCase(),
          title: String(a.title),
          description: String(a.description),
          rewardWei: a.rewardWei.toString(),
          deadline: Number(a.deadline),
        },
      };
    case "WorkSubmitted":
      return {
        ...base,
        name: "WorkSubmitted",
        args: {
          taskId: Number(a.taskId),
          submissionId: Number(a.submissionId),
          hunter: String(a.hunter).toLowerCase(),
          workUrl: String(a.workUrl),
        },
      };
    case "BountyApproved":
      return {
        ...base,
        name: "BountyApproved",
        args: {
          taskId: Number(a.taskId),
          submissionId: Number(a.submissionId),
          winner: String(a.winner).toLowerCase(),
          rewardWei: a.rewardWei.toString(),
        },
      };
    case "TaskCancelled":
      return {
        ...base,
        name: "TaskCancelled",
        args: {
          taskId: Number(a.taskId),
          poster: String(a.poster).toLowerCase(),
          refundWei: a.refundWei.toString(),
        },
      };
    default:
      return null;
  }
}
