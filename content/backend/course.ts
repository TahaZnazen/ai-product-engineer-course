import type { Track } from "../types";
import { request } from "./request";

export const backend: Track = {
  name: "Backend", short: "Backend", page: "backend", last: "lastBackend", ids: "be-",
  about: "How a request is processed, and what fails in production. With an API in the page that you can attack and repair, and interview questions for each topic.",
  sections: [
    { title: "The request path", about: "HTTP, API design, validation, authentication, authorization, idempotency, background jobs and resilience.", meta: `${request.length} parts, 4 exercises`, parts: request },
  ],
  later: ["Performance and concurrency: the event loop, connection pools, caching, rate limiting", "Operations: configuration and secrets, zero-downtime deployments, logs, metrics and traces, testing", "Integration: webhooks, file uploads, real-time updates, streaming LLM responses", "Backend design: architecture styles and complete design cases"],
};
