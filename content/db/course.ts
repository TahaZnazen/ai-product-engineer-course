import type { Track } from "../types";
import { basics } from "./basics";
import { inside } from "./inside";
import { production } from "./production";

export const databases: Track = {
  name: "Databases", short: "Databases", page: "databases", last: "lastDatabases", ids: "db-",
  about: "From zero again, and then deep: how a database works, what costs resources, and what is good or bad. With a real Postgres in the page.",
  sections: [
    { title: "A fresh start", about: "Tables, rules, reading, joins, groups, writing and designing tables.", meta: `${basics.length} parts, 5 exercises`, parts: basics },
    { title: "How it works inside", about: "Pages, indexes, plans, joins, transactions, locks and versions.", meta: `${inside.length} parts, 7 exercises`, parts: inside },
    { title: "In production", about: "Slow queries, long lists, changing tables, connections, growing, choosing and safety.", meta: `${production.length} parts, 1 exercise`, parts: production },
  ],
};
