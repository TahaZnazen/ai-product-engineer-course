import { quizPart } from "../quiz/part";
import * as quiz from "../quiz/frontend";
import type { Track } from "../types";
import { browser } from "./browser";
import { interfaces, quality } from "./quality";
import { react } from "./react";

export const frontend: Track = {
  name: "Frontend", short: "Frontend", page: "frontend", last: "lastFrontend", ids: "fe-",
  about: "What the browser and React really do, with experiments that run in this page, and interview questions for each topic.",
  sections: [
    { title: "Browser and JavaScript", about: "From HTML to pixels, closures and references, events, CSS layout.", meta: `${browser.length + 1} parts, 1 exercise, a quiz`, parts: [...browser, quizPart("fe-quizbrowser", "Browser and JavaScript", quiz.browser, browser)] },
    { title: "React and data", about: "Rendering, state, loading data, and where pages are created.", meta: `${react.length + 1} parts, 1 exercise, a quiz`, parts: [...react, quizPart("fe-quizreact", "React and data", quiz.react, react)] },
    { title: "Quality", about: "Performance, accessibility and security.", meta: `${quality.length + 1} parts, 2 exercises, a quiz`, parts: [...quality, quizPart("fe-quizquality", "Quality", quiz.quality, quality)] },
    { title: "Complete interfaces", about: "Two design cases as in an interview: a search field and an AI assistant.", meta: `${interfaces.length + 1} parts, 1 exercise, 2 designs, a quiz`, parts: [...interfaces, quizPart("fe-quizcases", "Complete interfaces", quiz.interfaces, interfaces)] },
  ],
};
