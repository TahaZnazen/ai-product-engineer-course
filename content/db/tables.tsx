import { Code, Table } from "@/components/blocks";
import { SqlLab } from "@/components/lab";
import { Both, Buckets, Drawing, Guess, Halve, Hunt, Interview, Reveal, Rows, Story } from "@/components/story";
import type { Part } from "../types";
import { Play } from "./bits";

/* The form is described under "Parts in steps" in docs/writing-lessons.md. The parts have no `keep`: the interview screen shows it. */

const Relationships = () => <Story id="p-relations" screens={[
  { h: "The problem: where do you store a link?", need: ["store"], next: "Classify the relationship", body: <>
    <p>You build a project tool like Jira or Linear. A user can work in several projects, and a project has several users. You have a table <code>users</code> and a table <code>projects</code>. Where do you store who belongs to which project?</p>
    <p>Try each option and look at what it does to the data.</p>
    <Guess k="store" right={3} o={[
      ["users.project_id", <><Rows name="users" head={["id", "email", "project_id"]} rows={[[1, "ana@example.com", 10], [2, "ben@example.com", 10]]} hit={(_, j) => j === 2} /><p>One column holds one value. When Ana joins project 11, you have to overwrite project 10.</p></>],
      ["A list: users.project_ids", <><Rows name="users" head={["id", "email", "project_ids"]} rows={[[1, "ana@example.com", "10, 11"], [2, "ben@example.com", "10"]]} hit={(_, j) => j === 2} /><p>As text, you can&apos;t query it properly: a search for &quot;1&quot; also finds 10 and 11. As an array you can, but the database can&apos;t check that project 11 exists, and &quot;all users of project 10&quot; has to look into every array.</p></>],
      ["Columns project_1, project_2, ...", <><Rows name="users" head={["id", "email", "project_1", "project_2"]} rows={[[1, "ana@example.com", 10, 11], [2, "ben@example.com", 10, ""]]} hit={(_, j) => j > 1} /><p>This sets a maximum in the schema. Each query has to check every column, and most cells are empty.</p></>],
      ["A separate table", <><Rows name="project_members" head={["user_id", "project_id"]} rows={[[1, 10], [1, 11], [2, 10]]} /><p>One row for each membership. Any number of projects per user, any number of users per project, and both directions are a simple query. This is a <b>join table</b>, also called a junction or link table.</p></>]]} />
  </> },
  { h: "Cardinality: ask in both directions", need: ["both"], next: "Map it to tables", body: <>
    <p>The design follows from the <b>cardinality</b>: how many of B can one A have, and how many of A can one B have? Always ask both questions, and ask the business, because the answer isn&apos;t in the code.</p>
    <Both k="both" pairs={[
      { a: "a customer", b: "an order", ab: "Can one customer have many orders?", ba: "Can one order belong to many customers?", want: [true, false], why: "One-to-many, the most common case." },
      { a: "an article", b: "a tag", ab: "Can one article have many tags?", ba: "Can one tag be on many articles?", want: [true, true], why: "Many-to-many." },
      { a: "a user", b: "a profile", ab: "Can one user have many profiles?", ba: "Can one profile belong to many users?", want: [false, false], why: "One-to-one. Often you don't need a second table at all." },
      { a: "a team", b: "a document", ab: "Can one team read many documents?", ba: "Can one document be read by many teams?", want: [true, true], why: "Many-to-many. This is the access control list of every document search and RAG system." }]} />
  </> },
  { h: "From cardinality to tables", need: ["side"], next: "Data that belongs to the link", body: <>
    <Table head={["Relationship", "Implementation", "Constraint"]} rows={[
      ["One-to-many", "A foreign key on the \"many\" side: orders.customer_id", "not null, if an order can't exist without a customer"],
      ["Many-to-many", "A join table with two foreign keys", "A primary key on the pair, so that it exists only once"],
      ["One-to-one", "Columns in the same table", "Or a second table whose primary key is also the foreign key, if the data is optional, large or sensitive"]]} />
    <p>A <b>foreign key</b> is a column that holds the primary key of a row in another table. Why is it on the &quot;many&quot; side?</p>
    <Guess k="side" right={1} o={[
      ["It makes the join faster", <p key="1">Speed depends on indexes. The database can join in either direction.</p>],
      ["It has only one value", <p key="2">Yes. An order has one customer, so one column is enough. A customer has any number of orders, so on that side you&apos;d need a list, which brings back the problem from the first step.</p>],
      ["It's a convention", <p key="3">It&apos;s more than that. Try it the other way round: what would you write into <code>customers.order_id</code> for a customer with three orders?</p>]]} />
  </> },
  { h: "Attributes of the relationship", need: ["attr"], next: "Run it", body: <>
    <p>Each member has a role in the project: owner, editor or viewer. Which table gets the column <code>role</code>?</p>
    <Guess k="attr" right={2} o={[
      ["users", <p key="1">Then Ana has the same role everywhere. She is the owner of one project and an editor of the other.</p>],
      ["projects", <p key="2">Then all members of a project have the same role.</p>],
      ["project_members", <p key="3">Yes. The role is a fact about the pair of user and project. The same is true for <code>joined_at</code> and <code>invited_by</code>. A join table often starts with two columns and grows into an important entity: enrollment, membership, order item.</p>]]} />
    <Drawing label="users, one to many, project_members, many to one, projects" parts={[["users", "id", "email"], { a: "one", b: "many" }, ["project_members", "user_id", "project_id", "role"], { a: "many", b: "one" }, ["projects", "id", "name"]]} />
  </> },
  { h: "Query it in both directions", need: ["ran"], next: "Alternatives", body: <>
    <Play id="membership" />
    <Reveal k="ran" label="Which index does each query use?">
      <p>The primary key <code>(user_id, project_id)</code> creates an index sorted by user first. It serves &quot;projects of a user&quot;. It hardly helps with &quot;members of a project&quot;, because the project comes second.</p>
      <p>So a join table usually needs a second index: <code>create index on project_members (project_id, user_id)</code>. This is easy to forget, and it only shows when the table is large.</p></Reveal>
  </> },
  { h: "When is an array or JSON acceptable?", next: "Interview", body: <>
    <Table head={["Option", "Use it when", "You lose"]} rows={[
      ["Join table", "Both sides are entities with their own rows. The default", "One more join"],
      ["Array column", "Short lists of plain values that nobody references: labels typed by the user, scopes of an API key", "Foreign keys, and attributes on the link"],
      ["jsonb", "The structure comes from outside or differs per row: a webhook payload, custom fields", "Most constraints. Typing mistakes in keys go unnoticed"]]} />
    <p>GitHub, Slack and Notion all have the same core: users, workspaces, and a membership with a role between them. If you can model this, you can model most B2B products.</p>
  </> },
  { h: "Interview", body: <Interview ask="How would you model users who belong to several organisations with different roles?" answer={<>&quot;It&apos;s a many-to-many relationship, so I use a join table memberships with user_id, organisation_id and role. The role belongs to the membership, because it differs per organisation. The primary key is the pair, which prevents duplicates, and I add an index that starts with organisation_id for listing the members.&quot;</>}
    more={[
      ["Composite primary key, or a separate id column?", "The pair is the natural key and gives me uniqueness for free. I add a surrogate id if other tables have to reference the membership, or if an ORM needs one. Then I keep a unique constraint on the pair."],
      ["What if a user can leave and join again, and you need the history?", "Then the pair is no longer unique. I add joined_at and left_at, and a partial unique index on the pair where left_at is null, so there is at most one active membership."],
      ["How do you make sure that each organisation has at least one owner?", "A simple constraint can't express that, because it concerns several rows. I check it in the same transaction that removes or demotes a member, and I lock the organisation row so that two owners can't leave at the same time."],
      ["How would this look in a document database?", "I'd embed the small, bounded side, for example the memberships inside the user, and accept that listing the members of an organisation needs an index on the embedded field or a second copy. If both directions are important, a relational model is simpler."]]}
    keep="Ask for the cardinality in both directions. Many-to-many needs a join table, and facts about the link live there." /> },
]} />;

