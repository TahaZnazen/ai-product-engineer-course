/** Runs inside a Web Worker, away from the page, so a loop that never ends cannot freeze it. */
import * as zod from "zod";
import { labs } from "../../content/labs/index.ts";
import { runTests } from "./run-tests.ts";

type Factory = (exports: object, require: (name: string) => unknown, module: object, console: object) => void;
(self as unknown as { __start: unknown }).__start = async (id: string, factory: Factory) => {
  self.postMessage(await runTests(labs[id]!, factory, { zod }));
};
