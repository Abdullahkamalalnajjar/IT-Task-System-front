"use client";

import { useSWRConfig } from "swr";

// Everything derived from tasks and tickets: lists, counters, reports, workloads.
const prefixes = ["/tasks", "/tickets", "/dashboard", "/reports", "/employees", "/lookups/assignees", "/notifications"];

/** Refetches every view that a change to a task or ticket can affect. */
export function useRefreshWork() {
  const { mutate } = useSWRConfig();
  return () => mutate((key) => typeof key === "string" && prefixes.some((prefix) => key.startsWith(prefix)));
}
