import type { Track } from "../types";
import { browser } from "./browser";
import { interfaces, quality } from "./quality";
import { react } from "./react";

export const frontend: Track = {
  name: "Frontend", short: "Frontend", page: "frontend", last: "lastFrontend", ids: "fe-",
  about: "What the browser and React really do, with experiments that run in this page, and interview questions for each topic.",
  sections: [
    { title: "Browser and JavaScript", about: "From HTML to pixels, closures and references, events, CSS layout.", meta: `${browser.length} parts, 1 exercise`, parts: browser },
    { title: "React and data", about: "Rendering, state, loading data, and where pages are created.", meta: `${react.length} parts, 1 exercise`, parts: react },
    { title: "Quality", about: "Performance, accessibility and security.", meta: `${quality.length} parts, 2 exercises`, parts: quality },
    { title: "Complete interfaces", about: "Two design cases as in an interview: a search field and an AI assistant.", meta: `${interfaces.length} parts, 1 exercise, 2 designs`, parts: interfaces },
  ],
};