const Deletes = () => <Story id="p-deletes" screens={[
  { h: "The problem: orphaned rows", need: ["ran"], next: "Prevent it", body: <>
    <p>A table <code>orders</code> has a column <code>customer_id</code>, but nobody declared a foreign key. To the database, it&apos;s an ordinary number. Delete a customer and compare the two revenue queries. Then run the second example.</p>
    <Play id="orphans" />
    <Reveal k="ran" label="Explain the result">
      <p>The orders of the deleted customer are still there and reference nothing. Such rows are called <b>orphans</b>. A query on <code>orders</code> counts them (145), a query with a join doesn&apos;t (25), so two reports disagree and both look correct.</p>
      <p>The second example is a data leak: a new customer with a reused id sees the orders of the previous one. This is why ids come from a sequence or are UUIDs, and are never reused.</p></Reveal>
  </> },
  { h: "Foreign key constraints", need: ["ran2"], next: "Choose what a delete does", body: <>
    <p>Add <code>references customers</code> to the column and the database enforces <b>referential integrity</b>: each reference points to an existing row. Run all three.</p>
    <Play id="references" />
    <Reveal k="ran2" label="When does the database check?">
      <p>In both directions. On insert and update of the child, it checks that the parent exists. On delete of the parent, it checks that no child references it. The second check searches the child table, so index the foreign key column. Postgres doesn&apos;t create this index for you.</p></Reveal>
  </> },
  { h: "ON DELETE: three behaviours", need: ["sort"], next: "The risk of cascade", body: <>
    <Code>{`customer_id int not null references customers                      -- NO ACTION: reject the delete (default)
order_id    int not null references orders on delete cascade      -- delete the children too
author_id   int references users on delete set null               -- keep the row, clear the reference`}</Code>
    <p>A user deletes the account. Decide for each kind of data:</p>
    <Buckets k="sort" groups={["Reject", "Cascade", "Set null"]} items={[
      { t: <>Login sessions</>, a: 1, why: "Worthless without the user. Cascade is right for data that has no meaning of its own." },
      { t: <>Invoices</>, a: 0, why: "Usually there is a legal duty to keep them for years. The rules depend on the country, so ask." },
      { t: <>Comments in a public forum</>, a: 2, why: "The discussion stays readable. Many products show \"deleted user\". Check that the text itself contains no personal data." },
      { t: <>Items of a shopping cart</>, a: 1, why: "They belong to the cart, and the cart to the user." }]} />
  </> },
  { h: "Cascade deletes more than it says", need: ["count"], next: "Soft deletes", body: <>
    <p>Customer 1 has 340 orders, and each order has one payment. Both foreign keys use <code>on delete cascade</code>. You run <code>delete from customers where id = 1</code>. How many rows are deleted?</p>
    <Guess k="count" inOrder o={[
      ["1", <p key="1">That&apos;s what the database reports: <code>DELETE 1</code>. It doesn&apos;t mention the other 680 rows.</p>],
      ["341", <p key="2">The customer and the orders. The cascade continues from the orders to the payments, so it&apos;s 681.</p>],
      ["681", <p key="3">Correct: 1 customer, 340 orders, 340 payments. The database reports <code>DELETE 1</code>.</p>]]} />
    <Play id="cascade" />
    <p>On a large tenant, such a delete can also run for minutes and hold locks the whole time. In production, use cascade inside an <b>aggregate</b> (an order and its items), and not between independent entities. Never let it reach financial records.</p>
  </> },
  { h: "Soft deletes", need: ["ran3"], next: "Compare the options", body: <>
    <p>Many systems don&apos;t delete. They set <code>deleted_at</code> and filter it out. That makes undo and audits easy, and it creates two new problems. Every query needs <code>where deleted_at is null</code>, and one forgotten filter shows deleted data. And unique constraints get in the way:</p>
    <Play id="soft" />
    <Reveal k="ran3" label="Explain the second example">
      <p>A <b>partial unique index</b> covers only the rows that match its condition. The email must be unique among active accounts, and deleted accounts don&apos;t count.</p></Reveal>
    <p>A soft delete does not erase personal data. If a user has a right to erasure, as under the GDPR, you have to delete or anonymise it for real, including copies in logs, search indexes and backups according to your retention rules.</p>
  </> },
  { h: "Options, and when to use each", next: "Interview", body: <>
    <Table head={["Option", "Use it when", "Cost"]} rows={[
      ["Reject the delete", "Other records depend on the row. The default", "The application has to handle the error"],
      ["Cascade", "Children have no meaning without the parent, and there are few", "Silent and possibly slow. Hard to undo"],
      ["Soft delete", "Users need undo, or you need an audit trail", "A filter in every query, partial indexes, growing tables"],
      ["Archive table", "Old rows are rarely read but have to be kept", "A job that moves them, and a second place to look"],
      ["Anonymise", "The statistics matter, the person doesn't", "You have to find every personal field"]]} />
  </> },
  { h: "Interview", body: <Interview ask="A customer wants to be deleted. What do you do in the database?" answer={<>&quot;First I separate the data. Sessions, carts and preferences I delete, invoices I have to keep for legal reasons, so I keep the order records and anonymise the customer row. Foreign keys reject a plain delete, so I can&apos;t create orphans by accident. I run it as a background job, because copies also live in the search index, the analytics store and the logs.&quot;</>}
    more={[
      ["Some large companies don't use foreign keys. Why?", "Each write has to check the other table, and the check doesn't work across shards or separate databases. Online migration tools also have trouble with them. At that scale, teams enforce integrity in the application and run jobs that look for orphans. For a single database, I'd keep the constraints."],
      ["How do you delete 50 million rows?", "In batches of a few thousand, each in its own transaction, with a pause so that replicas and vacuum keep up. If the data is partitioned by time, I drop the partition, which takes a moment."],
      ["How do you add a foreign key to a large table in production?", "In two steps: add the constraint as not valid, which checks only new rows and takes a short lock, then run validate constraint, which checks the old rows without blocking writes. Before that, I create the index on the column concurrently and clean up existing orphans."],
      ["Soft delete or hard delete by default?", "Hard delete with constraints, and an audit log if I need the history. I add soft deletes to the few tables where users really need undo."]]}
    keep="Declare every foreign key, and decide on purpose what a delete does to the rows that reference it." /> },
]} />;

