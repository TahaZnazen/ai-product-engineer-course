/** The practice database: a small web shop. The same data every time, so the numbers in the text stay true. */
export const seed = `
drop schema public cascade; create schema public; grant usage on schema public to public;
drop role if exists app;
select setseed(0.42);
create table customers (
  id int primary key,
  name text not null,
  email text not null unique,
  country text not null,
  created_at timestamptz not null
);
insert into customers
select i, n || ' ' || i, n || '.' || i || '@Example.com',
  (array['TN','TN','TN','FR','FR','DE','IT','ES'])[1 + floor(random() * 8)::int],
  timestamptz '2024-01-01 00:00Z' + i * interval '2 hours'
from (select i, (array['Lina','Omar','Sara','Youssef','Nour','Marc','Julie','Anna','Paolo','Carmen'])[1 + i % 10] n from generate_series(1, 5000) i) x;

create table products (
  id int primary key,
  name text not null,
  category text not null,
  price_cents int not null check (price_cents > 0)
);
insert into products
select i, (array['Lamp','Chair','Desk','Rug','Shelf'])[1 + i % 5] || ' ' || i, (array['light','seating','office','textile','storage'])[1 + i % 5], 900 + floor(random() * 40000)::int
from generate_series(1, 200) i;

create table order_items (
  order_id int not null,
  product_id int not null,
  quantity int not null check (quantity > 0),
  price_cents int not null,
  primary key (order_id, product_id)
);
insert into order_items
select o, p.id, 1 + floor(random() * 3)::int, p.price_cents
from generate_series(1, 100000) o
cross join lateral generate_series(0, o % 3) k
join products p on p.id = 1 + (o * 7 + k * 61) % 200;

create table orders (
  id int primary key,
  customer_id int not null,
  status text not null check (status in ('open', 'paid', 'cancelled', 'refunded')),
  total_cents int not null,
  coupon text,
  created_at timestamptz not null,
  shipped_at timestamptz
);
insert into orders
select o, 1 + floor(random() * 4900)::int, s, t, case when random() < 0.1 then 'SPRING' when random() < 0.05 then 'VIP' end, c,
  case when s in ('paid', 'refunded') then c + interval '2 days' end
from (
  select o, t, timestamptz '2025-01-01 00:00Z' + o * interval '10 minutes' c,
    case when r < 0.02 then 'open' when r < 0.05 then 'cancelled' when r < 0.07 then 'refunded' else 'paid' end s
  from (select order_id o, sum(quantity * price_cents)::int t, random() r from order_items group by order_id order by order_id) a
) b;
alter table orders add foreign key (customer_id) references customers;
alter table order_items add foreign key (order_id) references orders, add foreign key (product_id) references products;
vacuum analyze;
`;
