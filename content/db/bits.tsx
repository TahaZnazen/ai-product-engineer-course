import { Sql } from "@/components/sql";
import { playgrounds } from "./playgrounds";

export const Play = ({ id }: { id: keyof typeof playgrounds }) => { const p = playgrounds[id]!; return <Sql id={id} setup={p.setup} examples={p.examples} />; };
