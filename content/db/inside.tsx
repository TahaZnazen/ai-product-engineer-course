import { Code, Table } from "@/components/blocks";
import { Lab, SqlLab } from "@/components/lab";
import { Sessions, type Step } from "@/components/sql";
import { Buckets, Guess, Halve, Interview, Reveal, Story } from "@/components/story";
import type { Part } from "../types";
import { Play } from "./bits";

const s = (who: Step["who"], sql: string, back: string, waits?: boolean): Step => ({ who, sql, back, waits });
const lamp = [
  { name: "The lost lamp", end: "Both customers have bought the same lamp. No error, no warning.", steps: [
    s("A", "begin; select n from stock where id = 1;", "1. One lamp is left"), s("B", "begin; select n from stock where id = 1;", "1. One lamp is left"),
    s("A", "update stock set n = 0 where id = 1;", "UPDATE 1"), s("B", "update stock set n = 0 where id = 1;", "waits. A has not finished", true),
    s("A", "commit;", "COMMIT. Now B continues: UPDATE 1"), s("B", "commit;", "COMMIT")] },
  { name: "Repair 1: one statement", end: "UPDATE 0: no row was changed, so B knows that the lamp is sold.", steps: [
    s("A", "begin; update stock set n = n - 1 where id = 1 and n > 0;", "UPDATE 1"), s("B", "begin; update stock set n = n - 1 where id = 1 and n > 0;", "waits for A", true),
    s("A", "commit;", "COMMIT. B checks the condition again, with the new value: UPDATE 0"), s("B", "commit;", "COMMIT")] },
  { name: "Repair 2: lock the row", end: "B reads only after A has finished, and sees the truth.", steps: [
    s("A", "begin; select n from stock where id = 1 for update;", "1. The row now belongs to A"), s("B", "begin; select n from stock where id = 1 for update;", "waits for A", true),
    s("A", "update stock set n = 0 where id = 1; commit;", "COMMIT. Now B gets its answer: 0"), s("B", "commit;", "COMMIT. B tells the customer: sold out")] },
];
const levels = [
  { name: "Read committed", end: "The same question, two answers inside one transaction. This is the default in Postgres.", steps: [
    s("B", "begin; select n from stock where id = 1;", "1"), s("A", "update stock set n = 5 where id = 1;", "UPDATE 1"), s("B", "select n from stock where id = 1;", "5"), s("B", "commit;", "COMMIT")] },
  { name: "Repeatable read", end: "B sees one moment, from beginning to end. If B wants to change a row that has moved on, it gets an error and must begin again.", steps: [
    s("B", "begin isolation level repeatable read; select n from stock where id = 1;", "1"), s("A", "update stock set n = 5 where id = 1;", "UPDATE 1"), s("B", "select n from stock where id = 1;", "1. Still the old moment"),
    s("B", "update stock set n = n - 1 where id = 1;", "ERROR: could not serialize access due to concurrent update"), s("B", "rollback;", "ROLLBACK")] },
  { name: "Repeatable read is not enough", end: "The rule was: at least one doctor on duty. Each transaction was right alone. Together, nobody is on duty.", steps: [
    s("A", "begin isolation level repeatable read; select count(*) from oncall where on_duty;", "2. Good, then I can go"), s("B", "begin isolation level repeatable read; select count(*) from oncall where on_duty;", "2. Good, then I can go"),
    s("A", "update oncall set on_duty = false where name = 'Lina'; commit;", "COMMIT"), s("B", "update oncall set on_duty = false where name = 'Omar'; commit;", "COMMIT. They changed different rows, so nobody complains"), s("A", "select count(*) from oncall where on_duty;", "0")] },
  { name: "Serializable", end: "The database notices that the two do not fit together, and stops one of them.", steps: [
    s("A", "begin isolation level serializable; select count(*) from oncall where on_duty;", "2"), s("B", "begin isolation level serializable; select count(*) from oncall where on_duty;", "2"),
    s("A", "update oncall set on_duty = false where name = 'Lina'; commit;", "COMMIT"), s("B", "update oncall set on_duty = false where name = 'Omar'; commit;", "ERROR: could not serialize access due to read/write dependencies among transactions"), s("A", "select count(*) from oncall where on_duty;", "1")] },
];
const locks = [
  { name: "Deadlock", end: "Each had what the other needed. The database waits for a second, sees the circle and stops one of them.", steps: [
    s("A", "begin; update stock set n = 2 where id = 1;", "UPDATE 1. A holds row 1"), s("B", "begin; update stock set n = 3 where id = 2;", "UPDATE 1. B holds row 2"),
    s("A", "update stock set n = 2 where id = 2;", "waits for B", true), s("B", "update stock set n = 3 where id = 1;", "waits for A", true),
    s("A", "(nothing to do)", "ERROR: deadlock detected. Everything that A did is undone, and B can continue")] },
  { name: "The waiting line", end: "A small change, and nobody can read the table any more. The cause was a transaction that somebody forgot to end.", steps: [
    s("A", "begin; select n from stock where id = 1;", "1. A report, still open"), s("B", "alter table stock add column color text;", "waits. It needs the table for itself", true),
    s("C", "select n from stock where id = 1;", "waits behind B. C only wants to read", true), s("A", "commit;", "COMMIT. Then B: ALTER TABLE. Then C gets its answer")] },
  { name: "A queue without waiting", end: "Two workers, two different jobs, nobody waits. This is how you build a job queue in Postgres.", steps: [
    s("A", "begin; select id from jobs order by id limit 1 for update skip locked;", "1"), s("B", "begin; select id from jobs order by id limit 1 for update skip locked;", "2. Row 1 is taken, so B gets the next one"), s("A", "commit;", "COMMIT"), s("B", "commit;", "COMMIT")] },
];

