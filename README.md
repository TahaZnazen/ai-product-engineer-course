# Course app

An interactive course on building AI products. Lessons, quizzes and code exercises that run in the browser.

    npm install
    npm run dev          # http://localhost:3000
    npm test             # every exercise: the answer passes, the starting code does not
    npm run check        # types
    npm run verify       # every check except the browser playthrough
    npm run build        # a static site in out/, ready for Vercel, Netlify or any web server

- `content/lessonN.tsx` holds the text and quizzes, `content/labs/lessonN.ts` the exercises and their tests.
- `content/agents*.tsx`, `content/habits.ts` and `content/terms.ts` hold the separate track "Working with agents" and its self-test.
- `content/db/` holds the course about databases. A real Postgres runs in the page with [PGlite](https://github.com/electric-sql/pglite), Apache licence.
- `content/front/` holds the course about frontend work.
- `content/system/` holds the course about system design.
- `content/backend/` holds the course about backend work. The small server that answers in the page is `content/backend/server.ts`.
- `content/snippets.ts` holds the code samples. `node scripts/check-snippets.ts` checks them against the real packages.
- `node tests/play.e2e.mjs out 1` plays lesson 1 like a learner (needs Playwright, and `node scripts/relative.ts` after the build).
- Your progress is stored in your browser. There is no server and no account.
- Learner code runs in a Web Worker and stops after 5 seconds.
- Colours are [Flexoki](https://stephango.com/flexoki) by Steph Ango, MIT licence. `node scripts/check-colours.ts` measures the contrast in light and dark mode.
- Working on it with a coding agent, or writing a lesson? Start with `AGENTS.md` and `docs/writing-lessons.md`.
