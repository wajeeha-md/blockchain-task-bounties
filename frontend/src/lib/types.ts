// Types of the backend API responses (keep in sync with backend/src/api/tasks.ts & system.ts).
export type TaskStatus = "OPEN" | "PAID" | "CANCELLED";

export interface TaskSummary {
  id: number;
  poster: string;
  title: string;
  description: string;
  rewardWei: string;
  deadline: string;
  status: TaskStatus;
  winner: string | null;
  createdAt: string;
  submissionCount: number;
  confirmed: boolean;
}

export interface SubmissionItem {
  id: number;
  taskId: number;
  hunter: string;
  workUrl: string;
  approved: boolean;
  submittedAt: string;
  confirmed: boolean;
  txHash: string;
}

export interface TaskDetail {
  id: number;
  poster: string;
  title: string;
  description: string;
  rewardWei: string;
  deadline: string;
  status: TaskStatus;
  winner: string | null;
  createdAt: string;
  confirmed: boolean;
  txHash: string;
  resolvedConfirmed: boolean | null;
  submissions: SubmissionItem[];
}

export interface HunterSubmission {
  id: number;
  taskId: number;
  taskTitle: string;
  taskRewardWei: string;
  taskStatus: TaskStatus;
  taskPoster: string;
  hunter: string;
  workUrl: string;
  approved: boolean;
  submittedAt: string;
  confirmed: boolean;
}

export interface TaskListResponse {
  items: TaskSummary[];
  total: number;
}

export interface Stats {
  tasks: number;
  openTasks: number;
  paidTasks: number;
  submissions: number;
  uniqueHunters: number;
  totalPaidWei: string;
  chainId: number;
  contract: string;
  sync: { lastConfirmedBlock: number; chainHead: number | null; lagBlocks: number | null; webhookEnabled: boolean };
}