/* Parts in steps. The numbers of pages are measured: see playgrounds.ts and tests/sql.test.ts. The sessions above were recorded. */
const Pages = () => <Story id="p-db-pages" screens={[
  { h: "The problem: 19 rows, and how much work?", need: ["guess"], next: "Pages, not rows", body: <>
    <p>Customer 42 has 19 orders. The table has 100,000 orders, and no index on the customer. How many of them does the database read to find the 19?</p>
    <Guess k="guess" right={2} inOrder o={[
      ["19", <p key="1">It would have to know where they are. Nothing tells it.</p>],
      ["About 50,000", <p key="2">This would be true if it could stop after the last one. It never knows whether another one follows.</p>],
      ["100,000", <p key="3">Yes, the complete table. The rows aren&apos;t sorted by customer, so any row could belong to customer 42.</p>]]} />
  </> },
  { h: "Pages, not rows", need: ["pages"], next: "Fast at the second try", body: <>
    <p>A table is a file, cut into pieces of 8 kB, called <b>pages</b>. About 119 orders fit on one. If you need one row, the whole page is loaded. <code>explain (analyze, buffers)</code> shows how many pages a query has read:</p>
    <Play id="pages" />
    <Reveal k="pages" label="Compare the examples">
      <p>One customer: 841 pages. The sum of all orders: also 841. The database did the same work, although one answer has 19 rows. By id, it needed 3 pages, because the primary key has an index.</p>
      <p>From now on, look at this number first. The time changes with the machine and the load. The number of pages stays nearly the same.</p></Reveal>
  </> },
  { h: "Fast at the second try", need: ["cache"], next: "What do you pay for?", body: <>
    <Table head={["Where the page is", "Time for one page, roughly"]} rows={[["In memory already", "0.0001 ms"], ["On a fast local disk", "0.1 ms"], ["On a disk over the network, as in many cloud databases", "0.5 to 1 ms"]]} />
    <p>A query takes 2 seconds in the morning. You try it again, and it takes 20 ms. What happened?</p>
    <Guess k="cache" right={1} o={[
      ["The database has stored the result of the query", <p key="1">Postgres doesn&apos;t keep results. It would have to notice every change.</p>],
      ["The pages are in memory now", <p key="2">Yes. In a plan, <b>hit</b> means that the page was in memory, and <b>read</b> that it had to be fetched. If you test only the second try, you measure the wrong thing.</p>],
      ["There were fewer users at the second try", <p key="3">Possible, but it rarely explains a factor of 100.</p>]]} />
  </> },
  { h: "What do you pay for?", need: ["pay"], next: "Interview", body: <>
    <p>A query costs four things: reading pages, memory for sorting and joining, processor time, and waiting for others. Which one is it?</p>
    <Buckets k="pay" groups={["Pages", "Memory", "Waiting"]} items={[
      { t: "The code loads all orders and filters them itself", a: 0, why: "The database has read every page, and the network carries them as well." },
      { t: "Sorting 10 million rows writes to the disk", a: 1, why: "The sort didn't fit into its memory." },
      { t: "The query is fast alone, and takes seconds on Friday afternoon. The plan looks the same", a: 2, why: "For a lock, a connection or a busy disk. It doesn't appear in the plan." },
      { t: "The same report gets slower as the table grows", a: 0, why: "Twice as many rows are twice as many pages." }]} />
  </> },
  { h: "Interview", body: <Interview ask="How do you judge whether a query is expensive?" answer={<>&quot;I look at the pages it reads, with explain analyze and buffers. The time depends on what is in memory and on the load, but the pages show the work. If a query returns 20 rows and reads 50,000 pages, something is missing, usually an index. Then I multiply by how often it runs, because a cheap query 1,000 times per second can cost more than an expensive one per hour.&quot;</>}
    more={[
      ["Why does Postgres read 8 kB for one small row?", "Because the disk and the memory are managed in pages. Reading a single row would cost nearly the same as reading the page around it."],
      ["The table has 50 GB, the server 16 GB of memory. Is this a problem?", "Not by itself. What counts is whether the pages that are used often fit into memory. Usually that's the data of the last weeks, and the indexes."]]}
    keep="Count the pages, and you know what a query costs." /> },
]} />;

