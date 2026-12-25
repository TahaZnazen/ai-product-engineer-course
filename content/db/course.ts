import { quizPart } from "../quiz/part";
import * as quiz from "../quiz/databases";
import type { Track } from "../types";
import { deep } from "../deep/db";
import { basics } from "./basics";
import { design } from "./design";
import { inside } from "./inside";
import { production } from "./production";
import { tables } from "./tables";

export const databases: Track = {
  name: "Databases", short: "Databases", page: "databases", last: "lastDatabases", ids: "db-",
  about: "From zero again, and then deep: how a database works, what costs resources, when to use which one, and how to design a system with it. With a real Postgres in the page.",
  sections: [
    { title: "A fresh start", about: "Tables, rules, reading, joins, groups, writing and designing tables.", meta: `${basics.length + 1} parts, 5 exercises, a quiz`, parts: [...basics, quizPart("db-quizstart", "A fresh start", quiz.start, basics)] },
    { title: "Schema design", about: "Relationships, foreign keys, normalization, join fan-out, constraints, missing indexes, a schema review, and a design from requirements. Each part ends with interview questions.", meta: `${tables.length + 1} parts, 2 exercises, a quiz`, parts: [...tables, quizPart("db-quizschema", "Schema design", quiz.schema, tables)] },
    { title: "How it works inside", about: "Pages, indexes, plans, joins, transactions, locks and versions.", meta: `${inside.length + 1} parts, 7 exercises, a quiz`, parts: [...inside, quizPart("db-quizinside", "How it works inside", quiz.inside, inside)] },
    { title: "In production", about: "Slow queries, long lists, changing tables, connections, growing, choosing and safety.", meta: `${production.length + 1} parts, 1 exercise, a quiz`, parts: [...production, quizPart("db-quizprod", "In production", quiz.production, production)] },
    { title: "Choose and design", about: "When to use which database, caches, copies, data for AI, and four systems that you design yourself.", meta: `${design.length + 1} parts, 2 exercises, 4 designs, a quiz`, parts: [...design, quizPart("db-quizchoose", "Choose and design", quiz.choose, design)] },
    { title: "Go deeper", about: "Optional. Two real nights with a lost database, payments to repair, and a hard interview.", meta: `${deep.length} parts, 1 exercise`, parts: deep },
  ],
};
