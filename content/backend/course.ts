import type { Track } from "../types";
import { operations } from "./operations";
import { performance } from "./performance";
import { request } from "./request";

export const backend: Track = {
  name: "Backend", short: "Backend", page: "backend", last: "lastBackend", ids: "be-",
  about: "How a request is processed, and what fails in production. With an API in the page that you can attack and repair, and interview questions for each topic.",
  sections: [
    { title: "The request path", about: "HTTP, API design, validation, authentication, authorization, idempotency, background jobs and resilience.", meta: `${request.length} parts, 4 exercises`, parts: request },
    { title: "Performance and concurrency", about: "Latency, the event loop, concurrent I/O, race conditions, connection pools, caching, rate limiting and scaling. With experiments that run in your browser.", meta: `${performance.length} parts, 3 exercises`, parts: performance },
    { title: "Operations", about: "Configuration, testing, CI/CD, deployments without downtime, observability and incidents.", meta: `${operations.length} parts, 3 exercises`, parts: operations },
  ],
  later: ["Integration: webhooks, file uploads, real-time updates, streaming LLM responses", "Backend design: architecture styles and complete design cases"],
};