const Index = () => <Story id="p-db-index" screens={[
  { h: "The problem: 841 pages for 19 rows", need: ["how"], next: "Before and after", body: <>
    <p>The last part ended with a query that reads the complete table. What would help the database to find the orders of customer 42?</p>
    <Guess k="how" right={0} o={[
      ["A sorted list of customers, with the place of each order", <p key="1">Yes. This is an <b>index</b>: a sorted copy of one column, with the address of the row. In sorted data you jump to the right place.</p>],
      ["Sorting the table itself by customer", <p key="2">Then &quot;orders of last week&quot; would be slow. A table can only be sorted in one way, and indexes can be many.</p>],
      ["More memory, so that all pages are there", <p key="3">Reading 841 pages from memory is faster. It&apos;s still 841 pages for each question.</p>]]} />
  </> },
  { h: "Before and after", need: ["after"], next: "Search in sorted data", body: <>
    <Play id="index" />
    <Reveal k="after" label="Explain the result"><p>From 841 pages to 21. Two of them are in the index. The other 19 are pages of the table, one for each order, because the orders of this customer are spread over two years. The index itself has 99 pages.</p></Reveal>
  </> },
  { h: "Search in sorted data", need: ["halve"], next: "Why it stays fast", body: <>
    <p>Why is sorted data so quick to search? Find customer 93 in 128 sorted pages. For simplicity, page n ends with customer n.</p>
    <Halve k="halve" pages={128} page={93} />
    <p>Each step halves the rest: 7 steps for 128 pages, 20 for a million. This is <b>O(log n)</b> in place of O(n). A database does it with more than two ways per step.</p>
  </> },
  { h: "Why it stays fast", need: ["tree"], next: "The price", body: <>
    <p>The index is a tree, a <b>B-tree</b>. The page at the top says which page has which range:</p>
    <Code>{`The page at the top
  1 to 50    ->  page 3
  51 to 100  ->  page 4

Page 3, sorted
  41  ->  table page 512
  42  ->  table page 17
  42  ->  table page 96`}</Code>
    <p>In the index on <code>orders.id</code>, one page points to about 360 others. With 2 levels you reach 130,000 rows, with 3 levels 47 million. The table grows from 100,000 to 40 million rows. How many more pages does the search in the index need?</p>
    <Guess k="tree" right={0} inOrder o={[
      ["1 more", <p key="1">Yes. 400 times as many rows, and one more page. This is why databases work.</p>],
      ["20 more", <p key="2">This would be a tree in which each page has two ways. Here it has 360.</p>],
      ["400 times as many", <p key="3">This is what happens without an index.</p>]]} />
    <p>And because it&apos;s sorted, an index also finds ranges, returns rows in order, and knows the smallest and the largest value at once.</p>
  </> },
  { h: "The price", need: ["which"], next: "Create one", body: <>
    <p>Each index is a second place that must stay correct at each write. In a test for this course, an update of 5,000 rows on a table with three more indexes wrote twice as much and took twice as long. Which columns need one?</p>
    <Buckets k="which" groups={["Index", "Exists already", "No index"]} items={[
      { t: "orders.id, the primary key", a: 1, why: "Primary keys and unique columns get one automatically." },
      { t: "orders.customer_id, a foreign key", a: 0, why: "Postgres doesn't create it for you. It's the most frequent missing index in real projects. You also need it when a customer is deleted." },
      { t: "customers.email, unique", a: 1, why: "The unique constraint works with an index." },
      { t: "A comment that nobody searches", a: 2, why: "It would only make writing slower." }]} />
  </> },
  { h: "Create one", next: "Interview", body: <SqlLab id="db-index"><p>The test measures the pages.</p></SqlLab> },
  { h: "Interview", body: <Interview ask="How does an index work, and what does it cost?" answer={<>&quot;It&apos;s a sorted copy of one or more columns with the address of each row, organised as a tree with a few levels. A search follows three or four pages in place of reading the table. The price is paid by every insert and update, because each index has to be changed as well, and by memory. So I create indexes for real, frequent queries, and for foreign keys, and remove the ones that nobody uses.&quot;</>}
    more={[
      ["Why not a hash table? It would find a value in one step.", "Postgres has hash indexes. They can only do equality: no ranges, no order. A tree does all of it and is nearly as fast."],
      ["How do you add an index to a large table in production?", "With `create index concurrently`. It takes longer, and writing goes on meanwhile. If it fails, an invalid index is left, which I have to drop."],
      ["How do you find unused indexes?", "In pg_stat_user_indexes, where idx_scan is 0 after some months. I check the replicas too, because they count for themselves."]]}
    keep="An index is a sorted copy. Reading gets fast, and every write pays for it." /> },
]} />;

const Unused = () => <Story id="p-db-unused" screens={[
  { h: "The problem: the index is there, and nothing changes", need: ["paid"], next: "Compare", body: <>
    <p>There&apos;s an index on <code>status</code>. 93 of 100 orders are paid. The query for paid orders ignores the index and reads the complete table. What do you think?</p>
    <Guess k="paid" right={1} o={[
      ["The statistics are old, so it decides wrongly", <p key="1">This happens after loading a lot of data. Here the statistics are fresh.</p>],
      ["The database is right", <p key="2">Yes. With the index, it would jump back and forth between index and table, and in the end it would have read every page anyway.</p>],
      ["The index is damaged and has to be created again", <p key="3">It&apos;s fine. The next example uses it.</p>]]} />
  </> },
  { h: "Compare four queries", need: ["four"], next: "Leave the column alone", body: <>
    <Play id="unused" />
    <Reveal k="four" label="Explain the results">
      <p>For the 2% that are open, the index is used. It still reads 764 pages, because these orders are spread over nearly the whole table. There&apos;s no fixed limit: for a few percent of the rows an index helps, and for a large part it doesn&apos;t.</p>
      <p>The third query asks for <code>lower(email)</code>. The index contains <code>email</code>, sorted. The result of a function isn&apos;t in it, so its order is useless. An index on the expression solves it.</p></Reveal>
  </> },
  { h: "Leave the column alone", need: ["alone"], next: "Rewrite it", body: <>
    <p>One rule for SQL and speed: the column stands alone, and the calculation is on the other side. Which conditions can use an ordinary index?</p>
    <Buckets k="alone" groups={["Can use it", "Can't use it"]} items={[
      { t: <code>{"created_at::date = '2026-03-01'"}</code>, a: 1, why: "Write a range: created_at >= '2026-03-01' and created_at < '2026-03-02'." },
      { t: <code>total_cents &gt; 50000</code>, a: 0, why: "The column is alone." },
      { t: <code>total_cents / 100 &gt; 500</code>, a: 1, why: "The same question as before, and the column is hidden in a calculation." },
      { t: <code>{"email like '%gmail%'"}</code>, a: 1, why: "A sorted list helps only if you know the beginning. The extension pg_trgm has an index for this." }]} />
    <p>And a third reason for an ignored index: the table is small. Our 200 products fit on 2 pages. So you can&apos;t judge speed with 50 rows on a laptop.</p>
  </> },
  { h: "Rewrite it", next: "Interview", body: <SqlLab id="db-rewrite"><p>The index exists already. Make it useful by changing only the query.</p></SqlLab> },
  { h: "Interview", body: <Interview ask="There is an index, but the query is still slow. Why?" answer={<>&quot;Three usual reasons. The condition matches too many rows, so reading the table is cheaper. The column is inside a function or a calculation, so the order of the index doesn&apos;t help. Or the table is small. I look at the plan, and compare the estimated with the real number of rows. If they differ a lot, the statistics are the fourth reason, and I run analyze.&quot;</>}
    more={[
      ["Would you force the database to use the index?", "Not in production. For a test, I switch off sequential scans in my session and compare the pages. If the index plan is really cheaper, the estimate is wrong, and I look for the reason."],
      ["It uses the index and is still slow. And now?", "Then many rows are fetched from many pages. An index that contains all needed columns can answer alone. Or the page asks for more rows than anybody reads."]]}
    keep="An index helps when it leads to few rows, and the column stands alone." /> },
]} />;

