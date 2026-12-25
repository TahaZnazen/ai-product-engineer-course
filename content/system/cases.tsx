import { Table } from "@/components/blocks";
import { Designer } from "@/components/design";
import { Lab } from "@/components/lab";
import { Buckets, Guess, Interview, Reveal, Rows, Story } from "@/components/story";
import { ServeBench } from "@/components/sys";
import type { Part } from "../types";

/* Complete cases. Always the same way: task, numbers, decisions, failures, interview. The decisions are in designs.ts. */
const Sources = ({ children }: { children: React.ReactNode }) => <p className="small">Sources: {children}. Checked in December 2026 through a web search that quotes them. I couldn't open the pages from here.</p>;
const Decide = ({ id }: { id: string }) => <><p>Five decisions. Each choice shows its consequence, and you can change it at any time.</p><Designer id={id} /></>;

const Short = () => <Story id="p-case-short" screens={[
  { h: "The task", need: ["ask"], next: "The numbers", body: <>
    <p><b>"Design a URL shortener like bit.ly."</b> The classic first question: small enough for 30 minutes, with a surprise in every corner. What do you clarify?</p>
    <Buckets k="ask" groups={["Changes the design", "Ask later"]} items={[
      { t: <>How many links are created, and how often is each one opened?</>, a: 0, why: "It shows that reading is the main task." },
      { t: <>Do links expire? Can their target be changed?</>, a: 0, why: "It decides between a permanent and a temporary redirect, and how long you may cache." },
      { t: <>Do customers need statistics?</>, a: 0, why: "Statistics produce more data than the links themselves." },
      { t: <>Should there be a QR code?</>, a: 1, why: "It can be created from the link at any time." }]} />
    <p>Assume: 100 million new links per month, 100 clicks per link on average, links live for years, statistics per day and country.</p>
  </> },
  { h: "The numbers", need: ["load"], next: "Decide", body: <>
    <p>100 million links per month are about 40 per second. With 100 clicks each: how many redirects per second?</p>
    <Guess k="load" right={1} inOrder o={[
      ["About 400", <p key="1">Multiply again: 40 links per second with 100 clicks each.</p>],
      ["About 4,000", <p key="2">Yes, and perhaps 20,000 at peak. One lookup by key each. That's a job for a cache, and 80% or more of the clicks will hit a small number of links.</p>],
      ["About 400,000", <p key="3">Two zeros too many.</p>]]} />
    <Rows name="size of the code, with 62 characters (a-z, A-Z, 0-9)" head={["length", "possible codes"]} rows={[["5", "916 million"], ["6", "57 billion"], ["7", "3.5 trillion"]]} />
    <p>With 1.2 billion links per year, 6 characters last for decades. 7 leave space for codes that nobody can guess easily.</p>
  </> },
  { h: "Decide", next: "What if it fails?", body: <Decide id="short" /> },
  { h: "What if it fails?", need: ["fail"], next: "Interview", body: <>
    <Buckets k="fail" groups={["Users notice nothing", "Users notice it"]} items={[
      { t: <>The job that adds up statistics is down for an hour</>, a: 0, why: "The events wait in the log. Afterwards, it catches up. This is why statistics don't belong in the redirect." },
      { t: <>The cache is empty after a restart</>, a: 1, why: "Suddenly the database gets all requests. Protect it: only one load per key at a time, a limit, and warming up the most popular links." },
      { t: <>The database can't be written for five minutes</>, a: 0, why: "Existing links work from cache and replicas. Only creating new ones fails. Reading and writing have different availability, and you can say so in the requirements." },
      { t: <>A blocked link stays in the CDN</>, a: 1, why: "For as long as the cache time. So keep it short, and purge the entry when you block a link." }]} />
  </> },
  { h: "Interview", body: <Interview ask="Explain your URL shortener in one minute." answer={<>"Reading is about 100 times more frequent than writing. An API creates a unique number, writes it in base 62 and stores code and URL. A click looks in the cache, then in the database, and answers with a 302, so that links can be changed and blocked. The click goes as an event to a log and is added up in the background. Targets are checked for abuse, also later. If it grows, I divide by code, because every query contains it, and move the redirect to the CDN."</>}
    more={[
      ["How do several servers create unique numbers?", "Each one takes a block, for example 10,000 numbers, from a counter in the database. A restart loses the rest of a block, which doesn't matter."],
      ["Counting up makes codes predictable. Is that a problem?", "Somebody can go through all links and read the targets, and some contain private addresses. So I mix the number with a reversible function and a secret, or use random codes with a unique constraint."],
      ["A customer wants an own name such as /summer-sale.", "The same table, with the name as code. The primary key prevents duplicates. Own names contain characters that generated codes never have, such as a hyphen, so the two can't collide."],
      ["How do you delete expired links?", "The redirect checks the date, so they stop at once. A job deletes the rows later in small batches."]]}
    keep="One lookup by key, cached. Everything else happens beside the redirect." /> },
]} />;

const Feed = () => <Story id="p-case-feed" screens={[
  { h: "The task", need: ["ask"], next: "The numbers", body: <>
    <p><b>"Design the news feed of a social network."</b> The central question in this task: do you do the work when somebody <i>writes</i> or when somebody <i>reads</i>? What do you need to know for that?</p>
    <Buckets k="ask" groups={["Changes the design", "Ask later"]} items={[
      { t: <>How many followers do accounts have, on average and at most?</>, a: 0, why: "The average allows preparing the feed. The maximum forbids it for some accounts." },
      { t: <>Sorted by time or by relevance?</>, a: 0, why: "Relevance needs candidates and a second step that sorts them. A finished list isn't enough." },
      { t: <>How quickly must a new post appear?</>, a: 0, why: "If a minute is allowed, a queue can absorb peaks." },
      { t: <>How many characters may a post have?</>, a: 1, why: "It changes nothing in the structure." }]} />
    <p>Assume: 200 million users per day, 300 followed accounts on average, two posts per user and week, newest first, a delay of up to a minute.</p>
  </> },
  { h: "The numbers", need: ["fan"], next: "Decide", body: <>
    <p>200 million × 2 per week are about 660 posts per second. Each one is added to the lists of 300 followers on average. How many list entries per second?</p>
    <Guess k="fan" right={2} inOrder o={[
      ["About 2,000", <p key="1">660 × 300 is much more.</p>],
      ["About 20,000", <p key="2">One zero is missing: 660 posts, each for 300 people.</p>],
      ["About 200,000", <p key="3">Yes. It sounds like a lot, but these are small writes to memory that can be divided well. This multiplication is called <b>fan-out</b>. The problem is a single post by an account with 50 million followers: at this speed, it alone occupies everything for four minutes.</p>]]} />
    <Table head={["", "Work when writing", "Work when reading"]} rows={[
      ["Opening the feed", "Fast, one list", "Slow, 300 lookups"],
      ["Posting", "Expensive, one entry per follower", "Cheap, one row"],
      ["Inactive users", "Work for nobody", "No work"],
      ["Fits", "Many readers, normal accounts", "Few readers, very large accounts"]]} />
  </> },
  { h: "Decide", next: "Merge the lists", body: <Decide id="feed" /> },
  { h: "Merge the lists", next: "Interview", body: <Lab id="sd-merge"><p>When reading, the prepared list and the newest posts of some large accounts have to become one feed. All of them are sorted already. Use that.</p></Lab> },
  { h: "Interview", body: <Interview ask="Explain your news feed in one minute." answer={<>"People read far more often than they post, so I prepare the feed when somebody writes. A post is saved, and workers add its id to the lists of the active followers, in memory, at most 500 entries. Accounts with very many followers are excluded, and their posts are merged in when reading. The list contains only ids. Posts, counters and pictures come from caches and the CDN. If a list is lost, it's built again from the database. Scrolling uses a cursor and no page numbers."</>}
    more={[
      ["From how many followers do you treat an account as large?", "I'd measure it. The limit is where preparing costs more than merging for all readers. It can also depend on the current load. Sources about Twitter name different numbers, so I wouldn't quote one."],
      ["Somebody unfollows an account. What happens to the list?", "Filter when reading: compare the authors with the current list of followed accounts. Cleaning up can happen later. The same goes for blocked people, where it must work at once."],
      ["How would you add ranking?", "The list becomes a source of candidates. A service scores some hundred of them with signals such as closeness, age and topic, and returns 20. The score is calculated when reading, because it changes with time."],
      ["How do you test whether the new ranking is better?", "With an experiment: a small random part of the users gets it, and I compare a measure that was agreed on before, for example how many come back after a week. Clicks alone reward clickbait."]]}
    keep="Do the work on the side that happens less often, and treat the few extreme cases separately."><Sources><a href="https://highscalability.com/the-architecture-twitter-uses-to-deal-with-150m-active-users/">High Scalability on Twitter's timelines</a>, <a href="https://www.infoq.com/presentations/Twitter-Timeline-Scalability">InfoQ, Timelines at Scale</a></Sources></Interview> },
]} />;

const Drive = () => <Story id="p-case-drive" screens={[
  { h: "The task", need: ["ask"], next: "The numbers", body: <>
    <p><b>"Design a service like Dropbox."</b> Files on several devices, always the same everywhere. The difficult part isn't the storage. What is it?</p>
    <Guess k="ask" right={1} o={[
      ["To store petabytes", <p key="1">Object storage solves that. You pay for it and don't build it.</p>],
      ["To agree on one state", <p key="2">Yes, also when devices are offline. A laptop works on a plane, a phone deletes a folder, a colleague renames it. Later, everybody must see the same, and nobody may lose work.</p>],
      ["To show previews of all file types", <p key="3">Work, but no design problem: a job per file.</p>]]} />
    <p>Assume: 50 million users, 100,000 files per active user at most, files up to 50 GB, works offline, old versions for 30 days.</p>
  </> },
  { h: "The numbers", need: ["block"], next: "Decide", body: <>
    <p>A presentation of 200 MB is divided into blocks of 4 MB. Somebody changes one picture and saves. How much is uploaded, if the change lies within one block?</p>
    <Guess k="block" right={0} o={[
      ["4 MB", <p key="1">Yes, 2% of the file. And after an interruption, the client continues with the missing blocks.</p>],
      ["200 MB", <p key="2">Without blocks.</p>],
      ["Only the picture", <p key="3">The client doesn't know the format. It sees bytes.</p>]]} />
    <Reveal k="shift" label="And if a byte is inserted at the beginning?">
      <p>Then everything moves by one byte, all blocks are different, and everything is uploaded again. Better clients cut where the <i>content</i> has a certain pattern and not after a fixed number of bytes. This is called <b>content-defined chunking</b>. After the inserted byte, the cuts are at the same places as before. Many formats, such as zip-based Office files, change completely with each save. There, nothing helps.</p></Reveal>
  </> },
  { h: "Decide", next: "What if it fails?", body: <Decide id="drive" /> },
  { h: "What if it fails?", need: ["fail"], next: "Interview", body: <>
    <Buckets k="fail" groups={["Solved by the design", "Needs more"]} items={[
      { t: <>The upload stops after 30 of 50 blocks</>, a: 0, why: "The version isn't visible yet. The client asks which blocks are missing and sends 20." },
      { t: <>The signal about a change doesn't reach the phone</>, a: 0, why: "At the next question, the phone gets all changes since its last number." },
      { t: <>Malware encrypts all files on a laptop, and the changes are synchronised</>, a: 1, why: "The system works as designed and spreads the damage. You need versions for 30 days, a way to restore a whole folder to a point in time, and an alarm for unusual mass changes." },
      { t: <>A client with a bug deletes 80,000 files</>, a: 1, why: "Deletion only marks the entry, so it can be undone. In addition, ask before very large deletions." }]} />
  </> },
  { h: "Interview", body: <Interview ask="Explain your file synchronisation in one minute." answer={<>"Files are divided into blocks that are named by their hash. The client uploads only missing blocks directly to object storage. Then it commits a new version in the database, with the version it started from. Each space has an increasing change number. Other devices get a signal and ask for all changes since their last number, so a lost signal does no harm. If two people changed the same version, both files are kept. Deleted files and old versions remain for 30 days."</>}
    more={[
      ["How do you share a folder with another person?", "The folder becomes a space of its own with members and roles. Then \"changes since n\" and permissions work per space. The check happens at every request, also for downloads."],
      ["Why change numbers and not timestamps?", "Clocks differ, and two changes can have the same time. A number that is assigned in the transaction gives one order without gaps in what a client sees."],
      ["How would Google Docs be different?", "There, people edit the same text at the same time. The unit isn't a file version but a single operation, merged with operational transformation or CRDTs, over WebSockets."],
      ["How do you delete blocks safely?", "A job looks for blocks that no version uses and that are older than some days. The waiting time protects uploads in progress, whose version isn't committed yet."]]}
    keep="Content first, then the entry that makes it visible. Number the changes, and every client can catch up." /> },
]} />;

const Gateway = () => <Story id="p-case-gateway" screens={[
  { h: "The task", need: ["ask"], next: "How models are served", body: <>
    <p><b>"Twelve teams in our company use language models. Design a common platform."</b> A question for AI product engineers that many companies are facing. What hurts without a platform?</p>
    <Buckets k="ask" groups={["A reason for a platform", "No reason"]} items={[
      { t: <>One team starts an experiment, and the support assistant of another team gets 429 errors</>, a: 0, why: "The limit of the provider applies to the whole account. Somebody has to divide it." },
      { t: <>The bill has doubled, and nobody knows why</>, a: 0, why: "Costs must be assigned to a team and a purpose." },
      { t: <>Every team should write the same prompts</>, a: 1, why: "Prompts belong to the product. A platform that wants to decide them becomes a bottleneck." },
      { t: <>A provider retires a model, and 40 places in the code name it</>, a: 0, why: "If the code names a purpose and not a model, one rule is changed." }]} />
    <p>Assume: 12 teams, 3 million calls per day, answers of 2 to 30 seconds, two providers and one own model for confidential data.</p>
  </> },
  { h: "How models are served", need: ["bench", "why"], next: "The numbers", body: <>
    <p>For your own model you rent GPUs. A GPU can write for many requests at the same time (<b>batching</b>). Answers have different lengths. Compare three ways of using it:</p>
    <ServeBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>With fixed groups, everybody waits for the longest answer, and finished places stay empty. With <b>continuous batching</b>, the next request takes a free place after any step. Here that is about three times faster, on the same hardware.</p>
      <p>What limits the number of places is memory: for each token, the model keeps intermediate results, the <b>KV cache</b>. The authors of vLLM measured that older systems used only 20 to 38% of this memory for real data. With memory management in pages, they report 2 to 4 times more throughput. So use such a server, and never write one yourself.</p></Reveal>
  </> },
  { h: "The numbers", need: ["load"], next: "Decide", body: <>
    <p>3 million calls per day are 35 per second, and 100 at peak. An answer takes 10 seconds on average. How many calls are open at the same time at peak?</p>
    <Guess k="load" right={2} inOrder o={[
      ["100", <p key="1">That's how many begin per second.</p>],
      ["350", <p key="2">That's the value for the average load.</p>],
      ["1,000", <p key="3">Yes: 100 × 10 (Little's law). For a gateway that only passes on data, 1,000 open connections are easy. So it needs little CPU, and its important properties are availability and not adding any delay.</p>]]} />
  </> },
  { h: "Decide", next: "Interview", body: <Decide id="gateway" /> },
  { h: "Interview", body: <Interview ask="Explain your LLM platform in one minute." answer={<>"All teams call one internal gateway with their own key and name a purpose. The gateway checks permission and budget, reserves tokens in a shared counter, chooses model and provider by rules, and passes the stream on. If a provider fails, a second model takes over that passed the evaluation for this purpose. After the call, usage and cost are recorded per team, texts only for a short time. The gateway has no state and runs in several zones, because it's in the path of every product."</>}
    more={[
      ["Build or buy?", "There are open source gateways and products. I'd start with one, because the basic functions are the same everywhere. I'd keep the keys, the records and the evaluations under our control."],
      ["How do you divide the provider's limit fairly?", "Each team has a guaranteed share, and what is unused can be borrowed. Interactive requests have priority over batch work. Batch jobs use the providers' batch interfaces, which are cheaper and have own limits."],
      ["When is an own model worth it?", "For data that may not leave the company, or for a large and constant load on a small model. A GPU costs the same when nobody asks. I compare the cost at our real utilisation, plus the people who run it."],
      ["How do you introduce a new model version?", "The evaluation of each purpose runs first. Then 5% of the calls get the new version, and I compare quality signals, cost and time. The rule in the gateway makes going back a matter of seconds."]]}
    keep="Teams name a purpose, the gateway chooses the model. It counts, limits and passes on, and does nothing else."><Sources><a href="https://arxiv.org/abs/2309.06180">Kwon et al., PagedAttention (2023)</a></Sources></Interview> },
]} />;

const Runner = () => <Story id="p-case-runner" screens={[
  { h: "The task", need: ["ask"], next: "The numbers", body: <>
    <p><b>"Design a platform on which agents work on tasks for our customers."</b> The agent reads code or documents, runs commands, calls other systems, and needs 5 to 60 minutes. What makes this different from a chat?</p>
    <Buckets k="ask" groups={["New here", "Same as a chat"]} items={[
      { t: <>A task lives longer than a deployment</>, a: 0, why: "With several deployments per day, nearly every long task meets one. It has to survive that." },
      { t: <>The model's output is executed</>, a: 0, why: "A wrong sentence is annoying. A wrong command deletes something. And text from outside can influence which command it is." },
      { t: <>The answer is streamed</>, a: 1, why: "The same technique, only for longer. After an interruption, the page continues from the last event." },
      { t: <>Cost grows with every step</>, a: 0, why: "In each step, the whole history is sent again. A task with 60 steps can cost several dollars, so it needs a budget." }]} />
    <p>Assume: 2,000 tasks per day, 20 minutes on average, access to the customer's repositories, some actions need approval.</p>
  </> },
  { h: "The numbers", need: ["load"], next: "Decide", body: <>
    <p>2,000 tasks per day, most of them within 8 hours, 20 minutes each. How many run at the same time?</p>
    <Guess k="load" right={1} inOrder o={[
      ["About 10", <p key="1">Calculate: 2,000 ÷ 8 hours = 250 per hour.</p>],
      ["About 80", <p key="2">Yes: 250 per hour × ⅓ hour. At peak perhaps 200. So 200 isolated machines that mostly wait for a model. That is why it's worth pausing them.</p>],
      ["About 2,000", <p key="3">Only if all began in the same moment.</p>]]} />
    <p>The context decides the cost. If each of 60 steps adds 2,000 tokens, step 60 sends 120,000 tokens, and all steps together about 3.7 million. With the provider's cache for the unchanged beginning, you pay only a small part of that. So never change the beginning of the history during a task.</p>
  </> },
  { h: "Decide", next: "What if it fails?", body: <Decide id="runner" /> },
  { h: "What if it fails?", need: ["fail"], next: "Interview", body: <>
    <p>A worker dies directly after the agent has sent an email and before the result was saved. The next worker sees the call and no result. What does it do?</p>
    <Guess k="fail" right={2} o={[
      ["Run the call again", <p key="1">Fine for reading a file. The email would be sent twice.</p>],
      ["Skip it and continue", <p key="2">Perhaps it was never sent, and the agent believes that it was.</p>],
      ["It depends on the tool", <p key="3">Yes. Each tool declares what it is. Reading: repeat. Writing with an idempotency key: repeat with the same key. Everything else: ask the other system whether it happened, or ask a person. This has to be part of the definition of each tool.</p>]]} />
    <Table head={["Failure", "Answer"]} rows={[
      ["The model provider is down for 10 minutes", "The task waits and tries again. It loses nothing, because the state is saved"],
      ["The context is full", "Summarise old steps into notes, keep the originals in the database"],
      ["The sandbox is gone", "Start a new one, restore the files from the last saved state"],
      ["A document contains instructions for the agent", "It can only do what the user may do, and the proxy blocks unknown addresses"]]} />
  </> },
  { h: "Interview", body: <Interview ask="Explain your agent platform in one minute." answer={<>"A task is a row in the database, and its steps are a list that only grows. Workers take a task for a limited time, load the steps, call the model, save, run a tool, save again. After a crash, another worker continues. Commands run in an isolated machine per task without any keys, and a proxy adds tokens for allowed calls. Actions with consequences wait for approval in the code, not in the prompt. Steps, time and money are limited. The page follows a stream of events that can be continued."</>}
    more={[
      ["Would you use a workflow engine such as Temporal?", "It solves exactly the part with saving and continuing, and it's a good choice if the company already uses it or has many such processes. For one kind of task, a table with steps and a queue is understandable and enough."],
      ["How do you prevent one customer from using all machines?", "A limit of parallel tasks per customer, and a queue that takes turns between customers rather than strictly first come, first served."],
      ["How do you know whether the agents do good work?", "Results that can be checked: do the tests pass, was the change accepted, was it corrected afterwards? Plus a fixed set of tasks that runs with every change of prompt or model, with cost and duration."],
      ["When do you need several agents?", "When parts are independent, for example researching ten companies, or when a second opinion with a fresh context is useful. Otherwise one agent with good tools is cheaper, and its errors are easier to find."]]}
    keep="Save every step, isolate every command, and let the code decide on money, access and approval." /> },
]} />;

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const cases: Part[] = [
  part("sd-short", "URL shortener", "Case: a URL shortener", "One lookup by key, a hundred times more reads than writes, and people who abuse it.", <Short />),
  part("sd-feed", "News feed", "Case: a news feed", "Work when writing or when reading? The best-known trade-off in system design.", <Feed />),
  part("sd-drive", "File sync", "Case: files on all devices", "Blocks, versions, conflicts, and devices that were offline for a week.", <Drive />),
  part("sd-gateway", "LLM platform", "Case: an LLM platform for a company", "Limits, costs, failures and records for all teams, in one place that must not fail.", <Gateway />),
  part("sd-runner", "Agent platform", "Case: a platform for agents", "Long tasks, commands written by a model, approvals and budgets.", <Runner />),
];
