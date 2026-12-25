import type { Question } from "@/components/blocks";
import { quiz as agents1 } from "../agents";
import { quiz as agents2 } from "../agents-claude";
import { quiz as agents3 } from "../agents-senior";
import { quiz as l1 } from "../lesson1";
import { quiz as l2 } from "../lesson2";
import { quiz as l3 } from "../lesson3";
import { quiz as l5 } from "../lesson5";
import { quiz as l6 } from "../lesson6";
import { quiz as l7 } from "../lesson7";
import * as backend from "./backend";
import * as databases from "./databases";
import * as frontend from "./frontend";
import type { Asked, Level } from "./make";
import * as system from "./system";

/** Every question of every quiz. The page "Repeat" and the level test take theirs from here. */
const older = [...l1, ...l2, ...l3, ...l5, ...l6, ...l7, ...agents1, ...agents2, ...agents3];
const newer: Asked[] = [backend, databases, frontend, system].flatMap((c) => Object.values(c).flat());
export const pool: Question[] = [...older, ...newer];
export const byId = new Map(pool.map((q) => [q.id, q]));

/** The questions of the level test, by area and level. The lessons and the agents have no levels of their own, so they are chosen here. */
const of = (list: Asked[], level: Level) => list.filter((q) => q.level === level).map((q) => q.id);
const levels = (list: Asked[]): Record<Level, string[]> => ({ 1: of(list, 1), 2: of(list, 2), 3: of(list, 3) });
export type Area = { id: string; name: string; page: string; first: string; /** For somebody who knows the middle level. */ senior: { part: string; text: string }; ask: Record<Level, string[]> };
const all = (c: Record<string, Asked[]>) => Object.values(c).flat();
export const areas: Area[] = [
  { id: "ai", name: "Building with AI models", page: "lessons", first: "l1-why", senior: { part: "l5-why", text: "Lessons 5 to 7" }, ask: {
    1: ["l1q.1", "l1q.5", "l1q.7", "l2q.1"], 2: ["l2q.2", "l2q.6", "l3q.1", "l3q.5", "l3q.7", "l6q.1"], 3: ["l3q.4", "l5q.8", "l6q.7", "l7q.4", "l7q.6", "l5q.9"] } },
  { id: "agents", name: "Working with agents", page: "agents", first: "wa-start", senior: { part: "wa-harness", text: "Senior level" }, ask: {
    1: ["waq.1", "waq.2", "waq.4", "waq.8"], 2: ["waq.3", "waq.5", "waccq.1", "waccq.4", "waccq.9"], 3: ["wasnq.2", "wasnq.4", "wasnq.6", "wasnq.7", "wasnq.10"] } },
  { id: "db", name: "Databases", page: "databases", first: "db-why", senior: { part: "db-ask", text: "Choose and design" }, ask: levels(all(databases)) },
  { id: "be", name: "Backend", page: "backend", first: "be-wire", senior: { part: "be-styles", text: "Backend design" }, ask: levels(all(backend)) },
  { id: "fe", name: "Frontend", page: "frontend", first: "fe-paint", senior: { part: "fe-search", text: "Complete interfaces" }, ask: levels(all(frontend)) },
  { id: "sd", name: "System design", page: "system", first: "sd-method", senior: { part: "sd-short", text: "Complete cases" }, ask: { 1: ["q.sd-estimate", "q.sd-edge"], 2: ["q.sd-method", "q.sd-available", "q.sd-ids", "q.sd-short"], 3: of(all(system), 3) } },
];
