import type { Track } from "../types";
import { basics } from "./basics";
import { design } from "./design";
import { inside } from "./inside";
import { production } from "./production";
import { tables } from "./tables";

export const databases: Track = {
  name: "Databases", short: "Databases", page: "databases", last: "lastDatabases", ids: "db-",
  about: "From zero again, and then deep: how a database works, what costs resources, when to use which one, and how to design a system with it. With a real Postgres in the page.",
  sections: [
    { title: "A fresh start", about: "Tables, rules, reading, joins, groups, writing and designing tables.", meta: `${basics.length} parts, 5 exercises`, parts: basics },
    { title: "Design the tables", about: "Build a database for a small gym, and see what breaks: wrong links, deleting, copies, missing rules, no index. Told as a story.", meta: `${tables.length} parts, 2 exercises`, parts: tables },
    { title: "How it works inside", about: "Pages, indexes, plans, joins, transactions, locks and versions.", meta: `${inside.length} parts, 7 exercises`, parts: inside },
    { title: "In production", about: "Slow queries, long lists, changing tables, connections, growing, choosing and safety.", meta: `${production.length} parts, 1 exercise`, parts: production },
    { title: "Choose and design", about: "When to use which database, caches, copies, data for AI, and four systems that you design yourself.", meta: `${design.length} parts, 2 exercises, 4 designs`, parts: design },
  ],
};