const Pair = () => <Story id="p-db-pair" screens={[
  { h: "The problem: which order of columns?", need: ["order"], next: "Try it", body: <>
    <p>&quot;My orders since June&quot; asks for <code>customer_id = 42 and created_at &gt;= &apos;2026-06-01&apos;</code>. You want one index for both columns. Which one?</p>
    <Guess k="order" right={0} o={[
      ["(customer_id, created_at)", <p key="1">Yes. The index is sorted by customer, and inside of each customer by time. All orders of customer 42 since June are next to each other.</p>],
      ["(created_at, customer_id)", <p key="2">Sorted by time first. The orders since June of <b>all</b> customers are next to each other, and those of customer 42 are spread among them.</p>],
      ["It doesn't matter, both columns are in it", <p key="3">A list sorted by last name and first name doesn&apos;t help if you only know the first name.</p>]]} />
  </> },
  { h: "Try it", need: ["try"], next: "Special kinds", body: <>
    <Play id="pair" />
    <Reveal k="try" label="Explain the results">
      <p>With both columns, 8 pages. With only the first one, the index works as well, so you don&apos;t need another index on <code>customer_id</code>. With only the second one, the complete table is read.</p>
      <p>The last example needs 4 pages: both columns are in the index, and the table isn&apos;t needed at all. This is an <b>index only scan</b>.</p></Reveal>
    <p className="small">Since version 18, Postgres can sometimes jump over the first column, if it has only a few different values. Don&apos;t plan with it.</p>
  </> },
  { h: "Two special kinds", need: ["kind"], next: "The page \"My orders\"", body: <>
    <Table head={["Kind", "Example", "Why"]} rows={[
      ["Partial: only some rows", <code key="b">{"on orders (created_at) where status = 'open'"}</code>, "Very small: 8 pages in our shop. An index on all orders has 276 or more"],
      ["Covering: answers alone", <code key="c">on orders (customer_id) include (total_cents)</code>, "The table isn't read"]]} />
    <p>A queue table has 5 million finished jobs and 200 open ones. Workers ask for the oldest open job all the time. What do you create?</p>
    <Guess k="kind" right={1} o={[
      ["An index on the status", <p key="1">It works, and contains 5 million entries that nobody searches.</p>],
      ["A partial index on the time, only for open jobs", <p key="2">Yes. It has 200 entries, already sorted by time, and stays small forever.</p>],
      ["An index on every column that the workers read", <p key="3">Each new job would have to update all of them.</p>]]} />
    <p>For JSON, arrays and text search there&apos;s <b>GIN</b>, for places and ranges <b>GiST</b>, and <b>BRIN</b> for very large tables that grow in order. You only need to know that they exist.</p>
  </> },
  { h: "The page \"My orders\"", next: "A small part of a large table", body: <SqlLab id="db-pair"><p>The most visited page of many shops. The index that is there does half of the work.</p></SqlLab> },
  { h: "A small part of a large table", next: "Interview", body: <SqlLab id="db-small"><p>The index that stands in the box works, but it&apos;s much larger than it has to be.</p></SqlLab> },
  { h: "Interview", body: <Interview ask="How do you choose the columns of an index?" answer={<>&quot;From a real query. First the columns that are compared with equals, then the one for the range or the order. So the matching rows are next to each other and already sorted. If the query needs only one or two more columns, I include them, and the table isn&apos;t read. If it&apos;s always about a small part, such as open jobs, I make the index partial. And I look whether an existing index can be extended.&quot;</>}
    more={[
      ["You have an index on (a) and one on (a, b). What do you do?", "Drop the one on (a), because (a, b) does its work. An exception: if (a) is unique, it's also a rule."],
      ["Two conditions with equals. Which column comes first?", "For this query it doesn't matter much. I put the one first that other queries use alone."],
      ["Can the database combine two indexes?", "Yes, it builds two lists of pages and keeps what is in both. That's better than no index, and worse than one index for the query."]]}
    keep="First the columns with =, then the column for the range or the order." /> },
]} />;

