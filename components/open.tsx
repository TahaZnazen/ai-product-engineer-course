"use client";
import { createContext, useCallback, useContext, useLayoutEffect, useState } from "react";

/** What a part still waits for. The widgets report it, and the page of the part shows it next to the link at the end. */
export type Kind = "step" | "question" | "decision" | "exercise";
type Report = (id: string, kind: Kind, left: number) => void;
export const AllOpen = createContext<Report>(() => {});

/** For a widget: how many steps, answers or exercises are left in it. */
export function useOpen(id: string, kind: Kind, left: number) {
  const report = useContext(AllOpen);
  useLayoutEffect(() => { report(id, kind, left); return () => report(id, kind, 0); }, [report, id, kind, left]);
}

export type Open = Record<string, { kind: Kind; left: number }>;
export function useAllOpen() {
  const [open, set] = useState<Open>({});
  const report = useCallback<Report>((id, kind, left) => set((o) => ({ ...o, [`${kind}.${id}`]: { kind, left } })), []);
  return { open, report };
}

/** "2 questions and 1 exercise are open", or nothing when the part is complete. */
export function missing(open: Open) {
  const kinds: Kind[] = ["step", "question", "decision", "exercise"];
  const counts = kinds.map((k) => [k, Object.values(open).reduce((n, x) => n + (x.kind === k ? x.left : 0), 0)] as const).filter(([, n]) => n > 0);
  const total = counts.reduce((n, [, x]) => n + x, 0);
  return total ? `${counts.map(([k, n]) => `${n} ${k}${n === 1 ? "" : "s"}`).join(" and ")} ${total === 1 ? "is" : "are"} open` : "";
}
