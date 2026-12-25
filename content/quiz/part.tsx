import { Quiz } from "@/components/blocks";
import type { Part } from "../types";
import type { Asked } from "./make";

/** The quiz at the end of a section: at least one question for each of its parts. */
export const quizPart = (id: string, title: string, questions: Asked[], parts: Part[]): Part => ({
  id, nav: "Quiz", title: `Quiz: ${title}`, body: <>
    <p className="lead">{questions.length} situations from work, one or more for each part. The questions come back later on the page <a href="#repeat">Repeat</a>, and the ones you got wrong come back first.</p>
    <Quiz questions={questions} names={Object.fromEntries(parts.map((p) => [p.id, p.nav]))} />
  </>,
});