const Plan = () => <Story id="p-db-plan" screens={[
  { h: "The problem: three guesses, no repair", need: ["guess"], next: "Read a plan", body: <>
    <p>A report takes 40 seconds. The team adds an index, then more memory, then rewrites the join. It still takes 40 seconds. What should have been the first step?</p>
    <Guess k="guess" right={2} o={[
      ["Asking somebody with more experience", <p key="1">They would do the third thing, and tell you about it.</p>],
      ["Testing each change alone", <p key="2">Good practice. It&apos;s still a list of guesses.</p>],
      ["Asking the database what it does", <p key="3">Yes. Write <code>explain (analyze, buffers)</code> in front of the query. It runs, and you see each step with its time, rows and pages.</p>]]} />
  </> },
  { h: "Read a plan", need: ["read"], next: "What to look at", body: <>
    <p>A plan is a tree. The lines that are furthest to the right happen first, and give their rows to the line above:</p>
    <Play id="plan" />
    <Reveal k="read" label="Read the first example with me"><p>Read the customers and build a table in memory from them (<b>Hash</b>). Read the orders, and keep the open ones (<b>Seq Scan</b> with a filter). Put the pairs together (<b>Hash Join</b>). Count them per country (<b>HashAggregate</b>).</p></Reveal>
    <Table head={["Word", "Meaning"]} rows={[["Seq Scan", "Reads the complete table. Right for small tables, and for large parts of a table"], ["Index Scan", "Finds it in the index, then fetches the row"], ["Bitmap Heap Scan", "Collects all addresses first, then reads each page once"], ["Index Only Scan", "The index was enough"]]} />
  </> },
  { h: "What to look at", need: ["signs"], next: "Memory", body: <>
    <p>You see one of these signs in a plan. What does it tell you?</p>
    <Buckets k="signs" groups={["Index missing", "Wrong estimate", "Too little memory"]} items={[
      { t: <>Rows Removed by Filter: 98,000, and 12 rows returned</>, a: 0, why: "It read much for nothing." },
      { t: <>(rows=12 …) (actual rows=480000 …)</>, a: 1, why: "The first number is the plan, the second is reality. Run analyze, and look for columns that depend on each other." },
      { t: <>Sort Method: external merge Disk: 5048kB</>, a: 2, why: "The sort didn't fit, and went to the disk." }]} />
    <p>Two more: <b>loops=</b> says how often a step ran, and the times are for one loop, so multiply. The number of pages at the top contains everything below it.</p>
  </> },
  { h: "Memory", need: ["mem"], next: "Interview", body: <>
    <p>In the second example, the same sort needs 5 MB on the disk, or none if it gets more memory. The limit is <code>work_mem</code>, normally 4 MB. You set it to 1 GB for everybody. What happens?</p>
    <Guess k="mem" right={1} o={[
      ["All reports get faster, and nothing else changes", <p key="1">Until many people use them at the same time.</p>],
      ["The server can run out of memory", <p key="2">Yes. The limit counts for each sort in each connection. 100 connections with 2 sorts each may take 200 GB. Raise it for the one report: <code>set local work_mem</code>.</p>],
      ["Nothing, since the sort is already in memory", <p key="3">The plan said &quot;Disk&quot;.</p>]]} />
    <p>Be careful: <code>explain analyze</code> really runs the statement. For an <code>update</code>, put it between <code>begin</code> and <code>rollback</code>.</p>
  </> },
  { h: "Interview", body: <Interview ask="Walk me through how you read an execution plan." answer={<>&quot;I start at the innermost step and look for the one that reads many pages and returns few rows. That&apos;s where an index may be missing. Then I compare the estimated with the actual rows, because a wrong estimate leads to the wrong kind of join. I check loops, since a cheap step 50,000 times is expensive. And I look for sorts on the disk. After one change I measure again.&quot;</>}
    more={[
      ["The plan in the test system is different. Why?", "Other data, other statistics or other settings. A plan depends on the number of rows. I take the plan from production, with auto_explain for slow queries."],
      ["The estimate is wrong, and analyze doesn't help.", "Often two columns depend on each other, such as city and postcode. The database multiplies their probabilities. With `create statistics`, it learns about the pair."]]}
    keep="Look for the step that reads much and returns little." /> },
]} />;

const Loops = () => <Story id="p-db-loops" screens={[
  { h: "The problem: 30 ms on the laptop, 400 in production", need: ["n1"], next: "One query", body: <>
    <p>A page shows 20 customers with the number of their orders. In the code there&apos;s a loop with <code>await customer.countOrders()</code>. No query in the log is slow. Where are the 400 ms?</p>
    <Guess k="n1" right={0} o={[
      ["In 21 trips between the server and the database", <p key="1">Yes. One query for the list, and one for each row: the <b>N+1 problem</b>. Each takes 0.1 ms in the database, and many times that on the network. On the laptop, both are the same machine.</p>],
      ["In a missing index on the orders", <p key="2">Then each query would be slow, and you&apos;d see it in the log.</p>],
      ["In the larger table of production", <p key="3">With an index, the size hardly matters.</p>]]} />
  </> },
  { h: "One query in place of 21", next: "How the database joins", body: <SqlLab id="db-once"><p>Think about customers without orders. There&apos;s a second trap with <code>count</code>. Another good way is two queries: the customers, then <code>where customer_id = any($1)</code> with all ids.</p></SqlLab> },
  { h: "How the database joins", need: ["join"], next: "108,918 pages", body: <>
    <p>The database has the same question inside. It knows three ways, and chooses for you:</p>
    <Table head={["Method", "How", "Good when"]} rows={[["Nested loop", "For each row on the left, look on the right", "Few rows on the left, and an index on the right"], ["Hash join", "Build a table in memory from the smaller side, go once through the other", "Many rows on both sides"], ["Merge join", "Go through two sorted lists in parallel", "Both sides are already sorted"]]} />
    <p>One order with its customer, or 100,000 orders with their items. Which method fits?</p>
    <Buckets k="join" groups={["Nested loop", "Hash join"]} items={[
      { t: "One order and its customer", a: 0, why: "One look into an index. Building a table in memory would be a waste." },
      { t: "All orders with all their items", a: 1, why: "100,000 single searches are more expensive than reading both tables once." }]} />
  </> },
  { h: "108,918 pages", need: ["sub"], next: "Interview", body: <>
    <Play id="loops" />
    <Reveal k="sub" label="Explain the third example"><p>The query inside the query runs once for each of the 5,000 customers, and touches 108,918 pages. The join with a group gives the same answer with 890. It&apos;s N+1 again, this time inside the database.</p></Reveal>
    <p>A nested loop becomes dangerous when the database expects 5 rows on the left and gets 50,000. This is the most common reason for a query that suddenly needs minutes.</p>
  </> },
  { h: "Interview", body: <Interview ask="What is the N+1 problem, and how do you find it?" answer={<>&quot;One query loads a list, and then one more query runs for each row. Each is fast, so no slow query log shows it. The time goes into the network. I find it by counting the queries per request, in the log or in a trace, or with a test that allows at most five. The repair is a join, or a second query with all ids at once.&quot;</>}
    more={[
      ["Why do ORMs cause it so often?", "Because `order.customer` looks like reading a field, and is a query. Most ORMs can load relations in advance, if you ask for it."],
      ["Is one large join always better than two queries?", "No. With two lists of children, the join multiplies the rows. Then two or three queries with all ids are smaller and simpler."],
      ["A query was fast for months and takes minutes today. What do you suspect?", "Another plan. A bit more data can make the database choose a nested loop with a wrong estimate. I compare the plan with an old one, and refresh the statistics."]]}
    keep="Load what a page needs with one or two queries, never one per row." /> },
]} />;

