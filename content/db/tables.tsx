import { Gym } from "@/components/gym";
import type { Part } from "../types";

/** No `keep` here: it would give the answer away on the first screen. The story shows it at the end.
 * The first part in the new way of teaching. The others of this section follow when the owner likes it. */
export const tables: Part[] = [
  { id: "db-gym", nav: "Where to write it", title: "Where do you write it down?", body: <>
    <p className="lead">You will build a database for a small gym. Nothing to learn first. You try something, and see what happens. It takes about ten minutes.</p>
    <Gym />
  </> },
];