const Normal = () => <Story id="p-normal" screens={[
  { h: "The problem: the same fact in two places", need: ["which"], next: "Normalize it", body: <>
    <p>To save a join, a team copies the customer&apos;s email into every order. Then the customer changes the email address in the profile. The profile code updates <code>customers</code>.</p>
    <div className="cols"><Rows name="customers" head={["id", "email"]} rows={[[1, "ana@new.example"]]} hit={(_, j) => j === 1} /><Rows name="orders" head={["id", "customer_id", "customer_email"]} rows={[[100, 1, "ana@old.example"], [101, 1, "ana@old.example"]]} hit={(_, j) => j === 2} /></div>
    <p>The shipping service reads the email from <code>orders</code> and sends a tracking link. Which address does it use?</p>
    <Guess k="which" o={[
      ["ana@old.example", <p key="1">Yes. The mail goes to an address that the customer may no longer control. No error is raised anywhere.</p>],
      ["ana@new.example", <p key="2">Only if every place that changes the email also updates all orders. The profile code doesn&apos;t, so the old address is used, and no error is raised.</p>]]} />
    <p>This is an <b>update anomaly</b>: one copy is updated, the others are not, and nothing in the database tells you which one is right.</p>
  </> },
  { h: "Normalization", need: ["nf"], next: "When a copy is correct", body: <>
    <p><b>Normalization</b> means that each fact is stored once, in the table of the thing it describes. The email describes the customer, so it belongs to <code>customers</code>, and orders reach it through <code>customer_id</code>. The normal forms are three checks for this:</p>
    <Table head={["Form", "Question", "Violation"]} rows={[
      ["1NF", "Does each cell hold one value?", "tags = 'red,large,sale'"],
      ["2NF", "Does each column depend on the whole key?", "In order_items (order_id, product_id): product_name depends only on product_id"],
      ["3NF", "Does each column depend on the key, and on nothing else?", "In orders: customer_email depends on customer_id"]]} />
    <p>Which form does this break? <code>employees (id, name, department_id, department_name)</code></p>
    <Guess k="nf" right={2} inOrder o={[
      ["1NF", <p key="1">Each cell has a single value, so 1NF is fine.</p>],
      ["2NF", <p key="2">The key is a single column, so nothing can depend on only a part of it.</p>],
      ["3NF", <p key="3">Yes. department_name depends on department_id, and only through it on the employee. Rename a department and you have to update every employee.</p>]]} />
  </> },
  { h: "Snapshots: two facts that look like one", need: ["ran"], next: "Practise the distinction", body: <>
    <p>By the same rule, the price should be stored only in <code>products</code>. An order has two keyboards for €80 each. Later the price rises to €95. Calculate the total of the old order both ways:</p>
    <Play id="snapshot" />
    <Reveal k="ran" label="Is unit_price_cents a violation of normalization?">
      <p>No. &quot;The current price of the product&quot; and &quot;the price agreed in this order&quot; are two facts. They were equal on the day of the order. If you calculate old orders from the product table, every price change rewrites your past revenue.</p>
      <p>Orders, invoices and contracts store <b>snapshots</b>: price, tax rate, shipping address, terms.</p></Reveal>
  </> },
  { h: "One test for both cases", need: ["test"], next: "Derived data", body: <>
    <p>Ask: <b>if one value changes, must the other change too?</b> If yes, it&apos;s one fact and needs one place. If no, they are two facts and you keep both.</p>
    <Buckets k="test" groups={["One fact", "Two facts"]} items={[
      { t: <>The product name in <code>products</code> and in <code>cart_items</code></>, a: 0, why: "The cart should show the current name." },
      { t: <>The customer&apos;s address and the shipping address of a delivered order</>, a: 1, why: "The parcel went to the old address. That stays true." },
      { t: <>The exchange rate today and the rate used in a payment</>, a: 1, why: "The payment has to stay reproducible." },
      { t: <>The plan name in <code>plans</code> and in each <code>subscriptions</code> row</>, a: 0, why: "Store plan_id. The price the customer signed up for is a different matter: that's a snapshot." }]} />
  </> },
  { h: "Denormalization", need: ["fail"], next: "Interview", body: <>
    <p>A blog lists posts with their number of comments. Counting for each request becomes too slow at scale, so you add <code>posts.comment_count</code>. That is <b>denormalization</b>: a deliberate copy that makes reads cheaper. Which event can make the number wrong?</p>
    <Guess k="fail" o={[
      ["Two comments at the same time", <p key="1">Yes, if the code reads the number, adds one and writes it back. <code>set comment_count = comment_count + 1</code> avoids that. The other two are real as well.</p>],
      ["A moderator deletes a comment", <p key="2">Yes, if that code path forgets the counter. The other two are real as well.</p>],
      ["A bulk import", <p key="3">Yes, it writes to comments and doesn&apos;t know about the counter. The other two are real as well.</p>]]} />
    <Table head={["How to keep a copy correct", "Trade-off"]} rows={[
      ["Update both in one transaction", "Always correct. Popular rows become a bottleneck, because all writers lock the same row"],
      ["A database trigger", "No code path can forget it. The logic is hidden, and the same bottleneck applies"],
      ["An asynchronous job or stream", "Writes stay fast. The number is a little behind"],
      ["A materialized view", "The database recalculates it when you refresh it. Good for reports"]]} />
    <p>Whichever you choose, add a job that recalculates the values and reports differences.</p>
  </> },
  { h: "Interview", body: <Interview ask="When would you denormalize a schema?" answer={<>&quot;I start normalized, because each fact then has one place and can&apos;t contradict itself. I denormalize when I have measured that a frequent read is too slow and an index doesn&apos;t fix it. Then I decide how the copy is updated, how stale it may be, and how I detect that it&apos;s wrong. Prices in orders are a different case: they are snapshots and not copies.&quot;</>}
    more={[
      ["Explain third normal form in one sentence.", "Every column that isn't part of the key describes the key, the whole key, and nothing but the key."],
      ["Isn't a join always slower than a copied column?", "A join on an indexed key for twenty rows is cheap. It costs a few page reads per row. Joins become a problem with large intermediate results or missing indexes, so I look at the plan first."],
      ["Why do data warehouses denormalize so much?", "They load data in batches from one source and mostly read it. There are few updates that could cause anomalies, and wide tables avoid large joins over billions of rows."],
      ["How do you find out that a copied value has drifted?", "A scheduled query that recalculates the value from the source and compares. I alert on the number of differences, and I keep the job that repairs them."]]}
    keep="Store each fact once. Copy it only as a snapshot, or on purpose for a measured read, with an owner for the copy." /> },
]} />;

