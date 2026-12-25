import type { Track } from "../types";
import { request } from "./request";

export const backend: Track = {
  name: "Backend", short: "Backend", page: "backend", last: "lastBackend", ids: "be-",
  about: "What happens between a click and an answer, and what can go wrong on the way. Told as a story, with a small server that you can write to.",
  sections: [
    { title: "One request, from start to end", about: "The letter, addresses, trust, logging in, rights, pressing twice, slow work, and services that fail.", meta: `${request.length} parts, 4 exercises`, parts: request },
  ],
  later: ["Many people at once: one slow request that stops the others, limits, caching", "Running it: secrets, going live without a break, logs, finding out what broke", "Talking to others: webhooks, uploads, live updates, streaming answers from an AI", "Design: put a whole backend together, and defend it"],
};
