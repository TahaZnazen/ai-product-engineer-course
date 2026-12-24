import { Code, Story, Table } from "@/components/blocks";
import { SqlLab } from "@/components/lab";
import type { Part } from "../types";
import { Play, Verdict } from "./bits";

export const basics: Part[] = [
  { id: "db-why", nav: "Why a database", title: "Why not a file?", keep: "A database is a program that keeps your data correct while many people use it at the same time.", body: <>
    <p className="lead">You build a small shop. The orders are in a file, <code>orders.json</code>. Your server reads it, adds an order and writes it back. It works on the first day, and in every demo.</p>
    <p>Then real life begins. Four things go wrong, and they go wrong in every project that starts like this:</p>
    <Table head={["What happens", "Why", "What a database does"]} rows={[
      ["Two customers order in the same second. One order is gone", "Both requests read the old file. The second one overwrites the first", "It lets both work, and keeps them apart"],
      ["The power goes off while the file is written. Now it is half a file", "Writing takes time, and can stop in the middle", "A change is saved completely, or not at all"],
      ["\"Show me the orders of Lina\" gets slower each month", "To find 20 orders, you read all of them", "It has an index, like a book"],
      ["An order belongs to a customer who does not exist", "Nobody checked", "It refuses data that breaks the rules"]]} />
    <p>Everything in this course is one of these four subjects: <b>many users at once, crashes, finding things quickly, and rules</b>. If you know which one a problem belongs to, you are already half way to the answer.</p>
    <h2>Meet the shop</h2>
    <p>Below is a real database. It is <b>Postgres</b>, a program that many companies use, running inside this page. It contains a small shop: 5,000 customers, 200 products, 100,000 orders and 200,000 order lines. You will work with it until the end.</p>
    <Play id="why" />
    <p>The language is called <b>SQL</b>. You say <b>what</b> you want, and the database decides <b>how</b> to get it. This is its great strength. It is also the reason why people use it for years without knowing what it does. In the second section, we will look at the &quot;how&quot;.</p>
    <p className="small">Do not worry if you have forgotten all of it. This section starts from zero and goes fast. If you know a part, do the exercise and move on.</p>
  </> },

  { id: "db-tables", nav: "Tables and rules", title: "A table is a promise", keep: "Rules in the database are true for every program and on every day. Rules in your code are true until somebody forgets them.", body: <>
    <p className="lead">A table looks like a spreadsheet: columns and rows. The difference is what it refuses. In a spreadsheet, you can write &quot;tomorrow&quot; into the price. A table says no.</p>
    <Code file="How the orders are defined">{`create table orders (
  id int primary key,
  customer_id int not null references customers,
  status text not null check (status in ('open', 'paid', 'cancelled', 'refunded')),
  total_cents int not null,
  coupon text,
  created_at timestamptz not null,
  shipped_at timestamptz
);`}</Code>
    <Table head={["Word", "The promise"]} rows={[
      ["primary key", "Every row has its own number. It is never empty and never used twice. With it, you can always find exactly this row"],
      ["references (foreign key)", "This customer exists. And nobody can delete the customer while orders belong to it"],
      ["not null", "There is always a value. Here, an order may have no coupon, but it must have a status"],
      ["check", "The value makes sense"],
      ["unique", "No second row with the same value. In our shop: the email of a customer"]]} />
    <p>Try to break these promises. Read the error messages slowly. They are good, and you will see them again at work.</p>
    <Play id="tables" />
    <h2>Four decisions that are hard to change later</h2>
    <ul>
      <li><b>Money</b> is never a <code>float</code>. You saw why: 0.1 + 0.2 is not 0.3. Use whole cents in an <code>int</code> or <code>bigint</code>, or the exact type <code>numeric</code>.</li>
      <li><b>Time</b> is <code>timestamptz</code>. It stores a moment, the same for everybody, and shows it in the time zone that you ask for. The type <code>timestamp</code> without zone stores only what a clock on some wall showed.</li>
      <li><b>Ids</b> can be numbers that count up, or random <code>uuid</code> values. Numbers are small and quick. A uuid can be created anywhere, and does not tell others how many orders you have. If you need uuids, prefer a kind that begins with the time, such as version 7. New rows then stay together, and you will see soon why this matters.</li>
      <li><b>Text</b> is <code>text</code>. In Postgres, <code>varchar(255)</code> is not faster. Use a <code>check</code> if there is a real limit.</li></ul>
    <Verdict good="Put the rule into the table: not null, check, unique, foreign key. Begin strict. It is easy to remove a rule." bad="&quot;We check this in the code.&quot; The import script, the admin tool and the colleague with a console do not use your code." cost="A check costs almost nothing. A unique rule needs an index, and each insert has to update it. A foreign key looks up the other table at each insert." />
    <SqlLab id="db-rules"><p>Your turn: a table for meeting rooms that refuses nonsense. The tests will try to put bad bookings into it.</p></SqlLab>
  </> },

  { id: "db-read", nav: "Reading", title: "Asking for rows", keep: "NULL means \"we do not know\". A condition with NULL is not true, and the row disappears quietly.", body: <>
    <p className="lead">Nearly all questions to one table have the same form: which columns, from where, under which condition, in which order, how many.</p>
    <Code>{`select id, total_cents      -- which columns
from orders                 -- from where
where status = 'open'       -- only these rows
order by total_cents desc   -- in this order
limit 5;                    -- how many`}</Code>
    <p>Two habits to begin with. <b>Name the columns</b> that you need. <code>select *</code> is fine while you explore. In a program it carries columns that nobody uses, and it changes when somebody adds one. And <b>without <code>order by</code> there is no order</b>. The rows may come in the same order a hundred times, and differently after the next update.</p>
    <Play id="read" />
    <h2>The trap in the second example</h2>
    <p>There are 100,000 orders. 9,975 used the coupon SPRING. So how many did not? You expect 90,025. The database says 4,400.</p>
    <p>The missing 85,625 orders have <b>no coupon at all</b>. There, the value is <code>NULL</code>, which means &quot;unknown&quot;. Is an unknown coupon different from SPRING? Nobody knows, so the answer is also unknown. And <code>where</code> keeps only rows for which the answer is <b>true</b>.</p>
    <p>There is no error and no warning. The report is simply wrong by a factor of twenty. Three rules keep you safe:</p>
    <ul><li>Test with <code>is null</code> and <code>is not null</code>, never with <code>= null</code>.</li><li><code>is distinct from</code> compares and treats NULL as an ordinary value.</li><li>Make a column <code>not null</code> if you can. What cannot be empty cannot surprise you.</li></ul>
    <SqlLab id="db-find"><p>Repair this query. It is one of the most common mistakes in real reports.</p></SqlLab>
  </> },

  { id: "db-join", nav: "Joins", title: "Bringing tables together", keep: "A join makes pairs. If one order has three items, you get this order three times.", body: <>
    <p className="lead">The order says <code>customer_id = 3065</code>. The name is in another table. A <b>join</b> puts the two together: for each order, find the customer with this id.</p>
    <Code>{`select o.id, c.name
from orders o
join customers c on c.id = o.customer_id;   -- which rows belong together`}</Code>
    <p>Think of it as making <b>pairs</b>. Every order is combined with every customer for whom the condition after <code>on</code> is true. This picture explains nearly everything that surprises people.</p>
    <Play id="join" />
    <h2>Why was the sum wrong?</h2>
    <p>Order 2 costs 1,412.56 euros. After the join with its items, the sum was 4,237.68. The order has three items, so there are three pairs, and the total of the order is counted three times. Nobody sees this in a report until the numbers are compared with the bank.</p>
    <p>Before you add up something after a join, ask: <b>how many rows can the other side have for one of mine?</b> If the answer is &quot;many&quot;, count first and join afterwards, or add up a column of the many side.</p>
    <h2>And who has no partner?</h2>
    <Table head={["Join", "What happens to rows without a partner"]} rows={[
      ["join (also called inner join)", "They disappear"],
      ["left join", "All rows from the left stay. The columns from the right are NULL"],
      ["where not exists (...)", "You get exactly those without a partner"]]} />
    <p>There are more kinds: <code>right join</code>, <code>full join</code>, <code>cross join</code>. You will see them rarely. One more trap: a condition on the right table in <code>where</code> turns a left join back into a normal one, because NULL is not true. Such a condition belongs after <code>on</code>.</p>
    <SqlLab id="db-never"><p>Marketing wants to write to everybody who has an account, but never ordered. The first attempt returns only people <b>with</b> orders.</p></SqlLab>
  </> },

  { id: "db-group", nav: "Groups", title: "From rows to numbers", keep: "WHERE chooses rows before grouping. HAVING chooses groups afterwards.", body: <>
    <p className="lead">&quot;How much did we sell in each month?&quot; Nobody wants 100,000 rows as an answer. <code>group by</code> puts rows with the same value into one group, and returns one line for each.</p>
    <Play id="group" />
    <h2>The order in which it happens</h2>
    <p>You write <code>select</code> first, but the database does it nearly last. If you know the real order, many errors explain themselves:</p>
    <Table head={["Step", "What happens"]} rows={[
      ["1. from, join", "Make the pairs"], ["2. where", "Remove rows"], ["3. group by", "Build groups"], ["4. having", "Remove groups"], ["5. select", "Calculate the columns"], ["6. order by", "Sort"], ["7. limit", "Cut off"]]} />
    <p>This is why <code>where count(*) &gt; 10</code> is an error: at step 2 there are no groups yet. And why you may use a name from <code>select</code> in <code>order by</code>, but not in <code>where</code>.</p>
    <p>Two details: <code>count(*)</code> counts rows, and <code>count(coupon)</code> counts rows in which the coupon is not NULL. <code>sum</code> and <code>avg</code> ignore NULL, too.</p>
    <h2>Window functions: keep the rows, and still compare</h2>
    <p>The third example answers &quot;the largest order of <b>each</b> country&quot;. A group would swallow the order. A <b>window function</b> such as <code>row_number() over (partition by ...)</code> looks at the group, and leaves every row in place. You then keep place 1. &quot;The newest message in each chat&quot; and &quot;the last status of each order&quot; are the same question. It is worth learning by heart, because it often comes up in interviews.</p>
    <SqlLab id="db-revenue"><p>The question of every manager. Think about each condition: does it belong to the rows or to the groups?</p></SqlLab>
  </> },

  { id: "db-write", nav: "Writing", title: "Changing data without fear", keep: "Before you change many rows, begin a transaction, look at the result, and then commit.", body: <>
    <p className="lead">Three commands change data: <code>insert</code>, <code>update</code> and <code>delete</code>. They are easy. What makes them dangerous is what is missing: <code>update</code> without <code>where</code> changes <b>every row</b>, and does not ask.</p>
    <Story><p>It happens to experienced people. You mark a statement with the mouse to run it, and miss the last line. The last line was the <code>where</code>.</p></Story>
    <Play id="write" />
    <p>The second example shows the safety net. After <code>begin</code>, nothing is final. You look at the result, and <code>rollback</code> undoes all of it. If it is right, you write <code>commit</code>. Do this for <b>every</b> change by hand in a real database. And first run a <code>select</code> with the same <code>where</code>, to see how many rows you will hit.</p>
    <h2>Insert or update?</h2>
    <p>Often you do not know whether the row exists. Many programs ask first, and then decide. Between the question and the answer, another request can create the row. Then you have two rows, or an error. The database can do both in one step, which is called an <b>upsert</b>:</p>
    <Code>{`insert into settings (user_id, theme)
values (7, 'dark')
on conflict (user_id)                    -- if there is already a row for user 7
do update set theme = excluded.theme;    -- change it. "excluded" is the new value`}</Code>
    <p>It needs a unique rule on this column. Without the rule, the database cannot know what &quot;already there&quot; means.</p>
    <Verdict good="One insert with many rows. An upsert. RETURNING to get the new row back." bad="1,000 inserts in a loop. Asking &quot;does it exist?&quot; before each write. Deleting a million rows in one step while people work." cost="Each statement is a trip over the network, and by default each one waits until it is safely stored. 1,000 rows in one insert pay this once." />
    <SqlLab id="db-upsert"><p>Goods arrive at the shop. Some products are new, others are already on the shelf.</p></SqlLab>
  </> },

  { id: "db-model", nav: "Designing tables", title: "Where does each fact live?", keep: "Store each fact in one place. Copy it only on purpose, and know who keeps the copy correct.", body: <>
    <p className="lead">A beginner makes one wide table: order, customer name, customer address, product 1, product 2, product 3. It is easy to read. Then a customer moves house, and the address must be changed in 40 rows. You find 39.</p>
    <p>All design of tables comes from this one problem. If a fact is stored twice, one day the two copies are different, and nobody knows which one is true. So ask about each column: <b>what is this a fact about?</b> The address is a fact about the customer, not about the order. It belongs into <code>customers</code>.</p>
    <h2>Three shapes are enough for most systems</h2>
    <Table head={["Relation", "Example", "How"]} rows={[
      ["One to many", "A customer has many orders", "The many side carries the id: orders.customer_id"],
      ["Many to many", "An order has many products, a product is in many orders", "A third table with both ids: order_items"],
      ["One to one", "A user has one profile", "The same table. Split it only if a part is rarely used, or needs other rights"]]} />
    <p>Books speak about first, second and third <b>normal form</b>. In plain words: no lists inside a column, and each column is a fact about the whole key and about nothing else. In interviews, the sentence &quot;each fact in one place&quot; and a good example are usually worth more than the numbers.</p>
    <h2>But the price is there twice!</h2>
    <p>Look at our shop: <code>products.price_cents</code> and <code>order_items.price_cents</code>. Is this a mistake? No. They are <b>two different facts</b>: what the lamp costs today, and what this customer paid in March. If you take the price from the product, every price change rewrites your old invoices.</p>
    <p>And <code>orders.total_cents</code>? This one is a real copy. You could calculate it from the items each time. It is stored to make reading cheap. This is called <b>denormalising</b>. It is allowed if you can answer: who updates the copy, and how do we notice if it is wrong?</p>
    <h2>Common mistakes</h2>
    <ul>
      <li><b>A list in a column</b>, such as <code>tags = &apos;red,large,sale&apos;</code>. You cannot search it well, and nothing checks it. Use a table, or at least an array.</li>
      <li><b>A column that means different things</b>: <code>parent_id</code> with <code>parent_type = &apos;order&apos;</code>. No foreign key can protect it.</li>
      <li><b>Everything in one JSON column.</b> Comfortable today. In the last section we look at when it is a good idea.</li>
      <li><b>deleted = true</b> in each table. Every query must now remember it. Sometimes right, but decide it on purpose. A separate table for old rows is often simpler.</li></ul>
    <p>How do you check a design? Write down the five questions that the application will ask most often. If you need six joins for the most common one, look again. The tables follow the facts, but <b>the indexes follow the questions</b>. This is the next section.</p>
  </> },
];
