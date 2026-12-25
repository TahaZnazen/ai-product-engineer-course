import type { ReactNode } from "react";
/** One screen. `keep` is the sentence to remember. */
export type Part = { id: string; nav: string; title: string; body: ReactNode; keep?: string };
export type Lesson = { n: number; title: string; about: string; parts: Part[] };
/** One course on the front page. `page` is the hash of its own page, `last` the field in the progress that remembers the place, `ids` the start of its exercise ids (the lessons have none). */
export type Track = { name: string; short: string; page: string; about: string; last: "last" | "lastAgents" | "lastDatabases" | "lastBackend" | "lastSystem" | "lastFrontend"; ids?: string; sections: Section[]; /** Not written yet. */ later?: string[] };
/** A section of the track. It has no number. */
export type Section = { title: string; about: string; meta: string; parts: Part[] };
