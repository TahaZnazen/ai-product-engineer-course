import { Code, Table, Todo } from "@/components/blocks";
import { SqlLab } from "@/components/lab";
import { Buckets, Guess, Interview, Reveal, Rows, Story } from "@/components/story";
import type { Part } from "../types";
import { Play } from "./bits";

/* Parts in steps. The numbers of pages are measured: see playgrounds.ts and tests/sql.test.ts. */
const Slow = () => <Story id="p-db-slow" screens={[
  { h: "The problem: which of these three?", need: ["total"], next: "Working or waiting?", body: <>
    <p>&quot;The database is slow.&quot; Usually it&apos;s two or three queries. The extension <code>pg_stat_statements</code> counts each one:</p>
    <Rows name="pg_stat_statements, one day" head={["query", "calls", "each", "total"]} rows={[["monthly report", "2", "30 s", "1 minute"], ["orders of a customer", "2,000,000", "5 ms", "2.8 hours"], ["search in the admin tool", "400", "800 ms", "5 minutes"]]} />
    <p>Which one do you repair first?</p>
    <Guess k="total" right={1} o={[
      ["The report, because people complain about it", <p key="1">It costs a minute per day. Tell the people that it&apos;s being looked at, and take the other one first.</p>],
      ["The orders of a customer", <p key="2">Yes. The total time counts. This query uses the database for nearly three hours each day, and every user waits for it.</p>],
      ["The search, since 800 ms is too slow for a tool", <p key="3">It is. It comes second.</p>]]} />
  </> },
  { h: "Working or waiting?", need: ["wait"], next: "Read the signs", body: <>
    <p>The query takes 5 ms when you try it. In the statistics, some calls took 4 seconds. What do you check?</p>
    <Guess k="wait" right={0} o={[
      ["What these calls were waiting for", <p key="1">Yes. If the plan is fast alone, the query waits for a lock, a connection or the disk. Look into <code>pg_stat_activity</code>, at <code>state</code> and <code>wait_event</code>.</p>],
      ["Whether an index could make it 3 ms", <p key="2">Then the slow calls would take 3.998 seconds.</p>],
      ["The version of the database", <p key="3">It&apos;s the same for the fast calls.</p>]]} />
  </> },
  { h: "Read the signs", need: ["signs"], next: "Cheap or expensive?", body: <>
    <p>You have the plan. What do you try?</p>
    <Buckets k="signs" groups={["Index", "Statistics", "Ask for less"]} items={[
      { t: "Seq Scan, and 99% of the rows removed by the filter", a: 0, why: "No index fits, or the column is hidden in a function." },
      { t: "It expected 5 rows, and got 50,000", a: 1, why: "Run analyze. Then look at conditions that depend on each other, such as city and country." },
      { t: "Everything looks good, and it returns 80,000 rows", a: 2, why: "Nobody reads 80,000 rows. Use a limit, or let the database count." },
      { t: "An index is used, and it reads 9,000 pages for 100 rows", a: 0, why: "The rows are spread everywhere. An index that contains the needed columns can answer alone. Or the table is bloated." }]} />
    <p>Then change <b>one</b> thing, with a realistic amount of data, and measure again. If you change three, you keep two that nobody needs.</p>
  </> },
  { h: "Cheap or expensive?", need: ["cheap"], next: "Interview", body: <>
    <p>All numbers are pages, measured in our shop. Sort them before you look:</p>
    <Buckets k="cheap" groups={["Below 10", "About 900", "Over 100,000"]} items={[
      { t: "One row by its id", a: 0, why: "3 pages." },
      { t: "The newest 5 orders of a customer, with the right index", a: 0, why: "8 pages. Without the index: 841." },
      { t: "All customers with their last order, in one join with a group", a: 1, why: "890 pages." },
      { t: "The same with a query inside the query", a: 2, why: "108,918 pages, because it runs once per customer." }]} />
    <p>One surprise: <code>count(*)</code> over a whole table is never free, because the database has to look which versions of the rows are visible. For &quot;about 100,000 results&quot;, take the estimate from <code>pg_class.reltuples</code>. To see whether there&apos;s any row, use <code>exists</code>: it stops at the first one.</p>
  </> },
  { h: "Interview", body: <Interview ask="A page is slow. Take me through your search." answer={<>&quot;First I find out where the time goes: browser, server or database. If it&apos;s the database, I look for the queries with the largest total time. For the first one I check whether it works or waits. If it works, I read the plan and look for the step that reads much and returns little. I change one thing, compare the pages, and look at the statistics again the next day.&quot;</>}
    more={[
      ["The query is already as good as possible, and still too slow. What now?", "Then the question is wrong. Does the user need all of it, now and exactly? I can calculate it in advance, show less, or answer with numbers from five minutes ago."],
      ["How do you prevent slow queries before they go live?", "A test with realistic data, and a limit for the number of queries per request. And `statement_timeout`, so that one bad query doesn't take the whole system."]]}
    keep="Sort by total time, read one plan, change one thing, measure again." /> },
]} />;

