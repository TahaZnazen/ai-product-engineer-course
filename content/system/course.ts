import type { Track } from "../types";
import { blocks } from "./blocks";
import { cases } from "./cases";

export const system: Track = {
  name: "System design", short: "System design", page: "system", last: "lastSystem", ids: "sd-",
  about: "How to design a large system and explain it in an interview: the method, the building blocks, and complete cases, two of them about AI.",
  sections: [
    { title: "Method and building blocks", about: "The way through a design interview, estimation, availability, replication, sharding, unique ids, CDN and load balancing.", meta: `${blocks.length} parts, 2 exercises`, parts: blocks },
    { title: "Complete cases", about: "URL shortener, news feed, file sync, an LLM platform and a platform for agents. More cases are in Databases (chat, booking) and Backend (payments, notifications).", meta: `${cases.length} parts, 1 exercise, 5 designs`, parts: cases },
  ],
};