const FanOut = () => <Story id="p-fanout" screens={[
  { h: "The problem: revenue is doubled", need: ["expect"], next: "Run the report", body: <>
    <p>An order can have several items, and it can be paid in several parts, for example with a gift card and a credit card. A report should show the number of items and the amount paid for each order.</p>
    <div className="cols"><Rows name="order_items" head={["order_id", "product"]} rows={[[1, "Keyboard"], [1, "Mouse"], [2, "Keyboard"]]} /><Rows name="payments" head={["order_id", "amount"]} rows={[[1, 20], [1, 15], [2, 20]]} /></div>
    <p>What should the report say for order 1?</p>
    <Guess k="expect" right={0} inOrder o={[
      ["2 items, 35 paid", <p key="1">Correct. Now see what the obvious query returns.</p>],
      ["4 items, 70 paid", <p key="2">Count the rows of order 1 in each table again. This will be the answer of the query, though.</p>]]} />
  </> },
  { h: "The query", need: ["why"], next: "See the mechanism", body: <>
    <p>The query joins both child tables to <code>orders</code> and aggregates. Run the first example, then the second one, which shows the rows before <code>group by</code>.</p>
    <Play id="fan" />
    <p>Order 2 is correct and order 1 is doubled. What happened?</p>
    <Guess k="why" right={1} o={[
      ["The payments were stored twice", <p key="1">The table has two payments for order 1, with 20 and 15. The data is fine.</p>],
      ["The join multiplied the rows", <p key="2">Yes. Items and payments aren&apos;t related to each other, only to the order. So the join returns every combination: 2 items × 2 payments = 4 rows, and each amount is counted twice.</p>],
      ["count() and sum() can't be combined", <p key="3">They can. They aggregate the rows they get, and here they get four.</p>]]} />
  </> },
  { h: "Join fan-out", need: ["calc"], next: "Fix it", body: <>
    <p>When a join increases the number of rows of the table you aggregate, that is a <b>fan-out</b>. It appears whenever you join two or more independent one-to-many children in one query.</p>
    <p>An order has 10 items, 3 payments and 4 support tickets. You join all three. How many rows does the order have before grouping?</p>
    <Guess k="calc" right={2} inOrder o={[
      ["10", <p key="1">That would be the largest child table. The join combines them.</p>],
      ["17", <p key="2">That&apos;s the sum. A join multiplies.</p>],
      ["120", <p key="3">10 × 3 × 4. The sum of the payments is 40 times too high, and the query is slow as well.</p>]]} />
    <p>This bug survives testing, because test data often has one child row per parent. Then 1 × 1 = 1 and the report is right.</p>
  </> },
  { h: "Two fixes, one of them wrong", need: ["fix"], next: "Options", body: <>
    <p>The same data again. Run the third and the fourth example, and look at order 3, which has two payments of 10.</p>
    <Play id="fan" />
    <Reveal k="fix" label="What's wrong with sum(distinct)?">
      <p><code>sum(distinct amount)</code> removes equal <i>values</i>, not duplicate <i>rows</i>. Order 3 was paid with 10 and 10, and the query reports 10. <code>count(distinct i.id)</code> is fine, because ids are unique.</p>
      <p>The correct fix is to <b>aggregate before joining</b>: reduce each child table to one row per order, then join those results. Now no join can multiply anything.</p></Reveal>
  </> },
  { h: "Options, and how to detect it", next: "Interview", body: <>
    <Table head={["Fix", "Use it when"]} rows={[
      ["Aggregate each child in a CTE or subquery, then join", "The default for reports"],
      ["A correlated subquery or lateral join per parent", "Few parents, for example one page of 20 orders"],
      ["Separate queries", "The application needs the lists themselves and not only totals"],
      ["Change the schema: payments.order_item_id", "Payments really belong to single items. Then the relationship is explicit"]]} />
    <p>To detect it, compare <code>count(*)</code> with <code>count(distinct o.id)</code> before you aggregate, and compare the total with a query on <code>payments</code> alone. When an AI assistant writes SQL for you or your users, test exactly this case. The queries run without an error and the numbers look plausible.</p>
  </> },
  { h: "Interview", body: <Interview ask="A revenue report shows more than the payment provider. How do you investigate?" answer={<>&quot;I compare the report with a plain sum over the payments table. If that one is right, the report query multiplies rows. I look at its joins for two independent one-to-many relations, and check one order with several items and payments. The fix is to aggregate each table per order before joining. Then I add a test with such an order.&quot;</>}
    more={[
      ["Why not simply add distinct?", "select distinct hides duplicate rows and leaves the wrong join in place. sum(distinct amount) loses legitimate payments with the same amount. Both make the error harder to find."],
      ["What's the difference between a join and a union here?", "A join puts rows side by side and can multiply them. A union puts them below each other. For a list of all events of an order, items and payments together, union all is the right tool."],
      ["Left join or inner join in this report?", "Left join, if orders without a payment should appear. With an inner join they vanish without a message. After a left join I use coalesce(paid, 0)."],
      ["How do you prevent this in a team?", "Reusable views or a semantic layer with one row per order, tests with several child rows, and a daily comparison with the payment provider."]]}
    keep="Joining two one-to-many children multiplies rows. Aggregate each one first, then join." /> },
]} />;

