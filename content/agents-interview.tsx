import { Aloud, Check, Sort, Story, Table, Todo } from "@/components/blocks";
import { Drill, Terms } from "@/components/agents";
import type { Part, Section } from "./types";

const parts: Part[] = [
  { id: "wa-ivstart", nav: "How to answer", title: "They do not test your vocabulary", keep: "Say what it is, when you use it, and when you do not. Then give one example of your own.", body: <>
    <p className="lead">&quot;What is a subagent?&quot; Two candidates answer. The first gives a perfect definition. The second says: &quot;A helper with its own context. I use one for reading a lot of files. For my last migration it was the wrong choice, because every step depended on the one before.&quot; Whom would you like to work with?</p>
    <p>Everybody can read a definition the evening before. The question behind the question is: <b>have you done this, and did you notice its limits?</b> So build each answer from four short parts:</p>
    <Table head={["Part", "Example: prompt caching"]} rows={[
      ["What it is, in one sentence", "The provider keeps the beginning of a request, so that reading it again is cheap."],
      ["The problem it solves", "An agent sends the same long text at every step."],
      ["Where it stops working", "If something changes at the beginning, for example the time, everything is read again at full price."],
      ["What you did", "Your own case, with a number if you have one."]]} />
    <p>This takes about 40 seconds. Then stop, and let them ask.</p>
    <h2>Which answer is stronger?</h2>
    <Sort id="was.iv" groups={["Strong", "Weak"]} items={[
      { t: "\"We tried three agents. One agent with a better check was cheaper and just as good, so we went back.\"", a: 0, why: "A comparison, a result and a decision against the fashionable solution." },
      { t: "\"I always use the latest model, because quality is important to me.\"", a: 1, why: "No reason, no comparison, no price." },
      { t: "\"I do not know this term. Is it similar to a queue between agents?\"", a: 0, why: "Honest, and it shows how you think. Much better than an invented definition." },
      { t: "\"AI makes me ten times faster.\"", a: 1, why: "The next question is: how did you measure this?" },
      { t: "\"It worked in 17 of 20 cases. The three failures were all scanned documents.\"", a: 0, why: "You know the number, and you know where it breaks." },
      { t: "\"We solved prompt injection with a good system prompt.\"", a: 1, why: "It shows that you do not know the limits of the problem." }]} />
    <p>Do not invent a project or a number. A follow-up question will find it. &quot;I have only tried this in a small project of my own&quot; is a good sentence, if you can then say what you learned.</p>
    <p className="small">This part is a judgement about good answers. It is not based on a study of interviews.</p>
  </> },
  { id: "wa-ivmodel", nav: "The model", title: "Terms: the model and its context", keep: "Nearly every question about context comes back to two things: cost and attention.", body: <>
    <p className="lead">First say your own answer aloud. Then read. The follow-up question is closed, so that you can try that one too.</p><Terms group="model" /></> },
  { id: "wa-ivagent", nav: "Agents", title: "Terms: agents and their tools", keep: "The model asks, and your program acts. Most good answers about agents start there.", body: <>
    <p className="lead">These words are used loosely, also by experts. It is a good habit to say what you mean by them: &quot;By an agent I mean a model that chooses its next step itself.&quot;</p><Terms group="agent" /></> },
  { id: "wa-ivproof", nav: "Proof", title: "Terms: proving that it works", keep: "Never give a score without the number of cases and something to compare it with.", body: <>
    <p className="lead">Many candidates can build a demonstration. Few can say how good it is. If you have time to prepare only one group well, take this one. Lesson 3 has the details.</p><Terms group="proof" /></> },
  { id: "wa-ivsafe", nav: "Safety", title: "Terms: safety and control", keep: "Do not promise that it cannot happen. Say how small the damage is when it does.", body: <>
    <p className="lead">These questions often come from the person who has to sign. They do not want to hear that everything is safe. They want to know what happens when something goes wrong.</p><Terms group="safety" /></> },
  { id: "wa-drill", nav: "Practice", title: "Say all of them aloud", keep: "If you can explain it in two sentences to somebody who does not program, you have understood it.", body: <>
    <p className="lead">Now without looking. Say your answer aloud, then compare. Press &quot;Not yet&quot; without shame: the term comes back later.</p>
    <Drill />
    <p>Speak, do not only think. In your head, every answer sounds complete. This is even more important if the interview is not in your first language: practise the sentences, not only the ideas.</p></> },
  { id: "wa-ivopen", nav: "Open questions", title: "The questions without a right answer", keep: "Ask first, start simple, name the risk, and say how you would measure it.", body: <>
    <p className="lead">&quot;Our support team gets 2,000 emails a day. How would you use AI?&quot; There is no correct answer. They want to see the order in which you think.</p>
    <Table head={["Step", "What you say"]} rows={[
      ["1. Ask", "What takes the most time today? What happens when an answer is wrong? Do we have old emails with good answers?"],
      ["2. The smallest useful version", "Sort the emails and suggest an answer. A person sends it."],
      ["3. Why not more", "The steps are known, so I would not start with an agent."],
      ["4. The risk", "A wrong promise about money. So the system never promises a refund by itself."],
      ["5. Proof", "100 old emails, compared with the answers of the team. And every week, a sample of new ones."],
      ["6. The next step", "If one kind of email is right in nearly all cases, let the system answer this kind alone."]]} />
    <h2>Practise these</h2>
    <Aloud items={[
      ["How would you introduce coding agents in a team of eight?", "I would start with two people who want it, and one project with good tests. In the first two weeks we collect what goes wrong. From that we write a short instruction file, one or two skills and the rules that must not be broken, all in the repository. Everybody stays responsible for what they merge. We compare a few finished tasks before and after. Then the others follow. I would not begin with a goal such as \"50% of the code by AI\", because this number can grow while the work gets worse."],
      ["Tell me about a time when an agent failed.", "Use a real case. A good structure: what I asked for, what it did, how I noticed, which part of my setup should have caught it, and what I changed. The last two are the important ones. If you say that nothing ever failed, they will think that you did not look."],
      ["Our agent works in the demo and fails in production. What do you do?", "I read real runs, about 50 failed ones, and note the first thing that went wrong in each. Then I group them. Often it is information that was missing in production, and not the model. The largest group becomes a test set, and only then do I change something. So I can show that it got better."],
      ["Would you let an agent send refunds?", "Not at the beginning. First it prepares them and a person approves. The limit for amounts is in the code, and each refund has a key, so that it cannot be sent twice. After some months with numbers, I would allow small amounts automatically. For large ones, the person stays."],
      ["Which tool is the best at the moment?", "I can tell you which one I use, and what I compared. But the answer changes every few months. So I keep a set of my own tasks. With it, I can test a new tool in an afternoon."],
      ["What do you not use AI for?", "Have your own answer ready. For example: decisions that I have to defend myself, and code that I would not be able to check. This question tests whether you have limits, not which ones."]]} />
    <Check id="wac.iv" q="You have two minutes for the question about the 2,000 emails. How do you begin?" o={[["With a question: \"What happens today when somebody gets a wrong answer?\"", "The answer changes the design. It also shows that you think about the business first.", true], ["With the architecture: \"I would use an orchestrator with four agents.\"", "You have solved a problem that you do not know yet."], ["With the tools that you know best, so that they see your experience from the beginning.", "They wanted to hear how you decide, not what you own."]]} />
  </> },
  { id: "wa-ivlast", nav: "Your stories", title: "Prepare four stories, not forty answers", keep: "Four true stories with a number in each will answer most questions.", body: <>
    <p className="lead">You cannot prepare for every question. But most of them can be answered with one of four stories from your own work. If you did the projects in this track, you already have them.</p>
    <Todo id="wat.iv" items={[
      <><b>Something you measured.</b> For example the comparison of one agent with several. What did you expect, and what came out?</>,
      <><b>Something that failed.</b> How did you notice, and which check exists now because of it?</>,
      <><b>Something you left out.</b> A tool, a second agent, a feature. Why was the simple way better?</>,
      <><b>Something you made safe.</b> A hook, a permission, a limit. Which way around it is still open?</>,
      <>Write each story in five sentences. Say it aloud, and take the time: 90 seconds at most.</>,
      <>Remove names of clients and internal details. &quot;A shop with 40 employees&quot; is enough.</>,
      <>Prepare two questions for them. For example: &quot;How do you find out today whether an AI feature works?&quot;</>]} />
    <Story><p><b>Do not use this page to pretend.</b> The terms help you to say what you know in the words that others use. They cannot replace having done it. If a story is missing, do the project first.</p></Story>
    <h2>Where this comes from</h2>
    <p>The definitions follow the sources of the sections before. For exact wording, two are useful: the <a href="https://code.claude.com/docs/en/glossary">glossary of Claude Code</a> and <a href="https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents">Anthropic&apos;s article about evals</a>, which explains trials, graders, pass@k and pass^k. Other companies use some of these words differently. Ask when you are not sure.</p>
    <p className="small">Opened on 24 December 2026. The answers and the advice in this section are written for this course.</p>
  </> },
];
export const interview: Section = { title: "Interview", about: "The terms that people expect, each with a plain answer and a likely follow-up question.", meta: "8 parts, 28 terms to practise aloud", parts };
