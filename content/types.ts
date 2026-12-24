import type { ReactNode } from "react";
/** One screen. `keep` is the sentence to remember. */
export type Part = { id: string; nav: string; title: string; body: ReactNode; keep?: string };
export type Lesson = { n: number; title: string; about: string; parts: Part[] };
/** A track next to the numbered lessons. `last` is the field in the progress that remembers the place, `ids` the start of its ids. */
export type Track = { name: string; short: string; about: string; last: "lastAgents" | "lastDatabases"; ids: string; sections: Section[] };
/** A section of the track. It has no number. */
export type Section = { title: string; about: string; meta: string; parts: Part[] };