const Constraints = () => <Story id="p-constraints" screens={[
  { h: "The problem: the table accepts everything", need: ["hunt"], next: "Where should validation live?", body: <>
    <p>A product import writes into a table where every column is <code>text</code>. These rows were accepted without an error. Find the five values that will cause a bug later.</p>
    <Hunt k="hunt" name="products" head={["name", "price", "available_from", "stock"]} rows={[["Keyboard", "80", "2026-08-10", "20"], ["Mouse", "12 €", "2026-08-11", "16"], ["Webcam", "free", "2026-08-12", "20"], ["", "15", "2026-08-13", "12"], ["Monitor", "240", "12/08", "14"], ["Cable", "8", "2026-08-15", "-3"]]}
      bad={{ "1.1": "Casting \"12 €\" to a number fails, so one row breaks the whole report.", "2.1": "Same problem. Does it mean 0, or unknown?", "3.0": "An empty name. The product page renders an empty link.", "4.2": "Ambiguous: 12 August or 8 December, depending on the country.", "5.3": "Negative stock. Probably two concurrent orders without a condition." }}
      fine="This value is fine." />
  </> },
  { h: "Application or database?", need: ["where"], next: "Constraint types", body: <>
    <p>The web form validates its input, so how did these rows get in?</p>
    <Guess k="where" right={2} o={[
      ["The form has a bug", <p key="1">Possible. But the rows came from the import job, which never goes through the form.</p>],
      ["Somebody attacked the site", <p key="2">Not needed. Imports, scripts, a second service and manual fixes all write to the same table.</p>],
      ["Another program wrote it", <p key="3">Yes. A database is shared by everything that connects to it, now and in ten years. Application code validates one path. A <b>constraint</b> holds for all of them, also under concurrency.</p>]]} />
    <Table head={["Layer", "Purpose"]} rows={[
      ["Client", "Fast feedback for the user. No protection"],
      ["Server", "Rejects bad input with a useful message, checks permissions and business rules"],
      ["Database", "Guarantees what must be true for every row, whoever wrote it"]]} />
  </> },
  { h: "Five constraints", need: ["rules"], next: "Test them", body: <>
    <Code>{`create table products (
  id             int primary key,                          -- unique, and never null
  name           text not null check (name <> ''),
  price_cents    int not null check (price_cents >= 0),    -- cents, never float
  available_from timestamptz not null,                     -- a moment, with time zone
  supplier_id    int references suppliers,                 -- foreign key
  sku            text not null unique
);`}</Code>
    <p>Which part of the definition prevents each problem?</p>
    <Buckets k="rules" groups={["Type", "not null", "check", "unique"]} items={[
      { t: <>&quot;free&quot; as a price</>, a: 0, why: "An int column rejects it. Choosing a precise type is the cheapest constraint." },
      { t: <>&quot;12/08&quot; as a date</>, a: 0, why: "date or timestamptz. Send ISO format (2026-08-12), so that no server setting can swap day and month." },
      { t: <>A missing price</>, a: 1, why: "null means unknown. Allow it only if unknown is a valid state." },
      { t: <>An empty name</>, a: 2, why: "An empty string is not null, so not null accepts it. This surprises many people." },
      { t: <>Stock of -3</>, a: 2, why: "check (stock >= 0). With an update that subtracts in one statement, it also prevents overselling." },
      { t: <>Two products with the same SKU</>, a: 3, why: "Checking in the code first has a race condition. The constraint doesn't." }]} />
  </> },
  { h: "Try to break it", next: "Two anti-patterns", body: <>
    <Play id="strict" />
    <p>Read the messages: they contain the name of the violated constraint. The application should catch the error and translate it, for example a unique violation (code 23505) into &quot;this email is already registered&quot;.</p>
  </> },
  { h: "Anti-pattern: entity-attribute-value", need: ["eav"], next: "Anti-pattern: boolean states", body: <>
    <p>Products have different attributes, so a team stores everything in one generic table: entity, attribute, value. New attributes need no migration. This is <b>EAV</b>.</p>
    <Play id="eav" />
    <Reveal k="eav" label="Why is the result wrong?">
      <p>The cable costs 9, but as text &apos;9&apos; is greater than &apos;18&apos;. The mouse costs 27 and is missing, because its key is <code>Price</code> with a capital P. No constraint can catch either, since the table has no types and no column names.</p>
      <p>Every query also needs one self-join per attribute. Better: normal columns for what all products have, and one <code>jsonb</code> column for attributes that really differ.</p></Reveal>
  </> },
  { h: "Anti-pattern: several booleans for one state", need: ["states"], next: "Interview", body: <>
    <p>An order has <code>is_paid</code>, <code>is_shipped</code> and <code>is_cancelled</code>. How many combinations does the table allow?</p>
    <Guess k="states" right={2} inOrder o={[
      ["3", <p key="1">That&apos;s how many states the team had in mind. The table allows more.</p>],
      ["6", <p key="2">Each boolean doubles the number.</p>],
      ["8", <p key="3">2 × 2 × 2, and some are impossible in reality: shipped, cancelled and unpaid. Each part of the code interprets them differently.</p>]]} />
    <p>If the states exclude each other, use one column: <code>status text not null check (status in (&apos;open&apos;, &apos;paid&apos;, &apos;shipped&apos;, &apos;cancelled&apos;))</code>. Allow only valid transitions in one place: <code>update orders set status = &apos;shipped&apos; where id = 7 and status = &apos;paid&apos;</code>, and check that one row changed. If two things are independent, such as payment and delivery, use two status columns.</p>
  </> },
  { h: "Interview", body: <Interview ask="Where do you validate data: in the application or in the database?" answer={<>&quot;Both, for different reasons. The application gives good error messages and checks rules that depend on the user. The database guarantees the invariants: types, not null, unique, foreign keys and simple checks. It&apos;s the only place that every writer passes, and the only one that is safe against two concurrent requests.&quot;</>}
    more={[
      ["Why not check uniqueness in the code?", "Two requests can both check, find nothing, and both insert. Only a unique constraint closes this gap. I insert and handle the error."],
      ["Which rules don't belong in the database?", "Rules that change often or need outside data, such as discount logic or credit limits from another service. I keep the database for what must be true for every row at any time."],
      ["Enum type, check constraint or lookup table for a status?", "A check on a text column is simple and easy to change. An enum type is compact, but removing a value is awkward in Postgres. A lookup table is right when the values have attributes or users manage them."],
      ["How do you add not null to a column that already has nulls?", "First stop new nulls in the code, then fill the old rows in batches, then add a check (column is not null) as not valid, validate it, and set not null. Postgres can then use the validated check and doesn't have to scan the table under a strong lock."]]}
    keep="Put every rule that must always hold into the schema. Code checks one path, a constraint checks all of them." /> },
]} />;

