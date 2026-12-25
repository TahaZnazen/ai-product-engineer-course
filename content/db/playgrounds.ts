/** The SQL that readers can run in the text. tests/sql.test.ts runs all of it, so the numbers in the text stay true: `pages` is what each EXPLAIN reads, `shows` is text in the answer. */
export type Try = { name: string; sql: string; keep?: boolean; fails?: string; pages?: number[]; shows?: string[]; /** The last answer has no rows. */ none?: boolean };
const X = "explain (analyze, buffers)\n";

const GYM = `create table members (id int primary key, name text not null);
create table classes (id int primary key, name text not null, starts text not null);
create table bookings (
  member_id int not null references members,
  class_id int not null references classes,
  booked_on date not null default current_date,
  primary key (member_id, class_id)
);
insert into members values (1, 'Sara'), (2, 'Omar'), (3, 'Mia');
insert into classes values (10, 'Yoga', 'Mon 18:00'), (11, 'Boxing', 'Tue 19:00');
insert into bookings (member_id, class_id) values (1, 10), (1, 11), (2, 10);`;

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
    { name: "Few rows", sql: `${X}select * from orders where status = 'open';`, pages: [764], shows: ["orders_status"] },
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
  keys: { setup: `create table items (pk text, sk text, data jsonb not null, primary key (pk, sk));
insert into items select 'CUSTOMER#' || customer_id, 'ORDER#' || to_char(created_at, 'YYYY-MM-DD') || '#' || id, jsonb_build_object('status', status, 'total', total_cents) from orders;
vacuum analyze items;`, examples: [
    { name: "The question it was built for", sql: `-- The 5 newest orders of customer 42\n${X}select * from items\nwhere pk = 'CUSTOMER#42'\norder by sk desc\nlimit 5;`, pages: [8] },
    { name: "A new question", sql: `-- All open orders. The key does not help.\n${X}select * from items\nwhere data ->> 'status' = 'open';`, pages: [1429], shows: ["Seq Scan"] },
    { name: "What is inside", sql: "select * from items where pk = 'CUSTOMER#42' order by sk desc limit 5;" },
  ] },
  outbox: { setup: `create table outbox (id bigint generated always as identity primary key, topic text not null, data jsonb not null, sent_at timestamptz);
create table search_seen (message_id bigint primary key);
insert into outbox (topic, data) values ('product', '{"id": 1, "name": "Lamp"}'), ('product', '{"id": 2, "name": "Chair"}');`, examples: [
    { name: "Both, or neither", sql: "begin;\nupdate products set price_cents = 3900 where id = 7;\ninsert into outbox (topic, data) values ('product', '{\"id\": 7, \"price\": 3900}');\ncommit;\nselect id, topic, data, sent_at from outbox order by id;", shows: ["3 product"] },
    { name: "The worker", sql: "begin;\nselect id, data from outbox\nwhere sent_at is null\norder by id\nlimit 10\nfor update skip locked;\n-- here the worker sends them to the search engine\nupdate outbox set sent_at = now() where id in (1, 2);\ncommit;\nselect count(*) as still_open from outbox where sent_at is null;", shows: ["0"] },
    { name: "The same message twice", sql: "-- The receiver remembers what it has done.\ninsert into search_seen values (1) on conflict do nothing returning message_id;\ninsert into search_seen values (1) on conflict do nothing returning message_id; -- no row: nothing to do" },
  ] },
  rights: { setup: `create table pieces (id int primary key, company_id int not null, body text not null, v real[] not null);
insert into pieces values
(1, 2, 'Beta: 30 days of holiday each year', '{0.98,0.10,0.05}'), (2, 2, 'Beta: holiday must be asked for by email', '{0.95,0.20,0.10}'), (3, 2, 'Beta: no holiday in December', '{0.93,0.05,0.20}'),
(4, 1, 'Acme: 25 days of holiday each year', '{0.90,0.30,0.10}'), (5, 1, 'Acme: unused holiday ends in March', '{0.85,0.35,0.15}'), (6, 1, 'Acme: hotels up to 120 euros a night', '{0.20,0.60,0.90}'), (7, 1, 'Acme: laptops are replaced after 4 years', '{0.05,0.90,0.10}');
create function distance(a real[], b real[]) returns real language sql immutable as $$ select (1 - sum(x * y) / (sqrt(sum(x * x)) * sqrt(sum(y * y))))::real from unnest(a, b) as t(x, y) $$;`, examples: [
    { name: "Nothing is filtered", sql: "-- A person of company 1 asks: how many days of holiday do I have?\nselect id, company_id, body, round(distance(v, '{1,0.1,0.05}')::numeric, 3) as distance\nfrom pieces\norder by distance(v, '{1,0.1,0.05}')\nlimit 3;", shows: ["1 2 Beta: 30 days"] },
    { name: "Filter afterwards", sql: "select id, company_id, body from (\n  select * from pieces\n  order by distance(v, '{1,0.1,0.05}')\n  limit 3\n) best\nwhere company_id = 1; -- too late", none: true },
    { name: "Filter in the search", sql: "select id, company_id, body, round(distance(v, '{1,0.1,0.05}')::numeric, 3) as distance\nfrom pieces\nwhere company_id = 1\norder by distance(v, '{1,0.1,0.05}')\nlimit 3;", shows: ["4 1 Acme: 25 days", "5 1 Acme"] },
  ] },
  nights: { setup: `create table nights (room_id int, night date, booking_id int not null, primary key (room_id, night));
insert into nights select 12, d::date, 1 from generate_series('2026-08-10'::date, '2026-08-12', '1 day') d;`, examples: [
    { name: "Who has room 12?", sql: "select * from nights order by night;", shows: ["12"] },
    { name: "Somebody else, from the 12th", sql: "-- Booking 2 wants the nights 12, 13 and 14\ninsert into nights\nselect 12, d::date, 2 from generate_series('2026-08-12'::date, '2026-08-14', '1 day') d;", fails: "duplicate key value violates unique constraint" },
    { name: "One day later", sql: "insert into nights\nselect 12, d::date, 2 from generate_series('2026-08-13'::date, '2026-08-14', '1 day') d;\nselect booking_id, min(night) as first_night, count(*) as nights from nights group by 1 order by 1;" },
  ] },
  gym: { setup: GYM, examples: [
    { name: "Who comes to Yoga?", sql: `-- This is how the table was made:
-- create table bookings (
--   member_id int not null references members,
--   class_id int not null references classes,
--   booked_on date not null default current_date,
--   primary key (member_id, class_id)
-- );

select members.name
from bookings
join members on members.id = bookings.member_id
where bookings.class_id = 10
order by members.name;`, shows: ["Omar", "Sara"] },
    { name: "Sara presses the button twice", sql: "-- The page was slow, so she pressed again.\ninsert into bookings (member_id, class_id) values (1, 10);", fails: "duplicate key value violates unique constraint" },
    { name: "Mia books Boxing", sql: "insert into bookings (member_id, class_id) values (3, 11);\n\nselect members.name, classes.name as class\nfrom bookings\njoin members on members.id = bookings.member_id\njoin classes on classes.id = bookings.class_id\norder by 1, 2;", shows: ["Mia Boxing"] },
  ] },
  leave: { setup: `create table members (id int primary key, name text not null);
create table bookings (member_id int not null, class_id int not null, primary key (member_id, class_id));
insert into members values (1, 'Sara'), (2, 'Omar'), (3, 'Mia');
insert into bookings values (1, 10), (1, 11), (2, 10);`, examples: [
    { name: "Delete Sara, then ask twice", sql: "delete from members where id = 1;\n\n-- How many people come to Yoga?\nselect count(*) from bookings where class_id = 10;\n\n-- And who are they?\nselect members.name\nfrom bookings\njoin members on members.id = bookings.member_id\nwhere class_id = 10;", shows: ["2", "Omar"] },
    { name: "Give number 1 to somebody new", sql: "delete from members where id = 1;\ninsert into members values (1, 'Nour'); -- her first day, she has booked nothing\n\nselect members.name, bookings.class_id\nfrom bookings\njoin members on members.id = bookings.member_id\norder by 1, 2;", shows: ["Nour 10", "Nour 11"] },
  ] },
  refuse: { setup: GYM, examples: [
    { name: "Delete Sara", sql: "delete from members where id = 1;", fails: "violates foreign key constraint" },
    { name: "Book for nobody", sql: "insert into bookings (member_id, class_id) values (99, 10); -- there is no member 99", fails: "violates foreign key constraint" },
    { name: "Delete Mia", sql: "delete from members where id = 3; -- she has no bookings\nselect * from members order by id;", shows: ["2 Omar"] },
  ] },
  cascade: { setup: `create table classes (id int primary key, name text not null);
create table bookings (id int primary key, class_id int not null references classes on delete cascade, member_id int not null);
create table payments (id int primary key, booking_id int not null references bookings on delete cascade, cents int not null);
insert into classes values (10, 'Yoga'), (11, 'Boxing');
insert into bookings select i, case when i <= 340 then 10 else 11 end, i from generate_series(1, 500) i;
insert into payments select i, i, 1000 from generate_series(1, 500) i;`, examples: [
    { name: "Delete one class", sql: "select (select count(*) from bookings) as bookings, (select count(*) from payments) as payments;\n\ndelete from classes where id = 10; -- it says: 1 row\n\nselect (select count(*) from bookings) as bookings, (select count(*) from payments) as payments;", shows: ["500 500", "160 160"] },
  ] },
  bill: { setup: `create table classes (id int primary key, name text not null, price_cents int not null);
create table bookings (id int primary key, member text not null, class_id int not null references classes, booked_on date not null, price_cents int not null);
insert into classes values (10, 'Yoga', 1000);
insert into bookings values (1, 'Sara', 10, '2026-03-02', 1000), (2, 'Sara', 10, '2026-03-09', 1000);`, examples: [
    { name: "The price goes up", sql: "update classes set price_cents = 1200 where name = 'Yoga'; -- in April\n\nselect sum(c.price_cents) as march_from_the_class,\n       sum(b.price_cents) as march_from_the_booking\nfrom bookings b\njoin classes c on c.id = b.class_id\nwhere b.member = 'Sara';", shows: ["2400 2000"] },
  ] },
  fan: { setup: `create table members (id int primary key, name text not null);
create table bookings (id int primary key, member_id int not null references members, class text not null);
create table payments (id int primary key, member_id int not null references members, euros int not null);
insert into members values (1, 'Sara'), (2, 'Omar');
insert into bookings values (1, 1, 'Yoga'), (2, 1, 'Boxing'), (3, 2, 'Yoga');
insert into payments values (1, 1, 20), (2, 1, 15), (3, 2, 20);`, examples: [
    { name: "The report", sql: "select m.name, count(b.id) as bookings, sum(p.euros) as paid\nfrom members m\njoin bookings b on b.member_id = m.id\njoin payments p on p.member_id = m.id\ngroup by m.name\norder by m.name;", shows: ["Omar 1 20", "Sara 4 70"] },
    { name: "Look at the rows first", sql: "select m.name, b.class, p.euros\nfrom members m\njoin bookings b on b.member_id = m.id\njoin payments p on p.member_id = m.id\norder by m.name, b.class, p.euros;", shows: ["Sara Boxing 15", "Sara Yoga 20"] },
    { name: "Count each thing alone", sql: "select m.name,\n  (select count(*) from bookings b where b.member_id = m.id) as bookings,\n  (select sum(euros) from payments p where p.member_id = m.id) as paid\nfrom members m\norder by m.name;", shows: ["Sara 2 35"] },
  ] },
  things: { setup: `create table things (thing_id int not null, key text not null, value text);
insert into things values (1,'type','member'),(1,'name','Sara'),(1,'age','31'),(2,'type','member'),(2,'name','Omar'),(2,'age','9'),(3,'type','member'),(3,'name','Mia'),(3,'Age','27'),(4,'type','class'),(4,'name','Yoga'),(4,'price','10');`, examples: [
    { name: "Members over 18", sql: "-- One easy question. Sara is 31, Omar is 9, Mia is 27.\nselect n.value as name\nfrom things t\njoin things n on n.thing_id = t.thing_id and n.key = 'name'\njoin things a on a.thing_id = t.thing_id and a.key = 'age'\nwhere t.key = 'type' and t.value = 'member'\n  and a.value > '18'\norder by 1;", shows: ["Omar", "Sara"] },
    { name: "Everything about Mia", sql: "select key, value from things where thing_id = 3;", shows: ["Age 27"] },
  ] },
  strict: { setup: `create table classes (
  id int primary key,
  name text not null check (name <> ''),
  price_cents int not null check (price_cents >= 0),
  starts_at timestamptz not null,
  places int not null check (places > 0)
);
create table members (id int primary key, name text not null check (name <> ''), email text not null unique);
insert into members values (1, 'Sara', 'sara@example.com');`, examples: [
    { name: "Twelve euros, in words", sql: "insert into classes values (12, 'Spinning', 'twelve', '2026-08-12 18:00+02', 20);", fails: "invalid input syntax" },
    { name: "Minus three places", sql: "insert into classes values (12, 'Spinning', 1200, '2026-08-12 18:00+02', -3);", fails: "violates check constraint" },
    { name: "Sara signs up twice", sql: "insert into members values (2, 'Sara B.', 'sara@example.com');", fails: "duplicate key value violates unique constraint" },
    { name: "A good one", sql: "insert into classes values (12, 'Spinning', 1200, '2026-08-12 18:00+02', 20);\nselect name, price_cents, places from classes;", shows: ["Spinning 1200 20"] },
  ] },
  grown: { setup: `create table first_month (id int primary key, member_id int not null, class_id int not null, booked_on date not null);
insert into first_month select i, 1 + (i * 7919) % 50, 10 + i % 5, '2026-01-01'::date + i % 30 from generate_series(1, 200) i;
create table five_years (id int primary key, member_id int not null, class_id int not null, booked_on date not null);
insert into five_years select i, 1 + (i * 7919) % 5000, 10 + i % 40, '2026-01-01'::date + i / 110 from generate_series(1, 200000) i;
vacuum analyze first_month; vacuum analyze five_years;`, examples: [
    { name: "The first month", sql: `${X}select * from first_month where member_id = 42;`, pages: [2], shows: ["Seq Scan"] },
    { name: "Five years later", sql: `${X}select * from five_years where member_id = 42;`, pages: [1082], shows: ["Seq Scan"] },
    { name: "With an index", sql: `create index on five_years (member_id);\n\n${X}select * from five_years where member_id = 42;`, pages: [42], shows: ["five_years_member_id_idx"] },
    { name: "What the index weighs", sql: "create index on five_years (member_id);\nselect relname as name, relpages as pages from pg_class where relname in ('five_years', 'five_years_member_id_idx') order by relpages desc;", shows: ["five_years 1082", "five_years_member_id_idx 175"] },
  ] },
  idem: { setup: `create table idempotency_keys (
  user_id int not null, key text not null,
  request_hash text not null,
  status text not null default 'pending' check (status in ('pending', 'done')),
  response jsonb,
  created_at timestamptz not null default now(),
  primary key (user_id, key)
);`, examples: [
    { name: "Two requests, one key", sql: `-- primary key (user_id, key) is the unique constraint.
-- Request A
insert into idempotency_keys (user_id, key, request_hash)
values (42, '5f0c', 'hash-1')
on conflict do nothing returning key;

-- Request B, same key
insert into idempotency_keys (user_id, key, request_hash)
values (42, '5f0c', 'hash-1')
on conflict do nothing returning key; -- no row: don't charge`, none: true },
    { name: "Still running", sql: `insert into idempotency_keys (user_id, key, request_hash) values (42, '5f0c', 'hash-1');

-- A retry arrives while the first request is still charging
select status, response from idempotency_keys
where user_id = 42 and key = '5f0c';`, shows: ["pending"] },
    { name: "Finished", sql: `insert into idempotency_keys (user_id, key, request_hash) values (42, '5f0c', 'hash-1');

-- The first request is done and stores its response
update idempotency_keys
set status = 'done', response = '{"payment": 1, "amount": 12000}'
where user_id = 42 and key = '5f0c';

-- A retry gets this
select status, response from idempotency_keys
where user_id = 42 and key = '5f0c';`, shows: ["done"] },
  ] },
};
