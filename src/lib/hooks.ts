"use client";

import { useEffect, useState } from "react";
import useSWR, { type SWRConfiguration } from "swr";
import { api } from "./api";
import { useAuth } from "./auth";
import type { Assignee, LocationLookup, Lookup, SystemSettings } from "./types";

/** GET a path (null skips the request). The path is the cache key. */
export function useApi<T>(path: string | null, config?: SWRConfiguration<T>) {
  return useSWR<T>(path, (key: string) => api.get<T>(key), config);
}

// Lists change rarely; keep them warm instead of refetching on every focus.
const stable: SWRConfiguration = { revalidateOnFocus: false, dedupingInterval: 60_000 };

export function useLookups(includeInactive = false) {
  const suffix = includeInactive ? "?includeInactive=true" : "";
  const types = useApi<Lookup[]>(`/lookups/task-types${suffix}`, stable);
  const locations = useApi<LocationLookup[]>(`/lookups/locations${suffix}`, stable);
  const sources = useApi<Lookup[]>(`/lookups/assignment-sources${suffix}`, stable);

  return {
    types: types.data ?? [],
    locations: locations.data ?? [],
    sources: sources.data ?? [],
    isLoading: types.isLoading || locations.isLoading || sources.isLoading,
    reload: () => Promise.all([types.mutate(), locations.mutate(), sources.mutate()]),
  };
}

/** People who can be given work with their live availability. Employees only receive themselves. */
export function useAssignees(enabled = true) {
  return useApi<Assignee[]>(enabled ? "/lookups/assignees" : null);
}

export function useSystemSettings() {
  return useApi<SystemSettings>("/settings", stable);
}

/** Whether the signed-in user may create tasks and tickets at all. */
export function useCanCreate(): boolean {
  const { isManager } = useAuth();
  const { data } = useSystemSettings();
  return isManager || (data?.employeesCanCreate ?? false);
}

/** The value, delayed until it has stopped changing: keeps search boxes from firing a request per key. */
export function useDebounced<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