const Indexes = () => <Story id="p-indexes" screens={[
  { h: "The problem: slow without a code change", need: ["pages"], next: "Measure", body: <>
    <p>A page lists the orders of one customer. At launch there were 200 orders and it took a millisecond. Now there are 200,000 and the page is slow, although nobody changed the code.</p>
    <p>A database reads data in <b>pages</b>, blocks of 8 kB with many rows each. At launch the query read 2 pages. The customer has 40 orders now. How many pages does the query read?</p>
    <Guess k="pages" inOrder o={[
      ["2", <p key="1">That would require that the database knows where the 40 rows are. It doesn&apos;t.</p>],
      ["About 40", <p key="2">One page per order, if the database knew where they are. It doesn&apos;t.</p>],
      ["More than 1,000", <p key="3">Correct. Measure it on the next screen.</p>]]} />
  </> },
  { h: "Sequential scan", need: ["seq"], next: "Faster than reading everything", body: <>
    <p><code>explain (analyze, buffers)</code> runs a query and shows how it was executed. Run the first two examples. The number at the top is the pages read.</p>
    <Play id="grown" />
    <Reveal k="seq" label="Explain the result">
      <p>1,082 pages for 40 rows. Rows are stored in the order of insertion, so those of customer 42 are spread over the whole table. The database reads every page and checks every row: a <b>sequential scan</b> (Seq Scan), also called a full table scan. The cost grows linearly with the table.</p>
      <p>The query was always written like this. With 2 pages, nobody noticed.</p></Reveal>
  </> },
  { h: "Binary search in sorted data", need: ["halve"], next: "Create an index", body: <>
    <p>If the data were sorted by customer, you could search like in a dictionary. Find customer 93 in 128 sorted pages. For simplicity, page n ends with customer n.</p>
    <Halve k="halve" pages={128} page={93} />
    <p>Each step halves the rest: 7 steps for 128 pages, 20 for a million. This is O(log n) in place of O(n). A database index is a <b>B-tree</b>, where each page points to hundreds of others, so it needs only 3 or 4 levels for many millions of rows.</p>
  </> },
  { h: "Create an index", need: ["idx"], next: "What does it cost?", body: <>
    <p>An <b>index</b> is a separate, sorted structure with the values of one or more columns and the address of each row. Run the third example.</p>
    <Play id="grown" />
    <Reveal k="idx" label="Explain the result">
      <p>From 1,082 pages to 42: 2 pages of the index to find the addresses, and 40 pages of the table, because each order is on a different page. The application code doesn&apos;t change.</p></Reveal>
  </> },
  { h: "The cost of an index", need: ["cost"], next: "Which indexes do you need?", body: <>
    <p>This index has 175 pages, about 16% of the table. So why not index every column? Assume a table with 8 indexes and a new order.</p>
    <Guess k="cost" right={2} o={[
      ["No extra cost", <p key="1">The indexes have to stay complete and sorted, or they would return wrong results.</p>],
      ["Reads get slower", <p key="2">Reads are hardly affected. Think about the insert.</p>],
      ["Slower inserts", <p key="3">Correct. Each insert writes to nine structures: the table and 8 indexes. This is <b>write amplification</b>. Unused indexes also take memory from the cache and slow down vacuum and backups.</p>]]} />
  </> },
  { h: "Decide", need: ["which"], next: "Interview", body: <>
    <Buckets k="which" groups={["Index", "No index"]} items={[
      { t: <>Orders of one customer, on every page view</>, a: 0, why: "Few rows out of many, and frequent. The typical case." },
      { t: <>Countries, a table with 200 rows</>, a: 1, why: "It fits on a few pages. Reading them is as fast as using an index." },
      { t: <><code>where status &lt;&gt; &apos;cancelled&apos;</code>, which matches 90% of the rows</>, a: 1, why: "Low selectivity. If you need most rows, a sequential scan is cheaper than jumping between index and table." },
      { t: <>Login by email</>, a: 0, why: "Yes, and a unique constraint on email already created it." },
      { t: <>A foreign key column, when parents are deleted</>, a: 0, why: "For each deleted parent, the database searches the child table. Postgres doesn't create this index automatically." },
      { t: <>Orders of a customer, newest first, 20 per page</>, a: 0, why: "One index on (customer_id, created_at) finds the rows and returns them already sorted." }]} />
    <p>More on this: <a href="#db-index">the structure of a B-tree</a>, <a href="#db-unused">why an index is ignored</a> and <a href="#db-pair">indexes on several columns</a>.</p>
  </> },
  { h: "Interview", body: <Interview ask="A query got slow as the table grew. What do you do?" answer={<>&quot;I run explain analyze with buffers and look for a sequential scan that reads many rows and returns few. If the filter is selective, I create an index on the filter columns, equality columns first, then the sort column. In production I create it concurrently, so writes aren&apos;t blocked. Then I compare the number of pages before and after.&quot;</>}
    more={[
      ["The index exists, but the planner ignores it. Why?", "The condition matches too many rows, a function or cast is applied to the column, the query doesn't filter on the first column of the index, or the statistics are old. I check the estimated against the actual rows in the plan."],
      ["What is a covering index?", "An index that contains all columns the query needs, so the database can answer from the index alone. In Postgres I add them with include. It works best on tables that are vacuumed regularly."],
      ["How do you find indexes that can be removed?", "pg_stat_user_indexes counts the scans per index. I look at a long period and at all replicas, and I keep those that enforce constraints."],
      ["When does an index not help at all?", "For queries that read most of the table, such as totals over all orders. There I use pre-aggregated tables, a replica, or a column store."]]}
    keep="Without an index, cost grows with the table. With one, it grows with the result. Every write pays for it." /> },
]} />;