const Tx = () => <Story id="p-db-tx" screens={[
  { h: "The problem: a crash between two steps", need: ["where"], next: "All or nothing", body: <>
    <p>Lina sends Omar 20 euros. Step one takes the money from her account, step two adds it to his. The server crashes in between. Where is the money?</p>
    <Guess k="where" right={1} o={[
      ["Still with Lina, because the transfer wasn't finished", <p key="1">Only if somebody has told the database that both steps belong together.</p>],
      ["Gone. Lina has less, and Omar has nothing", <p key="2">Yes. Without a transaction, each statement is final by itself.</p>],
      ["With Omar, because the database repeats the second step", <p key="3">It doesn&apos;t know that there was a second step.</p>]]} />
  </> },
  { h: "All or nothing", need: ["roll"], next: "Four letters", body: <>
    <p>A <b>transaction</b> makes one step out of several. Between <code>begin</code> and <code>commit</code>, nobody else sees the changes. Run the three examples in this order:</p>
    <Play id="tx" />
    <Reveal k="roll" label="Explain the second example"><p>The first update worked, and you saw Omar with 90 euros more. Then a constraint was broken: Lina doesn&apos;t have the money. From this moment, the database refuses everything until the <code>rollback</code>. For all others, the 90 euros never existed.</p></Reveal>
  </> },
  { h: "Four letters", need: ["acid"], next: "How it survives a crash", body: <>
    <p>In interviews, people ask for <b>ACID</b>: atomic, consistent, isolated, durable. Which one is it?</p>
    <Buckets k="acid" groups={["A", "C", "I", "D"]} items={[
      { t: "A crash in the middle leaves no half transfer", a: 0, why: "Atomic: all or nothing." },
      { t: "The power fails one second after the commit, and the order is still there", a: 3, why: "Durable: what is committed stays." },
      { t: "Others don't see your unfinished work", a: 2, why: "Isolated. How strictly is the subject of the next part." },
      { t: "An account can't become negative", a: 1, why: "Consistent: the rules of the tables hold before and after." }]} />
  </> },
  { h: "How it survives a crash", need: ["wal"], next: "What doesn't belong inside", body: <>
    <p>Before Postgres changes a page, it writes the change to the end of a log on the disk, the <b>write-ahead log</b> (WAL). When this line is safely stored, <code>commit</code> answers. The pages follow later. After a crash, it reads the log and does what was missing.</p>
    <p>1,000 inserts with a commit each take some seconds. In one transaction, they take a small part of it. Why?</p>
    <Guess k="wal" right={2} o={[
      ["In one transaction, the constraints are checked only once", <p key="1">They&apos;re checked for each row, in both cases.</p>],
      ["In one transaction, the log isn't written", <p key="2">It is. Otherwise it wouldn&apos;t survive a crash.</p>],
      ["Each commit waits for the disk", <p key="3">Yes, 1,000 times or once. The same log is also used to make copies on other servers.</p>]]} />
  </> },
  { h: "What doesn't belong inside", need: ["pay"], next: "Interview", body: <>
    <Code>{`await db.begin();
const order = await db.createOrder(cart);
await paymentService.charge(order);   // 3 seconds, or 30, or never
await db.commit();`}</Code>
    <p>What is the worst that can happen here?</p>
    <Guess k="pay" right={0} o={[
      ["The payment works, the commit fails, and there's no order", <p key="1">Yes. A rollback can&apos;t take back a payment or an email. And while it waits, the transaction holds its locks and its connection.</p>],
      ["The payment service sees an order that isn't committed", <p key="2">It gets the data from your message, and doesn&apos;t look into your database.</p>],
      ["The database ends the transaction after one second", <p key="3">Only if you set such a limit.</p>]]} />
    <p>So: save the order as &quot;open&quot; and commit. Then charge. Then save the result in a second transaction. The full design is in <a href="#be-case-pay">Case: payments</a>.</p>
  </> },
  { h: "Interview", body: <Interview ask="What does a transaction guarantee, and what not?" answer={<>&quot;All its changes count, or none, and after the commit they survive a crash. Others don&apos;t see half of it. It doesn&apos;t protect against everything that runs in parallel: with the normal level, two transactions can still read the same old value. And it ends at the border of the database. A payment or an email inside of it isn&apos;t undone. So I keep it short, and do slow or external things outside.&quot;</>}
    more={[
      ["How long may a transaction be?", "Milliseconds, in a request. Long ones hold locks and connections, and prevent the cleaning of old rows. I set a limit for idle transactions."],
      ["Two services, two databases. How do you make one transaction?", "I don't. Each service has its own, and an event connects them, saved in the same transaction as the data. If a later step fails, there's a step that compensates."]]}
    keep="Changes that belong together go into one short transaction. Slow and external things stay outside." /> },
]} />;

