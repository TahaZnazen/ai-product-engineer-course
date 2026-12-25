import type { Probe, Row } from "../../lib/pg/engine.ts";

export type SqlLab = { title: string; start: string; solution: string; hints: string[]; setup?: string; tests: { name: string; run: (t: Probe) => Promise<void> }[] };

const fail = (message: string): never => { throw new Error(message); };
const line = (r: Row | undefined) => (r ? JSON.stringify(Object.values(r)) : "nothing");
/** The last answer of the learner must be the same rows, in the same order. Names of columns do not matter. */
async function matches(t: Probe, query: string) {
  const want = await t.sql(query), got = t.answer?.rows ?? [];
  const widths = [Object.keys(got[0] ?? {}).length, Object.keys(want[0] ?? {}).length];
  if (got.length && widths[0] !== widths[1]) fail(`Your answer has ${widths[0]} columns. The task asks for ${widths[1]}.`);
  const i = want.findIndex((r, n) => line(r) !== line(got[n]));
  if (i >= 0) fail(`Row ${i + 1} is ${line(got[i])}. Expected ${line(want[i])}.`);
  if (got.length !== want.length) fail(`You return ${got.length} rows. Expected ${want.length}.`);
}
async function refuses(t: Probe, statement: string, why: string) {
  try { await t.sql(statement); } catch { return; }
  fail(why);
}
const accepts = async (t: Probe, statement: string, why: string) => { try { await t.sql(statement); } catch (e) { fail(`${why} The database says: ${(e as Error).message}`); } };
async function reads(t: Probe, query: string, limit: number) {
  const { pages, text } = await t.plan(query);
  if (pages > limit) fail(`The query reads ${pages} pages. The goal is ${limit} or fewer. It uses: ${text.split("\n").find((l) => /Scan/.test(l))?.replace(/\(.*/, "").replace("->", "").trim()}.`);
}
const OLD = "('customers_pkey','customers_email_key','products_pkey','order_items_pkey','orders_pkey')";
const newIndexes = (t: Probe, before = "''") => t.sql(`select indexname, pg_relation_size(indexname::regclass)::int / 8192 as pages from pg_indexes where schemaname = 'public' and indexname not in ${OLD} and indexname not in (${before})`);
const mine = (t: Probe) => t.answer?.sql ?? fail("Your script is empty.");