const Review = () => <Story id="p-review" screens={[
  { h: "Review this schema", need: ["lines"], next: "What is missing?", body: <>
    <p>You join a company that rents out equipment, and you review its schema. Six lines contain a problem from the previous parts. Find them, and say why before you press.</p>
    <Hunt k="lines" name="The schema" rows={["create table customers (", "  id int primary key,", "  name text not null,", "  email text,", "  rented_bikes text,          -- 'B12, B7'", ");", "create table bikes (", "  id int primary key,", "  name text not null,", "  price_per_day float,", ");", "create table rentals (", "  id int primary key,", "  customer_id int,", "  bike_id int not null references bikes,", "  customer_phone text,", "  starts_on text,", "  ends_on date not null", ");"].map((l) => [l])}
      bad={{ "3.0": "The login uses the email, but it can be null and it isn't unique.", "4.0": "A list in one column (violates 1NF). It duplicates what rentals already knows.", "9.0": "Money as a floating point number: 0.1 + 0.2 isn't exactly 0.3. It can also be null.", "13.0": "No foreign key and nullable. Orphans are possible.", "15.0": "An attribute of the customer, copied into each rental (violates 3NF). An update anomaly.", "16.0": "A date as text. No validation, and sorting and comparing are wrong." }}
      fine="This line is fine." />
  </> },
  { h: "What is missing?", need: ["missing"], next: "Prioritise", body: <>
    <p>Reviews often check what is written and overlook what isn&apos;t. Which omission will cost money?</p>
    <Guess k="missing" right={0} o={[
      ["The price per rental", <p key="1">Yes. The price exists only in <code>bikes</code>, so a price change alters all past rentals. A rental needs a snapshot of its price.</p>],
      ["The colour of the bikes", <p key="2">Nobody asked for it. Don&apos;t add columns for hypothetical requirements.</p>],
      ["Indexes on the ids", <p key="3">Primary keys already have one. An index on <code>rentals.customer_id</code> is missing, but that costs speed and not money.</p>]]} />
  </> },
  { h: "Prioritise", need: ["first"], next: "Fix it", body: <>
    <p>The system is in use and you can&apos;t change everything at once. What do you fix first?</p>
    <Guess k="first" o={[
      ["The missing foreign key", <p key="1">That&apos;s my choice too. It loses information every day: once a customer row is gone, nobody can reconstruct whose rental it was.</p>],
      ["The float price", <p key="2">Important, but it can be converted later without a loss as long as the amounts are simple. I&apos;d first stop what destroys data.</p>],
      ["The list of bikes", <p key="3">It&apos;s redundant, so it can wait. I&apos;d first stop what destroys data.</p>]]} />
    <p>A useful order for any review: <b>data loss</b>, then <b>wrong money</b>, then <b>security and privacy</b>, then <b>performance</b>, then style. In an interview, the reasoning matters more than the ranking.</p>
  </> },
  { h: "Fix it", next: "Interview", body: <SqlLab id="db-repair"><p>Write the corrected schema. The tests insert valid and invalid data and check what your tables accept.</p></SqlLab> },
  { h: "Interview", body: <Interview ask="Here is a schema you don't know. How do you review it?" answer={<>&quot;I start with the questions the application asks and the facts it must never lose. Then I go through each table: is every fact stored once, is every link a foreign key, can a column hold an invalid value? After that I look for what is missing, such as price snapshots, timestamps and unique constraints. I report problems in the order data loss, money, privacy, performance.&quot;</>}
    more={[
      ["How do you change the text dates to real dates in production?", "Expand and contract. I add a new date column, write both, convert the old rows in batches and log those that can't be parsed, switch the reads, and drop the old column later."],
      ["What do you do with rows that violate the new constraint?", "I find them first with a query and decide with the business: correct, archive or delete. Then I add the constraint as not valid, so new rows are checked at once, and validate it when the old ones are clean."],
      ["Which columns do you expect in almost every table?", "A primary key, created_at, often updated_at, and in a multi-tenant product the tenant id."]]}
    keep="Go line by line and ask which invalid value a column would accept. Then ask what isn't there." /> },
]} />;

