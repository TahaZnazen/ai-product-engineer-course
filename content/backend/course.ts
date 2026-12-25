import { quizPart } from "../quiz/part";
import * as quiz from "../quiz/backend";
import type { Track } from "../types";
import { architecture } from "./architecture";
import { integration } from "./integration";
import { operations } from "./operations";
import { performance } from "./performance";
import { request } from "./request";

export const backend: Track = {
  name: "Backend", short: "Backend", page: "backend", last: "lastBackend", ids: "be-",
  about: "How a request is processed, and what fails in production. With an API in the page that you can attack and repair, and interview questions for each topic.",
  sections: [
    { title: "The request path", about: "HTTP, API design, validation, authentication, authorization, idempotency, background jobs and resilience.", meta: `${request.length + 1} parts, 4 exercises, a quiz`, parts: [...request, quizPart("be-quizrequest", "The request path", quiz.request, request)] },
    { title: "Performance and concurrency", about: "Latency, the event loop, concurrent I/O, race conditions, connection pools, caching, rate limiting and scaling. With experiments that run in your browser.", meta: `${performance.length + 1} parts, 3 exercises, a quiz`, parts: [...performance, quizPart("be-quizperf", "Performance and concurrency", quiz.performance, performance)] },
    { title: "Operations", about: "Configuration, testing, CI/CD, deployments without downtime, observability and incidents.", meta: `${operations.length + 1} parts, 3 exercises, a quiz`, parts: [...operations, quizPart("be-quizops", "Operations", quiz.operations, operations)] },
    { title: "Integration", about: "Webhooks, file uploads, real-time updates, streaming LLM answers and events between services.", meta: `${integration.length + 1} parts, 4 exercises, a quiz`, parts: [...integration, quizPart("be-quizlink", "Integration", quiz.integration, integration)] },
    { title: "Backend design", about: "Architecture styles, code structure, and three complete cases as in an interview.", meta: `${architecture.length + 1} parts, 1 exercise, 3 designs, a quiz`, parts: [...architecture, quizPart("be-quizdesign", "Backend design", quiz.architecture, architecture)] },
  ],
};
