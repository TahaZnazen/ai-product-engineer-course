import { Aloud, Code, Story, Table, Todo } from "@/components/blocks";
import { SqlLab } from "@/components/lab";
import type { Part } from "../types";
import { Play, Verdict } from "./bits";

export const production: Part[] = [
  { id: "db-slow", nav: "Slow queries", title: "The site is slow. What now?", keep: "Measure, find the most expensive query, read its plan, change one thing, measure again.", body: <>
    <p className="lead">&quot;The database is slow&quot; is the most frequent sentence, and the least useful one. Usually it is not the database. It is <b>two or three queries</b>. Your job is to find them, and not to guess.</p>
    <h2>Step 1: find them</h2>
    <p>The extension <code>pg_stat_statements</code> counts every query: how often, how long, how many pages. Many hosted databases have it ready. Sort by the <b>total</b> time, and not by the slowest one:</p>
    <Code>{`select calls, round(total_exec_time) as total_ms, round(mean_exec_time, 1) as each_ms,
       shared_blks_hit + shared_blks_read as pages, query
from pg_stat_statements
order by total_exec_time desc
limit 10;`}</Code>
    <p>A query with 5 ms that runs 2 million times a day costs more than a report with 30 seconds that runs once. People complain about the report. The users suffer from the first one.</p>
    <h2>Step 2: is it working or waiting?</h2>
    <p>If the plan is fast when you try it alone, the query is probably <b>waiting</b>: for a lock, for a free connection, for the disk. Look at <code>pg_stat_activity</code>, in the columns <code>state</code> and <code>wait_event</code>.</p>
    <h2>Step 3: read the plan, and look here</h2>
    <Table head={["What you see", "Probably", "Try"]} rows={[
      ["Seq Scan, and many rows removed by the filter", "No index fits", "An index, or free the column from the function"],
      ["Estimate 5, reality 50,000", "Old or missing statistics", "analyze. Then look at conditions that depend on each other, such as city and country"],
      ["loops=50000", "A nested loop that was not expected", "An index on the inner side, or better estimates"],
      ["Sort Method: external merge, Disk", "The sort does not fit into memory", "An index that is sorted already, fewer rows, or more work_mem for this query"],
      ["Many pages, few rows, index used", "The rows are spread everywhere, or the table is bloated", "A covering index, or look at vacuum"],
      ["Everything looks good, and it returns 80,000 rows", "The code asks for too much", "limit, or let the database do the counting"]]} />
    <h2>Step 4: change one thing</h2>
    <p>One. Otherwise you do not know what helped, and you keep an index that nobody needs. Test it with <b>real amounts of data</b>. With 100 rows, every query is fast.</p>
    <h2>What is cheap and what is expensive?</h2>
    <p>A list for daily use. All numbers are pages that were read in our shop:</p>
    <Table head={["Cheap", "Expensive"]} rows={[
      ["Find a row by its id: 3", "Find rows by a column without an index: 841"],
      ["The newest 5 orders of a customer, with the right index: 8", "The same without it: 841"],
      ["Continue a list after the last row: 3", "offset 90000: 1,013"],
      ["One query with a join and a group: 890", "A query inside the query for each customer: 108,918"],
      ["The top 10 without an index: 841, but only 26 kB of memory", "Sorting all 100,000: 841, and 5 to 9 MB"],
      ["Does at least one row exist? (exists): it stops at the first", "count(*) > 0: it counts all of them"]]} />
    <p><code>count(*)</code> over a whole table is never free in Postgres: because of the versions, it has to look which rows are visible to you. For &quot;about 100,000 results&quot;, take the estimate from <code>pg_class.reltuples</code>.</p>
  </> },

  { id: "db-offset", nav: "Long lists", title: "Why page 4,501 is slow", keep: "OFFSET reads everything that it skips. Remember the last row, and continue after it.", body: <>
    <p className="lead">Page 1 of the list needs a tenth of a millisecond. The robot of a search engine arrives and opens page 4,501. Then 4,502. The processor of your database goes up, and you do not know why.</p>
    <Play id="offset" />
    <p><code>offset 90000</code> does not jump. It reads 90,000 rows and throws them away. <b>3 pages for page 1, and 1,013 for page 4,501.</b> Each further page is a little slower. There is a second problem: while somebody reads, new orders arrive, everything moves, and on page 2 the reader sees two rows again.</p>
    <p>The better way is called <b>keyset pagination</b>, or cursor. You do not ask for &quot;page 5&quot;. You ask for &quot;20 after this one&quot;. With an index, it is always equally fast, and nothing moves.</p>
    <Table head={["", "offset", "keyset"]} rows={[
      ["Speed", "Gets worse with each page", "Always the same"],
      ["New rows while reading", "Rows appear twice or are missed", "No problem"],
      ["Jump to page 37", "Possible", "Not possible"],
      ["Good for", "Small lists, tools for the team", "Feeds, APIs, exports, everything endless"]]} />
    <p>The order must be <b>unique</b>. Two orders can have the same time, so take the id as a second column. Give the caller a token that contains both values, and not the raw columns. Then you can change it later.</p>
    <SqlLab id="db-next"><p>Build it. The comparison of two columns at once looks unusual, but it says exactly what you mean.</p></SqlLab>
  </> },

  { id: "db-change", nav: "Changing tables", title: "Changing a table while people use it", keep: "First add, then move the data, then switch the code, and only at the end remove. Each step must work with the old and the new code.", body: <>
    <p className="lead">You rename a column from <code>name</code> to <code>full_name</code>. The command needs one millisecond. For the next three minutes, while the new version of your code is rolled out, the old servers ask for <code>name</code>, and every request fails.</p>
    <p>Two different things can go wrong with a <b>migration</b>, which is a change of the tables:</p>
    <ul><li><b>It blocks.</b> The command needs the table for itself, and everybody waits.</li><li><b>It does not fit.</b> For some time, old and new code run together.</li></ul>
    <Play id="change" />
    <p>The number of the file tells you what happened. A new column with a fixed default: the same file, so nothing was rewritten. Another type: a new file, so <b>all rows were written again</b>, while nobody could read the table. In our shop it is a tenth of a second. With 500 million rows, it can be an hour.</p>
    <h2>Dangerous and safe</h2>
    <Table head={["You want", "Dangerous", "Safe"]} rows={[
      ["A new index", "create index (stops all writing)", "create index concurrently. Not inside a transaction. If it fails, delete the invalid index and try again"],
      ["A new rule", "add constraint (checks all rows under a strong lock)", "add ... not valid, and then validate constraint as a second step"],
      ["A required column", "add column ... not null without a default (fails if there are rows)", "With a constant default. Or: add it empty, fill it in small steps, then add the rule"],
      ["Another type", "alter column type", "A new column, fill it, switch, remove the old one"],
      ["A new name", "rename", "The same: add, copy, switch, remove. Or do not do it. A bad name is cheaper"],
      ["To fill 10 million rows", "One update", "Steps of 1,000 to 10,000 rows, with a commit after each"]]} />
    <h2>Expand and contract</h2>
    <p>The pattern behind the right column has four steps, and each is released separately:</p>
    <ol><li><b>Expand:</b> add the new column. The old code does not notice it.</li><li><b>Write both:</b> the new code writes to the old and the new column. Then fill the old rows.</li><li><b>Switch:</b> the code reads from the new one. Watch it for some days.</li><li><b>Contract:</b> remove the old one.</li></ol>
    <p>At every moment, you can go back one step. In an interview, this answer shows that you have worked with a system that must not stop.</p>
    <p>And always, before a migration in production: <code>set lock_timeout = &apos;2s&apos;</code>. You have seen the traffic jam.</p>
    <p className="small">The last example is a warning: deleting one customer takes 7 ms without an index on the foreign key, and below 1 ms with it. Imagine it with 100 million orders.</p>
  </> },

  { id: "db-conn", nav: "Connections", title: "Too many people in the kitchen", keep: "A database works best with few connections that are always busy. Put a pool in front of it.", body: <>
    <p className="lead">Your site grows. You start 50 small servers, and each opens 10 connections. Suddenly: <code>FATAL: sorry, too many clients already</code>. You raise the limit from 100 to 1,000, and now everything is slower than before.</p>
    <p>In Postgres, each connection is its own process, with its own memory. And a server with 8 processor cores can calculate 8 things at the same time. If 500 queries are active, they push each other out of the way. Think of a kitchen: with 40 cooks, dinner is not ready sooner.</p>
    <p>A <b>pool</b> keeps a few open connections and lends them out. A request takes one, uses it for some milliseconds and gives it back. Opening a new one each time would be expensive: network, encryption, password, a new process.</p>
    <h2>How many?</h2>
    <p>Fewer than you think. A common starting point for the number of <b>active</b> connections is two to four for each processor core. Then measure. It is better if requests wait for a short time in front of the database than if all of them are slow inside it.</p>
    <Code file="A small calculation">{`One query needs 5 ms  ->  one connection can do 200 per second.
20 connections        ->  4,000 queries per second.
If one request holds its connection for 2 seconds (because it waits
for a payment inside a transaction), it is 0.5 per second.`}</Code>
    <p>So the time for which a connection is <b>held</b> matters more than their number. It is the same rule again: short transactions.</p>
    <h2>Serverless</h2>
    <p>Functions that start by themselves in the cloud are the classic problem: 500 of them start at once, and each wants a connection. A pool inside each function does not help. You need one <b>in between</b>, such as PgBouncer, or the pooler of your provider. In its usual mode, you share a connection with others after each transaction. So nothing that stays on a connection is safe: <code>set</code> without <code>local</code>, or locks for a session.</p>
    <Verdict good="One pool for each server process. A limit for how long a request waits for a connection. Close a transaction in every case, also after an error." bad="A new connection for each request. A pool of 100 on each of 50 servers. Forgetting to give a connection back in the error case." cost="Each connection needs memory, up to several megabytes, and work for the server, even if it does nothing." />
  </> },

  { id: "db-grow", nav: "Growing", title: "What to do when it gets too much", keep: "Go up the ladder one step at a time. Most products never need the last step.", body: <>
    <p className="lead">In interviews, somebody will ask: &quot;Now you have 100 times as many users.&quot; Many candidates say &quot;sharding&quot; at once. It is the last step of a ladder, and the most expensive one.</p>
    <Table head={["Step", "Helps with", "What you pay"]} rows={[
      ["1. Repair the queries and indexes", "Nearly everything", "Some hours"],
      ["2. A larger machine", "Everything. It goes surprisingly far", "Money. And one day it ends"],
      ["3. A cache in front", "The same questions again and again", "The answer can be old. You must know when to throw it away"],
      ["4. Read replicas", "Much more reading than writing", "A copy is always a little behind"],
      ["5. Partitions", "Very large tables with a natural limit, such as the date", "Every query should contain this column"],
      ["6. Move a part to its own database", "One part has very different needs", "No joins and no common transactions with the rest"],
      ["7. Sharding", "Too much writing for one machine", "Everything gets harder: joins, unique values, transactions, moving data"]]} />
    <h2>Replicas, and the vanished comment</h2>
    <p>A <b>replica</b> is a second server that reads the diary (the WAL) of the first, and does the same. You write to the first, called the primary, and read from the others. Normally it is a few milliseconds behind.</p>
    <Story><p>A user writes a comment and presses Save. The page loads again, this time from a replica that is 200 ms behind. The comment is not there. The user writes it again.</p></Story>
    <p>The usual repair: after a user has written something, this user reads from the primary for a few seconds. The word for the problem is <b>replication lag</b>, and the promise that you want to keep is called <i>read your own writes</i>. Replicas also help if the primary breaks: one of them takes over.</p>
    <h2>Partitions</h2>
    <p>One large table is split into smaller ones, for example one for each month. The database only opens those that it needs. The best part is deleting: to remove the data of January, you drop one partition. This takes a moment. Deleting 50 million rows takes hours, and leaves 50 million dead versions behind. The documentation gives a rough rule: it is worth it when the table is larger than the memory of the server.</p>
    <h2>Sharding</h2>
    <p>The rows are distributed over several databases, for example by company. The most important decision is the <b>key</b>. If you choose the company, everything of one company is together, and most queries need only one shard. But one very large customer can fill a shard alone. You cannot easily change the key later.</p>
    <p>Also a good answer: &quot;I would first measure what is at its limit: reading, writing, memory or connections. Each of them needs a different step.&quot;</p>
  </> },

  { id: "db-choose", nav: "Which database", title: "Postgres, or something else?", keep: "Begin with Postgres. Add a second system only for a problem that you have measured.", body: <>
    <p className="lead">There are hundreds of databases, and each has a page that explains why it is faster. A second database also means a second backup, a second thing that fails at night, and data that must be the same in two places.</p>
    <p>So the question is not &quot;which one is best&quot;. It is: <b>which question do I ask most often, and what may never go wrong?</b></p>
    <Table head={["Kind", "Strong at", "Weak at", "Examples"]} rows={[
      ["Relational", "Rules, joins, transactions, new questions later", "Spreading writes over many machines", "Postgres, MySQL"],
      ["In one file", "Apps, small tools, tests. No server at all", "Many writers at the same time", "SQLite"],
      ["Key and value, in memory", "Cache, sessions, counters. Very fast", "Questions about the content. Data must fit into memory", "Redis, Valkey"],
      ["Documents", "Objects that are always read as a whole", "Relations between them, rules", "MongoDB"],
      ["Columns, for analysis", "Sums over billions of rows", "Changing single rows", "ClickHouse, BigQuery, DuckDB"],
      ["Search", "Full text, typing mistakes, ranking", "Being the only copy of the truth", "Elasticsearch, OpenSearch"],
      ["Vectors", "\"Find what is similar in meaning\"", "Exact questions", "pgvector inside Postgres, Qdrant, Pinecone"]]} />
    <p className="small">General knowledge, not a measurement. The limits move every year. Check them for your case.</p>
    <h2>Why columns are so fast for analysis</h2>
    <p>Postgres stores rows together: the whole order on one page. For &quot;the sum of all totals&quot;, it has to read every column of every order. A database for analysis stores each column on its own, and reads only one of them. For the opposite question, &quot;give me order 77&quot;, it has to collect the pieces. The two are made for different work: <b>OLTP</b>, many small changes, and <b>OLAP</b>, few large questions.</p>
    <h2>JSON in Postgres</h2>
    <Play id="json" />
    <p>With <code>jsonb</code>, you can store documents and search in them, also with an index: 37 pages in place of 400. Use it for data whose form you do not control, such as the answer of another service. For your own data, use columns. The third example shows why: a typing mistake in a key, and nobody complains.</p>
    <h2>For AI products</h2>
    <p>To find texts with a similar meaning, each text becomes a list of numbers, an <b>embedding</b>. With the extension <code>pgvector</code>, you can store it in the same row as the text. This is more useful than it sounds: &quot;similar documents, <b>only of this customer</b>, and only the current version&quot; is then one query with an ordinary <code>where</code>. With a separate vector database, you have to keep the rights and the versions the same in two systems. Begin with one, and change it when you have measured that it is too slow. The section &quot;Choose and design&quot; continues here, with <a href="#db-when">when to use which</a> and <a href="#db-ai">data for AI</a>.</p>
  </> },

  { id: "db-safe", nav: "Safety", title: "Keeping the data, and keeping it private", keep: "Never build SQL from text of a user. Give each program only the rights it needs. A backup exists only if you have restored it.", body: <>
    <p className="lead">A search field on a website. Somebody types: <code>{"' or 1=1 --"}</code>. The code puts it into the query, and the page shows the orders of all customers. This attack is older than most programmers, and it still works every day.</p>
    <Code>{`// Bad: the text of the user becomes part of the command
db.query("select * from orders where coupon = '" + input + "'");

// Good: the command and the value travel separately
db.query("select * from orders where coupon = $1", [input]);`}</Code>
    <p>With <code>$1</code>, the text can never become a command, whatever it contains. This is called a <b>parameter</b>. There is one gap: names of tables and columns cannot be parameters. If a user may choose the column for sorting, compare the wish with a fixed list in your code.</p>
    <p>For AI products, this is even more important. If a model writes SQL for you, its text is also input from outside. Let it run with a user that can only read, only the tables that it needs, and with a time limit (<code>statement_timeout</code>).</p>
    <h2>One database, many companies</h2>
    <p>Most products keep the data of all their customers in the same tables, with a column <code>tenant_id</code>. One forgotten <code>where tenant_id = ...</code>, and company 1 sees the invoices of company 2. Postgres can add this condition by itself. It is called <b>row-level security</b>:</p>
    <Play id="tenant" />
    <p>The first query has no <code>where</code>, and still returns only its own rows. The third example shows the trap: <b>the owner of the table is not limited</b>. If your application connects as the owner, the rule does nothing. Also index the column <code>tenant_id</code>, because it is now part of each query. And with a pool, always use <code>set local</code> inside a transaction. Otherwise, the next request inherits the company of the one before.</p>
    <h2>Backups</h2>
    <Table head={["Kind", "What it can do"]} rows={[
      ["pg_dump", "Writes everything into a file. Simple, good for small databases. You get the state of that moment, not later"],
      ["Base copy and the WAL", "Go back to any moment, for example to 14:59, one minute before somebody forgot the where. Hosted databases often offer this as point-in-time recovery"],
      ["A replica", "Not a backup. A wrong delete arrives there after some milliseconds"]]} />
    <p>Two numbers to agree on with a client: how much data may be lost (one day? five minutes?), and how long may it take until everything works again? They are called <b>RPO</b> and <b>RTO</b>. And practise the restore. In many stories about lost data there was a backup. It was empty, or nobody knew how to use it.</p>
  </> },

  { id: "db-project", nav: "Practice", title: "Look into your own database", keep: "You know a database when you can say, for a slow page, how many pages it reads and why.", body: <>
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
    <p>Try it in any playground of this course. Our shop has two of them.</p>
    <h2>Say it out loud</h2>
    <Aloud items={[
      ["What is an index, and why not one on each column?", "A sorted copy of one or more columns, with the address of the row. With it, the database reads a few pages in place of the whole table. But each insert and update must also change the index, and it needs memory. So I create indexes for the queries that really run, and I look from time to time for unused ones."],
      ["A query is slow. What do you do?", "First I check whether it is working or waiting. Then I look at the plan with explain analyze and buffers. I look for a step that reads much and returns little, and for estimates that are far from reality. I change one thing and compare the number of pages."],
      ["What does a transaction protect you from, and from what not?", "It makes several changes into one step and survives a crash. At the default level of Postgres, it does not stop two transactions from reading the same value and overwriting each other. For this I use one statement with a condition, a lock on the row, or a version number."],
      ["What is MVCC?", "Postgres writes a new version of a row and keeps the old one for those who still need it. So readers and writers do not block each other. The price is old versions, which vacuum removes. A very old open transaction prevents this, and the tables grow."],
      ["How do you add a required column to a table with 500 million rows?", "In steps. A constant default is fast in current versions. Otherwise I add the column empty, let the code write it, fill the old rows in small portions, add the rule as not valid and validate it afterwards. All with a short lock timeout, and so that old and new code work at each step."],
      ["When would you not use Postgres?", "When I have measured a need that it does not meet. For example analysis over billions of rows, a cache with very many small reads, or more writes than one machine can take. Until then, one system is easier to operate than two."],
      ["Explain the N+1 problem.", "One query for a list, and one more for each row. Each is fast, but each is a trip over the network, one after the other. I load the rest with a join, or with one second query for all ids."]]} />
    <h2>Where this comes from</h2>
    <p>All numbers of pages in this course were measured with the shop that you used here, with Postgres 19. The scenes with two people were recorded with two connections to Postgres 16. Times depend on your computer.</p>
    <p className="small">The statements about Postgres were checked on 24 December 2026 in the official documentation of version 16, in the copy that comes with the Linux package. The website itself could not be opened from here, so these links to the current version were not clicked. What is marked as rough or general, and the advice about pools, ladders and choosing a database, is experience that is common in the field and not a measurement.</p>
    <ul>
      <li>Postgres documentation: <a href="https://www.postgresql.org/docs/current/using-explain.html">using EXPLAIN</a>. If you read only one, read this</li>
      <li><a href="https://www.postgresql.org/docs/current/indexes.html">Indexes</a>, <a href="https://www.postgresql.org/docs/current/transaction-iso.html">transaction isolation</a>, <a href="https://www.postgresql.org/docs/current/explicit-locking.html">locks</a>, <a href="https://www.postgresql.org/docs/current/routine-vacuuming.html">vacuum</a>, <a href="https://www.postgresql.org/docs/current/wal-intro.html">write-ahead log</a></li>
      <li><a href="https://www.postgresql.org/docs/current/sql-altertable.html">ALTER TABLE</a>, <a href="https://www.postgresql.org/docs/current/sql-createindex.html">CREATE INDEX</a>, <a href="https://www.postgresql.org/docs/current/ddl-partitioning.html">partitions</a>, <a href="https://www.postgresql.org/docs/current/ddl-rowsecurity.html">row security</a>, <a href="https://www.postgresql.org/docs/current/continuous-archiving.html">point-in-time recovery</a></li>
      <li>The database in this page is <a href="https://github.com/electric-sql/pglite">PGlite</a>, Postgres compiled for the browser, Apache licence</li></ul>
  </> },
];
