import type { ReactNode } from "react";
/** One screen. `keep` is the sentence to remember. */
export type Part = { id: string; nav: string; title: string; body: ReactNode; keep?: string };
export type Lesson = { n: number; title: string; about: string; parts: Part[] };
/** A section of the track "Working with agents". It has no number. */
export type Section = { title: string; about: string; meta: string; parts: Part[] };
