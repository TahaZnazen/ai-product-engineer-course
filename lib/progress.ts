"use client";
import { useSyncExternalStore } from "react";

/** Everything you did, kept in this browser only. */
export type Progress = { done: Record<string, true>; picks: Record<string, number>; code: Record<string, string>; passed: Record<string, true>; last?: string; lastAgents?: string; lastDatabases?: string; lastBackend?: string; lastSystem?: string; lastFrontend?: string; /** The last open part of any course. */ recent?: string; /** For repeating quiz questions: how often in a row it was right, and the day when it comes back. */ review?: Record<string, { n: number; due: number }> };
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
/** Days since 1970 in the time zone of the reader. */
export const today = (now = new Date()) => Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000);
/** After this many days, a question comes back. After a mistake it's tomorrow. */
export const pauses = [1, 3, 7, 21, 60];
export function plan(old: { n: number } | undefined, right: boolean, day: number) {
  const n = right ? Math.min((old?.n ?? 0) + 1, pauses.length - 1) : 0;
  return { n, due: day + pauses[n]! };
}
export const remember = (id: string, right: boolean) => save((p) => ({ review: { ...p.review, [id]: plan(p.review?.[id], right, today()) } }));
export const useProgress = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), read, () => empty);
export const pick = (id: string, n: number) => save((p) => ({ picks: { ...p.picks, [id]: n } }));
export const clearPicks = (prefix: string) => save((p) => ({ picks: Object.fromEntries(Object.entries(p.picks).filter(([k]) => !k.startsWith(prefix))) }));
export const clearIds = (ids: string[]) => save((p) => ({ picks: Object.fromEntries(Object.entries(p.picks).filter(([k]) => !ids.includes(k))) }));
