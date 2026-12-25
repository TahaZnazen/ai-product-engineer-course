import { Code, Table } from "@/components/blocks";
import { SqlLab } from "@/components/lab";
import { Buckets, Guess, Hunt, Interview, Reveal, Rows, Story } from "@/components/story";
import type { Part } from "../types";
import { Play } from "./bits";

/* Parts in steps. The examples are in playgrounds.ts, and tests/sql.test.ts checks the numbers that the text mentions. */
const Why = () => <Story id="p-db-why" screens={[
  { h: "The problem: an order disappears", need: ["lost"], next: "Four problems", body: <>
    <p>A small shop keeps its orders in a file, <code>orders.json</code>. For each order, the server reads the file, adds the order and writes it back. Two customers order in the same second. What happens?</p>
    <Guess k="lost" right={1} o={[
      ["The second order waits until the first one is saved", <p key="1">Nobody tells it to wait. A file has no idea that two programs use it.</p>],
      ["One order is gone, and there is no error", <p key="2">Yes. Both read the same old file, and both write their own version. The last one wins. This is called a <b>lost update</b>.</p>],
      ["The file contains both orders, but in the wrong order", <p key="3">Only if both had read each other&apos;s changes. They read at the same time.</p>]]} />
  </> },
  { h: "Four problems, one kind of program", need: ["four"], next: "Meet the shop", body: <>
    <p>A <b>database</b> exists because of four problems that every growing product meets. Which one is it?</p>
    <Buckets k="four" groups={["Many users", "Crash", "Search", "Rules"]} items={[
      { t: "The power goes off while the file is written, and it ends in the middle", a: 1, why: "A database saves a change completely, or not at all." },
      { t: "\"Show the orders of Lina\" gets slower each month", a: 2, why: "A file is read from the start to the end. A database has an index." },
      { t: "An order belongs to a customer who doesn't exist", a: 3, why: "A database can refuse such a row." },
      { t: "Two people buy the last lamp", a: 0, why: "A database keeps parallel work apart, if you ask for it correctly." }]} />
    <p>The rest of this course is about these four.</p>
  </> },
  { h: "Meet the shop", need: ["paid", "lang"], next: "Interview", body: <>
    <p>A real <b>Postgres</b> runs in this page, with a small shop: 5,000 customers, 200 products, 100,000 orders and 200,000 order lines. Run the three examples:</p>
    <Play id="why" />
    <Reveal k="paid" label="What the third example shows"><p>The order was refused, because customer 99999 doesn&apos;t exist. No code of yours had to check this. The rule belongs to the table.</p></Reveal>
    <p>The language is <b>SQL</b>. You write <i>what</i> you want, and the database decides <i>how</i> to get it. What follows from this?</p>
    <Guess k="lang" right={0} o={[
      ["The same query can become fast or slow without a change in the text", <p key="1">Yes. The way depends on the data, the indexes and the memory. That&apos;s why it&apos;s worth looking inside, in the third section.</p>],
      ["The way it's written decides how fast it is", <p key="2">Less than you think. Two texts with the same meaning often get the same plan.</p>],
      ["The database always finds the fastest way", <p key="3">It chooses with estimates. Usually it&apos;s right, and sometimes very wrong.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="Why do we need a database? Couldn't we save the data in files?" answer={<>&quot;For one user and little data, a file is fine. A database solves four problems that come later: several users at the same time, crashes in the middle of a change, finding things quickly, and rules that every program has to follow. I could build each of them on top of files. Then I would have written a database, and a bad one.&quot;</>}
    more={[
      ["When is a file still the better choice?", "For configuration, for logs that are only added to, and for large files such as images. And SQLite is a complete database in a single file, good for one program on one machine."],
      ["Isn't a spreadsheet a database?", "It has rows and columns, and no protection. Two people can write different things, and \"tomorrow\" is accepted as a price."]]}
    keep="A database keeps data correct while many people use it at the same time." /> },
]} />;

const Tables = () => <Story id="p-db-tables" screens={[
  { h: "The problem: the import script knew nothing", need: ["where"], next: "Rules in the table", body: <>
    <p>Your shop checks in the code that a price is above zero. On Monday, 300 products cost 0.00. A colleague had loaded a price list with a script. Where should the check have been?</p>
    <Guess k="where" right={2} o={[
      ["In the script as well", <p key="1">And in the next one, in the admin tool, and in the head of everybody with a console.</p>],
      ["In a review of all scripts", <p key="2">It finds many mistakes, and depends on a person each time.</p>],
      ["In the table", <p key="3">Yes. A rule in the table is called a <b>constraint</b>. It holds for every program, also for the ones that nobody has written yet.</p>]]} />
  </> },
  { h: "Rules in the table", need: ["broken"], next: "Money and time", body: <>
    <Code file="orders">{`create table orders (
  id int primary key,
  customer_id int not null references customers,
  status text not null check (status in ('open', 'paid', 'cancelled', 'refunded')),
  total_cents int not null,
  coupon text,
  created_at timestamptz not null,
  shipped_at timestamptz
);`}</Code>
    <Table head={["Rule", "What it guarantees"]} rows={[
      ["primary key", "Each row has its own id, never empty, never twice"],
      ["references (foreign key)", "This customer exists, and can't be deleted while orders belong to it"],
      ["not null", "There is always a value"],
      ["check", "The value makes sense"],
      ["unique", "No second row with the same value, for example the email of a customer"]]} />
    <p>Try to break them, and read the messages. You&apos;ll see them again at work:</p>
    <Play id="tables" />
    <Reveal k="broken" label="What about the example with money?"><p>As <code>float</code>, 0.1 + 0.2 is 0.30000000000000004. After a million bookings, the sum doesn&apos;t match the bank any more. So money is stored in whole cents (<code>int</code>, <code>bigint</code>) or as <code>numeric</code>.</p></Reveal>
  </> },
  { h: "Four types that are hard to change later", need: ["types"], next: "Write it", body: <>
    <p>With millions of rows, changing a type means work and risk. What do you choose?</p>
    <Buckets k="types" items={[
      { t: "The time of an order", g: ["timestamp", "timestamptz"], a: 1, why: "It stores a moment that is the same for everybody. timestamp stores only what a clock on some wall showed." },
      { t: "An amount of money", g: ["integer cents", "float"], a: 0, why: "Whole numbers are exact." },
      { t: "The id of an object that a phone creates offline", g: ["a counter", "uuid"], a: 1, why: "A counter needs the database. Prefer version 7, which begins with the time, so that new rows stay together in the index." },
      { t: "A name", g: ["varchar(255)", "text"], a: 1, why: "In Postgres, varchar(255) isn't faster. If there's a real limit, use a check." }]} />
  </> },
  { h: "Write it", next: "Interview", body: <SqlLab id="db-rules"><p>A table for meeting rooms that refuses nonsense. The tests try to put bad bookings into it.</p></SqlLab> },
  { h: "Interview", body: <Interview ask="How do you store money and time in a database?" answer={<>&quot;Money in whole cents as an integer, or as numeric, never as a float, because 0.1 plus 0.2 isn&apos;t exactly 0.3 there. If there are several currencies, the currency is in its own column. Time as timestamptz, which stores a moment. A date on a calendar, such as a birthday or a night in a hotel, is a date without a time. I choose this carefully at the beginning, because changing a type in a large table is work.&quot;</>}
    more={[
      ["A meeting every Monday at 9:00 in Paris, also next summer. How do you store it?", "As local time together with the name of the time zone, Europe/Paris. A moment in UTC would be wrong after the clocks change."],
      ["What does a constraint cost?", "A check costs almost nothing. A unique constraint needs an index, and each insert updates it. A foreign key looks up the other table at each insert. I accept all three nearly always."],
      ["Counter or uuid as id?", "A counter is small and fast, and shows others how many orders I have. A uuid can be created anywhere. With several databases or ids in public addresses, I take uuid version 7."]]}
    keep="A rule in the table holds for every program. A rule in the code holds until somebody forgets it."><p>Where to check data, in the code or in the table: <a href="#db-strict">Constraints</a>.</p></Interview> },
]} />;

const Read = () => <Story id="p-db-read" screens={[
  { h: "The problem: a report that is wrong by a factor of twenty", need: ["guess"], next: "Look for the rows", body: <>
    <p>The shop has 100,000 orders. 9,975 of them used the coupon SPRING. Somebody counts the others:</p>
    <Code>{`select count(*) from orders where coupon <> 'SPRING';`}</Code>
    <p>What does the database answer?</p>
    <Guess k="guess" right={0} inOrder o={[
      ["4,400", <p key="1">Yes, and this surprises nearly everybody. 85,625 orders are missing, without an error and without a warning.</p>],
      ["90,025", <p key="2">This is what the person wanted to know. The answer is 4,400.</p>],
      ["100,000", <p key="3">The orders with SPRING are surely not in it. The answer is 4,400.</p>]]} />
  </> },
  { h: "Look for the missing rows", need: ["null"], next: "The form of a query", body: <>
    <Play id="read" />
    <Reveal k="null" label="Explain the result">
      <p>85,625 orders have no coupon. There, the value is <code>NULL</code>, which means &quot;unknown&quot;. Is an unknown coupon different from SPRING? This is unknown too. And <code>where</code> keeps only rows for which the condition is <b>true</b>.</p>
      <p>For the same reason, <code>null = null</code> isn&apos;t true, and <code>1 + null</code> is null.</p></Reveal>
    <Table head={["Do this", "Reason"]} rows={[["is null, is not null", "= null is never true"], ["is distinct from 'SPRING'", "Compares, and treats NULL as an ordinary value"], ["not null in the table, if you can", "What can't be empty can't surprise you"]]} />
  </> },
  { h: "The form of a query", need: ["order"], next: "Repair it", body: <>
    <Code>{`select id, total_cents      -- which columns
from orders                 -- from where
where status = 'open'       -- only these rows
order by total_cents desc   -- in this order
limit 5;                    -- how many`}</Code>
    <p>A page shows &quot;the first 20 orders&quot;, and the query has no <code>order by</code>. In all tests, they came sorted by id. What happens in production?</p>
    <Guess k="order" right={1} o={[
      ["The same, because a table is sorted by its primary key", <p key="1">Not in Postgres. New rows go where there&apos;s space.</p>],
      ["One day they come in another order", <p key="2">Yes, after an update, or when the database chooses another plan. Without <code>order by</code>, there is no order.</p>],
      ["The query fails, because limit needs an order", <p key="3">It would be better if it did. It runs, and gives you any 20.</p>]]} />
    <p>A second habit: name the columns. <code>select *</code> is fine while you explore. In a program, it carries columns that nobody uses, and changes when somebody adds one.</p>
  </> },
  { h: "Repair it", next: "Interview", body: <SqlLab id="db-find"><p>One of the most common mistakes in real reports.</p></SqlLab> },
  { h: "Interview", body: <Interview ask="A report shows fewer rows than expected. What do you check?" answer={<>&quot;First NULL. A condition with a missing value isn&apos;t true, so the row disappears without a message. I count all rows, then add one condition after the other, and look where they get lost. The second suspect is an inner join: it drops rows that have no partner. And a condition on the right table can turn a left join back into an inner one.&quot;</>}
    more={[
      ["What does `not in` do if the list contains a NULL?", "It returns nothing at all. For each row, the comparison with NULL is unknown. I use `not exists`, which doesn't have this problem."],
      ["Do you prefer NULL or an empty text for \"no coupon\"?", "NULL, because it means \"there is none\". But then I decide it once for the whole table. Both at the same time is the worst choice."],
      ["What does `count(coupon)` count?", "Only the rows where the coupon isn't NULL. `count(*)` counts all rows."]]}
    keep={"NULL means \"unknown\". A condition with it isn't true, and the row disappears quietly."} /> },
]} />;

const Join = () => <Story id="p-db-join" screens={[
  { h: "The problem: 1,412.56 becomes 4,237.68", need: ["sum"], next: "Pairs", body: <>
    <p>Order 2 costs 1,412.56 euros, and has three items. A query joins the order with its items and sums the total of the order. Run the third example:</p>
    <Play id="join" />
    <Guess k="sum" right={2} o={[
      ["The database added the prices of the items", <p key="1">The query sums <code>o.total_cents</code>, a column of the order.</p>],
      ["The order exists three times in the table", <p key="2">It&apos;s there once. The first statement of the example shows it.</p>],
      ["The order appears once for each item", <p key="3">Yes. Three items, three rows, and in each of them the same total. 3 × 1,412.56 = 4,237.68.</p>]]} />
  </> },
  { h: "A join makes pairs", need: ["pairs"], next: "Without a partner", body: <>
    <Code>{`select o.id, c.name
from orders o
join customers c on c.id = o.customer_id;   -- which rows belong together`}</Code>
    <p>Each row on the left is combined with <b>every</b> row on the right for which the condition is true. This one sentence explains most surprises. How many rows do you get?</p>
    <Buckets k="pairs" groups={["One per order", "More than orders", "Fewer than orders"]} items={[
      { t: "orders join customers (each order has one customer)", a: 0, why: "Exactly one partner for each order." },
      { t: "orders join order_items", a: 1, why: "An order with three items gives three rows." },
      { t: "orders join refunds (few orders have one)", a: 2, why: "Orders without a refund disappear, because they have no partner." }]} />
    <p>Before you add something up after a join, ask how many rows the other side can have. More about this trap: <a href="#db-totals">Join fan-out</a>.</p>
  </> },
  { h: "Rows without a partner", need: ["left"], next: "Write it", body: <>
    <Table head={["Join", "Rows without a partner"]} rows={[["join (inner join)", "Disappear"], ["left join", "All rows from the left stay, and the columns from the right are NULL"], ["where not exists (...)", "Exactly those without a partner"]]} />
    <p>You want all customers with their orders of 2026, also customers without any. You write <code>left join orders o on … where o.created_at &gt;= &apos;2026-01-01&apos;</code>. Customers without an order are missing. Why?</p>
    <Guess k="left" right={0} o={[
      ["For them, created_at is NULL, so the condition isn't true", <p key="1">Yes. The <code>where</code> runs after the join, and throws them out again. The condition belongs behind <code>on</code>.</p>],
      ["A left join keeps only rows that have a partner", <p key="2">This is the inner join.</p>],
      ["These customers had orders before 2026", <p key="3">It would explain some of them. But customers without any order are missing too.</p>]]} />
  </> },
  { h: "Write it", next: "Interview", body: <SqlLab id="db-never"><p>Marketing wants to write to everybody who has an account, but never ordered. The first attempt returns only people <b>with</b> orders.</p></SqlLab> },
  { h: "Interview", body: <Interview ask="What is the difference between an inner and a left join?" answer={<>&quot;Both make pairs of rows for which the condition is true. An inner join drops rows without a partner. A left join keeps all rows from the left, and fills the right side with NULL. So I use a left join when &apos;none&apos; is a valid answer, such as customers without orders. I put conditions about the right table behind on, because in where they would remove these rows again.&quot;</>}
    more={[
      ["How do you find customers without orders?", "With `not exists`, or a left join and `where o.id is null`. I avoid `not in`, because of NULL."],
      ["Your sum is too high after a join. What do you do?", "I aggregate the many side first, one row per order, and join afterwards. `distinct` in the sum only hides it, and is wrong for two equal amounts."],
      ["Are joins slow?", "Rarely, with the right index. A join over ten rows is cheaper than ten trips over the network."]]}
    keep="A join makes pairs. An order with three items appears three times." /> },
]} />;

const Group = () => <Story id="p-db-group" screens={[
  { h: "The problem: this query is refused", need: ["agg"], next: "The real order", body: <>
    <p>You want countries with more than 1,000 orders:</p>
    <Code>{`select country, count(*) as orders
from customers c join orders o on o.customer_id = c.id
where count(*) > 1000
group by country;`}</Code>
    <p>The database says: aggregate functions are not allowed in WHERE. Why?</p>
    <Guess k="agg" right={1} o={[
      ["count(*) has a name, so the name has to be used", <p key="1"><code>where orders &gt; 1000</code> fails too.</p>],
      ["When WHERE runs, there are no groups yet", <p key="2">Yes. <code>where</code> looks at single rows, before they are grouped. The condition on the group belongs in <code>having</code>.</p>],
      ["A join and a group can't be in the same query", <p key="3">They can. It&apos;s the normal case.</p>]]} />
  </> },
  { h: "The real order", need: ["place"], next: "Try it", body: <>
    <p>You write <code>select</code> first, and the database does it nearly last:</p>
    <Table head={["Step", "What happens"]} rows={[["1. from, join", "Make the pairs"], ["2. where", "Remove rows"], ["3. group by", "Build groups"], ["4. having", "Remove groups"], ["5. select", "Calculate the columns"], ["6. order by", "Sort"], ["7. limit", "Cut off"]]} />
    <p>Where does each condition belong?</p>
    <Buckets k="place" groups={["where", "having"]} items={[
      { t: "Only paid orders", a: 0, why: "It's about a single order." },
      { t: "Only months with more than 5,000 euros", a: 1, why: "The sum exists only after grouping." },
      { t: "Only orders from 2026", a: 0, why: "And it's cheaper to remove rows before they are grouped." },
      { t: "Only customers with at least three orders", a: 1, why: "It's about the number of rows in the group." }]} />
  </> },
  { h: "The largest one of each group", need: ["window"], next: "Write it", body: <>
    <Play id="group" />
    <p>Look at the third example: the largest order of <b>each</b> country, with its id. Why isn&apos;t <code>group by</code> enough?</p>
    <Guess k="window" right={2} o={[
      ["max() can't be used together with a join", <p key="1">It can. You get the largest total of each country.</p>],
      ["group by is too slow for 100,000 rows", <p key="2">It takes some milliseconds.</p>],
      ["The group has only one row left, and the id of the order is lost", <p key="3">Yes. A <b>window function</b> such as <code>row_number() over (partition by country order by total desc)</code> looks at the group and leaves every row in place. Then you keep place 1.</p>]]} />
    <p>&quot;The newest message in each chat&quot; and &quot;the last status of each order&quot; are the same question. It comes up in many interviews.</p>
  </> },
  { h: "Write it", next: "Interview", body: <SqlLab id="db-revenue"><p>Decide for each condition: does it belong to the rows or to the groups?</p></SqlLab> },
  { h: "Interview", body: <Interview ask="How do you get the newest order of each customer?" answer={<>&quot;With a window function: row_number over partition by customer, ordered by the date, newest first, and I keep number one. If only the date is needed, a group with max is enough. In Postgres, distinct on is a short alternative. For many customers I look at the plan, and an index on customer and date lets the database read them in order.&quot;</>}
    more={[
      ["What if two orders have the same time?", "Then the result is random. I add the id to the order by, so that it's always the same one."],
      ["What's the difference between row_number, rank and dense_rank?", "With equal values, row_number still counts on. rank gives both the same place and leaves a gap after it. dense_rank leaves no gap."],
      ["Does avg() count NULL as zero?", "No, it leaves NULL out. Sometimes this is right, and sometimes it hides that half of the values are missing."]]}
    keep="WHERE chooses rows before grouping. HAVING chooses groups afterwards." /> },
]} />;

const Write = () => <Story id="p-db-write" screens={[
  { h: "The problem: UPDATE 100000", need: ["now"], next: "The safety net", body: <>
    <p>You mark a statement with the mouse and run it. The last line wasn&apos;t marked. It was the <code>where</code>. The database answers <code>UPDATE 100000</code>: all orders of the shop are cancelled. What can save you now?</p>
    <Guess k="now" right={1} o={[
      ["An undo command in the database", <p key="1">After the commit, there is none.</p>],
      ["Only a transaction that is still open", <p key="2">Yes. If you began with <code>begin</code>, a <code>rollback</code> undoes everything. Without it, the change was final at once, and you need the backup.</p>],
      ["Running the statement again with the condition", <p key="3">It would cancel one order that is already cancelled. The other 99,999 don&apos;t come back.</p>]]} />
  </> },
  { h: "The safety net", need: ["net"], next: "Insert or update?", body: <>
    <Play id="write" />
    <Reveal k="net" label="A routine for changes by hand">
      <ol><li>A <code>select</code> with the same <code>where</code>. How many rows are hit?</li><li><code>begin</code>, then the change. Is the number the same?</li><li>Look at the result.</li><li><code>commit</code>, or <code>rollback</code> if anything is strange.</li></ol>
      <p>Don&apos;t go for lunch between 2 and 4. The changed rows stay locked meanwhile.</p></Reveal>
  </> },
  { h: "Insert or update?", need: ["up"], next: "Many rows", body: <>
    <p>A user saves the setting &quot;dark&quot;. You don&apos;t know whether they already have a row. The code asks first, and then decides. What can go wrong?</p>
    <Guess k="up" right={0} o={[
      ["Another request creates the row in between", <p key="1">Yes. Then you get two rows, or an error. The database can do both in one step, an <b>upsert</b>.</p>],
      ["The question is too slow for each click", <p key="2">It takes less than a millisecond, plus the network. The gap between the two steps is the problem.</p>],
      ["The setting is saved in the wrong language", <p key="3">This has nothing to do with it.</p>]]} />
    <Code>{`insert into settings (user_id, theme)
values (7, 'dark')
on conflict (user_id)                    -- there is already a row for user 7
do update set theme = excluded.theme;    -- "excluded" is the new value`}</Code>
    <p>It needs a unique constraint on <code>user_id</code>. Without it, the database can&apos;t know what &quot;already there&quot; means.</p>
  </> },
  { h: "Many rows at once", need: ["many"], next: "Write it", body: <>
    <p>An import adds 1,000 products, one <code>insert</code> after the other, and needs 40 seconds. What makes it fast?</p>
    <Guess k="many" right={2} o={[
      ["A larger database server", <p key="1">The database hardly works. It waits for you.</p>],
      ["Removing all indexes first", <p key="2">It helps with millions of rows. With 1,000, the indexes aren&apos;t the problem.</p>],
      ["One insert with many rows", <p key="3">Yes. Each statement is a trip over the network, and each commit waits for the disk. With one statement, you pay both once.</p>]]} />
    <p>The other direction: deleting a million rows in one step locks and writes a lot at once. Delete in portions of some thousand.</p>
  </> },
  { h: "Write it", next: "Interview", body: <SqlLab id="db-upsert"><p>Goods arrive at the shop. Some products are new, others are already on the shelf.</p></SqlLab> },
  { h: "Interview", body: <Interview ask="You have to correct data in production by hand. How do you do it?" answer={<>&quot;Rarely, and never alone if I can avoid it. I run a select with the same condition first, and note how many rows it finds. Then a transaction: change, compare the number, look at the result, commit. The statement goes into a ticket, with the old values saved in a table. If it happens a second time, I write a small tool with checks for it.&quot;</>}
    more={[
      ["It already happened: all orders are cancelled, without a transaction. What now?", "Stop everything that writes. Then restore the backup into a second database, to the minute before, and copy only this column back. The orders of the meantime stay untouched."],
      ["How do you prevent it for the team?", "Normal accounts can only read. For changes, there's a separate one. And some tools refuse an update without a where."]]}
    keep="Begin a transaction, look at the result, then commit." /> },
]} />;

const Model = () => <Story id="p-db-model" screens={[
  { h: "The problem: 39 of 40 addresses", need: ["fact"], next: "A fact about what?", body: <>
    <p>A shop has one wide table: order, product, customer name, customer address. A customer moves house. The address is changed in 39 rows, and one is forgotten. What is wrong with the table?</p>
    <Guess k="fact" right={1} o={[
      ["It has too many columns", <p key="1">A table with 60 columns can be right, if all of them are facts about the same thing.</p>],
      ["The address is stored once per order", <p key="2">Yes. The same fact is in 40 places. One day the copies differ, and nobody knows which one is true.</p>],
      ["The update should have been in a transaction", <p key="3">It would still have missed the row that the condition didn&apos;t find.</p>]]} />
  </> },
  { h: "A fact about what?", need: ["about"], next: "Three relations", body: <>
    <p>Ask about each column: <b>what is this a fact about?</b> Then you know its table.</p>
    <Buckets k="about" groups={["customer", "product", "order", "order line"]} items={[
      { t: "The email address", a: 0, why: "It changes with the customer, whatever they order." },
      { t: "The price of today", a: 1, why: "It's the same for everybody who looks at the product now." },
      { t: "The price that was paid", a: 3, why: "A fact about this line of this order. It must never change afterwards." },
      { t: "The day of shipping", a: 2, why: "One order is shipped once in this shop." },
      { t: "The quantity", a: 3, why: "It belongs to the pair of order and product." }]} />
    <p>So the price is stored twice, and this isn&apos;t a mistake: these are two different facts.</p>
  </> },
  { h: "Three relations are enough", need: ["rel"], next: "Find the mistakes", body: <>
    <Table head={["Relation", "Example", "How"]} rows={[["One to many", "A customer has many orders", "The many side has the id: orders.customer_id"], ["Many to many", "An order has many products, a product is in many orders", "A third table with both ids: order_items"], ["One to one", "A user has one profile", "The same table"]]} />
    <p>An article has several authors, and an author writes several articles. Where do you store who is first author?</p>
    <Guess k="rel" right={2} o={[
      ["In the table of authors", <p key="1">Somebody is first author of one article and third of another.</p>],
      ["In the table of articles, as a list", <p key="2">Nothing checks the list, and &quot;all articles of Ana&quot; becomes slow.</p>],
      ["In the table that connects both", <p key="3">Yes. The position is a fact about the pair.</p>]]} />
  </> },
  { h: "Find the mistakes", need: ["hunt"], next: "Interview", body: <>
    <p>Three columns will cause trouble:</p>
    <Hunt k="hunt" name="products" rows={[["id int primary key"], ["name text not null"], ["tags text              -- 'red,large,sale'"], ["parent_id int          -- an order or a product"], ["price_cents int not null check (price_cents > 0)"], ["category_name text     -- copied from categories"]]}
      bad={{ "2.0": "A list inside a text. You can't search it well, and nothing checks it. Use a table, or at least an array.", "3.0": "A column that means different things. No foreign key can protect it.", "5.0": "A copy of a fact that lives in another table. After a rename, both names exist." }} fine="This column is fine: one fact, one meaning, and rules where they are needed." />
    <p>The next section, <a href="#db-gym">Schema design</a>, goes through each of these with real queries.</p>
  </> },
  { h: "Interview", body: <Interview ask="How do you begin when you design tables?" answer={<>&quot;I collect the facts, and ask for each one what it&apos;s about. This gives the tables. Then I ask how many of each belong together, in both directions, which gives the keys. I store each fact once. If I copy one for speed, I write down who keeps the copy correct. At the end I check the five most frequent questions of the application, because the tables follow the facts, and the indexes follow the questions.&quot;</>}
    more={[
      ["What is third normal form, in plain words?", "Each column is a fact about the key, the whole key, and nothing else. No lists in a column, and no facts about another column."],
      ["When do you break this rule?", "For a read that I've measured as too slow, or for values that change rarely. The total of an order is an example. Then I also need a way to notice when the copy is wrong."],
      ["The product manager doesn't know yet what they need. Do you use JSON?", "For the part that's really unknown, yes. What I filter, join or calculate with becomes a column. Usually that's most of it after two weeks."]]}
    keep="Store each fact in one place. Copy it only on purpose." /> },
]} />;

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const basics: Part[] = [
  part("db-why", "Why a database", "Why not a file?", "Four problems that every growing product meets, and a real Postgres to try them.", <Why />),
  part("db-tables", "Tables and rules", "A table refuses bad data", "Types and constraints, and four decisions that are hard to change later.", <Tables />),
  part("db-read", "Reading", "Asking for rows, and the trap of NULL", "A query without an error can still be wrong by a factor of twenty.", <Read />),
  part("db-join", "Joins", "Joins make pairs", "Why a sum is suddenly three times too high, and what happens to rows without a partner.", <Join />),
  part("db-group", "Groups", "From rows to numbers", "Groups, the real order of a query, and window functions.", <Group />),
  part("db-write", "Writing", "Changing data without accidents", "Transactions as a safety net, upserts, and many rows at once.", <Write />),
  part("db-model", "Designing tables", "Where does each fact belong?", "One question that decides about most tables.", <Model />),
];
