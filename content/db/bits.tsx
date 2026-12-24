import type { ReactNode } from "react";
import { Sql } from "@/components/sql";
import { playgrounds } from "./playgrounds";

export const Play = ({ id }: { id: keyof typeof playgrounds }) => { const p = playgrounds[id]!; return <Sql id={id} setup={p.setup} examples={p.examples} />; };
/** The short version of a part: what is good, what is bad, and what it costs. */
export const Verdict = ({ good, bad, cost }: { good: ReactNode; bad: ReactNode; cost: ReactNode }) => (
  <div className="panel"><div className="cols"><div><h3 className="fine">Good</h3><p>{good}</p></div><div><h3 className="bad">Bad</h3><p>{bad}</p></div><div><h3>What it costs</h3><p>{cost}</p></div></div></div>);