const Iso = () => <Story id="p-db-iso" screens={[
  { h: "The problem: two customers, one lamp", need: ["lamp"], next: "Three repairs", body: <>
    <p>One lamp is left. The code reads the stock, checks that it&apos;s above 0, and writes the new number, all inside a transaction. Two customers buy in the same second. Go through the first scene:</p>
    <Sessions id="lamp" scenes={lamp} />
    <Guess k="lamp" right={2} o={[
      ["The transaction was missing", <p key="1">Both were inside one. Many good developers believe that this is enough.</p>],
      ["The second one should have waited", <p key="2">It did wait, for the write. But it had read the number before, and used the old one.</p>],
      ["Between reading and writing, the number had changed", <p key="3">Yes. This is a <b>lost update</b>, and one of the best interview questions about databases.</p>]]} />
  </> },
  { h: "Three repairs", need: ["which"], next: "Write the first one", body: <>
    <Table head={["Repair", "How"]} rows={[["One statement", <code key="1">update … set n = n - 1 where id = 1 and n &gt; 0</code>], ["Lock the row", <code key="2">select … for update</code>], ["A version number", <code key="3">update … where id = 1 and version = 7</code>]]} />
    <p>Which one fits?</p>
    <Buckets k="which" groups={["One statement", "Lock the row", "Version number"]} items={[
      { t: "Count down the stock", a: 0, why: "Always the first choice: short, and nobody gets in between." },
      { t: "A person edits a form for ten minutes", a: 2, why: "You can't hold a lock for so long. If no row is changed, somebody else was faster, and you tell the user." },
      { t: "The code calculates a price from five rows, then saves it", a: 1, why: "There's real work between reading and writing. Lock the rows you depend on." }]} />
  </> },
  { h: "Write the first one", next: "How much do others see?", body: <SqlLab id="db-last"><p>The repair that you&apos;ll need most often.</p></SqlLab> },
  { h: "How much do others see?", need: ["skew"], next: "Try again, but not always", body: <>
    <p>How strictly transactions are separated is the <b>isolation level</b>. Go through the four scenes:</p>
    <Sessions id="levels" scenes={levels} />
    <Reveal k="skew" label="What to remember"><p>The third scene is <b>write skew</b>: each transaction was right alone, and together they broke the rule. Only the strictest level, <i>serializable</i>, notices it. Its price: the database cancels transactions, and your code must run them again. Most systems stay with <i>read committed</i>, and protect the few critical places with one of the three repairs.</p></Reveal>
  </> },
  { h: "Try again, but not always", next: "Interview", body: <Lab id="db-retry"><p>In TypeScript: a small function that belongs in every backend. The third test is the important one. Not every error deserves a second try.</p></Lab> },
  { h: "Interview", body: <Interview ask="Two users buy the last item at the same time. How do you prevent selling it twice?" answer={<>&quot;I let the database decide in one statement: update the stock with minus one, where the stock is above zero. The second update changes no row, and the code tells the customer that it&apos;s sold out. Reading first and writing later isn&apos;t safe, even inside a transaction. If there&apos;s logic in between, I lock the row with select for update.&quot;</>}
    more={[
      ["What are the drawbacks of locking?", "Others wait. If one item is very popular, all buyers stand in line for the same row. And two locks in a different order can become a deadlock."],
      ["Why not serializable everywhere?", "It's possible, if every transaction can be repeated, also with its side effects. Under high load on the same rows, many are cancelled. For most systems, a few atomic updates are simpler."],
      ["How would you test this?", "With two real connections in a test: both read, then both write. A test with one connection can never show the mistake."]]}
    keep="Never read, calculate in the code and write back. One statement, or a lock."><p>The same pattern in application code: <a href="#be-races">Race conditions</a>.</p></Interview> },
]} />;

const Locks = () => <Story id="p-db-locks" screens={[
  { h: "The problem: everything hangs, and nothing works hard", need: ["hang"], next: "Three scenes", body: <>
    <p>Friday, 17:00. The site hangs. The processor of the database is at 3%, the disk does nothing, and no query is slow. What do you look for?</p>
    <Guess k="hang" right={1} o={[
      ["A query without an index", <p key="1">It would keep the processor or the disk busy.</p>],
      ["Somebody who holds a lock", <p key="2">Yes. All of them are waiting, and waiting costs nothing. That&apos;s why the machine looks bored.</p>],
      ["An attack with many requests", <p key="3">Then the machine would have a lot to do.</p>]]} />
  </> },
  { h: "Three scenes", need: ["scenes"], next: "Who blocks whom?", body: <>
    <Sessions id="locks" scenes={locks} />
    <Reveal k="scenes" label="What to remember"><p><b>Deadlock:</b> each has what the other needs. Always change rows in the same order, for example sorted by id. It will still happen sometimes: the database stops one of them, and your code tries again.</p><p><b>Waiting line:</b> a small change of a table waits for a forgotten transaction, and everybody else waits behind it.</p></Reveal>
  </> },
  { h: "Who blocks whom?", need: ["who"], next: "Find the one who blocks", body: <>
    <p>Somebody runs this on the table of orders during the day. Can others go on working?</p>
    <Buckets k="who" groups={["Others go on", "Writers wait", "Everybody waits"]} items={[
      { t: <code>select</code>, a: 0, why: "Readers and writers don't block each other in Postgres." },
      { t: <code>create index</code>, a: 1, why: "As long as it runs. With concurrently, writing goes on." },
      { t: <code>vacuum full</code>, a: 2, why: "It rewrites the table, and nobody can use it meanwhile." },
      { t: <><code>update</code> of one row</>, a: 0, why: "Only somebody who wants to change the same row waits, until the commit." }]} />
  </> },
  { h: "Find the one who blocks", need: ["pid"], next: "Interview", body: <>
    <Code file="Save this query">{`select waiting.pid, waiting.query as waits,
       blocking.pid as blocked_by, blocking.state, blocking.query as last_query,
       now() - blocking.xact_start as open_since
from pg_stat_activity waiting
cross join lateral unnest(pg_blocking_pids(waiting.pid)) b(pid)
join pg_stat_activity blocking on blocking.pid = b.pid;`}</Code>
    <p>It shows one connection with the state <code>idle in transaction</code>, open for 47 minutes. What do you do, first now and then for good?</p>
    <Guess k="pid" right={0} o={[
      ["End this connection, then set a limit for idle transactions", <p key="1">Yes. <code>pg_terminate_backend</code> now, and <code>idle_in_transaction_session_timeout</code> for the next time. Then look for the program or person that forgot it.</p>],
      ["Restart the database, then add more memory", <p key="2">The restart helps, and throws out everybody. Memory has nothing to do with it.</p>],
      ["Wait, because the transaction may be important", <p key="3">It has done nothing for 47 minutes, and the shop stands still.</p>]]} />
    <p>Before you change a table, set <code>lock_timeout = &apos;2s&apos;</code>. If the lock isn&apos;t free, your change gives up, and the others don&apos;t have to wait.</p>
  </> },
  { h: "Interview", body: <Interview ask="The database hangs, but the CPU is idle. What do you do?" answer={<>&quot;Then the queries are waiting. I look into pg_stat_activity for who waits and who blocks. Usually it&apos;s a transaction that somebody left open, or a change of a table that waits for it. I end the blocking connection, and the line disappears. Afterwards I set a timeout for idle transactions, and a lock timeout for migrations, so that a change gives up before the users do.&quot;</>}
    more={[
      ["Why does a simple select wait behind an alter table?", "Because the line is ordered. The change needs the table for itself and waits for an old transaction. Whoever comes later stands behind it, also readers."],
      ["What is a deadlock, and how do you avoid it?", "Two transactions wait for each other. The database notices it after a second and stops one. I change rows in a fixed order, and repeat the transaction that was stopped."],
      ["How do you build a job queue without workers waiting for each other?", "With `for update skip locked`. Each worker takes the next free row, and skips the ones that others have."]]}
    keep="An idle machine with a hanging site means: somebody holds a lock." /> },
]} />;

