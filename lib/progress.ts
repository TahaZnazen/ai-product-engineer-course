"use client";
import { useSyncExternalStore } from "react";

/** Everything you did, kept in this browser only. */
export type Progress = { done: Record<string, true>; picks: Record<string, number>; code: Record<string, string>; passed: Record<string, true>; last?: string; lastAgents?: string; lastDatabases?: string; lastBackend?: string; lastSystem?: string; lastFrontend?: string; /** The last open part of any course. */ recent?: string };
const KEY = "course-v1";
const empty: Progress = { done: {}, picks: {}, code: {}, passed: {} };
let state: Progress | undefined;
const listeners = new Set<() => void>();

function read(): Progress {
  if (!state) {
    try { state = { ...empty, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { state = empty; }
  }
  return state!;
}
export function save(change: (p: Progress) => Partial<Progress>) {
  state = { ...read(), ...change(read()) };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: progress lasts until you close the tab */ }
  listeners.forEach((l) => l());
}
export const useProgress = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), read, () => empty);
export const pick = (id: string, n: number) => save((p) => ({ picks: { ...p.picks, [id]: n } }));
export const clearPicks = (prefix: string) => save((p) => ({ picks: Object.fromEntries(Object.entries(p.picks).filter(([k]) => !k.startsWith(prefix))) }));
