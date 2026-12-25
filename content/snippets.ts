/** Every code sample shown in the lessons. scripts/check-snippets.ts type-checks the .ts ones against the real packages. */
export const snippets = {
  "cache-check.ts": `
import Anthropic from "@anthropic-ai/sdk";
import assert from "node:assert";
import { readFile } from "node:fs/promises";

const client = new Anthropic(); // reads ANTHROPIC_API_KEY
const rules = await readFile("rules.md", "utf8"); // 512 tokens or more, or nothing is stored

async function ask(question: string) {
  const { usage } = await client.messages.create({
    model: "claude-opus-5-6",
    max_tokens: 4000,
    system: [{ type: "text", text: rules, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: \`Time: \${new Date().toISOString()}\\n\\n\${question}\` }],
  });
  return usage;
}

await ask("Why can a payment be too short?");
const second = await ask("And why too long?");
console.log(second.cache_read_input_tokens, "read,", second.cache_creation_input_tokens, "written,", second.input_tokens, "without a cache");
assert((second.cache_read_input_tokens ?? 0) > 0, "The second request reads nothing from the cache.");
`,
  "hybrid.sql": `
create extension if not exists vector;
create table passages (
  id bigint generated always as identity primary key,
  team_id int not null,                       -- who may read it
  contract text not null, clause text not null, body text not null,
  words tsvector generated always as (to_tsvector('english', body)) stored,
  embedding vector(128) not null              -- as many numbers as your model gives
);
create index on passages using gin (words);
create index on passages using hnsw (embedding vector_cosine_ops);

-- The query. $1 question, $2 its embedding, $3 teams of the user, $4 contract number or null
with allowed as (
  select * from passages where team_id = any($3::int[]) and ($4::text is null or contract = $4)
), terms as (                                 -- one matching word is enough
  select replace(plainto_tsquery('english', $1)::text, '&', '|')::tsquery as q
), by_words as (
  select id, row_number() over (order by ts_rank(words, q) desc, id) as place
  from allowed, terms where words @@ q order by place limit 30
), by_meaning as (
  select id, row_number() over (order by embedding <=> $2::vector, id) as place
  from allowed order by place limit 30
)
select p.contract, p.clause, p.body, sum(1.0 / (60 + r.place)) as score
from (select * from by_words union all select * from by_meaning) r join passages p using (id)
group by p.id order by score desc, p.id limit 5;
`,
  "first-call.ts": `
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic(); // reads your key from the environment

const reply = await client.messages.create({
  model: "claude-opus-5-6",
  max_tokens: 16000,
  messages: [{ role: "user", content: "In one sentence: what is a credit note?" }],
});

if (reply.stop_reason !== "end_turn") throw new Error(\`stopped early: \${reply.stop_reason}\`);
for (const block of reply.content) if (block.type === "text") console.log(block.text);
console.log(reply.usage.input_tokens, "in,", reply.usage.output_tokens, "out"); // log this on every call
`,
  "count.ts": `
import Anthropic from "@anthropic-ai/sdk";
import { readFileSync } from "node:fs";

const client = new Anthropic();
const { input_tokens } = await client.messages.countTokens({
  model: "claude-opus-5-6",
  messages: [{ role: "user", content: readFileSync("email.txt", "utf8") }],
});
console.log(input_tokens);
`,
  "extract.ts": `
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

const Invoice = z.object({
  supplier: z.string(),
  number: z.string().nullable(),
  date: z.iso.date().nullable(),
  currency: z.enum(["TND", "EUR", "USD"]).nullable(),
  totalMinor: z.int().nullable().describe("Total to pay, in the smallest unit. 1 TND = 1000, 1 EUR = 100"),
});

const client = new Anthropic();

export async function readInvoice(text: string) {
  const reply = await client.messages.parse({
    model: "claude-opus-5-6",
    max_tokens: 16000,
    system: "Copy the fields from the invoice. If a field is not shown, use null. Never guess.",
    messages: [{ role: "user", content: text }],
    output_config: { format: zodOutputFormat(Invoice) },
  });
  if (reply.stop_reason !== "end_turn" || !reply.parsed_output) throw new Error(\`no usable output: \${reply.stop_reason}\`);
  return reply.parsed_output; // typed: { supplier: string; number: string | null; ... }
}
`,
  "any-model.ts": `
import { generateText, Output } from "ai";
import { z } from "zod";

const { output } = await generateText({
  model: "openai/gpt-6-astra", // change this one line to try another company's model
  output: Output.object({ schema: z.object({ supplier: z.string(), number: z.string().nullable() }) }),
  prompt: "Invoice A-1042 from Atlas Paper",
});
console.log(output.supplier);
`,
  "invoice.eval.test.ts": `
import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { readInvoice } from "./extract";

type Case = { id: string; text: string; expected: { number: string | null; totalMinor: number | null } };
const cases: Case[] = JSON.parse(readFileSync("cases.json", "utf8"));

test.each(cases)("$id", async ({ text, expected }) => {
  const got = await readInvoice(text);
  expect(got).toMatchObject(expected);
}, 60_000); // model calls are slow
`,
  "promptfooconfig.yaml": `
description: Sort support messages
prompts:
  - "Answer with one word, refund, address or other: {{message}}"
providers:
  - anthropic:messages:claude-opus-5-6
tests:
  - description: angry customer
    vars:
      message: "THIS IS A JOKE. Refund me now."
    assert:
      - type: equals
        value: refund
  - description: moved house
    vars:
      message: "I moved. Where will my parcel go?"
    assert:
      - type: equals
        value: address
`,
  "eval.yml": `
name: AI tests
on:
  pull_request:
    paths: ["prompts/**", "src/**", "cases.json"]
jobs:
  eval:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v6
        with: { node-version: 24 }
      - run: npm ci
      - run: npx vitest run
        env:
          ANTHROPIC_API_KEY: \${{ secrets.ANTHROPIC_API_KEY }}
`,
  "protect-migrations.ts": `
import { existsSync, readFileSync } from "node:fs";
import { relative } from "node:path";

function block(reason: string): never {
  console.error(reason); // the agent reads this text
  process.exit(2); // 2 blocks the edit
}

let path = "";
try {
  path = JSON.parse(readFileSync(0, "utf8")).tool_input.file_path;
} catch {
  block("Blocked: the hook could not read its input.");
}
if (typeof path !== "string" || path === "") block("Blocked: no file path.");

const inside = relative(process.env.CLAUDE_PROJECT_DIR ?? process.cwd(), path).replaceAll("\\\\", "/");
if (inside.startsWith("db/migrations/") && existsSync(path)) {
  block("Blocked: old migrations are never edited. Add a new migration file.");
}
`,
  "hook-settings.json": `
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          { "type": "command", "command": "node \\"$CLAUDE_PROJECT_DIR\\"/.claude/hooks/protect-migrations.ts" }
        ]
      }
    ]
  }
}
`,
  "permission-settings.json": `
{
  "permissions": {
    "allow": ["Bash(npm test)", "Bash(npm run lint)"],
    "ask": ["Bash(git push *)"],
    "deny": ["Read(./.env)", "Read(./secrets/**)"]
  }
}
`,
  "migrate.sh": `
#!/usr/bin/env bash
set -euo pipefail
mkdir -p results

while read -r file; do
  name=$(echo "$file" | tr '/' '_')
  claude -p "Move $file from the old logger to src/log.ts. Change nothing else. Run: npx vitest related --run $file" \\
    --allowedTools "Read,Edit,Bash(npx vitest related *)" \\
    --permission-mode dontAsk \\
    --max-turns 20 \\
    --max-budget-usd 1 \\
    --output-format json < /dev/null > "results/$name.json" || echo "$file" >> failed.txt
done < files.txt
`,
} as const;
