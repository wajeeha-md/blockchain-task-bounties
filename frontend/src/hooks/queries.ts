// Server state via TanStack Query: caching, background refetch, polling while transactions are pending.
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";

export const keys = {
  tasks: (status?: "open" | "paid" | "cancelled", poster?: string) => ["tasks", status ?? "all", poster ?? ""] as const,
  task: (id: number) => ["task", id] as const,
  hunterSubmissions: (address?: string) => ["hunterSubmissions", address ?? ""] as const,
  stats: ["stats"] as const,
};

export const useTasks = (status?: "open" | "paid" | "cancelled", poster?: string) =>
  useQuery({
    queryKey: keys.tasks(status, poster),
    queryFn: ({ signal }) => api.tasks({ status, poster }, signal),
    refetchInterval: 10_000,
  });

export const useTask = (id: number) =>
  useQuery({
    queryKey: keys.task(id),
    queryFn: ({ signal }) => api.task(id, signal),
    refetchInterval: (q) => (q.state.data && (!q.state.data.confirmed || q.state.data.status === "OPEN") ? 5_000 : 20_000),
  });

export const useHunterSubmissions = (address?: string) =>
  useQuery({
    queryKey: keys.hunterSubmissions(address),
    queryFn: ({ signal }) => api.hunterSubmissions(address!, signal),
    enabled: !!address,
    refetchInterval: 15_000,
  });

export const useStats = () => useQuery({ queryKey: keys.stats, queryFn: ({ signal }) => api.stats(signal), refetchInterval: 15_000 });
