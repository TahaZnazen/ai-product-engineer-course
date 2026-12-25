# How to write a lesson

Lessons 1 to 3 are the model. Read one completely before you write.

## The reader

A software engineer with years of JavaScript and TypeScript, new to AI, reading English as a second language. They want to use this at work and get paid for it. They are clever and short of time.

An early version of one lesson failed because it explained how a loop works and never why anyone needs one. So every new idea answers four questions, in this order: **what problem made it necessary, what is it, when do you use it, when do you not.**

## The shape

A lesson has 10 to 12 parts. One part is one screen with one idea. Its last lines are the sentence worth remembering (`keep`).

| Part | What it does |
|---|---|
| First | Opens with a real event or a problem, then lets the reader touch it |
| Middle | One idea each. At least every second part has something to play with, a question or an exercise |
| On the job | The tools that teams really use, when to choose each, and real code |
| Quiz | 10 situations from work, each linked to the part that explains it |
| Project | The next piece of the reader's own repo, what can be sold with it, questions to answer aloud, sources |

Three code exercises per lesson. Each is a function the reader will really use at work.

## The voice

- Tell it as a story: what people tried, why it broke, what they did next. Then the mechanism. Chip Huyen's books are a good example of the approach. Never copy text.
- Short sentences and plain words. Explain a term in the sentence where it first appears.
- Show before you name. The reader sees the thing happen, then learns what it is called.
- Use numbers and small worked examples in place of adjectives.
- Say where an idea stops working. Every technique has a "do not use this when".
- No hype, no emoji, no "simply" or "just", no summary of what was said a moment ago.

## Parts told as a story

**Do not write new parts like this.** The owner tried it and found it too childish: characters and comparisons hide the terms that an engineer needs at work and in an interview. The parts in `content/db/tables.tsx` and `content/backend/request.tsx` still have this form.

The form being tried now is `content/backend/idempotency.tsx`: the proper term from the first line with one plain sentence that explains it, real systems as examples, the options with when to use each, what fails in production, and at the end an interview question, a strong answer and the follow-up questions. The steps, the predictions, the simulations and the exercises stay. Ask the owner about it before you convert other parts.

The old form:

- One story runs through the whole section, with people who have names and small, real problems.
- One idea on each screen, and 5 to 10 screens in a part.
- The reader guesses first. Each choice gets its own answer, also the wrong ones, and nobody is made to feel stupid.
- It breaks in front of the reader, with real rows or a real query.
- The name of the idea comes at the end, when the reader already has it. Never put it, or the sentence to remember, on the first screen.
- Then the same idea in other situations, an answer in the reader's own words, and an open question that starts the next part.

How it sounds: like a colleague who explains it at your desk. Use contractions and "I'd do this, because". Let short and long sentences mix. A little humour is welcome. Avoid the tricks that make text sound like a machine: "not X, but Y", a dramatic one-line sentence at the end of a paragraph, three of everything, and a lesson after each example.

## Facts

- Open the primary source and link it at the end of the lesson. If you read only the abstract, do not claim more than the abstract says.
- Every number has a source, or the text says it is an estimate or a made-up example. Never invent a result, a client or a quote.
- Label what a vendor says about its own product.
- Prices, model names and API details change. Check the official page on the day you write, and put the date next to a price.
- Never present the output of a stand-in as the performance of a real model.

## Quizzes

- Ask what to do in a situation, not what a word means.
- Wrong answers are mistakes that a good engineer could make. Each explanation says why it is tempting or what goes wrong, not only "no".
- The right answer must not be visible from its length or its tone.

## Exercises

- The starting code runs, prints something useful and does not pass. `npm test` checks this, and that your answer passes.
- Test names say what is expected in plain words. A failure shows what came back and what was wanted.
- Two or three hints. The first gives a direction, the last nearly gives it away.
- Exercises run without a key and without the network. Work that needs a real model belongs in the project part.

## Code samples

Put them in `content/snippets.ts`, so that `node scripts/check-snippets.ts` can type-check them against the real packages. Prefer code that a reader can paste into work.

## Before you say it is finished

1. `npm run verify` and the full playthrough in `AGENTS.md` pass.
2. You looked at screenshots of every new part in light and dark mode, and at 375 px wide.
3. You read the text once as the reader above. Every unknown word is explained, and every part has a reason to exist.
4. You opened every source link and it says what the lesson claims.

## The lessons still to write

The owner has a private plan with the full details. Ask for it before you start one of these.

| Lesson | The question it answers |
|---|---|
| 5. Context, caching and cost | Why does cost grow with every step of the loop? |
| 6. Retrieval, and when to skip it | When does putting the whole document in the prompt beat retrieval? |
| 7. Security and human approval | When is human approval only theatre? |
| 8. Connecting to client systems | Why is MCP not a security layer? |
| 9. Crash recovery and attack | What happens if it crashes between doing the work and recording it? |
| 10. Going live with approval | What would justify a second agent? |
| 11. Choosing models | Why will fine-tuning not teach a model a company's facts? |
| 12. Handover | Why should a client not just buy a product? |
