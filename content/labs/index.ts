import { agents } from "./agents.ts";
import { architecture } from "./architecture.ts";
import { backend } from "./backend.ts";
import { databases } from "./databases.ts";
import { frontend } from "./frontend.ts";
import { integration } from "./integration.ts";
import { lesson1 } from "./lesson1.ts";
import { lesson2 } from "./lesson2.ts";
import { lesson3 } from "./lesson3.ts";
import { lesson5 } from "./lesson5.ts";
import { lesson6 } from "./lesson6.ts";
import { lesson7 } from "./lesson7.ts";
import { operations } from "./operations.ts";
import { performance } from "./performance.ts";
import { system } from "./system.ts";

export type Test = { name: string; run: (yours: any) => void | Promise<void> };
export type Lab = { title: string; start: string; solution: string; hints: string[]; tests: Test[] };
export const labs: Record<string, Lab> = { ...lesson1, ...lesson2, ...lesson3, ...lesson5, ...lesson6, ...lesson7, ...agents, ...databases, ...backend, ...performance, ...operations, ...integration, ...architecture, ...system, ...frontend };