const FromBrief = () => <Story id="p-brief" screens={[
  { h: "Requirements", need: ["things"], next: "Relationships", body: <>
    <p>In a design interview and at work, you get text and not tables. Here is a brief from a veterinary clinic:</p>
    <div className="story"><p>&quot;Owners bring their animals. An owner can have several animals, and some animals have two owners. For each visit we record what was done, for example a vaccination and a dental check. We have a price list, and it changes every January. We need correct invoices, also for past years.&quot;</p></div>
    <p>First separate <b>entities</b> (things with an identity) from <b>attributes</b> (values that describe them):</p>
    <Buckets k="things" groups={["Entity: a table", "Attribute: a column"]} items={[
      { t: <>Owner</>, a: 0, why: "It has an identity and is referenced by others." },
      { t: <>Phone number</>, a: 1, why: "It describes the owner. If an owner can have several, it becomes a table." },
      { t: <>Animal</>, a: 0, why: "It has its own history." },
      { t: <>Visit</>, a: 0, why: "Events are easy to overlook. If something happens at a time and other data hangs on it, it's an entity." },
      { t: <>Date of the visit</>, a: 1, why: "One value per visit." },
      { t: <>Treatment, such as &quot;vaccination&quot;</>, a: 0, why: "An entry of the price list, used by many visits." }]} />
  </> },
  { h: "Relationships", need: ["both"], next: "Derive the tables", body: <>
    <Both k="both" pairs={[
      { a: "an owner", b: "an animal", ab: "Can one owner have many animals?", ba: "Can one animal have many owners?", want: [true, true], why: "The brief says so in one half-sentence. If you miss it, you put owner_id into animals and have to migrate later." },
      { a: "an animal", b: "a visit", ab: "Can one animal have many visits?", ba: "Can one visit cover many animals?", want: [true, false], why: "The brief doesn't answer this. State your assumption and ask: \"I assume one animal per visit. Is that right?\"" },
      { a: "a visit", b: "a treatment", ab: "Can one visit include many treatments?", ba: "Can one treatment occur in many visits?", want: [true, true], why: "Many-to-many, with attributes on the link." }]} />
  </> },
  { h: "Tables", need: ["six"], next: "Stress the design", body: <>
    <p>Four entities, and two of the three relationships are many-to-many. How many tables do you need?</p>
    <Guess k="six" right={1} inOrder o={[
      ["4", <p key="1">Those are the entities. The two many-to-many relationships are missing.</p>],
      ["6", <><p key="2">Correct: four entities and two join tables. The visit has a foreign key to its animal.</p><Drawing label="visits, one to many, visit_treatments, many to one, treatments" parts={[["visits", "id", "animal_id", "visited_on"], { a: "one", b: "many" }, ["visit_treatments", "visit_id", "treatment_id", "price_cents"], { a: "many", b: "one" }, ["treatments", "id", "name", "price_cents"]]} /></>],
      ["7", <p key="3">Animal to visit is one-to-many, so a foreign key in visits is enough.</p>]]} />
  </> },
  { h: "Stress the design with scenarios", need: ["jan", "old"], next: "Implement it", body: <>
    <p>Before you write SQL, test the design with changes that will happen. <b>Scenario 1:</b> the price list changes in January, and somebody prints an invoice from November.</p>
    <Guess k="jan" right={2} o={[
      ["It works, the price is stored once", <p key="1">New visits are fine. The invoice from November shows the new price.</p>],
      ["Add a new price list per year", <p key="2">Versioned prices are a valid design if you need the history of the list itself. For correct invoices there is something simpler.</p>],
      ["Store the price in visit_treatments", <p key="3">Yes, a snapshot. It&apos;s the price that was charged.</p>]]} />
    <p><b>Scenario 2:</b> an animal dies and an employee deletes it. It has eleven visits.</p>
    <Guess k="old" right={0} o={[
      ["Reject the delete", <p key="1">Yes. Visits and invoices are records that must be kept. Add a status or a date of death to the animal.</p>],
      ["Cascade to the visits", <p key="2">Then eleven invoices lose their content.</p>]]} />
    <p>More scenarios worth trying on every design: two users do it at the same time, the data grows by a factor of 1,000, and a new regulation asks who changed what.</p>
  </> },
  { h: "Implement it", next: "Interview", body: <SqlLab id="db-vet"><p>Write the six tables. The first one is given. Run the tests early and fix one failure after the other.</p></SqlLab> },
  { h: "Interview", body: <Interview ask="Walk me through how you design a schema." answer={<>&quot;I collect the most frequent queries and the facts that must never be wrong. From the requirements I take the entities, including events such as visits or orders. For each pair I ask for the cardinality in both directions, which gives me foreign keys and join tables. Then I add constraints, test the design with scenarios such as price changes, deletes and concurrency, and finally create indexes for the main queries.&quot;</>}
    more={[
      ["Integer or UUID as primary key?", "A bigint is small, fast and ordered. A UUID can be generated by any client and doesn't reveal how many orders I have. If I need UUIDs, I use version 7, which starts with a timestamp, so that new rows stay close together in the index."],
      ["How would you store who changed what?", "An append-only audit table with the user, the time, the entity and the old and new values, written in the same transaction as the change."],
      ["Requirements are unclear. What do you do?", "I write down assumptions and ask about those that are expensive to change: cardinality, tenancy and what must be kept. Columns are easy to add later. Turning one-to-many into many-to-many is a migration."],
      ["How does the design change for 100 clinics in one product?", "Every table gets a clinic_id, it becomes part of the unique constraints and the first column of most indexes, and row-level security makes sure that no query forgets it."]]}
    keep="Entities, cardinality, constraints, scenarios, indexes. In this order." /> },
]} />;

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const tables: Part[] = [
  part("db-gym", "Relationships", "Relationships: one-to-many and many-to-many", "How to decide where a link between two entities is stored, and why the wrong choice forces a migration later.", <Relationships />),
  part("db-leave", "Foreign keys, deletes", "Foreign keys and deletes", "What happens to related rows when a record is deleted: orphans, constraints, cascades and soft deletes.", <Deletes />),
  part("db-twice", "Normalization", "Normalization, snapshots and denormalization", "When storing a value twice is a bug, when it's required, and when it's a deliberate trade-off.", <Normal />),
  part("db-totals", "Join fan-out", "Join fan-out: why reports show too much", "A common bug in analytics: the query runs, the numbers look plausible, and they are wrong.", <FanOut />),
  part("db-strict", "Constraints", "Constraints and schema anti-patterns", "Which rules belong in the database, and two designs that make rules impossible.", <Constraints />),
  part("db-years", "Missing indexes", "Missing indexes: slow as the data grows", "How the cost of a query depends on the table size, what an index changes, and what it costs.", <Indexes />),
  part("db-review", "Schema review", "Schema review", "Find the design problems in an existing schema, prioritise them, and fix them.", <Review />),
  part("db-vet", "From requirements", "From requirements to a schema", "The complete process, from a written brief to tested tables, as in a design interview.", <FromBrief />),
];
