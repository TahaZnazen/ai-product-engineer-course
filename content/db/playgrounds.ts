/** The SQL that readers can run in the text. tests/sql.test.ts runs all of it, so the numbers in the text stay true: `pages` is what each EXPLAIN reads, `shows` is text in the answer. */
export type Try = { name: string; sql: string; keep?: boolean; fails?: string; pages?: number[]; shows?: string[] };
const X = "explain (analyze, buffers)\n";

export const playgrounds: Record<string, { setup?: string; examples: Try[] }> = {
  why: { examples: [
    { name: "Look around", sql: "select * from customers limit 5;\nselect * from orders limit 5;\nselect * from order_items limit 5;\nselect * from products limit 5;" },
    { name: "Ask a question", sql: "-- How many orders does each status have?\nselect status, count(*)\nfrom orders\ngroup by status;", shows: ["paid 92950", "open 1989"] },
    { name: "Try to break it", sql: "-- An order for a customer who does not exist\ninsert into orders (id, customer_id, status, total_cents, created_at)\nvalues (200000, 99999, 'open', 1500, now());", fails: "violates foreign key constraint" },
  ] },
  tables: { examples: [
    { name: "Same email twice", sql: "insert into customers\nvalues (9001, 'Another Omar', 'Omar.1@Example.com', 'TN', now());", fails: "duplicate key value violates unique constraint" },
    { name: "A status that does not exist", sql: "update orders set status = 'payed' where id = 1;", fails: "violates check constraint" },
    { name: "Money as a float", sql: "select 0.1::float8 + 0.2::float8 as float,\n       0.1::numeric + 0.2::numeric as numeric,\n       10 + 20 as cents;", shows: ["0.30000000000000004 0.3 30"] },
    { name: "Delete a customer with orders", sql: "delete from customers where id = 1;", fails: "still referenced from table" },
  ] },
  read: { examples: [
    { name: "Filter and sort", sql: "select id, total_cents, created_at\nfrom orders\nwhere status = 'open'\norder by total_cents desc\nlimit 5;" },
    { name: "The NULL trap", sql: "select count(*) as all_orders from orders;\nselect count(*) as spring from orders where coupon = 'SPRING';\nselect count(*) as not_spring from orders where coupon <> 'SPRING';", shows: ["100000", "9975", "4400"] },
    { name: "What is NULL?", sql: "select null = null as equal,\n       null is null as is_null,\n       1 + null as sum;" },
  ] },
  join: { examples: [
    { name: "Join two tables", sql: "select o.id, o.total_cents, c.name, c.country\nfrom orders o\njoin customers c on c.id = o.customer_id\norder by o.id\nlimit 5;" },
    { name: "Three tables, one order", sql: "select o.id, p.name, i.quantity, i.price_cents\nfrom orders o\njoin order_items i on i.order_id = o.id\njoin products p on p.id = i.product_id\nwhere o.id = 2;" },
    { name: "The doubled sum", sql: "-- The real total of order 2\nselect total_cents from orders where id = 2;\n\n-- The same column, after a join with its 3 items\nselect sum(o.total_cents)\nfrom orders o\njoin order_items i on i.order_id = o.id\nwhere o.id = 2;", shows: ["141256", "423768"] },
  ] },
  group: { examples: [
    { name: "Groups", sql: "select category, count(*) as products, min(price_cents), max(price_cents)\nfrom products\ngroup by category\norder by category;" },
    { name: "Orders per month", sql: "select date_trunc('month', created_at) as month, count(*) as orders, sum(total_cents) / 100 as euros\nfrom orders\nwhere status = 'paid'\ngroup by month\norder by month desc\nlimit 6;" },
    { name: "Top 1 in each group", sql: "-- The largest order of each country, with a window function\nselect country, id, total_cents\nfrom (\n  select c.country, o.id, o.total_cents,\n         row_number() over (partition by c.country order by o.total_cents desc, o.id) as place\n  from orders o join customers c on c.id = o.customer_id\n) ranked\nwhere place = 1;" },
  ] },
  write: { examples: [
    { name: "Change and see", sql: "update orders\nset status = 'cancelled'\nwhere id = 77\nreturning id, status;", shows: ["77 cancelled"] },
    { name: "A safety net", sql: "begin;\nupdate orders set status = 'cancelled'; -- the WHERE is missing\nselect status, count(*) from orders group by status;\nrollback;\nselect status, count(*) from orders group by status;", shows: ["cancelled 100000", "paid 92950"] },
  ] },
  pages: { examples: [
    { name: "How large is it?", sql: "select relname as name, relpages as pages, reltuples::int as rows, pg_size_pretty(pg_relation_size(oid)) as size\nfrom pg_class\nwhere relnamespace = 'public'::regnamespace\norder by relpages desc;", shows: ["orders 841 100000"] },
    { name: "One row, no index", sql: `${X}select * from orders where customer_id = 42;`, pages: [841] },
    { name: "All rows", sql: `${X}select sum(total_cents) from orders;`, pages: [841] },
    { name: "One row by id", sql: `${X}select * from orders where id = 4242;`, pages: [3] },
  ] },
  index: { examples: [
    { name: "Before and after", sql: `${X}select * from orders where customer_id = 42;\n\ncreate index orders_customer_id on orders (customer_id);\n\n${X}select * from orders where customer_id = 42;`, pages: [841, 21] },
    { name: "What it costs", sql: "create index orders_customer_id on orders (customer_id);\nselect relname as name, relpages as pages, pg_size_pretty(pg_relation_size(oid)) as size\nfrom pg_class where relname like 'orders%' order by 1;", shows: ["orders_customer_id 99"] },
  ] },
  unused: { setup: "create index orders_status on orders (status); analyze orders;", examples: [
    { name: "Too many rows", sql: `${X}select * from orders where status = 'paid';`, pages: [841], shows: ["Seq Scan"] },
    { name: "Few rows", sql: `${X}select * from orders where status = 'open';`, pages: [764], shows: ["Bitmap Index Scan"] },
    { name: "A function around the column", sql: `${X}select * from customers where lower(email) = 'lina.10@example.com';\n\ncreate index customers_email_lower on customers (lower(email));\n\n${X}select * from customers where lower(email) = 'lina.10@example.com';`, shows: ["Seq Scan", "customers_email_lower"] },
    { name: "Text in the middle", sql: `${X}select * from customers where email like '%.10@%';`, pages: [49] },
  ] },
  pair: { setup: "create index orders_customer_created on orders (customer_id, created_at);", examples: [
    { name: "Both columns", sql: `${X}select * from orders\nwhere customer_id = 42 and created_at >= '2026-06-01';`, shows: ["orders_customer_created"] },
    { name: "Only the first", sql: `${X}select * from orders where customer_id = 42;`, shows: ["orders_customer_created"] },
    { name: "Only the second", sql: `${X}select * from orders\nwhere created_at >= '2026-03-01' and created_at < '2026-03-02';`, pages: [841], shows: ["Seq Scan"] },
    { name: "Answer from the index alone", sql: `${X}select customer_id, created_at from orders where customer_id = 42;`, pages: [4], shows: ["Index Only Scan"] },
  ] },
  plan: { examples: [
    { name: "A plan with four steps", sql: `${X}select c.country, count(*)\nfrom orders o\njoin customers c on c.id = o.customer_id\nwhere o.status = 'open'\ngroup by c.country;`, shows: ["Hash Join"] },
    { name: "Sort in memory or on disk", sql: `set work_mem = '256kB';\n${X}select * from orders order by total_cents;\n\nset work_mem = '64MB';\n${X}select * from orders order by total_cents;`, shows: ["external merge  Disk", "quicksort  Memory"] },
    { name: "Only the top 10", sql: `${X}select * from orders order by total_cents desc limit 10;`, shows: ["top-N heapsort"] },
  ] },
  loops: { setup: "create index orders_customer_id on orders (customer_id);", examples: [
    { name: "Few rows: nested loop", sql: `${X}select o.id, c.name\nfrom orders o join customers c on c.id = o.customer_id\nwhere o.id = 77;`, pages: [6], shows: ["Nested Loop"] },
    { name: "Many rows: hash join", sql: `${X}select o.id, sum(i.quantity)\nfrom orders o join order_items i on i.order_id = o.id\ngroup by o.id;`, pages: [1923], shows: ["Hash Join"] },
    { name: "A query inside a query", sql: `${X}select c.id, (select max(o.created_at) from orders o where o.customer_id = c.id)\nfrom customers c;\n\n${X}select c.id, max(o.created_at)\nfrom customers c left join orders o on o.customer_id = c.id\ngroup by c.id;`, pages: [108918, 890] },
  ] },
  tx: { setup: "create table accounts (name text primary key, cents int not null check (cents >= 0)); insert into accounts values ('Lina', 5000), ('Omar', 1000);", examples: [
    { name: "All of it", sql: "begin;\nupdate accounts set cents = cents - 2000 where name = 'Lina';\nupdate accounts set cents = cents + 2000 where name = 'Omar';\ncommit;\nselect * from accounts order by name;", shows: ["Lina 3000", "Omar 3000"] },
    { name: "Or nothing", sql: "begin;\nupdate accounts set cents = cents + 9000 where name = 'Omar';\nselect * from accounts order by name; -- you see your own change\nupdate accounts set cents = cents - 9000 where name = 'Lina'; -- not enough money\ncommit;", fails: "violates check constraint" },
    { name: "And now?", keep: true, sql: "-- Run this after \"Or nothing\".\nrollback;\nselect * from accounts order by name;", shows: ["Omar 1000"] },
  ] },
  versions: { setup: "create table counters (id int primary key, n int not null); insert into counters select i, 0 from generate_series(1, 20000) i; vacuum analyze counters;", examples: [
    { name: "The row moves", sql: "select ctid, * from counters where id = 1;\nupdate counters set n = n + 1 where id = 1;\nselect ctid, * from counters where id = 1;", shows: ["(0,1) 1 0"] },
    { name: "The table grows", sql: "select pg_relation_size('counters') / 8192 as pages;\nupdate counters set n = n + 1;\nupdate counters set n = n + 1;\nupdate counters set n = n + 1;\nselect pg_relation_size('counters') / 8192 as pages, count(*) as rows from counters;" },
    { name: "Clean up", sql: "update counters set n = n + 1;\nupdate counters set n = n + 1;\nselect pg_relation_size('counters') / 8192 as grown;\nvacuum counters;\nselect pg_relation_size('counters') / 8192 as after_vacuum;\nupdate counters set n = n + 1;\nselect pg_relation_size('counters') / 8192 as after_another_update;\nvacuum full counters;\nselect pg_relation_size('counters') / 8192 as after_vacuum_full;" },
  ] },
  offset: { examples: [
    { name: "Page 1", sql: `${X}select * from orders order by id limit 20 offset 0;`, pages: [3] },
    { name: "Page 4,501", sql: `${X}select * from orders order by id limit 20 offset 90000;`, pages: [1013] },
    { name: "Continue after the last one", sql: `${X}select * from orders where id > 90000 order by id limit 20;`, pages: [3] },
  ] },
  change: { examples: [
    { name: "New column: instant", sql: "select pg_relation_filenode('orders') as file;\nalter table orders add column gift boolean not null default false;\nselect pg_relation_filenode('orders') as file;" },
    { name: "New type: everything is written again", sql: "select pg_relation_filenode('orders') as file;\nalter table orders alter column total_cents type bigint;\nselect pg_relation_filenode('orders') as file;" },
    { name: "A new rule in two steps", sql: "alter table orders add constraint total_positive check (total_cents > 0) not valid;\nalter table orders validate constraint total_positive;" },
    { name: "Delete without an index", sql: "explain analyze delete from customers where id = 4950;\n\ncreate index orders_customer_id on orders (customer_id);\nexplain analyze delete from customers where id = 4951;", shows: ["Trigger for constraint orders_customer_id_fkey"] },
  ] },
  json: { setup: `create table events (id int generated always as identity primary key, kind text not null, data jsonb not null);
insert into events (kind, data) select case when i % 50 = 0 then 'refund' else 'view' end, jsonb_build_object('page', i % 300, 'user', i % 900, 'browser', case when i % 3 = 0 then 'firefox' else 'chrome' end) from generate_series(1, 30000) i; vacuum analyze events;`, examples: [
    { name: "Read JSON", sql: "select id, kind, data ->> 'browser' as browser\nfrom events\nwhere data @> '{\"user\": 42}'\norder by id\nlimit 5;" },
    { name: "With an index", sql: `${X}select * from events where data @> '{"user": 42}';\n\ncreate index events_data on events using gin (data jsonb_path_ops);\n\n${X}select * from events where data @> '{"user": 42}';`, shows: ["Seq Scan", "events_data"] },
    { name: "No rules inside", sql: "-- A typing mistake in a key. Nobody complains.\ninsert into events (kind, data) values ('view', '{\"usr\": 42}') returning *;" },
  ] },
  tenant: { setup: `create table notes (id int primary key, tenant_id int not null, body text not null);
insert into notes select i, 1 + i % 3, 'note ' || i from generate_series(1, 9) i;
alter table notes enable row level security;
create policy own_rows on notes using (tenant_id = current_setting('app.tenant')::int);
create role app; grant select, insert on notes to app;`, examples: [
    { name: "The app as company 1", sql: "begin;\nset local role app;\nset local app.tenant = '1';\nselect * from notes; -- no WHERE, and still only its own rows\ncommit;", shows: ["3 1 note 3"] },
    { name: "Write for somebody else", sql: "begin;\nset local role app;\nset local app.tenant = '1';\ninsert into notes values (100, 2, 'for company 2');\ncommit;", fails: "violates row-level security policy" },
    { name: "The owner sees all", sql: "rollback;\nselect tenant_id, count(*) from notes group by tenant_id order by 1;", shows: ["2 3"] },
  ] },
};