export const sqlLabs: Record<string, SqlLab> = {
  "db-find": {
    title: "orders without the spring coupon",
    start: `-- id and coupon of all orders from 26 November 2026 (UTC) or later
-- that did NOT use the coupon SPRING. Newest first.
-- Orders without any coupon belong to the answer.
select id, coupon
from orders
where created_at >= '2026-11-26'
  and coupon <> 'SPRING'
order by created_at desc;
`,
    solution: `select id, coupon
from orders
where created_at >= '2026-11-26'
  and coupon is distinct from 'SPRING'
order by created_at desc;`,
    hints: ["Run it first. Do you see any order without a coupon? There should be many.", "NULL <> 'SPRING' is not true. It is unknown, and WHERE keeps only what is true.", "Either add: or coupon is null, in brackets. Or use: coupon is distinct from 'SPRING'."],
    tests: [
      { name: "orders without a coupon are there", run: async (t) => { if (!t.answer?.rows.some((r) => r.coupon === null)) fail("No order without a coupon came back."); } },
      { name: "no order with SPRING", run: async (t) => { if (t.answer?.rows.some((r) => r.coupon === "SPRING")) fail("There is still an order with SPRING."); } },
      { name: "exactly the right orders, newest first", run: (t) => matches(t, "select id, coupon from orders where created_at >= '2026-11-26' and coupon is distinct from 'SPRING' order by created_at desc") },
    ],
  },
  "db-never": {
    title: "customers who never ordered",
    start: `-- id and name of all customers without a single order, by id
select c.id, c.name
from customers c
join orders o on o.customer_id = c.id
order by c.id;
`,
    solution: `select c.id, c.name
from customers c
left join orders o on o.customer_id = c.id
where o.id is null
order by c.id;`,
    hints: ["JOIN keeps only pairs. A customer without an order has no pair, so this customer disappears.", "LEFT JOIN keeps every customer. If there is no order, the columns of the order are NULL.", "Keep only those rows: where o.id is null. Another good way: where not exists (select from orders o where o.customer_id = c.id)."],
    tests: [
      { name: "nobody in the list has an order", run: async (t) => { const ids = (t.answer?.rows ?? []).map((r) => Number(r.id)).slice(0, 2000); const n = Number((await t.sql(`select count(distinct customer_id) n from orders where customer_id in (${ids.join(",") || 0})`))[0]!.n); if (n) fail(`${n} of your customers have orders.`); } },
      { name: "the complete list, by id", run: (t) => matches(t, "select id, name from customers c where not exists (select from orders o where o.customer_id = c.id) order by id") },
    ],
  },
  "db-revenue": {
    title: "revenue for each country",
    start: `-- For each country: country, number of paid orders, revenue in cents.
-- Only orders from 2026 (UTC) with the status 'paid'.
-- Only countries with more than 5,000 such orders. Highest revenue first.
select c.country, count(*), sum(o.total_cents)
from orders o
join customers c on c.id = o.customer_id
group by c.country;
`,
    solution: `select c.country, count(*), sum(o.total_cents)
from orders o
join customers c on c.id = o.customer_id
where o.status = 'paid'
  and o.created_at >= '2026-01-01'
group by c.country
having count(*) > 5000
order by sum(o.total_cents) desc;`,
    hints: ["WHERE decides which orders count. It runs before the groups are made.", "HAVING decides which groups stay. It runs after, so it can use count(*).", "The order of the lines: where, group by, having, order by."],
    tests: [
      { name: "only countries with more than 5,000 paid orders", run: async (t) => { const n = Number((await t.sql("select count(*) n from (select from orders o join customers c on c.id = o.customer_id where status = 'paid' and o.created_at >= '2026-01-01' group by country having count(*) > 5000) x"))[0]!.n); if (t.answer?.rows.length !== n) fail(`You return ${t.answer?.rows.length} countries. Expected ${n}.`); } },
      { name: "the right numbers, highest revenue first", run: (t) => matches(t, "select country, count(*), sum(total_cents) from orders o join customers c on c.id = o.customer_id where status = 'paid' and o.created_at >= '2026-01-01' group by country having count(*) > 5000 order by 3 desc") },
    ],
  },
  "db-upsert": {
    title: "a delivery arrives",
    setup: "create table stock (product_id int primary key, amount int not null); insert into stock values (1, 10);",
    start: `-- 5 pieces of product 1 and 5 pieces of product 2 arrive.
-- Product 1 is already in the table stock (amount 10), product 2 is not.
-- Write ONE statement that adds to the amount, or creates the row.
insert into stock (product_id, amount)
values (1, 5), (2, 5);
`,
    solution: `insert into stock (product_id, amount)
values (1, 5), (2, 5)
on conflict (product_id)
do update set amount = stock.amount + excluded.amount;`,
    hints: ["Run it. The error is useful: the primary key does not allow a second row for product 1.", "INSERT can say what to do in this case: on conflict (product_id) do update set ...", "Inside it, stock.amount is the old value, and excluded.amount is the value you wanted to insert."],
    tests: [
      { name: "product 1 has 15, product 2 has 5", run: async (t) => { const r = await t.sql("select product_id, amount from stock order by 1"); if (r.map(line).join() !== "[1,15],[2,5]") fail(`The table contains ${r.map(line).join(", ")}.`); } },
      { name: "the same delivery a second time adds again", run: async (t) => { await accepts(t, t.source.replace(/;\s*$/, ""), "The second run failed."); const r = await t.sql("select amount from stock order by product_id"); if (r.map((x) => x.amount).join() !== "20,10") fail(`After the second delivery: ${r.map((x) => x.amount).join(" and ")}. Expected 20 and 10.`); } },
    ],
  },
  "db-rules": {
    title: "a table that refuses nonsense",
    start: `-- Bookings for meeting rooms. Add the rules:
-- 1. every column is required
-- 2. a booking ends after it starts
-- 3. one room cannot have two bookings with the same start
-- 4. the room must exist in the table rooms
create table rooms (id int primary key, name text not null);

create table bookings (
  id int generated always as identity primary key,
  room_id int,
  guest text,
  starts_at timestamptz,
  ends_at timestamptz
);
`,
    solution: `create table rooms (id int primary key, name text not null);

create table bookings (
  id int generated always as identity primary key,
  room_id int not null references rooms,
  guest text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  check (ends_at > starts_at),
  unique (room_id, starts_at)
);`,
    hints: ["Rules for one column stand behind it: not null, references rooms.", "Rules for several columns stand on their own line at the end: check (...), unique (..., ...)."],
    tests: [
      { name: "a correct booking is accepted", run: async (t) => { await accepts(t, "insert into rooms values (1, 'Sidi Bou'), (2, 'Carthage')", "The rooms could not be saved."); await accepts(t, "insert into bookings (room_id, guest, starts_at, ends_at) values (1, 'Lina', '2026-12-01 09:00Z', '2026-12-01 10:00Z')", "A correct booking was refused."); } },
      { name: "a booking without a guest is refused", run: (t) => refuses(t, "insert into bookings (room_id, starts_at, ends_at) values (1, '2026-12-02 09:00Z', '2026-12-02 10:00Z')", "A booking without a guest was accepted.") },
      { name: "a booking that ends before it starts is refused", run: (t) => refuses(t, "insert into bookings (room_id, guest, starts_at, ends_at) values (1, 'Omar', '2026-12-03 09:00Z', '2026-12-03 08:00Z')", "It ends before it starts, and was accepted.") },
      { name: "the same room at the same time is refused", run: (t) => refuses(t, "insert into bookings (room_id, guest, starts_at, ends_at) values (1, 'Omar', '2026-12-01 09:00Z', '2026-12-01 11:00Z')", "Room 1 was booked twice for the same start.") },
      { name: "another room at the same time is fine", run: (t) => accepts(t, "insert into bookings (room_id, guest, starts_at, ends_at) values (2, 'Omar', '2026-12-01 09:00Z', '2026-12-01 11:00Z')", "A free room was refused.") },
      { name: "a room that does not exist is refused", run: (t) => refuses(t, "insert into bookings (room_id, guest, starts_at, ends_at) values (99, 'Sara', '2026-12-04 09:00Z', '2026-12-04 10:00Z')", "Room 99 does not exist, and the booking was accepted.") },
    ],
  },
  "db-index": {
    title: "your first index",
    start: `-- This query reads 841 pages, the complete table:
--   select * from orders where customer_id = 42
-- Create ONE index, so that it reads 30 pages or fewer.
`,
    solution: `create index orders_customer_id on orders (customer_id);`,
    hints: ["An index helps to find rows. By which column does the query look for them?", "create index name on table (column);"],
    tests: [
      { name: "exactly one new index", run: async (t) => { const n = (await newIndexes(t)).length; if (n !== 1) fail(`There are ${n} new indexes.`); } },
      { name: "the query reads 30 pages or fewer", run: (t) => reads(t, "select * from orders where customer_id = 42", 30) },
      { name: "it works for another customer, too", run: (t) => reads(t, "select * from orders where customer_id = 1234", 60) },
    ],
  },
  "db-rewrite": {
    title: "the index is there, but nobody uses it",
    setup: "create index orders_created_at on orders (created_at);",
    start: `-- There is already an index on created_at. This query still reads the complete table.
-- Write it differently: the same orders, 20 pages or fewer. Do not create an index.
select id, total_cents
from orders
where created_at::date = '2026-03-01'
order by id;
`,
    solution: `select id, total_cents
from orders
where created_at >= '2026-03-01'
  and created_at < '2026-03-02'
order by id;`,
    hints: ["The index contains created_at. It does not contain created_at::date. For each row, the database would have to calculate first.", "Leave the column alone, and move the calculation to the other side. A day is a range.", "From the start of the day, included, to the start of the next day, not included."],
    tests: [
      { name: "the same orders as before", run: (t) => matches(t, "select id, total_cents from orders where created_at::date = '2026-03-01' order by id") },
      { name: "20 pages or fewer", run: (t) => reads(t, mine(t), 20) },
      { name: "no new index", run: async (t) => { if ((await newIndexes(t, "'orders_created_at'")).length) fail("You created an index. This time, change only the query."); } },
    ],
  },
  "db-pair": {
    title: "the five newest orders of one customer",
    start: `-- The page "My orders" runs this query all day:
--   select * from orders where customer_id = 42 order by created_at desc limit 5
-- Create ONE index, so that it reads 10 pages or fewer and does not have to sort.
create index orders_customer on orders (customer_id);
`,
    solution: `create index orders_customer_created on orders (customer_id, created_at);`,
    hints: ["With an index on customer_id, the database finds all 19 orders of this customer, reads them all and sorts them.", "An index can have two columns. Inside the first, it is sorted by the second, like a phone book: last name, then first name.", "The column with = comes first. The column for the order comes second."],
    tests: [
      { name: "exactly one new index", run: async (t) => { const n = (await newIndexes(t)).length; if (n !== 1) fail(`There are ${n} new indexes.`); } },
      { name: "10 pages or fewer", run: (t) => reads(t, "select * from orders where customer_id = 42 order by created_at desc limit 5", 10) },
      { name: "no sort in the plan", run: async (t) => { if (/Sort/.test((await t.plan("select * from orders where customer_id = 42 order by created_at desc limit 5")).text)) fail("The plan still contains a sort."); } },
    ],
  },
  "db-once": {
    title: "one query in place of twenty-one",
    setup: "create index orders_customer_id on orders (customer_id);",
    start: `-- The code loads 20 customers, and then runs this for each of them:
--   select count(*) from orders where customer_id = ...
-- Get the same with ONE query: id, name and number of orders
-- for the customers 4891 to 4910, by id. Some of them have 0 orders.
select id, name
from customers
where id between 4891 and 4910
order by id;
`,
    solution: `select c.id, c.name, count(o.id)
from customers c
left join orders o on o.customer_id = c.id
where c.id between 4891 and 4910
group by c.id, c.name
order by c.id;`,
    hints: ["Join the orders and group by the customer.", "Which join keeps customers without orders?", "count(*) counts rows. A customer without orders still has one row after a LEFT JOIN. count(o.id) counts only real orders."],
    tests: [
      { name: "all 20 customers are there", run: async (t) => { const n = t.answer?.rows.length; if (n !== 20) fail(`You return ${n} rows.`); } },
      { name: "customers without orders show 0, not 1", run: async (t) => { const last = t.answer?.rows.at(-1); if (Number(Object.values(last ?? {})[2]) !== 0) fail(`Customer 4910 shows ${Object.values(last ?? {})[2]}. This customer has no orders.`); } },
      { name: "all numbers are right", run: (t) => matches(t, "select id, name, (select count(*) from orders o where o.customer_id = c.id) from customers c where id between 4891 and 4910 order by id") },
      { name: "it does not read the complete table", run: (t) => reads(t, mine(t), 600) },
    ],
  },
  "db-last": {
    title: "sell the last lamp only once",
    setup: "create table stock (product_id int primary key, amount int not null); insert into stock values (1, 1), (2, 7);",
    start: `-- Two customers may press "Buy" at the same moment. One lamp is left (product 1).
-- Write ONE statement that takes one piece, but only if there is one,
-- and returns the amount that is left. No row back means: sold out.
update stock
set amount = 0
where product_id = 1;
`,
    solution: `update stock
set amount = amount - 1
where product_id = 1
  and amount > 0
returning amount;`,
    hints: ["Do not write a number that you read before. Let the database calculate with the value of this moment: amount = amount - 1.", "The condition belongs in the same statement: and amount > 0.", "RETURNING gives back the row after the change."],
    tests: [
      { name: "the first buyer gets it, 0 are left", run: async (t) => { if (line(t.answer?.rows[0]) !== "[0]") fail(`The statement returned ${line(t.answer?.rows[0])}. Expected [0].`); } },
      { name: "the second buyer gets no row", run: async (t) => { const r = await t.sql(mine(t)); if (r.length) fail(`The second run returned ${line(r[0])}. The lamp was already sold.`); } },
      { name: "the amount never goes below 0", run: async (t) => { const n = (await t.sql("select amount from stock where product_id = 1"))[0]?.amount; if (n !== 0) fail(`The amount is ${n}.`); } },
      { name: "it counts down, also when there are more", run: async (t) => { await t.sql("update stock set amount = 5 where product_id = 1"); const r = await t.sql(mine(t)); if (line(r[0]) !== "[4]") fail(`With 5 in stock, it returned ${line(r[0])}. Expected [4].`); } },
      { name: "other products do not change", run: async (t) => { const n = (await t.sql("select amount from stock where product_id = 2"))[0]?.amount; if (n !== 7) fail(`Product 2 has ${n}. It had 7.`); } },
    ],
  },
  "db-small": {
    title: "a small index for a small question",
    start: `-- The team watches the 20 oldest open orders all day:
--   select * from orders where status = 'open' order by created_at limit 20
-- Only 2 of 100 orders are open. Create ONE index:
-- the query reads 25 pages or fewer, and the index itself has 20 pages or fewer.
create index orders_status_created on orders (status, created_at);
`,
    solution: `create index orders_open on orders (created_at) where status = 'open';`,
    hints: ["Your index contains all 100,000 orders. 98,000 of them are never asked for here.", "An index can have its own WHERE. Then it contains only these rows.", "All rows in it are open, so status is not needed as a column. Sort it by the column in ORDER BY."],
    tests: [
      { name: "the query reads 25 pages or fewer", run: (t) => reads(t, "select * from orders where status = 'open' order by created_at limit 20", 25) },
      { name: "one new index with 20 pages or fewer", run: async (t) => { const n = await newIndexes(t); if (n.length !== 1) fail(`There are ${n.length} new indexes.`); if (Number(n[0]!.pages) > 20) fail(`The index has ${n[0]!.pages} pages.`); } },
    ],
  },
  "db-next": {
    title: "page 2,000 as fast as page 1",
    setup: "create index orders_created_id on orders (created_at, id);",
    start: `-- A list shows 20 orders per page, newest first.
-- The last order on the page before was: created_at 2026-06-01 00:00Z, id 74304.
-- Get the next 20. Do not use OFFSET. Read 15 pages or fewer.
select id, created_at, total_cents
from orders
order by created_at desc, id desc
limit 20 offset 25696;
`,
    solution: `select id, created_at, total_cents
from orders
where (created_at, id) < ('2026-06-01 00:00Z', 74304)
order by created_at desc, id desc
limit 20;`,
    hints: ["OFFSET 25696 means: read 25,696 orders and throw them away.", "You know the last order that was shown. Continue after it, with a condition in WHERE.", "Compare both columns together: where (created_at, id) < ('...', ...). The id decides if two orders have the same time."],
    tests: [
      { name: "the right 20 orders", run: (t) => matches(t, "select id, created_at, total_cents from orders where (created_at, id) < ('2026-06-01 00:00Z', 74304) order by created_at desc, id desc limit 20") },
      { name: "15 pages or fewer", run: (t) => reads(t, mine(t), 15) },
    ],
  },
  "db-repair": {
    title: "the corrected rental schema",
    setup: "drop table order_items, orders, products, customers",
    start: `-- Correct these three tables. Keep the names.
--  customers: email is required and unique
--  bikes:     the price is a whole number in price_cents, required and not negative
--  rentals:   both references need a foreign key
--             starts_on is a date, and ends_on is not before it
--             price_cents is a snapshot of the agreed price, required
--  Remove rented_bikes and customer_phone. Give customers a phone, which may be empty.

create table customers (
  id int primary key,
  name text not null,
  email text,
  rented_bikes text
);

create table bikes (
  id int primary key,
  name text not null,
  price_per_day float
);

create table rentals (
  id int primary key,
  customer_id int,
  bike_id int not null references bikes,
  customer_phone text,
  starts_on text,
  ends_on date not null
);
`,
    solution: `create table customers (
  id int primary key,
  name text not null,
  email text not null unique,
  phone text
);

create table bikes (
  id int primary key,
  name text not null,
  price_cents int not null check (price_cents >= 0)
);

create table rentals (
  id int primary key,
  customer_id int not null references customers,
  bike_id int not null references bikes,
  starts_on date not null,
  ends_on date not null,
  price_cents int not null check (price_cents >= 0),
  check (ends_on >= starts_on)
);`,
    hints: ["Start with customers: email text not null unique, and phone text. Delete the line with rented_bikes.", "A link needs two things: not null, and references customers.", "A rule about two columns gets its own line at the end of the table: check (ends_on >= starts_on)."],
    tests: [
      { name: "accepts a valid rental", run: async (t) => { await accepts(t, "insert into customers (id, name, email, phone) values (1, 'Lina', 'lina@example.com', '555-01'), (2, 'Omar', 'omar@example.com', null)", "Two normal customers were refused."); await accepts(t, "insert into bikes (id, name, price_cents) values (7, 'Red one', 1500)", "A normal bike was refused."); await accepts(t, "insert into rentals (id, customer_id, bike_id, starts_on, ends_on, price_cents) values (1, 1, 7, '2026-07-01', '2026-07-03', 3000)", "A normal rental was refused."); } },
      { name: "email is unique and required", run: async (t) => { await refuses(t, "insert into customers (id, name, email) values (3, 'Lina again', 'lina@example.com')", "Two customers now have the same email."); await refuses(t, "insert into customers (id, name) values (4, 'No email')", "A customer without an email was accepted."); } },
      { name: "a bike needs a price that isn't negative", run: async (t) => { await refuses(t, "insert into bikes (id, name) values (8, 'No price')", "A bike without a price was accepted."); await refuses(t, "insert into bikes (id, name, price_cents) values (9, 'Minus', -5)", "A bike for -5 cents was accepted."); } },
      { name: "a rental references an existing customer", run: async (t) => { await refuses(t, "insert into rentals (id, customer_id, bike_id, starts_on, ends_on, price_cents) values (2, 99, 7, '2026-07-01', '2026-07-03', 3000)", "Customer 99 doesn't exist, and has a rental."); await refuses(t, "insert into rentals (id, bike_id, starts_on, ends_on, price_cents) values (3, 7, '2026-07-01', '2026-07-03', 3000)", "A rental without a customer was accepted."); } },
      { name: "the dates are valid and in the right order", run: async (t) => { await refuses(t, "insert into rentals (id, customer_id, bike_id, starts_on, ends_on, price_cents) values (4, 1, 7, 'next week', '2026-07-03', 3000)", "\"next week\" was accepted as a date."); await refuses(t, "insert into rentals (id, customer_id, bike_id, starts_on, ends_on, price_cents) values (5, 1, 7, '2026-07-05', '2026-07-03', 3000)", "The bike came back before it was rented."); } },
      { name: "a rental stores its own price", run: (t) => refuses(t, "insert into rentals (id, customer_id, bike_id, starts_on, ends_on) values (6, 1, 7, '2026-07-01', '2026-07-03')", "A rental without a price was accepted.") },
      { name: "rented_bikes and customer_phone are removed", run: async (t) => { const left = await t.sql("select table_name || '.' || column_name as c from information_schema.columns where table_schema = 'public' and column_name in ('rented_bikes', 'customer_phone')"); if (left.length) fail(`Still there: ${left.map((r) => r.c).join(", ")}.`); } },
    ],
  },
  "db-vet": {
    title: "the schema of the clinic",
    start: `-- Six tables. The tests use these names:
--  owners            id, name, phone
--  animals           id, name
--  animal_owners     animal_id, owner_id                  many-to-many
--  visits            id, animal_id, visited_on
--  treatments        id, name, price_cents                the current price list
--  visit_treatments  visit_id, treatment_id, price_cents  with the price at that time
--
-- Everything is required, except the phone.

create table owners (
  id int primary key,
  name text not null,
  phone text
);
`,
    solution: `create table owners (
  id int primary key,
  name text not null,
  phone text
);
create table animals (
  id int primary key,
  name text not null
);
create table animal_owners (
  animal_id int references animals,
  owner_id int references owners,
  primary key (animal_id, owner_id)
);
create table visits (
  id int primary key,
  animal_id int not null references animals,
  visited_on date not null
);
create table treatments (
  id int primary key,
  name text not null,
  price_cents int not null check (price_cents >= 0)
);
create table visit_treatments (
  visit_id int references visits,
  treatment_id int references treatments,
  price_cents int not null check (price_cents >= 0),
  primary key (visit_id, treatment_id)
);`,
    hints: ["Make the tables without links first: owners, animals, treatments. A table can only point at one that already exists.", "A link table is short: two columns with references, and primary key (animal_id, owner_id), so the same pair can't be there twice.", "visit_treatments is a link table with one more column, price_cents int not null."],
    tests: [
      { name: "an animal can have two owners", run: async (t) => { await accepts(t, "insert into owners (id, name) values (1, 'Anna'), (2, 'Ben')", "The owners were refused."); await accepts(t, "insert into animals (id, name) values (10, 'Rex'), (11, 'Mimi')", "The animals were refused."); await accepts(t, "insert into animal_owners (animal_id, owner_id) values (10, 1), (10, 2), (11, 1)", "Anna and Ben can't share Rex."); } },
      { name: "the same owner can't be linked twice", run: (t) => refuses(t, "insert into animal_owners (animal_id, owner_id) values (10, 1)", "Anna owns Rex twice now.") },
      { name: "a visit can include several treatments", run: async (t) => { await accepts(t, "insert into treatments (id, name, price_cents) values (100, 'Vaccination', 4500), (101, 'Claws', 1200)", "The price list was refused."); await accepts(t, "insert into visits (id, animal_id, visited_on) values (1000, 10, '2026-11-03')", "A normal visit was refused."); await accepts(t, "insert into visit_treatments (visit_id, treatment_id, price_cents) values (1000, 100, 4500), (1000, 101, 1200)", "Two treatments in one visit were refused."); } },
      { name: "a new price doesn't change an old invoice", run: async (t) => { await accepts(t, "update treatments set price_cents = 5000 where id = 100", "The price can't be changed."); const [r] = await t.sql("select sum(price_cents)::int as total from visit_treatments where visit_id = 1000"); if (r?.total !== 5700) fail(`The old bill was 5700 cents. Now it says ${r?.total}.`); } },
      { name: "a visit references an existing animal", run: async (t) => { await refuses(t, "insert into visits (id, animal_id, visited_on) values (1001, 99, '2026-11-04')", "Animal 99 doesn't exist, and had a visit."); await refuses(t, "insert into visits (id, visited_on) values (1002, '2026-11-04')", "A visit without an animal was accepted."); } },
      { name: "an animal with visits can't be deleted", run: async (t) => { await accepts(t, "delete from animal_owners where animal_id = 10", "The links to the owners can't be removed."); await refuses(t, "delete from animals where id = 10", "Rex is gone, and so is the record of his visit."); } },
      { name: "a treatment needs a price", run: (t) => refuses(t, "insert into treatments (id, name) values (102, 'Mystery')", "A treatment without a price was accepted.") },
    ],
  },
  "db-deeppay": {
    title: "repair payments that were counted twice",
    setup: `create table payments (
  id int primary key,
  order_id int not null references orders,
  provider_ref text,               -- the number of the payment provider. Cash has none
  amount_cents int not null check (amount_cents > 0)
);
insert into payments select i, i, 'pay_' || i, 1000 + i from generate_series(1, 300) i;
insert into payments values (301, 7, 'pay_301', 500), (302, 8, null, 700), (303, 8, null, 700);
insert into payments select 400 + i, i, 'pay_' || i, 1000 + i from generate_series(1, 300, 25) i;
insert into payments select 1000 + i, i, 'pay_' || i, 1000 + i from generate_series(1, 300, 100) i;`,
    start: `-- payments (id, order_id, provider_ref, amount_cents)
-- The webhook of the payment provider sometimes arrives two or three times,
-- and every time a row was added. Repair it in two steps:
-- 1. Remove the repeated rows. Of each provider_ref, the row with the lowest id stays.
--    An order may have several real payments, and cash payments have no provider_ref.
-- 2. Make sure that it can't happen again.
delete from payments
where order_id in (select order_id from payments group by order_id having count(*) > 1);
`,
    solution: `begin;
delete from payments p
using payments first
where first.provider_ref = p.provider_ref and first.id < p.id;
create unique index payments_provider_ref on payments (provider_ref);
commit;`,
    hints: ["What makes two rows the same payment? Not the order. The number of the provider.", "Join the table with itself: delete from payments p using payments first where first.provider_ref = p.provider_ref and first.id < p.id. NULL is never equal to NULL, so cash stays.", "A unique index on provider_ref refuses the next copy. In Postgres, many NULLs are still allowed in it."],
    tests: [
      { name: "every provider number is there once", run: async (t) => { const [r] = await t.sql("select count(*)::int as n from (select provider_ref from payments where provider_ref is not null group by 1 having count(*) > 1) x"); if (r?.n) fail(`${r.n} provider numbers are still there more than once.`); } },
      { name: "no real payment is lost", run: async (t) => { const [r] = await t.sql("select count(distinct provider_ref)::int as n from payments"); if (r?.n !== 301) fail(`There were 301 real payments through the provider. Now there are ${r?.n}.`); } },
      { name: "the first row of each payment stayed", run: async (t) => { const [r] = await t.sql("select count(*)::int as n from payments where id > 303"); if (r?.n) fail(`${r.n} of the later copies are still there.`); } },
      { name: "both cash payments are still there", run: async (t) => { const [r] = await t.sql("select count(*)::int as n from payments where provider_ref is null"); if (r?.n !== 2) fail(`There were 2 cash payments. Now there are ${r?.n}.`); } },
      { name: "the same provider number is refused from now on", run: (t) => refuses(t, "insert into payments values (900, 7, 'pay_7', 1007)", "The payment pay_7 could be saved a second time.") },
      { name: "a second real payment and more cash still work", run: async (t) => { await accepts(t, "insert into payments values (901, 7, 'pay_901', 100)", "Order 7 can't be paid in parts any more."); await accepts(t, "insert into payments values (902, 8, null, 100)", "A cash payment was refused."); } },
    ],
  },
};
