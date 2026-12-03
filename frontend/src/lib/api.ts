// Typed client for the Express backend. The frontend never reads the chain for data - the backend is the read layer.
import { API_URL } from "../config";
import type { HunterSubmission, Stats, TaskDetail, TaskListResponse } from "./types";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { signal, headers: { accept: "application/json" } });
  } catch {
    throw new ApiError(0, "Cannot reach the backend. Is it running?");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(res.status, body.error ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  tasks: (params?: { status?: "open" | "paid" | "cancelled"; poster?: string }, signal?: AbortSignal) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set("status", params.status);
    if (params?.poster) qs.set("poster", params.poster);
    const query = qs.toString();
    return get<TaskListResponse>(`/api/tasks${query ? `?${query}` : ""}`, signal);
  },
  task: (id: number, signal?: AbortSignal) => get<TaskDetail>(`/api/tasks/${id}`, signal),
  hunterSubmissions: (address: string, signal?: AbortSignal) => get<HunterSubmission[]>(`/api/tasks/hunter/${address}`, signal),
  stats: (signal?: AbortSignal) => get<Stats>("/api/stats", signal),
};