const Versions = () => <Story id="p-db-versions" screens={[
  { h: "The problem: 20,000 rows, four times the space", need: ["grow"], next: "The row moves", body: <>
    <p>A table of counters has 20,000 rows on 89 pages. Every row is updated three times. The number of rows stays the same. How large is the table now?</p>
    <Guess k="grow" right={2} inOrder o={[
      ["89 pages", <p key="1">An update would have to overwrite the row. Postgres doesn&apos;t do this.</p>],
      ["178 pages", <p key="2">This would be one old version for each row. There were three updates.</p>],
      ["354 pages", <p key="3">Yes. Each update writes a new version of the row and leaves the old one behind.</p>]]} />
  </> },
  { h: "The row moves", need: ["move"], next: "Clean up", body: <>
    <p><code>ctid</code> is the address of a row: page and place. Run the first example, and watch it change:</p>
    <Play id="versions" />
    <Reveal k="move" label="Why does it work like this?"><p>Somebody may read the row while you change it. They still see the old version, and nobody waits. This method is called <b>MVCC</b>, multi-version concurrency control. It&apos;s the reason why readers and writers don&apos;t block each other.</p></Reveal>
  </> },
  { h: "Clean up", need: ["vac"], next: "When cleaning stops", body: <>
    <p>A process in the background, <b>autovacuum</b>, looks for versions that nobody can see any more. Look at the third example again. After <code>vacuum</code>, the file has the same size as before. Was it useless?</p>
    <Guess k="vac" right={0} o={[
      ["No, the space can be used again", <p key="1">Yes. The next update fits into the free places, and the table stops growing. Only <code>vacuum full</code> makes the file small, and it blocks everybody while it runs.</p>],
      ["Yes, only vacuum full really cleans", <p key="2">It makes the file small. For a system that people use, the normal one is right.</p>],
      ["No, the pages are moved to memory", <p key="3">It has nothing to do with memory.</p>]]} />
    <p>Space that is used by old versions is called <b>bloat</b>. A query that reads the whole table has to walk through it.</p>
  </> },
  { h: "When cleaning stops", need: ["stop"], next: "Interview", body: <>
    <p>All tables have been growing since Monday. Autovacuum runs, and removes nothing. Nobody has changed the code. What is the reason?</p>
    <Guess k="stop" right={1} o={[
      ["Autovacuum is too slow for so many updates", <p key="1">Then it would remove some, and only the busiest tables would grow.</p>],
      ["A transaction has been open since Monday", <p key="2">Yes. It could still ask for the old versions, so none that is younger may be removed, in any table. For example a colleague who opened a transaction in a tool and went on holiday.</p>],
      ["The disk is nearly full", <p key="3">This is what will happen on Friday.</p>]]} />
    <Table head={["Habit", "Effect"]} rows={[["update users set last_seen = now() at every request", "A new version of the whole row each time. Once per minute is enough"], ["A counter with 100 changes per second", "100 old versions per second. Collect them, and write once"], ["Deleting old rows every night", "The table doesn't get smaller. Partitions can be dropped as a whole"]]} />
  </> },
  { h: "Interview", body: <Interview ask="How can Postgres let people read a row while somebody changes it?" answer={<>&quot;An update doesn&apos;t overwrite the row. It writes a new version, and marks the old one as outdated. Each transaction sees the version that was valid for it. So nobody waits. The price is old versions, which vacuum has to clean up. If a transaction stays open for hours, nothing can be cleaned, and the tables grow. So I watch for old transactions, and don&apos;t update rows without a reason.&quot;</>}
    more={[
      ["Is an update cheaper than an insert?", "No. It writes a complete new row, a line in the log, and often new entries in the indexes, plus the old version that has to be cleaned."],
      ["The table has 40 GB, and 30 of them are bloat. What do you do?", "First find the reason, or it comes back. Then a tool such as pg_repack, which rewrites the table without a long lock. Not vacuum full during the day."],
      ["Do other databases work like this?", "MySQL and Oracle keep the old version in a separate place and overwrite the row. Reading while writing works there as well, with other costs."]]}
    keep="An update writes a new version. Vacuum removes old ones, if no old transaction is open." /> },
]} />;

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const inside: Part[] = [
  part("db-pages", "Pages", "What does a query really cost?", "One number explains more than the time in milliseconds.", <Pages />),
  part("db-index", "Indexes", "How an index finds one in a million", "From 841 pages to 21, and why it stays fast.", <Index />),
  part("db-unused", "Ignored indexes", "The index is there. Why isn't it used?", "Three reasons, and one rule for writing conditions.", <Unused />),
  part("db-pair", "Better indexes", "One index for the whole query", "The order of the columns, and two special kinds.", <Pair />),
  part("db-plan", "Reading a plan", "Ask the database what it does", "Read an execution plan, and stop guessing.", <Plan />),
  part("db-loops", "Joins inside", "Twenty-one queries for one page", "The N+1 problem, and how the database joins.", <Loops />),
  part("db-tx", "Transactions", "All or nothing", "What a transaction guarantees, and what doesn't belong inside.", <Tx />),
  part("db-iso", "At the same time", "Two customers, one lamp", "Why a transaction alone isn't enough, and three repairs.", <Iso />),
  part("db-locks", "Locks", "Who is waiting for whom?", "A site that hangs while the machine has nothing to do.", <Locks />),
  part("db-versions", "Old versions", "An update doesn't change the row", "Why readers never wait, and why tables grow.", <Versions />),
];