const Offset = () => <Story id="p-db-offset" screens={[
  { h: "The problem: a robot opens page 4,501", need: ["skip"], next: "Measure it", body: <>
    <p>Page 1 of a list takes a tenth of a millisecond. Then the robot of a search engine opens page 4,501, 4,502 and so on, and the database gets busy. The query says <code>limit 20 offset 90000</code>. What does the database do with the 90,000?</p>
    <Guess k="skip" right={2} o={[
      ["It jumps over them with the index", <p key="1">An index finds a value, and doesn&apos;t know which one is number 90,000.</p>],
      ["It keeps them in memory for the next page", <p key="2">Each request starts from the beginning.</p>],
      ["It reads them and throws them away", <p key="3">Yes, for each page again, and for the next one 20 more.</p>]]} />
  </> },
  { h: "Measure it", need: ["after"], next: "Offset or keyset?", body: <>
    <Play id="offset" />
    <Reveal k="after" label="Explain the results"><p>3 pages for page 1, and 1,013 for page 4,501. The third query needs 3 again. It doesn&apos;t say &quot;page 4,501&quot;, but &quot;20 after this one&quot;. This is <b>keyset pagination</b>, or a cursor.</p></Reveal>
  </> },
  { h: "Offset or keyset?", need: ["fit"], next: "Write it", body: <>
    <Table head={["", "offset", "keyset"]} rows={[["Speed", "Worse with each page", "Always the same"], ["New rows while reading", "Rows appear twice or are missed", "No problem"], ["Jump to page 37", "Possible", "Not possible"]]} />
    <Buckets k="fit" groups={["Offset is fine", "Keyset"]} items={[
      { t: "A table of 300 suppliers in the admin tool", a: 0, why: "Small, and people like to see page numbers." },
      { t: "A public API for all orders", a: 1, why: "Somebody will export everything." },
      { t: "An endless feed", a: 1, why: "New posts arrive while the user scrolls." }]} />
    <p>The order must be <b>unique</b>. Two orders can have the same time, so the id is the second column. Give the caller a token that contains both values, so that you can change it later.</p>
  </> },
  { h: "Write it", next: "Interview", body: <SqlLab id="db-next"><p>The comparison of two columns at once looks unusual, but it says exactly what you mean.</p></SqlLab> },
  { h: "Interview", body: <Interview ask="How would you build pagination for an API?" answer={<>&quot;With a cursor. The answer contains the items and a token for the next page. The token holds the sort value and the id of the last item, and the query continues after them. It&apos;s equally fast on each page, and new items don&apos;t move the list. The order has to be unique and needs an index. For small lists in an internal tool, offset is simpler and good enough.&quot;</>}
    more={[
      ["The product manager wants \"page 1 of 4,812\". What do you say?", "That the exact number costs a full count at each request. I offer \"more than 1,000\", or an estimate. Usually the number isn't needed for anything."],
      ["How do you go back one page?", "The same condition in the other direction, with the first item of the page, and then I turn the result around. Or the client keeps the old tokens."]]}
    keep="Don't skip. Remember the last row, and continue after it." /> },
]} />;

