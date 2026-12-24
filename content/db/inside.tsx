import { Code, Story, Table } from "@/components/blocks";
import { Lab, SqlLab } from "@/components/lab";
import { Sessions, type Step } from "@/components/sql";
import type { Part } from "../types";
import { Play, Verdict } from "./bits";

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
  { name: "The traffic jam", end: "A small change, and nobody can read the table any more. The cause was a transaction that somebody forgot to end.", steps: [
    s("A", "begin; select n from stock where id = 1;", "1. A report, still open"), s("B", "alter table stock add column color text;", "waits. It needs the table for itself", true),
    s("C", "select n from stock where id = 1;", "waits behind B. C only wants to read", true), s("A", "commit;", "COMMIT. Then B: ALTER TABLE. Then C gets its answer")] },
  { name: "A queue without waiting", end: "Two workers, two different jobs, nobody waits. This is how you build a job queue in Postgres.", steps: [
    s("A", "begin; select id from jobs order by id limit 1 for update skip locked;", "1"), s("B", "begin; select id from jobs order by id limit 1 for update skip locked;", "2. Row 1 is taken, so B gets the next one"), s("A", "commit;", "COMMIT"), s("B", "commit;", "COMMIT")] },
];

export const inside: Part[] = [
  { id: "db-pages", nav: "Pages", title: "What does a query really cost?", keep: "A database reads pages of 8 kB, not rows. Count the pages, and you know what a query costs.", body: <>
    <p className="lead">You ask for the orders of customer 42. There are 19 of them. How much does the database read to find them? Take a guess before you run the second example.</p>
    <Play id="pages" />
    <p>It read <b>841 pages</b>, the complete table: 100,000 orders, to return 19. And without an index there is no other way. The rows are not sorted by customer. Order 7 may belong to Lina, and order 99,999 as well.</p>
    <h2>Pages, not rows</h2>
    <p>A table is a file, cut into pieces of <b>8 kB</b>. Each piece is called a <b>page</b>. In our shop, about 119 orders fit on one page. If you need one order, Postgres always loads the whole page. This one fact explains most of what comes next.</p>
    <p>From now on, look at one number first: <b>how many pages?</b> The time changes with the computer and the load. The number of pages stays nearly the same. <code>explain (analyze, buffers)</code> shows it.</p>
    <h2>Where the pages come from</h2>
    <Table head={["Place", "Roughly how long for one page", "If an hour were a memory access"]} rows={[
      ["In memory already", "0.0001 ms", "1 hour"], ["On a fast local disk (SSD)", "0.1 ms", "6 weeks"], ["On a disk over the network, as in many cloud databases", "0.5 to 1 ms", "7 months to more than a year"]]} />
    <p className="small">Orders of magnitude, to get a feeling. Your system will differ.</p>
    <p>So Postgres keeps pages that were used recently in memory. In a plan, <b>hit</b> means that the page was there, and <b>read</b> means that it had to be fetched. This explains a well-known mystery: the same query takes 2 seconds in the morning, and 20 ms when you try it again.</p>
    <h2>The four things that you pay for</h2>
    <ul><li><b>Reading pages.</b> Usually the largest part. Indexes and small tables help.</li><li><b>Memory</b> for sorting and for joins. If it is not enough, the work goes to the disk.</li><li><b>Processor time</b> for comparing, calculating and packing rows.</li><li><b>Waiting</b>: for other transactions, for the network, for a free connection. It does not appear in the plan, and it is often the real problem.</li></ul>
    <Verdict good="Ask for few rows, find them directly, and carry only the columns that you need." bad="Loading everything and filtering in your code. The database has already paid for all the pages, and the network pays again." cost="Pages. A table with twice the rows costs twice as much to read completely. This is why a query is fast in the test and slow after a year." />
  </> },

  { id: "db-index", nav: "Indexes", title: "How an index finds one in a million", keep: "An index is a sorted copy of one column, with the address of each row. It makes reading fast and writing slower.", body: <>
    <p className="lead">You look for &quot;transaction&quot; in a book with 800 pages. You do not read the book. You open the index at the end, which is <b>sorted</b>, jump to T and find: page 412. A database does the same.</p>
    <Play id="index" />
    <p>From <b>841 pages to 21</b>. Two pages in the index, and then 19 pages of the table, one for each order, because the orders of this customer are spread over two years. The command took a tenth of a second. There is nothing else in this whole subject that gives you so much for so little.</p>
    <h2>Why only two pages?</h2>
    <p>An index is a tree, called a <b>B-tree</b>. At the top is one page. It says: &quot;customers 1 to 50 are over there, 51 to 100 there&quot;. You follow the address to the next page, and there you find the entries, in order.</p>
    <Code>{`The page at the top
  1 to 50    ->  page 3
  51 to 100  ->  page 4
  ...

Page 3, sorted
  41  ->  table page 512
  42  ->  table page 17
  42  ->  table page 96
  ...`}</Code>
    <p>In our index on <code>orders.id</code>, one page points to about 360 others. So with 2 levels, you reach 130,000 rows. With 3 levels, 47 million. With 4 levels, more than 16 billion. <b>The table can grow a thousand times larger, and the search needs one page more.</b> This is the reason why databases work.</p>
    <p>And because the index is sorted, it can do more than <code>=</code>. It finds ranges (<code>&gt;</code>, <code>between</code>), it returns rows in order without sorting, and it finds the smallest and the largest value at once.</p>
    <h2>So why not an index on each column?</h2>
    <p>Because each index is a second place that must stay correct. When an order is added, every index on <code>orders</code> gets a new entry. In a test for this course, an update of 5,000 rows on a table with three more indexes wrote <b>twice as much</b> and took twice as long. An index also needs space, in memory too, where it pushes out other pages.</p>
    <h2>Which columns need one?</h2>
    <ul><li>The <b>primary key</b> and <b>unique</b> columns have one already.</li><li><b>Foreign keys do not.</b> Postgres does not create this index for you. It is the most frequent missing index in real projects. You need it for joins, and also for deleting: to delete a customer, the database must check that no order belongs to it.</li><li>Columns that you often use in <code>where</code>, in <code>join</code> and in <code>order by</code>.</li></ul>
    <SqlLab id="db-index"><p>Create your first one. The test measures the pages.</p></SqlLab>
  </> },

  { id: "db-unused", nav: "Ignored indexes", title: "The index is there. Why is it not used?", keep: "An index helps when it leads to few rows, and when the column stands alone in the condition.", body: <>
    <p className="lead">You create an index, and nothing gets faster. The database sees it, and decides not to use it. Usually it is right.</p>
    <Play id="unused" />
    <h2>Reason 1: too many rows</h2>
    <p>93 of 100 orders are paid. With the index, the database would jump back and forth between index and table, and in the end it would have read every page anyway. Reading straight through is cheaper. For the 2% that are open, it does use the index. It still reads 764 pages, because these orders are spread over nearly the whole table.</p>
    <p>There is no fixed limit. As a rough idea: for a few percent of the rows, an index helps, and for a large part of the table it does not. The database estimates this from statistics about your data. The command <code>analyze</code> refreshes them, and Postgres also does it by itself. After loading a lot of data, the statistics can be old, and then it decides badly.</p>
    <h2>Reason 2: the column is hidden in a calculation</h2>
    <p>The index contains <code>email</code>, sorted. It does not contain <code>lower(email)</code>. It is as if you looked for all last names with the third letter &quot;m&quot; in a phone book. The order does not help you.</p>
    <Table head={["This cannot use the index", "This can"]} rows={[
      [<code key="a">{"where created_at::date = '2026-03-01'"}</code>, <code key="b">{"where created_at >= '2026-03-01' and created_at < '2026-03-02'"}</code>],
      [<code key="a">where total_cents / 100 &gt; 500</code>, <code key="b">where total_cents &gt; 50000</code>],
      [<code key="a">{"where lower(email) = 'x'"}</code>, "The same, with an index on the expression: on customers (lower(email))"],
      [<code key="a">{"where email like '%gmail%'"}</code>, "Another kind of index, for example with the extension pg_trgm"]]} />
    <p><b>Leave the column alone, and calculate on the other side.</b> If you remember only one rule about SQL and speed, take this one.</p>
    <h2>Reason 3: the table is small</h2>
    <p>Our 200 products fit on 2 pages. Reading both is faster than any index. This is why you cannot judge speed with 50 rows on your laptop.</p>
    <SqlLab id="db-rewrite"><p>Here the index exists already. Make it useful by changing only the query.</p></SqlLab>
  </> },

  { id: "db-pair", nav: "Better indexes", title: "One index for the whole question", keep: "First the columns with =, then the column for the order or the range.", body: <>
    <p className="lead">A phone book is sorted by last name, and inside by first name. You find &quot;Ben Ali, Lina&quot; at once. You also find all people called Ben Ali. But try to find everybody with the first name Lina.</p>
    <p>An index on two columns works in exactly this way. The index here is on <code>(customer_id, created_at)</code>:</p>
    <Play id="pair" />
    <p>With both columns: 8 pages. With only the first: fine. With only the second, <code>created_at</code>: it reads the complete table. <b>The order of the columns matters.</b> One index on <code>(customer_id, created_at)</code> also does the work of an index on <code>(customer_id)</code>, so you do not need both.</p>
    <p className="small">Since version 18, Postgres can sometimes jump over the first column, if it has only a few different values. Good to know, but do not plan with it.</p>
    <h2>Three kinds that are worth knowing</h2>
    <Table head={["Kind", "Example", "Why"]} rows={[
      ["Several columns", <code key="a">on orders (customer_id, created_at)</code>, "Finds and sorts in one step"],
      ["Partial: only some rows", <code key="b">{"on orders (created_at) where status = 'open'"}</code>, "Very small. In our shop it has 8 pages, and an index on all orders has 276 or more"],
      ["Covering: answers alone", <code key="c">on orders (customer_id) include (total_cents)</code>, "The table is not needed at all. In a plan it is called Index Only Scan. The last example reads 4 pages in place of 22"]]} />
    <p>For most columns, the ordinary B-tree is right. There are others: <b>GIN</b> for JSON, arrays and searching in text, <b>GiST</b> for places and ranges of time, <b>BRIN</b> for very large tables that grow in order, such as measurements. You only need to know that they exist.</p>
    <Verdict good="Design an index from a real, frequent query. One good index for two queries." bad="One index for each column. An index &quot;in case we need it&quot;. Two indexes that begin with the same column." cost="Space and slower writes. Look at pg_stat_user_indexes from time to time: an index with idx_scan = 0 after some months is only a cost." />
    <SqlLab id="db-pair"><p>&quot;My orders&quot; is the most visited page of many shops. The index that is there does half of the work.</p></SqlLab>
    <SqlLab id="db-small"><p>And one for a small part of a large table. The index that stands in the box works, but it is much larger than it has to be.</p></SqlLab>
  </> },

  { id: "db-plan", nav: "Reading a plan", title: "Ask the database what it does", keep: "Read a plan from the inside to the outside, and look for the step that reads much and returns little.", body: <>
    <p className="lead">Many people repair slow queries by guessing. They add an index, change a join, and hope. There is no need to guess. Write <code>explain (analyze, buffers)</code> in front of your query, and the database tells you what it did.</p>
    <Play id="plan" />
    <h2>How to read it</h2>
    <p>A plan is a tree. The lines that are furthest to the right happen first, and give their rows to the line above. In the first example: read the customers, build a table in memory from them (<b>Hash</b>), read the open orders, put the pairs together (<b>Hash Join</b>), count (<b>HashAggregate</b>).</p>
    <Table head={["Look at", "Question"]} rows={[
      ["Buffers: shared hit, read", "How many pages? The number at the top contains everything below it"],
      ["Rows Removed by Filter", "How much was read for nothing? A large number is the sign of a missing index"],
      ["rows= in the first and in the second bracket", "Estimate and reality. If they differ by a factor of 100, the database has planned with wrong numbers. Try analyze"],
      ["loops=", "How often did this step run? Times and rows are shown for one loop. Multiply"],
      ["Sort Method", "Memory is good. Disk means that it did not fit"]]} />
    <h2>The words</h2>
    <Table head={["Word", "Meaning"]} rows={[
      ["Seq Scan", "Read the complete table. Right for small tables, and for large parts of a table"],
      ["Index Scan", "Find it in the index, then fetch the row. Best for few rows"],
      ["Bitmap Heap Scan", "First collect all addresses from the index, then read each page once. For a medium number of rows"],
      ["Index Only Scan", "The index was enough"]]} />
    <p>Be careful: <code>explain analyze</code> <b>really runs</b> the query. With an <code>update</code> or <code>delete</code>, the data is changed. Put it between <code>begin</code> and <code>rollback</code>. The simple <code>explain</code> only shows the plan.</p>
    <h2>The second example: memory</h2>
    <p>The same sort needs 5 MB on disk with little memory, and none with more. The limit is called <code>work_mem</code>, and its normal value is 4 MB. Do not simply raise it to 1 GB for everybody. It counts for each sort, in each connection. 100 connections with 2 sorts each would need 200 GB.</p>
    <p>The third example shows how clever <code>limit</code> is. For the top 10, it does not sort 100,000 rows. It keeps only the best 10 while it reads, and needs 26 kB.</p>
  </> },

  { id: "db-loops", nav: "Joins inside", title: "Twenty-one queries for one page", keep: "Ask for everything that a page needs in one query, or in two. Never in one for each row.", body: <>
    <p className="lead">The page shows 20 customers with the number of their orders. In the code there is a loop, and in the loop a harmless line: <code>await customer.countOrders()</code>. On your laptop, the page needs 30 ms. In production, 400.</p>
    <p>One query for the list, and one for each row: this is called the <b>N+1 problem</b>. Each query is fast, about 0.1 ms. But between your server and the database there is a network, and each trip costs perhaps 1 or 2 ms, often more. 21 trips, one after the other, and most of the time is <b>waiting</b>. It hides well, because no single query is slow. Libraries that turn tables into objects (ORMs) make it easy to write by accident.</p>
    <Table head={["Way", "Trips"]} rows={[
      ["A loop with a query inside", "1 + 20"],
      ["One query with a join", "1"],
      [<>Two queries: the customers, then <code>where customer_id = any($1)</code> with all ids</>, "2. Often the simplest to read, and many ORMs do this if you ask them"]]} />
    <SqlLab id="db-once"><p>Turn the 21 queries into one. Think about customers without orders. There is a second trap with <code>count</code>.</p></SqlLab>
    <h2>How the database joins</h2>
    <p>Inside the database, the same question exists: for each row on the left, look on the right, or do it in another way? It has three methods, and chooses for you:</p>
    <Play id="loops" />
    <Table head={["Method", "How", "Good when"]} rows={[
      ["Nested loop", "For each row on the left, look on the right", "Few rows on the left, and an index on the right"],
      ["Hash join", "Build a table in memory from the smaller side, then go once through the larger side", "Many rows on both sides"],
      ["Merge join", "Sort both sides, then go through them in parallel", "Both sides are already sorted"]]} />
    <p>The third example shows the difference. The query inside the query runs 5,000 times and touches <b>108,918 pages</b>. The join with a group gives the same answer with <b>890</b>. Here, all pages are in memory, so it is not a catastrophe. With pages on a disk, it would be.</p>
    <p>A nested loop is not bad in itself. It becomes bad when the database expects 5 rows on the left and gets 50,000. This is the most common reason for a query that suddenly needs minutes. In the plan you see it at <code>loops=</code>, and at estimates that are far from reality.</p>
  </> },

  { id: "db-tx", nav: "Transactions", title: "All or nothing", keep: "Put changes that belong together into one transaction. Keep it short, and never wait for something slow inside it.", body: <>
    <p className="lead">Lina sends Omar 20 euros. Two steps: take it from her, give it to him. Between the two steps, the server crashes. Where is the money?</p>
    <p>A <b>transaction</b> makes one step out of many. Between <code>begin</code> and <code>commit</code>, nobody else sees your changes. Either all of them count, or none.</p>
    <Play id="tx" />
    <p>In the second example, the first update was fine. Then a rule was broken, and the database refused to continue. The 90 euros of Omar never existed for anybody else.</p>
    <h2>The four letters</h2>
    <p>In interviews, people ask for <b>ACID</b>. Say it with the problem behind it:</p>
    <Table head={["Letter", "Promise", "The problem"]} rows={[
      ["Atomic", "All or nothing", "A crash in the middle"],
      ["Consistent", "The rules are true before and after", "Data that makes no sense"],
      ["Isolated", "Others do not see half of your work", "Two people at the same time. The next part is about this"],
      ["Durable", "After commit, it survives a crash", "The power goes off one second later"]]} />
    <h2>How can it survive a crash?</h2>
    <p>Changing pages all over the disk is slow. So Postgres does it like a careful accountant. First it writes one line into a diary: &quot;order 77 is now cancelled&quot;. The diary is called the <b>write-ahead log</b>, or WAL. It is written from top to bottom, which is fast. When this line is safely on the disk, <code>commit</code> says yes. The real pages can follow later. After a crash, Postgres reads the diary and does what was missing.</p>
    <p>This explains two things. <b>A commit costs a trip to the disk</b>, so 1,000 inserts with a commit each are much slower than one transaction with 1,000 inserts. And the diary can be used to make copies: a second server that reads the same diary has the same data.</p>
    <h2>Keep it short</h2>
    <Code file="A bad idea">{`await db.begin();
const order = await db.createOrder(cart);
await paymentService.charge(order);   // 3 seconds, or 30, or never
await db.commit();`}</Code>
    <p>While you wait for the payment, the transaction holds its locks and its connection. Others wait for you. And if the payment works and the <code>commit</code> fails, the customer has paid for an order that does not exist. A transaction protects <b>the database</b>. It cannot take back a payment or an email. So: save the order as &quot;open&quot;, commit, charge the card, then save the result in a second transaction. The course about backends will continue here.</p>
  </> },

  { id: "db-iso", nav: "At the same time", title: "Two customers, one lamp", keep: "Never read a value, calculate in your code and write it back. Do it in one statement, or lock the row first.", body: <>
    <p className="lead">One lamp is left. Two customers press &quot;Buy&quot; in the same second. Your code reads the amount, checks that it is more than 0, and writes the new amount. You tested it, and it works. Go through it step by step.</p>
    <Sessions id="lamp" scenes={lamp} />
    <p>This is called a <b>lost update</b>. Both were inside a transaction, and it did not help. Many good developers believe that <code>begin</code> and <code>commit</code> are enough. Now you know better, and it is one of the best interview questions about databases.</p>
    <Table head={["Repair", "When"]} rows={[
      ["One statement: set n = n - 1 where n > 0", "Always the first choice. Short, and nobody can come in between"],
      ["select ... for update", "Your code has to decide something complicated between reading and writing"],
      ["A version number: update ... where version = 7", "A person edits a form for ten minutes. You cannot hold a lock for so long. If no row is changed, somebody else was faster"],
      ["A stricter level, and trying again", "Several rows or tables depend on each other"]]} />
    <SqlLab id="db-last"><p>Write the first repair yourself.</p></SqlLab>
    <h2>How much do others see?</h2>
    <p>How strictly transactions are separated is called the <b>isolation level</b>. Stricter is safer, and costs more waiting or more attempts.</p>
    <Sessions id="levels" scenes={levels} />
    <p>The third scene is called <b>write skew</b>. It is the reason why the strictest level exists. In practice, most systems stay with <i>read committed</i>, and protect the few critical places with one of the repairs above. If you use the stricter levels, your code <b>must</b> be ready to run the transaction again.</p>
    <Lab id="db-retry"><p>This time in TypeScript: a small function that belongs in every backend. The third test is the important one. Not every error deserves a second try.</p></Lab>
  </> },

  { id: "db-locks", nav: "Locks", title: "Who is waiting for whom?", keep: "Readers and writers do not block each other. Writers of the same row do. A forgotten transaction can block everybody.", body: <>
    <p className="lead">Friday, 17:00. The site hangs. The processor of the database is at 3%, the disk does nothing, and no query is slow. All of them are waiting. For what?</p>
    <Sessions id="locks" scenes={locks} />
    <h2>The rules in short</h2>
    <Table head={["Who", "Blocks whom"]} rows={[
      ["select", "Nobody. And it only waits for changes of the table itself"],
      ["update, delete, select for update", "Others who want to change or lock the same row, until commit"],
      ["alter table, drop, truncate, vacuum full", "Usually everybody, also readers"],
      ["create index", "All writers, as long as it runs"],
      ["create index concurrently", "Nobody for long. It takes more time instead"]]} />
    <p><b>Against deadlocks:</b> always change rows in the same order, for example sorted by id. Then nobody can stand on the other side of the circle. They will still happen sometimes. It is not a catastrophe: the database stops one transaction, and your code tries again.</p>
    <p><b>Against traffic jams:</b> before you change a table, set a limit: <code>set lock_timeout = &apos;2s&apos;</code>. If the lock is not free, your change gives up, and not your users. Tested for this course: the command ends with &quot;canceling statement due to lock timeout&quot;, and the queue behind it disappears.</p>
    <p><b>Against forgotten transactions:</b> set <code>idle_in_transaction_session_timeout</code>. It ends connections that began a transaction and then do nothing.</p>
    <Code file="Who is blocking? Save this query">{`select waiting.pid, waiting.query as waits,
       blocking.pid as blocked_by, blocking.state, blocking.query as last_query,
       now() - blocking.xact_start as open_since
from pg_stat_activity waiting
join lateral unnest(pg_blocking_pids(waiting.pid)) b(pid) on true
join pg_stat_activity blocking on blocking.pid = b.pid;`}</Code>
    <p>If the state is <code>idle in transaction</code>, you have found the forgotten one.</p>
  </> },

  { id: "db-versions", nav: "Old versions", title: "An update does not change the row", keep: "An update writes a new version of the row and leaves the old one behind. Vacuum cleans up, but only if no old transaction is still open.", body: <>
    <p className="lead">In the last part, readers did not wait for writers. How is this possible? Somebody reads a row while you change it. What does this person see?</p>
    <p>The old version. Postgres <b>never overwrites a row</b>. An update writes a new copy to a free place, and marks the old one as outdated. Whoever began before still sees the old one. This method is called <b>MVCC</b>, multi-version concurrency control. Watch the row move. <code>ctid</code> is its address: page and place.</p>
    <Play id="versions" />
    <h2>The price</h2>
    <p>Three updates of all rows, and the table has <b>354 pages in place of 89</b>, with the same 20,000 rows. The old versions are still there. Every query that reads the whole table has to walk through them. This is called <b>bloat</b>.</p>
    <p>A process in the background, <b>autovacuum</b>, marks this space as free, so that it can be used again. Look at the last example: after <code>vacuum</code> the file is not smaller, but the next update fits into the free places. Only <code>vacuum full</code> makes the file small. It rewrites the table, and nobody can use it while it runs. So avoid it in a system that people are using.</p>
    <h2>What can go wrong</h2>
    <Story><p>A colleague opens a transaction in a database tool on Monday, looks at some rows and goes on holiday. Since then, vacuum may not remove any version that this transaction could still want to see. The tables grow all week. By Friday, everything is slow, and nobody has changed the code.</p></Story>
    <ul><li>Do not switch autovacuum off. If a table changes very often, let it run <b>more often</b>.</li><li>Look for old open transactions first. You have the query from the last part.</li><li>A counter that is changed 100 times per second makes 100 dead rows per second. Collect the changes and write them once, or use another tool.</li><li>Deleting many old rows does not make the table smaller. If you regularly remove old data, partitions are better. They come in the next section.</li></ul>
    <Verdict good="Short transactions. Autovacuum on. Update only the columns that change, and only if something really changes." bad="update users set last_seen = now() on every request. Long reports on the main database in the middle of the day." cost="Each update writes a whole new row, a line in the diary, and often new entries in the indexes. An update is not cheaper than an insert." />
  </> },
];
