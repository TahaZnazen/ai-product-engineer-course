import { Tour } from "@/components/backend";
import { Code, Table } from "@/components/blocks";
import { Lab } from "@/components/lab";
import { LimitBench, LoopBench, ParallelBench, Percentiles, PoolBench, RaceBench, StampedeBench, Tail } from "@/components/perf";
import { Buckets, Guess, Hunt, Interview, Reveal, Rows, Story } from "@/components/story";
import type { Part } from "../types";

/* Parts in steps, see docs/writing-lessons.md. The experiments are in perf.ts, and tests/perf.test.ts checks the numbers in the text. */
const Sources = ({ children }: { children: React.ReactNode }) => <p className="small">Sources: {children}. Checked in December 2026 through a web search that quotes them. I couldn&apos;t open the pages from here.</p>;

const Latency = () => <Story id="p-latency" screens={[
  { h: "The problem: the dashboard is green, users complain", need: ["perc", "why"], next: "Percentiles", body: <>
    <p>The dashboard shows an average response time of 89 ms. Support still gets complaints about pages that take &quot;forever&quot;. Move the slider to 2% and compare the numbers.</p>
    <Percentiles k="perc" />
    <Reveal k="why" label="Explain the result">
      <p>With 2% slow requests, 20 of 1,000 users wait two seconds. The average rises from 50 to 89 ms, which looks acceptable, and no single request takes 89 ms. An average mixes two groups and describes neither.</p></Reveal>
  </> },
  { h: "Percentiles", need: ["p99"], next: "Many calls per page", body: <>
    <p>The <b>p99</b> is the value that 99% of the requests stay below. The <b>p50</b>, or median, is the typical request. The high percentiles are called <b>tail latency</b>.</p>
    <p>An API has p50 = 50 ms and p99 = 2 s, with 10 million requests per day. How many requests are slower than 2 seconds?</p>
    <Guess k="p99" right={1} o={[
      ["A few, it's only 1%", <p key="1">1% of 10 million is a lot.</p>],
      ["About 100,000 per day", <p key="2">Yes. The affected users are often the most valuable ones: those with the most data, the largest carts and the most requests.</p>]]} />
    <p>Teams set targets on percentiles: &quot;99% of requests under 300 ms, measured over 30 days&quot;. This is a <b>service level objective</b> (SLO). One warning: you can&apos;t average percentiles of several servers. Combine the raw data or histograms.</p>
  </> },
  { h: "Tail amplification", need: ["tail"], next: "Load and latency", body: <>
    <p>A page rarely makes a single call. It waits for all of its calls, so the slowest one decides. If 1% of the calls are slow, how many <i>pages</i> are slow?</p>
    <Tail k="tail" />
    <p>With 20 calls it&apos;s 18%, with 100 calls 63%. Google described this in the paper <i>The Tail at Scale</i>. The consequence: make fewer calls per page, set a timeout on optional ones, and load what isn&apos;t needed at once later.</p>
  </> },
  { h: "Latency rises with utilization", need: ["util"], next: "Find the bottleneck", body: <>
    <p><b>Throughput</b> is the number of requests per second, <b>latency</b> the time for one. They are connected by queues. A server that needs 10 ms per request can do at most 100 per second. What is the average latency at 90 requests per second, if they arrive at random times?</p>
    <Guess k="util" right={2} inOrder o={[
      ["10 ms, there is still capacity", <p key="1">Only if the requests arrived perfectly evenly. In reality several arrive together, and they wait for each other.</p>],
      ["About 20 ms", <p key="2">That&apos;s the value at 50% utilization.</p>],
      ["About 100 ms", <><p key="3">Yes. In the simplest queueing model (M/M/1), the average time is service time ÷ (1 − utilization):</p><Rows name="service time 10 ms" head={["utilization", "average latency"]} rows={[["50%", "20 ms"], ["80%", "50 ms"], ["90%", "100 ms"], ["99%", "1,000 ms"]]} /></>]]} />
    <p>So plan with a reserve. Systems with one queue and no reserve look healthy up to about 80% and then collapse quickly.</p>
  </> },
  { h: "Find the bottleneck before you optimize", need: ["amdahl"], next: "Interview", body: <>
    <p>A trace shows where the time of a request goes:</p>
    <Rows name="GET /orders, 800 ms" head={["step", "time"]} rows={[["authentication", "20 ms"], ["21 database queries", "610 ms"], ["price calculation", "90 ms"], ["JSON serialization", "30 ms"], ["other", "50 ms"]]} hit={(r) => r[0] === "21 database queries"} />
    <p>A colleague suggests a JSON library that is 10 times faster. How much faster is the request?</p>
    <Guess k="amdahl" right={0} o={[
      ["About 3%", <p key="1">Yes: 27 of 800 ms. This is <b>Amdahl&apos;s law</b>: the gain is limited by the share of the part you improve. One query in place of 21 could save more than half a second.</p>],
      ["About 10 times", <p key="2">Only if the request did nothing but JSON. It&apos;s 30 of 800 ms.</p>]]} />
    <Table head={["Tool", "Answers"]} rows={[
      ["Trace", "Which step of one request takes the time?"],
      ["Profiler, flame graph", "Which function uses the CPU?"],
      ["explain analyze", "What does the database do for one query?"],
      ["Load test", "At which load does latency rise, and what is the limit?"]]} />
  </> },
  { h: "Interview", body: <Interview ask="An endpoint is slow. How do you approach it?" answer={<>&quot;First I define slow with numbers: p50 and p99, since when, and for which users. Then I look at a trace of a slow request to find the step that dominates. Usually it&apos;s the database or a remote call: too many queries, a missing index, or calls in sequence. I change one thing, measure again under realistic load, and add an alert on the percentile.&quot;</>}
    more={[
      ["p50 is fine and p99 is bad. What are typical causes?", "Users with much more data than others, cold caches, garbage collection, lock contention, a retry after a timeout, a full connection pool, or one bad server among many. I compare the slow requests with the fast ones and look for what they have in common."],
      ["How do you run a load test?", "With realistic data and a realistic mix of requests, from another machine, with a rising request rate that doesn't wait for responses. I watch the percentiles and the saturation of CPU, memory, connections and the database."],
      ["Which latency numbers should you know?", "Only the orders of magnitude: memory about 100 nanoseconds, an SSD read about 100 microseconds, a round trip inside a data centre about half a millisecond, between continents 100 milliseconds and more. An LLM call takes seconds."],
      ["What does an SLO change in practice?", "It makes reliability a shared decision. If the target is met, the team can take more risk with releases. If the error budget is used up, stability work comes first."]]}
    keep="Look at percentiles and not at averages. Measure where the time goes before you change anything."><Sources><a href="https://research.google/pubs/pub40801/">Dean and Barroso, The Tail at Scale</a></Sources></Interview> },
]} />;