const Change = () => <Story id="p-db-change" screens={[
  { h: "The problem: one millisecond, three minutes of errors", need: ["name"], next: "What is written again?", body: <>
    <p>You rename a column from <code>name</code> to <code>full_name</code>. The command takes a millisecond. For the next three minutes, every second request fails. Why?</p>
    <Guess k="name" right={1} o={[
      ["The table was locked for three minutes", <p key="1">The lock was gone after a millisecond.</p>],
      ["Old servers were still asking for name", <p key="2">Yes. During a release, old and new code run together for some time. A change of the tables, a <b>migration</b>, has to fit both.</p>],
      ["The indexes had to be created again", <p key="3">They keep working after a rename.</p>]]} />
  </> },
  { h: "What is written again?", need: ["file"], next: "Dangerous or safe?", body: <>
    <p>The second danger is the lock: some commands need the table for themselves, and work for a long time. The number of the file shows whether the table was written again:</p>
    <Play id="change" />
    <Reveal k="file" label="Explain the results">
      <p>A new column with a fixed default: the same file, so nothing was rewritten. Another type: a new file. All rows were written again, while nobody could read the table. Here it takes a tenth of a second, and with 500 million rows perhaps an hour.</p>
      <p>The last example is a warning of another kind: deleting one customer takes several milliseconds without an index on the foreign key, because all orders are searched.</p></Reveal>
  </> },
  { h: "Dangerous or safe?", need: ["safe"], next: "The pattern", body: <>
    <p>A table with 500 million rows, during the day:</p>
    <Buckets k="safe" groups={["Safe", "Dangerous"]} items={[
      { t: <code>create index concurrently</code>, a: 0, why: "Writing goes on. If it fails, drop the invalid index and try again. It can't run inside a transaction." },
      { t: <code>alter column total_cents type bigint</code>, a: 1, why: "All rows are written again under a strong lock. Better: a new column, fill it, switch." },
      { t: <><code>add constraint … not valid</code>, later <code>validate constraint</code></>, a: 0, why: "New rows are checked at once, and old ones later, without blocking." },
      { t: "One update that fills 10 million rows", a: 1, why: "Locks, a huge log and as many old versions. Take portions of some thousand, with a commit after each." }]} />
    <p>And before each migration: <code>set lock_timeout = &apos;2s&apos;</code>. Then your change gives up, and not your users.</p>
  </> },
  { h: "The pattern: expand and contract", need: ["steps"], next: "Interview", body: <>
    <ol><li><b>Expand:</b> add the new column. The old code doesn&apos;t notice it.</li><li><b>Write both:</b> the new code writes both columns. Then fill the old rows.</li><li><b>Switch:</b> the code reads the new one. Watch it for some days.</li><li><b>Contract:</b> remove the old one.</li></ol>
    <p>You are at step 3, and the new code has a mistake. What is the good thing about this pattern?</p>
    <Guess k="steps" right={0} o={[
      ["You go back one version, and all data is still there", <p key="1">Yes, because the old column is still written. After step 4, there&apos;s no way back. So wait with it.</p>],
      ["Mistakes are found automatically by the database", <p key="2">It doesn&apos;t know what your columns mean.</p>],
      ["The change is finished more quickly", <p key="3">It takes days in place of a minute. This is the price.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="How do you change a large table without downtime?" answer={<>&quot;In small steps, each of which works with the old and the new code. First I add something, then both versions write it, then I fill the old rows in portions, switch the reading, and remove the old part much later. I avoid commands that rewrite the table or hold a strong lock, build indexes concurrently, and set a lock timeout. At each moment, I can go back one step.&quot;</>}
    more={[
      ["Who runs the migration, and when?", "The pipeline, before the new code starts. The migration is in the same repository. Long work, such as filling rows, runs as a job of its own, and not inside the release."],
      ["Would you undo a migration that went wrong?", "Usually I go forward with a new one. Undoing is dangerous when new data has arrived meanwhile. That's why the steps are small."]]}
    keep="Add, write both, switch, remove. Each step fits the old and the new code."><p>The side of the code: <a href="#be-deploy">Deployments without downtime</a>.</p></Interview> },
]} />;

const Conn = () => <Story id="p-db-conn" screens={[
  { h: "The problem: a higher limit made it slower", need: ["more"], next: "Functions in the cloud", body: <>
    <p>50 small servers open 10 connections each, and Postgres says <code>FATAL: sorry, too many clients already</code>. Somebody raises the limit from 100 to 1,000. The error is gone, and everything is slower. Why?</p>
    <Guess k="more" right={2} o={[
      ["The network can't carry so many connections", <p key="1">500 connections are nothing for a network.</p>],
      ["The new limit needs a restart to work well", <p key="2">It needs one, and it has worked since then.</p>],
      ["Too many queries fight for the same processors", <p key="3">Yes. In Postgres, each connection is a process of its own. 8 cores calculate 8 things at a time. 500 active queries push each other out of the way.</p>]]} />
    <p>So the application keeps a small number open and lends them out, a <b>pool</b>. A common start is two to four active connections per processor core. How to calculate the size, and what happens when one is held too long: <a href="#be-pools">Connection pools</a>.</p>
  </> },
  { h: "Functions in the cloud", need: ["fn"], next: "Interview", body: <>
    <p>Your backend runs as serverless functions. 500 of them start in the same moment, each with a pool of 5. What helps?</p>
    <Guess k="fn" right={0} o={[
      ["One pooler between the functions and the database", <p key="1">Yes, such as PgBouncer, or the one of your provider. The functions connect to it, and it uses a few dozen real connections.</p>],
      ["A pool of 1 in each function", <p key="2">500 in place of 2,500. Better, and still too many.</p>],
      ["A larger database", <p key="3">It raises the limit a little, and costs money each month.</p>]]} />
    <p>In its usual mode, you share a connection with others after each transaction. So nothing that stays on a connection is safe: no <code>set</code> without <code>local</code>, and no locks for a session.</p>
  </> },
  { h: "Interview", body: <Interview ask="How many database connections does your application need?" answer={<>&quot;Fewer than people think. I start with the queries per second and the time for which a connection is held. 1,000 queries of 5 ms need five busy connections, so 20 are plenty. More active connections than a few per core make the database slower. If there are many app servers or functions, a pooler stands in between. And I set a limit for how long a request waits for a connection.&quot;</>}
    more={[
      ["Why do requests wait outside, and not in the database?", "Outside, waiting costs nearly nothing. Inside, each one takes memory and processor time, and slows down the ones that work."],
      ["The pool is empty, and the database has nothing to do. What is it?", "Connections are held without being used: a slow call inside a transaction, or code that doesn't give them back after an error."]]}
    keep="Few connections that are always busy. Hold each one for a short time." /> },
]} />;

const Grow = () => <Story id="p-db-grow" screens={[
  { h: "The question: 100 times as many users", need: ["first"], next: "What helps with what?", body: <>
    <p>In an interview: <b>&quot;Now you have 100 times as many users.&quot;</b> Many candidates say &quot;sharding&quot;. What is the better first sentence?</p>
    <Guess k="first" right={1} o={[
      ["\"I'd add read replicas and a cache.\"", <p key="1">Perhaps. If the problem is writing, neither helps.</p>],
      ["\"What is at its limit: reading, writing or memory?\"", <p key="2">Yes. Each of them needs another step.</p>],
      ["\"I'd move to a distributed database.\"", <p key="3">The most expensive answer, for a problem that nobody has described yet.</p>]]} />
  </> },
  { h: "What helps with what?", need: ["ladder"], next: "The vanished comment", body: <>
    <Table head={["Step", "Helps with", "What you pay"]} rows={[
      ["1. Repair queries and indexes", "Nearly everything", "Some hours"],
      ["2. A larger machine", "Everything. It goes surprisingly far", "Money, and one day it ends"],
      ["3. A cache", "The same questions again and again", "Old answers"],
      ["4. Read replicas", "Much more reading than writing", "Copies are a little behind"],
      ["5. Partitions", "Very large tables with a natural limit, such as the date", "Every query needs this column"],
      ["6. A part gets its own database", "One part has very different needs", "No joins with the rest"],
      ["7. Sharding", "Too much writing for one machine", "Joins, unique values and transactions get hard"]]} />
    <Buckets k="ladder" groups={["Replica", "Partitions", "Sharding"]} items={[
      { t: "Reports slow down the shop", a: 0, why: "They read from the copy." },
      { t: "Each night, 50 million old rows are deleted, for hours", a: 1, why: "One partition per month. Dropping one takes a moment, and leaves no old versions." },
      { t: "The largest machine can't take the writes any more", a: 2, why: "The last step, and most products never need it." }]} />
  </> },
  { h: "The vanished comment", need: ["lag"], next: "Interview", body: <>
    <p>A user saves a comment. The page reloads from a replica that is 200 ms behind, and the comment isn&apos;t there. The user writes it again. What is the usual repair?</p>
    <Guess k="lag" right={0} o={[
      ["This user reads from the primary for some seconds", <p key="1">Yes. The delay is called <b>replication lag</b>, and the promise is <i>read your own writes</i>. All others can go on reading from the replica.</p>],
      ["The save waits until all replicas have it", <p key="2">Correct, and each write gets slower. If one replica is down, nobody can write.</p>],
      ["The page reloads after five seconds", <p key="3">Everybody waits, and on a bad day five seconds aren&apos;t enough.</p>]]} />
    <p>For partitions and shards, the most important decision is the <b>key</b>. If you choose the company, everything of one company is together. You can&apos;t easily change it later. More: <a href="#sd-replicate">Replication</a> and <a href="#sd-shard">Sharding</a>.</p>
  </> },
  { h: "Interview", body: <Interview ask="How do you scale a relational database?" answer={<>&quot;I first measure what is at its limit. Queries and indexes come first, then a larger machine, because both keep the system simple. If it&apos;s reading, a cache or replicas help, and I handle the delay for the user who has just written. For very large tables with old data, partitions. Sharding is the last step, only if one machine can&apos;t take the writes, because it makes joins and transactions hard.&quot;</>}
    more={[
      ["How far does one machine go?", "Further than most products need. A large server does many thousand simple writes per second. I'd calculate with the numbers of the product before I believe either side."],
      ["When is a table large enough for partitions?", "The documentation gives a rough rule: when it's larger than the memory of the server. For me, the deletion of old data is usually the reason."],
      ["What does a replica do when the primary fails?", "It can take over. But the last writes may be missing, if it was behind. How much may be lost is a decision of the business."]]}
    keep="Measure what is at its limit. Then go up one step, not seven." /> },
]} />;

const Choose = () => <Story id="p-db-choose" screens={[
  { h: "The problem: four databases on the first day", need: ["four"], next: "Kinds of databases", body: <>
    <p>A team of three begins a product, and plans Postgres, MongoDB, Redis and Elasticsearch. What do they get with the second, third and fourth?</p>
    <Guess k="four" right={2} o={[
      ["Each task gets the best tool, so it's faster", <p key="1">With 200 users, all of them are fast.</p>],
      ["Independence from a single provider", <p key="2">Now they depend on four.</p>],
      ["Three more backups, and data that must agree", <p key="3">Yes. And three more systems that fail at night. A second one needs a reason that somebody has measured.</p>]]} />
  </> },
  { h: "Kinds of databases", need: ["kind"], next: "Rows and columns", body: <>
    <Table head={["Kind", "Strong at", "Weak at", "Examples"]} rows={[
      ["Relational", "Rules, joins, transactions, new questions later", "Spreading writes over many machines", "Postgres, MySQL"],
      ["In one file", "Apps, small tools, tests", "Many writers at the same time", "SQLite"],
      ["Key and value", "Cache, sessions, counters", "Questions about the content", "Redis, Valkey"],
      ["Documents", "Objects that are always read as a whole", "Relations, rules", "MongoDB"],
      ["Columns", "Sums over billions of rows", "Changing single rows", "ClickHouse, BigQuery, DuckDB"],
      ["Search", "Full text, typing errors, ranking", "Being the only copy", "Elasticsearch, OpenSearch"],
      ["Vectors", "\"Find something similar in meaning\"", "Exact questions", "pgvector, Qdrant, Pinecone"]]} />
    <p className="small">General knowledge, and no measurement. The limits move every year.</p>
    <Buckets k="kind" groups={["Relational", "Columns", "One file"]} items={[
      { t: "A shop with orders and payments", a: 0, why: "Rules and transactions." },
      { t: "Average time per country over two billion events", a: 1, why: "It reads two columns of very many rows." },
      { t: "An app on a phone that works offline", a: 2, why: "No server is needed." }]} />
  </> },
  { h: "Rows and columns", need: ["olap"], next: "JSON in Postgres", body: <>
    <p>Postgres stores rows together: the whole order on one page. A database for analysis stores each column on its own. The question is &quot;the sum of all totals&quot;. Why is the second one so much faster?</p>
    <Guess k="olap" right={1} o={[
      ["It has already calculated all the sums", <p key="1">Some do this too, if you ask for it. It&apos;s not the reason.</p>],
      ["It reads only one column of each order", <p key="2">Yes, and equal kinds of values are easy to compress. For &quot;give me order 77&quot;, it has to collect all the pieces. These are two kinds of work: <b>OLTP</b>, many small changes, and <b>OLAP</b>, few large questions.</p>],
      ["It always runs on many machines", <p key="3">DuckDB does it on a laptop.</p>]]} />
  </> },
  { h: "JSON in Postgres", need: ["json"], next: "Interview", body: <>
    <Play id="json" />
    <p>With an index, the search in the JSON is fast. Look at the third example. For which data do you use <code>jsonb</code>?</p>
    <Guess k="json" right={0} o={[
      ["For data whose form others decide", <p key="1">Yes, such as the answer of another service. For your own data, use columns. A typing error in a key was accepted, and nobody will ever find this event.</p>],
      ["For everything, so the schema stays flexible", <p key="2">The schema is still there. It&apos;s only in your code now, and nobody checks it.</p>],
      ["For nothing, because it's slower than columns", <p key="3">With an index it&apos;s fast enough for most cases.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="When would you not use Postgres?" answer={<>&quot;When I&apos;ve measured a need that it doesn&apos;t meet: analysis over billions of rows, a cache with very many small reads, search with typing errors over millions of texts, or more writes than one machine takes. Until then, one system is easier to run than two. If I add a second one, it&apos;s a copy that I can build again, and Postgres stays the truth.&quot;</>}
    more={[
      ["We build an AI product. Do we need a vector database?", "At the start, no. pgvector keeps the vector in the same row as the text, so rights and versions are an ordinary condition. I'd change when I measure that it's too slow."],
      ["The team knows MongoDB well. Is this a reason?", "Yes, a real one. I'd check two things: do we need joins and transactions over several objects, and who checks the form of the data? If both are fine, knowledge of the team counts a lot."]]}
    keep="Begin with Postgres. Add a second system for a problem that you have measured."><p>More: <a href="#db-when">When to use which</a> and <a href="#db-ai">Data for AI</a>.</p></Interview> },
]} />;

const Safe = () => <Story id="p-db-safe" screens={[
  { h: "The problem: a search field shows all orders", need: ["inj"], next: "One database, many companies", body: <>
    <p>Somebody types <code>{"' or 1=1 --"}</code> into a search field, and sees the orders of all customers:</p>
    <Code>{`db.query("select * from orders where coupon = '" + input + "'");`}</Code>
    <p>What is the repair?</p>
    <Guess k="inj" right={2} o={[
      ["Remove quotes and dashes from the input", <p key="1">There are other ways to write it. And Mr O&apos;Brien can&apos;t search for his name any more.</p>],
      ["Check the length of the input", <p key="2">The attack has 11 characters.</p>],
      ["Send the value separately, as a parameter", <p key="3">Yes: <code>{"db.query(\"… where coupon = $1\", [input])"}</code>. The text can never become a command, whatever it contains.</p>]]} />
    <p>One gap: names of columns can&apos;t be parameters. If a user chooses the column for sorting, compare it with a fixed list. And if a model writes the SQL, its text is input from outside too: a user that can only read, few tables, and a <code>statement_timeout</code>.</p>
  </> },
  { h: "One database, many companies", need: ["rls"], next: "Backups", body: <>
    <p>Most products keep all companies in the same tables, with a <code>tenant_id</code>. One forgotten condition, and company 1 sees the invoices of company 2. Postgres can add the condition itself. This is <b>row-level security</b>:</p>
    <Play id="tenant" />
    <p>The third example returns the rows of all companies. Why?</p>
    <Guess k="rls" right={0} o={[
      ["It runs as the owner of the table, who isn't limited", <p key="1">Yes. If your application connects as the owner, the rule does nothing. Create a role for the application.</p>],
      ["The rule is only for writing", <p key="2">The first example was a select, and it was limited.</p>],
      ["The rule had ended with the transaction", <p key="3">The setting had. The rule belongs to the table and stays.</p>]]} />
    <p>With a pool, always use <code>set local</code> inside a transaction. Otherwise, the next request inherits the company of the one before.</p>
  </> },
  { h: "Backups", need: ["back"], next: "Interview", body: <>
    <Table head={["Kind", "What it can do"]} rows={[["pg_dump", "A file with the state of one moment. Simple, for small databases"], ["Base copy and the log (WAL)", "Back to any moment, for example one minute before a mistake. Called point-in-time recovery"], ["A replica", "Takes over if the primary fails"]]} />
    <p>At 15:00, somebody deletes all customers by mistake. Which one helps?</p>
    <Guess k="back" right={1} o={[
      ["The replica", <p key="1">The delete arrived there some milliseconds later. A replica isn&apos;t a backup.</p>],
      ["The base copy and the log", <p key="2">Yes, back to 14:59. With the file of last night, everything since then would be lost.</p>],
      ["The file from last night", <p key="3">It helps, and loses 15 hours of work.</p>]]} />
    <p>A backup exists only if somebody has restored it. What happens otherwise: <a href="#db-deepfail">two real nights</a>.</p>
  </> },
  { h: "Interview", body: <Interview ask="How do you keep the data of your customers apart?" answer={<>&quot;Every table has the id of the company, and it comes from the session, never from the request. The application uses a role without special rights, and row-level security adds the condition, so that a forgotten one isn&apos;t a leak. There&apos;s an automatic test: company 1 tries to read each object of company 2. For a customer with very strict rules, I&apos;d offer an own database, and calculate what it costs to run many of them.&quot;</>}
    more={[
      ["What does row-level security cost?", "The condition is part of each query, so the id of the company belongs into the indexes. And debugging gets harder, because rows are missing without a message."],
      ["Which two numbers do you agree on for backups?", "How much data may be lost, and how long the repair may take. Five minutes and one hour cost much more than one day and one day."]]}
    keep="Parameters for values, few rights for each program, and a backup that was restored." /> },
]} />;

const Project = () => <>
  <p className="lead">Now with real data. Take a project that you know, best with a copy of the production database. Each of these steps finds something in most projects.</p>
  <Todo id="dbt" items={[
    <><b>Draw the tables</b> with their relations. Mark each fact that is stored twice. Who keeps the copy correct?</>,
    <><b>Find foreign keys without an index.</b> The query is below.</>,
    <><b>Find the 5 most expensive queries</b> with <code>pg_stat_statements</code>, by total time.</>,
    <><b>Read their plans.</b> Write down pages, rows, and the estimate against reality.</>,
    <><b>Improve one of them</b>, with one change. Note the pages before and after.</>,
    <><b>Find a read, calculate, write</b> in the code. Can two people do it at the same time? Repair it.</>,
    <><b>Find a loop</b> with a query inside.</>,
    <><b>Look for a slow call</b> (payment, email, AI) inside a transaction.</>,
    <><b>Restore a backup</b> into an empty database, and measure how long it takes.</>]} />
  <Code file="Foreign keys without an index">{`select c.conrelid::regclass as "table", a.attname as "column", c.conname as rule
from pg_constraint c
join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
where c.contype = 'f'
  and not exists (
    select from pg_index i
    where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1]
  );`}</Code>
  <p>Try it in any example of this course. Our shop has two of them.</p>
  <h2>Where this comes from</h2>
  <p>All numbers of pages were measured with the shop that you used here, with Postgres 19. The scenes with two people were recorded with two connections to Postgres 16. Times depend on your computer.</p>
  <p className="small">The statements about Postgres were checked on 24 December 2026 in the official documentation of version 16, in the copy that comes with the Linux package. The website itself couldn&apos;t be opened from here, so these links were not clicked. Advice about pools, growing and choosing a database is common experience in the field, and no measurement.</p>
  <ul>
    <li>Postgres documentation: <a href="https://www.postgresql.org/docs/current/using-explain.html">using EXPLAIN</a>. If you read only one, read this</li>
    <li><a href="https://www.postgresql.org/docs/current/indexes.html">Indexes</a>, <a href="https://www.postgresql.org/docs/current/transaction-iso.html">transaction isolation</a>, <a href="https://www.postgresql.org/docs/current/explicit-locking.html">locks</a>, <a href="https://www.postgresql.org/docs/current/routine-vacuuming.html">vacuum</a>, <a href="https://www.postgresql.org/docs/current/wal-intro.html">write-ahead log</a></li>
    <li><a href="https://www.postgresql.org/docs/current/sql-altertable.html">ALTER TABLE</a>, <a href="https://www.postgresql.org/docs/current/sql-createindex.html">CREATE INDEX</a>, <a href="https://www.postgresql.org/docs/current/ddl-partitioning.html">partitions</a>, <a href="https://www.postgresql.org/docs/current/ddl-rowsecurity.html">row security</a>, <a href="https://www.postgresql.org/docs/current/continuous-archiving.html">point-in-time recovery</a></li>
    <li>The database in this page is <a href="https://github.com/electric-sql/pglite">PGlite</a>, Postgres compiled for the browser, Apache licence</li></ul>
</>;

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const production: Part[] = [
  part("db-slow", "Slow queries", "The site is slow. What now?", "Find the query that costs most, and repair one thing.", <Slow />),
  part("db-offset", "Long lists", "Why page 4,501 is slow", "What OFFSET really does, and how to continue after the last row.", <Offset />),
  part("db-change", "Changing tables", "Changing a table while people use it", "Two dangers: a lock, and old code that is still running.", <Change />),
  part("db-conn", "Connections", "Why more connections make it slower", "What the database does with 500 connections, and what helps for functions in the cloud.", <Conn />),
  part("db-grow", "Growing", "What to do when it gets too much", "Seven steps, from some hours of work to a new architecture.", <Grow />),
  part("db-choose", "Which database", "Postgres, or something else?", "What each kind is made for, and when a second one is worth it.", <Choose />),
  part("db-safe", "Safety", "Keeping the data, and keeping it private", "SQL injection, many companies in one database, and backups.", <Safe />),
  { id: "db-project", nav: "Practice", title: "Look into your own database", keep: "You know a database when you can say, for a slow page, how many pages it reads and why.", body: <Project /> },
];