const EventLoop = () => <Story id="p-loop" screens={[
  { h: "The problem: one request stops all others", need: ["bench", "why"], next: "How the event loop works", body: <>
    <p>A Node.js server handles thousands of connections. Then one customer uploads a large file, the server parses it, and for two seconds <i>no</i> user gets a response, not even from <code>/health</code>.</p>
    <p>You can reproduce this here. A heartbeat should run every 10 ms. Each button does work that takes 800 ms, and measures the longest pause of the heartbeat:</p>
    <LoopBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>While the code <i>waits</i>, the heartbeat continues. While it <i>computes</i>, nothing else runs, and the page freezes. JavaScript executes on one thread, and a function runs until it returns or reaches an <code>await</code> that really waits.</p></Reveal>
  </> },
  { h: "How the event loop works", need: ["order"], next: "CPU-bound or I/O-bound", body: <>
    <p>The <b>event loop</b> takes one callback from a queue, runs it to the end, and takes the next. For network I/O, the process asks the operating system to report when data is ready, so thousands of waiting requests cost no thread.</p>
    <p>What does this print?</p>
    <Code>{`console.log("A");
setTimeout(() => console.log("B"), 0);
Promise.resolve().then(() => console.log("C"));
console.log("D");`}</Code>
    <Guess k="order" right={2} o={[
      ["A B C D", <p key="1">The timer and the promise callback can only run after the current code has finished.</p>],
      ["A D B C", <p key="2">Close. Promise callbacks have priority over timers.</p>],
      ["A D C B", <p key="3">Correct. First the current code: A, D. Then all <b>microtasks</b>, which are promise callbacks: C. Then the next <b>task</b> from the queue, here the timer: B.</p>]]} />
    <p>This also means that <code>async</code> doesn&apos;t make code parallel. An <code>async</code> function without real waiting blocks like any other.</p>
  </> },
  { h: "CPU-bound or I/O-bound?", need: ["bound"], next: "Solutions", body: <>
    <p><b>I/O-bound</b> work mostly waits for something. <b>CPU-bound</b> work computes. Only the second one blocks the event loop.</p>
    <Buckets k="bound" groups={["Doesn't block", "Blocks"]} items={[
      { t: <><code>await db.query(...)</code></>, a: 0, why: "The process waits for the network. Converting 100,000 result rows into objects afterwards does block." },
      { t: <><code>JSON.parse</code> of 50 MB</>, a: 1, why: "Synchronous computation. Limit the size of request bodies." },
      { t: <><code>await fetch(&quot;https://api.openai.com/...&quot;)</code></>, a: 0, why: "Even if it takes 20 seconds, it only waits. This is why Node.js fits LLM backends well." },
      { t: <><code>fs.readFileSync(path)</code></>, a: 1, why: "The Sync versions block. Fine at startup, wrong inside a request." },
      { t: <>Argon2 through an async library</>, a: 0, why: "It runs in a thread pool outside the event loop. libuv has 4 such threads by default, so the fifth hash at the same moment waits." },
      { t: <>A regular expression like <code>/^(a+)+$/</code> on user input</>, a: 1, why: "Some patterns take exponential time on certain inputs. An attacker can stop the server with one short string. This is called ReDoS." }]} />
  </> },
  { h: "Solutions, and when to use each", need: ["choose"], next: "Other runtimes", body: <>
    <Table head={["Solution", "Use it when", "Cost"]} rows={[
      ["Avoid it: limit the input, paginate, let the database compute", "Always the first question", "None"],
      ["A background job in another process", "The result isn't needed in the response", "A queue"],
      ["A worker thread", "The response needs a CPU-heavy result", "Copying data between threads. Use a fixed pool of workers"],
      ["Chunks with a pause in between", "The work can be divided, for example a long loop", "It takes longer in total, and the code is more complicated"],
      ["Several processes, one per CPU core", "Always in production", "Each one has its own memory and connections"]]} />
    <p>An endpoint creates a thumbnail from an uploaded photo, which takes 600 ms of CPU. The client only needs the confirmation of the upload. What do you choose?</p>
    <Guess k="choose" right={1} o={[
      ["Put async in front of the function", <p key="1">That changes the return type and not where the code runs.</p>],
      ["A background job", <p key="2">Yes. The response doesn&apos;t need the thumbnail. Many image libraries already use native threads, but the job also gives you retries and limits the load.</p>],
      ["Chunks", <p key="3">Image processing in a library can&apos;t be interrupted by your code.</p>]]} />
  </> },
  { h: "Other runtimes", next: "Interview", body: <>
    <p>The question &quot;what happens to the others while this request is busy?&quot; exists in every language:</p>
    <Table head={["Runtime", "Model", "Typical failure"]} rows={[
      ["Node.js", "One event loop per process", "CPU work blocks everybody"],
      ["Python with asyncio", "One event loop, and a global interpreter lock in the standard build", "A synchronous library inside an async handler blocks the loop"],
      ["Java, classic", "One thread per request from a pool", "Slow dependencies use up all threads. Virtual threads reduce this"],
      ["Go", "Goroutines, distributed over all cores by the runtime", "Data races between goroutines, and too many of them at once"]]} />
  </> },
  { h: "Interview", body: <Interview ask="Node.js is single-threaded. How can it handle thousands of concurrent requests?" answer={<>&quot;JavaScript runs on one thread, but most of a request is waiting for the network or the database. During that time, the event loop serves other requests, and the operating system tells it when data arrives. It fails when code computes for a long time, because then nothing else can run. I move such work to a worker thread or a background job, and run one process per core.&quot;</>}
    more={[
      ["How do you notice in production that the event loop is blocked?", "I measure the event loop delay, which Node.js provides in perf_hooks, and alert on its p99. Another sign: all endpoints get slow at the same time while the database is idle and one CPU core is at 100%."],
      ["What's the difference between concurrency and parallelism?", "Concurrency means that several tasks are in progress and take turns. Parallelism means that several are computed at the same moment, which needs several cores. The event loop gives concurrency, workers and processes give parallelism."],
      ["Does await Promise.all run things in parallel?", "It waits for several operations that were already started. If they are I/O, they overlap. If they are synchronous computation, they run one after the other on the same thread."],
      ["When would you not choose Node.js?", "For services that mainly compute, such as video encoding or numerical work. I'd use a language with cheap parallelism there and call it from Node.js if necessary."]]}
    keep="Waiting is free, computing blocks. Keep CPU work out of the event loop."><Sources><a href="https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop">Node.js, Don&apos;t block the event loop</a></Sources></Interview> },
]} />;

const Limits = () => <Story id="p-limits" screens={[
  { h: "The problem: six calls, one after the other", need: ["bench", "why"], next: "What can go wrong?", body: <>
    <p>A dashboard endpoint needs data from six services, 200 ms each. The code has six <code>await</code>s in a row. Measure the variants:</p>
    <ParallelBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>In sequence, the times add up. With <code>Promise.all</code>, all calls overlap and the slowest one decides. With at most 2 at a time, there are three rounds.</p>
      <p>Independent calls in sequence are among the most frequent performance problems, and among the easiest to fix.</p></Reveal>
  </> },
  { h: "Unlimited concurrency", need: ["fan"], next: "Partial failures", body: <>
    <p>You have to create embeddings for 10,000 documents and write <code>await Promise.all(docs.map(embed))</code>. What happens?</p>
    <Guess k="fan" right={2} o={[
      ["It's as fast as possible", <p key="1">Your side starts everything at once. The other side has limits.</p>],
      ["Node.js can't start 10,000 promises", <p key="2">It can, easily. That&apos;s the problem.</p>],
      ["Most calls fail", <p key="3">Yes. All 10,000 requests start immediately. The API answers with 429, sockets and memory run out, and because <code>Promise.all</code> rejects on the first error, you lose the results that succeeded.</p>]]} />
    <p>You need <b>bounded concurrency</b>: a fixed number of calls in progress. The right number comes from the limits of the other side. By Little&apos;s law, 20 calls at a time with 500 ms each give 40 per second.</p>
  </> },
  { h: "Partial failures", need: ["pick"], next: "Implement it", body: <>
    <p>Choose the right combinator for each case:</p>
    <Buckets k="pick" groups={["Promise.all", "Promise.allSettled", "Promise.race / any"]} items={[
      { t: <>User, permissions and order, all needed for the page</>, a: 0, why: "If one fails, the page can't be shown. Fail fast." },
      { t: <>Send 500 notifications and report which ones failed</>, a: 1, why: "It waits for all and returns a status for each." },
      { t: <>A dashboard with six independent widgets</>, a: 1, why: "Show the five that work." },
      { t: <>Ask two model providers and use the first success</>, a: 2, why: "Promise.any returns the first success and ignores earlier errors. You pay for both calls." }]} />
    <p><code>Promise.all</code> doesn&apos;t cancel the other calls when one fails. They continue and still cost money or change data. To stop them, pass an <code>AbortSignal</code>.</p>
  </> },
  { h: "Implement it", next: "Interview", body: <Lab id="be-limit"><p>Write <code>mapLimit</code>. Libraries like <code>p-limit</code> do the same, and it is a frequent live coding task.</p></Lab> },
  { h: "Interview", body: <Interview ask="You have to process 100,000 items through an external API. How do you do it?" answer={<>&quot;As a background job with bounded concurrency. I derive the number of parallel calls from the rate limit and the latency of the API. Each item is a separate, idempotent unit with its own status in the database, so the job can stop and continue. Transient errors are retried with backoff, permanent ones are recorded. If the API has a batch endpoint, I use that first.&quot;</>}
    more={[
      ["Why not split the list into groups of 20 and use Promise.all for each?", "It works, but each group waits for its slowest call, so slots stay idle. A pool of workers starts the next item as soon as one is free."],
      ["The job runs on several machines. How do you limit the total?", "An in-process limit applies per machine. I either divide the budget, or use a shared limiter in Redis, or let a queue control the number of workers."],
      ["How do you find sequential calls in an existing code base?", "In traces: they look like a staircase. In code review, I look for await inside loops and for several awaits in a row that don't depend on each other."]]}
    keep="Run independent I/O concurrently, and always with an upper limit." /> },
]} />;

const Races = () => <Story id="p-races" screens={[
  { h: "The problem: updates get lost", need: ["bench", "why"], next: "Recognise the pattern", body: <>
    <p>Your product counts the AI requests of each customer for billing. The code reads the counter, adds 1, and writes it back. 100 requests arrive at the same time. What is stored at the end?</p>
    <RaceBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p><b>Read, add, write:</b> all 100 requests read 0 before the first one writes, so all write 1. This is a <b>lost update</b>, and it happens in a single-threaded language, because other requests run during the <code>await</code>.</p>
      <p><b>Mutex:</b> correct inside one process. With a second instance, each has its own lock, and the updates get lost again. It worked on your machine and fails in production.</p></Reveal>
  </> },
  { h: "Recognise the pattern", need: ["lines"], next: "Fix it at the database", body: <>
    <p>A <b>race condition</b> exists when the result depends on the order of concurrent operations. The usual form is <b>check-then-act</b>: read a state, decide, write, with a gap in between. Press the two lines between which another request can change the balance:</p>
    <Hunt k="lines" name="Code" rows={["async function spend(userId, cost) {", "  const user = await db.findUser(userId);", "  if (user.credits < cost) throw new Error('no credits');", "  await db.updateUser(userId, { credits: user.credits - cost });", "  return callModel();", "}"].map((l) => [l])}
      bad={{ "1.0": "Here the value is read. From now on it can be outdated.", "3.0": "Here an outdated value is written back. Two parallel requests with 10 credits left can both spend 10." }}
      fine="This line works on local data or happens after the write." />
  </> },
  { h: "Fix it where the data is", need: ["fix"], next: "Options", body: <>
    <p>Which change is safe with any number of instances?</p>
    <Guess k="fix" right={1} o={[
      ["Read the balance again before writing", <p key="1">The gap gets smaller and doesn&apos;t disappear.</p>],
      ["One conditional update", <><Code>{`update users
set credits = credits - $1
where id = $2 and credits >= $1
returning credits;          -- no row: not enough credits`}</Code><p key="2">Yes. Check and change are one <b>atomic</b> statement. The database locks the row, so concurrent updates run one after the other, and each sees the result of the previous one.</p></>],
      ["A mutex in the application", <p key="3">Only for a single process, as the experiment showed.</p>]]} />
    <p>Because <code>callModel()</code> can fail after the credits are taken, real systems <b>reserve</b> the amount first, and then confirm or release the reservation.</p>
  </> },
  { h: "Options, and when to use each", need: ["match"], next: "Distributed locks", body: <>
    <Table head={["Option", "Use it when"]} rows={[
      ["Atomic conditional update", "The rule fits into one statement: counters, stock, credits, status changes"],
      ["Unique constraint", "Something may exist only once: one vote per user, one active subscription"],
      ["Row lock: select ... for update", "Several steps on the same row inside one short transaction"],
      ["Optimistic locking with a version column", "Conflicts are rare, or a person edits for minutes"],
      ["A queue with one consumer per key", "The steps are long or call external services"]]} />
    <Buckets k="match" groups={["Atomic update", "Unique constraint", "Version column"]} items={[
      { t: <>A coupon that can be used 500 times in total</>, a: 0, why: "set used = used + 1 where used < 500." },
      { t: <>Each customer can use the coupon once</>, a: 1, why: "A table of redemptions with a unique (coupon_id, customer_id)." },
      { t: <>Two editors change the same article</>, a: 2, why: "The second save fails with \"changed by somebody else\". A lock would stay for as long as the browser tab is open." }]} />
  </> },
  { h: "Distributed locks", need: ["lease"], next: "Interview", body: <>
    <p>Sometimes the resource isn&apos;t in your database, for example a file in object storage. Teams then use a lock in Redis with an expiry time, a <b>lease</b>. Process A gets the lease for 10 seconds and is paused for 15 by garbage collection. What happens?</p>
    <Guess k="lease" right={2} o={[
      ["A notices it when it continues", <p key="1">A paused process doesn&apos;t know that it was paused. It can check the time, and be paused again right after the check.</p>],
      ["B waits until A has finished", <p key="2">The lease expires after 10 seconds, and B gets it. The expiry is needed, because A could have crashed.</p>],
      ["A and B both write", <p key="3">Yes. The solution is a <b>fencing token</b>: each lease has an increasing number, writes carry it, and the storage rejects a number lower than the last one it saw.</p>]]} />
    <p>So a distributed lock is fine for avoiding duplicate <i>work</i>, such as a report that runs twice. For <i>correctness</i>, the storage itself has to reject invalid writes.</p>
  </> },
  { h: "Interview", body: <Interview ask="How do you find a race condition in a code base, and how do you repair it?" answer={<>&quot;I look for a pattern: something is read, the code decides, and then it writes. Between the two, another request can do the same. It hides in counters, limits, &apos;create if it doesn&apos;t exist&apos; and stock. The repair moves the decision to where the data is: one atomic update with a condition, or a unique constraint. A lock in the memory of the app doesn&apos;t help as soon as there are two servers.&quot;</>}
    more={[
      ["The payment takes 30 seconds. Do you hold the lock that long?", "No. I reserve the item with an expiry time in a short transaction, take the payment without a lock, and then confirm. A job releases expired reservations."],
      ["Pessimistic or optimistic locking?", "Pessimistic if conflicts are frequent and the work is short, because retries would be wasteful. Optimistic if conflicts are rare or the lock would be held for long."],
      ["10,000 people want the same item in one second. All updates lock one row. What now?", "One hot row allows only a limited number of transactions per second. I can split the stock into several rows, or put requests in a queue and answer asynchronously, or admit only as many people as there are items."],
      ["How do you test for race conditions?", "A test that sends many concurrent requests against a real database and checks the invariant at the end. Unit tests with mocks don't find them. And in review, I look for a read followed by a write of the same data."]]}
    keep="Never read, decide in code and write back. Let one atomic statement or a constraint decide."><Sources><a href="https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html">Martin Kleppmann, How to do distributed locking</a></Sources></Interview> },
]} />;

const Pools = () => <Story id="p-pools" screens={[
  { h: "The problem: the pool is empty, the database is idle", need: ["bench", "why"], next: "What a pool does", body: <>
    <p>Errors at noon: <code>timeout exceeded when trying to connect</code>. The database runs at 5% CPU. The code opens a transaction, runs a query, calls the payment provider, and commits. Compare three versions with 100 requests:</p>
    <PoolBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>In the second variant, each connection is held for 110 ms and used for 10. Ten connections serve about 90 requests per second in place of 1,000. The others wait for a connection although the database does nothing.</p>
      <p>The third variant does the same work and releases the connection before the slow call.</p></Reveal>
  </> },
  { h: "What a pool does", need: ["calc"], next: "How large?", body: <>
    <p>Opening a database connection takes several round trips, for TCP, TLS and authentication, and Postgres starts a process for each. A <b>connection pool</b> keeps a fixed number open and lends them out.</p>
    <p>The maximum throughput is <b>pool size ÷ time a connection is held</b>. A pool has 20 connections and each request holds one for 40 ms. How many requests per second are possible?</p>
    <Guess k="calc" right={1} inOrder o={[
      ["20", <p key="1">Each connection serves many requests per second: 1,000 ÷ 40 = 25.</p>],
      ["500", <p key="2">Correct: 20 ÷ 0.04 s. If a new feature holds the connection for 400 ms, it&apos;s 50.</p>],
      ["800", <p key="3">That&apos;s 20 × 40. Divide by the time in seconds.</p>]]} />
  </> },
  { h: "How large should a pool be?", need: ["size"], next: "Leaks", body: <>
    <p>The pool is often empty. The obvious fix is to raise it from 10 to 200. The database has 8 CPU cores. What do you expect?</p>
    <Guess k="size" right={2} o={[
      ["20 times the throughput", <p key="1">The database can compute on 8 cores at the same time, whatever the number of connections.</p>],
      ["No effect", <p key="2">The waiting moves from your pool into the database, where it does more harm.</p>],
      ["Often slower", <p key="3">Yes. 200 active queries compete for 8 cores, memory and locks, and each takes longer. The documentation of the Java pool HikariCP suggests cores × 2 + number of disks as a starting point for tests. That&apos;s about 17 here.</p>]]} />
    <p>Count all instances: 30 containers with a pool of 10 are 300 connections. If that&apos;s too many, put a <b>pooler</b> such as PgBouncer in between. For serverless functions, it&apos;s nearly always necessary.</p>
  </> },
  { h: "Leaks and shared state", need: ["leak"], next: "Interview", body: <>
    <Code>{`const client = await pool.connect();
const rows = await client.query(sql);     // throws on an error
client.release();`}</Code>
    <p>What is wrong here?</p>
    <Guess k="leak" right={0} o={[
      ["Connections get lost", <p key="1">Yes, a <b>leak</b>. After an error, the connection isn&apos;t returned. Each failed query removes one connection from the pool. After ten errors, everything hangs until the next restart. Use <code>try ... finally</code>, or an API that releases automatically, such as <code>pool.query()</code>.</p>],
      ["The query is too slow", <p key="2">We can&apos;t see that from the code. Look at what happens if the second line throws.</p>]]} />
    <p>Connections also carry <b>state</b>: open transactions, settings, unread responses. In March 2023, some ChatGPT users saw titles of other users&apos; conversations. According to OpenAI, requests to Redis were cancelled at a bad moment, a bug in the client library left the connection in a wrong state, and the next request received data that belonged to somebody else. OpenAI then added checks that cached data belongs to the requesting user.</p>
  </> },
  { h: "Interview", body: <Interview ask="Your service can't get database connections, but the database is idle. What is going on?" answer={<>&quot;Connections are held without being used. Either there is a leak, where an error path doesn&apos;t return them, or code holds a connection during something slow, such as an external call inside a transaction. In Postgres I look for sessions that are idle in transaction. I fix the code first. A larger pool would only delay the problem.&quot;</>}
    more={[
      ["What should happen when the pool is empty?", "Wait for a short, limited time and then fail with a 503. Waiting without a limit turns a small problem into an outage, because the requests pile up."],
      ["Which metrics do you collect from a pool?", "Connections in use, requests waiting, and the wait time as a percentile. The wait time shows the problem before errors appear."],
      ["What does transaction pooling in PgBouncer change?", "A connection is assigned per transaction and not per client. That allows thousands of clients, but nothing that lives longer than a transaction is safe: session settings, advisory locks for the session, and in older versions prepared statements."],
      ["Where else do you find pools?", "HTTP clients with keep-alive, Redis clients, thread pools, and GPU servers. The same rule applies everywhere: capacity divided by holding time."]]}
    keep="Throughput = pool size ÷ holding time. Never hold a connection while you wait for something else."><Sources><a href="https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing">HikariCP, About pool sizing</a>, <a href="https://openai.com/index/march-20-chatgpt-outage">OpenAI, March 20 ChatGPT outage</a></Sources></Interview> },
]} />;

const Caching = () => <Story id="p-caching" screens={[
  { h: "The problem: the cache expires and the site goes down", need: ["bench", "why"], next: "Cache layers", body: <>
    <p>The home page is cached for 60 seconds, so the database gets one query per minute. At peak traffic the site fails, always exactly when the entry expires. Simulate that moment:</p>
    <StampedeBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>When the entry expires, all 200 concurrent requests find nothing, and each one runs the expensive query. This is a <b>cache stampede</b>, also called thundering herd. The more popular the entry, the worse it gets.</p>
      <p><b>Single flight</b> lets the first request load, and all others wait for its result.</p></Reveal>
  </> },
  { h: "Cache layers", need: ["layers"], next: "HTTP caching", body: <>
    <p>A <b>cache</b> stores a result closer to where it&apos;s needed. A request passes several, from fast and private to slow and shared:</p>
    <Tour k="layers" lines={[
      ["1. Browser cache", "No network at all. You can't delete an entry on the user's device, so use it for files whose name changes with the content, such as app.3f9a.js."],
      ["2. CDN", "Servers close to the user, shared by all users. For static files and public pages. It can be purged through an API."],
      ["3. In the memory of the process", "Nanoseconds. Each instance has its own copy, so they can differ, and it's empty after a restart. For configuration and small, rarely changing data."],
      ["4. Redis or Memcached", "Shared by all instances, around a millisecond. For results of expensive queries, sessions and API responses."],
      ["5. The database's own cache", "Keeps recently used pages in memory. That's why the second run of a query is faster."]]} />
    <p>Cache as close to the user as the data allows. How cache-aside works, and why you delete an entry after a change, is in <a href="#db-cached">the database course</a>.</p>
  </> },
  { h: "HTTP caching", need: ["headers"], next: "Keys", body: <>
    <p>The header <code>Cache-Control</code> tells browsers and CDNs what they may store. Choose for each response:</p>
    <Buckets k="headers" groups={["public, max-age=31536000, immutable", "public, s-maxage=60, stale-while-revalidate=300", "private, no-store"]} items={[
      { t: <><code>/assets/app.3f9a1c.js</code></>, a: 0, why: "The name contains a hash of the content. A new version has a new name, so a year is safe." },
      { t: <>The public product page</>, a: 1, why: "The CDN keeps it for 60 seconds. For another 300 it may serve the old version while it loads the new one in the background, so nobody waits, and there's no stampede." },
      { t: <><code>/account/invoices</code></>, a: 2, why: "Personal data must not be stored in a shared cache. no-store also keeps it out of the browser cache." }]} />
    <p>Two terms that are often confused: <code>no-cache</code> allows storing and requires a check with the server before each use. <code>no-store</code> forbids storing.</p>
  </> },
  { h: "The cache key", need: ["key"], next: "Implement single flight", body: <>
    <p>An endpoint returns search results according to the permissions of the user. The code caches them under <code>search:{"${query}"}</code>. What is the problem?</p>
    <Guess k="key" right={1} o={[
      ["The key is too long", <p key="1">You could hash it. There&apos;s something more serious.</p>],
      ["Users see forbidden results", <p key="2">Yes. An admin searches for &quot;salary&quot;, and the next employee gets the cached result. Everything that influences the response has to be in the key: tenant, permissions, language, version of the format, for example <code>v2:tenant-7:role-viewer:de:search:salary</code>.</p>],
      ["Search results can't be cached", <p key="3">They can, with the right key and a short lifetime.</p>]]} />
    <p>The same applies to LLM responses: never share cached answers between tenants if the prompt contained their data.</p>
  </> },
  { h: "Implement single flight", next: "Keep it correct", body: <Lab id="be-flight"><p>Write the function that prevents the stampede inside one process. In Go, it exists as <code>golang.org/x/sync/singleflight</code>.</p></Lab> },
  { h: "Keep it correct", need: ["invalid"], next: "Interview", body: <>
    <Table head={["Strategy", "Staleness", "Use it when"]} rows={[
      ["Expiry only (TTL)", "Up to the TTL", "A delay is acceptable. The simplest option"],
      ["Delete on write, plus a TTL", "Very short", "You control all writes. The usual choice"],
      ["Versioned key, for example with updated_at", "None", "You read the version cheaply and the content is expensive"],
      ["Refresh in the background before expiry", "Short", "Few, very popular entries. Users never wait"]]} />
    <p>1,000 keys are created by a deployment at the same moment, all with a TTL of one hour. What happens an hour later?</p>
    <Guess k="invalid" right={0} o={[
      ["They all expire together", <p key="1">Yes, and the database gets a load peak every hour. Add jitter: a TTL of 60 minutes ± 10%.</p>],
      ["Nothing special", <p key="2">All 1,000 expire in the same second, and the database gets the whole load at once. Add jitter: a TTL of 60 minutes ± 10%.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="How would you add caching to a slow endpoint?" answer={<>&quot;First I check whether an index or a better query solves it, because a cache adds staleness and a second system. If reads are much more frequent than writes, I use cache-aside in Redis with a TTL, and I delete the entry after a write. The key contains the tenant and everything that changes the response. For popular keys I add single flight and jitter, and I measure the hit rate.&quot;</>}
    more={[
      ["What happens if Redis goes down?", "The code falls back to the database with a short timeout for the cache. But the database may not survive the full load, so I test this case, limit concurrency, and serve stale data if possible."],
      ["What hit rate is good?", "It depends on the cost of a miss. What counts is the load that reaches the database: going from 98% to 99% halves it."],
      ["Which eviction policy do you use?", "LRU or LFU: remove what wasn't used recently or often. I set a memory limit and a policy explicitly. By default, Redis returns errors on writes when a configured memory limit is reached."],
      ["What is prompt caching with LLMs?", "The provider keeps the processed beginning of a prompt, so that repeated long instructions cost less and start faster. The stable part has to come first, and the text that changes comes last."]]}
    keep="A cache needs three answers: what is in the key, how old may it be, and what happens on a miss under load."><Sources><a href="https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control">MDN, Cache-Control</a></Sources></Interview> },
]} />;

const RateLimits = () => <Story id="p-ratelimit" screens={[
  { h: "The problem: one client uses everything", need: ["who"], next: "Compare algorithms", body: <>
    <p>A customer has a bug in a script and sends 5,000 requests per second. All other customers get timeouts. On the same day, a bot tries 200,000 passwords on <code>/login</code>. And your LLM bill for the night is €4,000, caused by a single free account.</p>
    <p>A <b>rate limit</b> restricts how much one client can use in a period of time. By what do you identify the client?</p>
    <Buckets k="who" groups={["API key or user", "IP address", "Account and IP"]} items={[
      { t: <>A paid API</>, a: 0, why: "Limits belong to the customer and their plan." },
      { t: <>Public pages without a login</>, a: 1, why: "It's all you have. A whole office or mobile network can share one address, so set it generously." },
      { t: <>Login attempts</>, a: 2, why: "Only by IP, a botnet gets through. Only by account, an attacker can lock out users. Combine both." },
      { t: <>LLM usage in your product</>, a: 0, why: "And count tokens or cost, not only requests. One request can cost 1,000 times more than another." }]} />
  </> },
  { h: "Three algorithms", need: ["bench", "why"], next: "Token bucket in detail", body: <>
    <p>The limit is 100 requests per minute. A client sends 100 requests at the end of one minute and 100 at the beginning of the next. How many does each algorithm accept?</p>
    <LimitBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>The <b>fixed window</b> starts counting again at the full minute, so 200 requests pass within one second. The <b>sliding window</b> looks at the last 60 seconds and accepts 100. The <b>token bucket</b> allows a burst up to its capacity and then only the refill, here one more token after 0.6 seconds.</p></Reveal>
    <Table head={["Algorithm", "Memory per client", "Behaviour"]} rows={[
      ["Fixed window", "One counter", "Simplest. Up to twice the limit at the boundary"],
      ["Sliding window log", "One timestamp per request", "Exact. Expensive with high limits"],
      ["Sliding window counter", "Two counters", "A good approximation of the log"],
      ["Token bucket", "Tokens and a time", "Allows short bursts and enforces an average. Used by Stripe, among others"]]} />
  </> },
  { h: "Token bucket", need: ["calc"], next: "Implement it", body: <>
    <p>A bucket holds up to <b>capacity</b> tokens and is refilled at a constant <b>rate</b>. Each request takes one token. An empty bucket means that the request is rejected. No timer is needed: you store the number of tokens and the last time, and calculate the refill at the next request.</p>
    <p>Capacity 10, refill 2 per second. A client was inactive and now sends 50 requests at once. After that, it sends 5 per second. What is accepted?</p>
    <Guess k="calc" right={1} o={[
      ["50, then 2 per second", <p key="1">The burst is limited by the capacity.</p>],
      ["10, then 2 per second", <p key="2">Correct. The capacity decides about the burst, the rate about the long-term average. You can set them independently.</p>],
      ["10, then 5 per second", <p key="3">The bucket is empty after the burst, and only 2 tokens arrive per second.</p>]]} />
  </> },
  { h: "Implement it", next: "In production", body: <Lab id="be-bucket"><p>Write a token bucket. The time is a parameter, so that tests don&apos;t have to wait.</p></Lab> },
  { h: "In production", need: ["atomic"], next: "Interview", body: <>
    <p>Your API runs on 10 instances, so the counters are in Redis. Each instance reads the counter, compares it, and writes it back. What is wrong?</p>
    <Guess k="atomic" right={1} o={[
      ["Redis is too slow for this", <p key="1">A Redis call inside the same data centre typically takes about a millisecond or less.</p>],
      ["It's a race condition", <p key="2">Yes, check-then-act again. Under load, many requests read the same value and all pass. Use an atomic operation: <code>INCR</code> with an expiry for a fixed window, or a Lua script for a token bucket.</p>],
      ["Each instance needs its own counter", <p key="3">Then the real limit is ten times higher, and changes with autoscaling.</p>]]} />
    <p>Tell the client what to do:</p>
    <Code>{`HTTP/1.1 429 Too Many Requests
Retry-After: 12`}</Code>
    <p>Decide what happens when the limiter itself fails. Usually you let requests through (<b>fail open</b>), because the limiter shouldn&apos;t take the API down. For login attempts and expensive LLM calls, rejecting (<b>fail closed</b>) can be the better choice.</p>
  </> },
  { h: "Interview", body: <Interview ask="Design a rate limiter for an API." answer={<>&quot;First I clarify the goal: fairness, protection or billing, per which client and at what scale. I choose a token bucket, because it allows short bursts and enforces an average. The state is in Redis, one key per client, updated atomically in a Lua script, with an expiry. The check runs in the gateway before expensive work. Rejected requests get a 429 with Retry-After. If Redis fails, the general limit fails open.&quot;</>}
    more={[
      ["How do you reduce the latency of a Redis call per request?", "Each instance takes a batch of tokens and uses them locally. It becomes slightly inaccurate, which is acceptable for most limits."],
      ["What's the difference between rate limiting and load shedding?", "A rate limit concerns one client and applies also when the system is idle. Load shedding looks at the state of the system and rejects less important requests when it's overloaded, whoever sends them."],
      ["How do you limit requests that take very long?", "With a limit on concurrent requests per client. For LLM calls, I combine it with a budget of tokens per day: I reserve an estimate before the call and correct it afterwards."],
      ["How do you introduce a limit for existing customers?", "First only measure and log what would be rejected. Then I contact the customers concerned, announce the limits, and enforce them step by step."]]}
    keep="Token bucket: capacity for bursts, rate for the average. Update the counter atomically and tell clients when to retry."><Sources><a href="https://stripe.com/blog/rate-limiters">Stripe, Scaling your API with rate limiters</a></Sources></Interview> },
]} />;

const Scaling = () => <Story id="p-scaling" screens={[
  { h: "The problem: the second server breaks the app", need: ["hunt"], next: "Stateless services", body: <>
    <p>One server is at its limit, so you start a second one behind a load balancer. Now users are logged out at random, uploads disappear, and emails are sent twice. Find the four lines that only work on a single server:</p>
    <Hunt k="hunt" name="server.ts" rows={["const app = express();", "const db = new Pool({ connectionString: process.env.DATABASE_URL });", "const sessions = new Map();", "const upload = multer({ dest: '/tmp/uploads' });", "app.get('/products', listProducts);", "let requestsThisMinute = 0;", "setInterval(sendReminderEmails, 60_000);", "app.listen(process.env.PORT);"].map((l) => [l])}
      bad={{ "2.0": "Sessions in memory: the next request goes to the other server, which doesn't know the user. They are also lost at each deployment.", "3.0": "Files on the local disk: only this server can read them. Use object storage.", "5.0": "A counter per process. The rate limit doubles with two servers.", "6.0": "A schedule in each process: with two servers, every reminder is sent twice. Use a queue with a scheduler, or a lock." }}
      fine="This line works with any number of servers." />
  </> },
  { h: "Stateless services", need: ["state"], next: "Vertical or horizontal", body: <>
    <p>A service is <b>stateless</b> if any instance can handle any request. The state exists, but outside the process. Where does each of these belong?</p>
    <Buckets k="state" groups={["Database or Redis", "Object storage", "Memory is fine"]} items={[
      { t: <>Login sessions</>, a: 0, why: "Shared and durable." },
      { t: <>User avatars</>, a: 1, why: "S3 or similar, delivered through a CDN." },
      { t: <>A cached list of countries</>, a: 2, why: "Each instance can load it again. Differences don't matter." },
      { t: <>The progress of an export</>, a: 0, why: "The client may ask any instance." }]} />
    <p>With stateless instances you can add and remove servers at any time, replace a broken one, and deploy without interruption.</p>
  </> },
  { h: "Vertical or horizontal?", need: ["vh"], next: "Load balancing", body: <>
    <Table head={["", "Vertical: a larger machine", "Horizontal: more machines"]} rows={[
      ["Changes to the code", "None", "Must be stateless"],
      ["Limit", "The largest machine available", "High for application servers, difficult for databases"],
      ["Failure of one machine", "Outage", "The others continue"],
      ["Fits", "Databases, early products", "Application servers, workers"]]} />
    <p>An internal tool with 200 users has a slow Postgres at 80% CPU on 2 cores. What do you do?</p>
    <Guess k="vh" right={0} o={[
      ["Improve the queries", <p key="1">Yes, and then take a larger machine. An hour of work and a restart. Going from 2 to 8 cores costs far less than the engineering time for a distributed database.</p>],
      ["Shard the database", <p key="2">Months of work and permanent complexity for a problem that an index or a larger machine solves.</p>],
      ["Add application servers", <p key="3">The bottleneck is the database. More application servers send it even more queries.</p>]]} />
  </> },
  { h: "Load balancing", need: ["lb"], next: "The bottleneck moves", body: <>
    <p>A <b>load balancer</b> distributes requests and removes instances that fail their <b>health check</b>.</p>
    <Table head={["Algorithm", "Fits"]} rows={[
      ["Round robin", "Requests take a similar time"],
      ["Least connections", "The duration varies a lot, for example with LLM streaming"],
      ["Hash of a key", "The same key should reach the same instance, for local caches"]]} />
    <p>Your health check runs <code>select 1</code> on the database. The database has a short problem. What happens?</p>
    <Guess k="lb" right={1} o={[
      ["The load balancer waits for the database", <p key="1">It only sees that the check fails.</p>],
      ["All instances are removed at once", <p key="2">Yes. A small problem becomes a complete outage, including pages that don&apos;t need the database. Separate <b>liveness</b> (is the process working? otherwise restart it) from <b>readiness</b> (can it take traffic?), and be careful with shared dependencies in both.</p>]]} />
  </> },
  { h: "The bottleneck moves", need: ["next"], next: "Interview", body: <>
    <p>You go from 2 to 20 application servers. Each has a pool of 20 connections. Traffic doubles. What fails next?</p>
    <Guess k="next" right={2} o={[
      ["Nothing, there is plenty of capacity", <p key="1">In the application layer, yes.</p>],
      ["The load balancer", <p key="2">Rarely the first one.</p>],
      ["The database", <p key="3">Yes. 400 connections on a database that allows perhaps 100, and twice the queries. Each time you remove a bottleneck, the next one appears. Know which one it will be.</p>]]} />
    <Table head={["Bottleneck", "Typical order of measures"]} rows={[
      ["Application CPU", "Profile, more instances"],
      ["Database reads", "Indexes, caching, read replicas"],
      ["Database writes", "Batching, fewer indexes, a larger machine, partitioning, and sharding last"],
      ["External API", "Caching, batching, a queue, a higher limit in the contract"]]} />
    <p><b>Autoscaling</b> adds instances automatically. It reacts within minutes, so keep a reserve for sudden peaks, and set a maximum, or a bug or an attack will scale your bill.</p>
  </> },
  { h: "Interview", body: <Interview ask="Your application has to handle ten times the traffic in three months. What do you do?" answer={<>&quot;I measure today&apos;s peak and find the first limit with a load test. Then I estimate the target: requests per second, reads and writes, and data growth. I make the application stateless and add instances behind a load balancer. The database is usually next, so I fix the most expensive queries, add caching and a replica for reads. I repeat the load test after each step, and prepare rate limits and load shedding for the case that the estimate was wrong.&quot;</>}
    more={[
      ["What are sticky sessions, and why avoid them?", "The load balancer sends a user always to the same instance. It hides state in memory, but it distributes the load unevenly, and the user loses the session when the instance fails or is replaced."],
      ["When do you split a monolith into services?", "When teams block each other or parts have very different needs for scaling or security. Not for performance in general: a function call becomes a network call, with latency and new failures."],
      ["Which metric do you use for autoscaling?", "One that reflects the bottleneck. CPU for computing services, requests in flight for I/O-bound services, the age of the oldest job for workers. CPU is misleading for services that mostly wait, such as LLM backends."],
      ["How do you estimate the number of servers?", "Peak requests per second divided by what one instance handles at an acceptable p99 in the load test, plus a reserve, so that the system survives the loss of one instance or zone."]]}
    keep="Move state out of the process, then add instances. Always know which component is the next bottleneck." /> },
]} />;

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const performance: Part[] = [
  part("be-latency", "Latency", "Latency, percentiles and bottlenecks", "How to measure performance so that the numbers match what users experience, and how to find the part worth improving.", <Latency />),
  part("be-loop", "Event loop", "The event loop: waiting and computing", "Why one request can stop a whole Node.js server, and what to do with CPU-heavy work.", <EventLoop />),
  part("be-limits", "Concurrent I/O", "Concurrent I/O with limits", "Many slow calls: in sequence, all at once, or with an upper bound.", <Limits />),
  part("be-races", "Race conditions", "Race conditions and locks", "Why correct-looking code loses updates under load, and which tool prevents it.", <Races />),
  part("be-pools", "Connection pools", "Connection pools", "The most common reason for an outage with an idle database.", <Pools />),
  part("be-caching", "Caching", "Caching in the backend", "Layers, HTTP headers, keys, and the moment when a popular entry expires.", <Caching />),
  part("be-ratelimit", "Rate limiting", "Rate limiting", "Protect a system from single clients: the algorithms, the distributed case, and limits for LLM costs.", <RateLimits />),
  part("be-scaling", "Scaling", "Scaling out: stateless services and load balancing", "What has to change before a second server helps, and what becomes the next limit.", <Scaling />),
];
