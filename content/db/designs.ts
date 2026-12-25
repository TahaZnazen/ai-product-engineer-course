import { backendDesigns } from "../backend/designs.ts";
import { frontDesigns } from "../front/designs.ts";
import { systemDesigns } from "../system/designs.ts";

/** The four systems to design. Each choice says what happens then. tests/sql.test.ts runs every `tables`. */
export type Grade = "works" | "price" | "breaks";
export type Choice = [text: string, grade: Grade, then: string];
export type Design = { decisions: { q: string; o: Choice[] }[]; sketch: string[]; tables: string; /** Types in place of tables, for an interface. */ state?: string; why: string; grows: string };

export const designs: Record<string, Design> = {
  ...backendDesigns,
  ...systemDesigns,
  ...frontDesigns,
  shop: {
    decisions: [
      { q: "Where do orders, payments and stock live?", o: [
        ["In one Postgres database", "works", "The order and the smaller stock are written in one transaction. After a crash you have both or neither."],
        ["Orders in Postgres, the stock in Redis, because it is faster", "breaks", "A crash between the two writes, and a lamp is reserved without an order. No transaction covers both systems."],
        ["Everything in MongoDB, one document for each order", "price", "An order is read as a whole, so a document fits. But the stock is a different document, so you still need a transaction, and you check relations and rules yourself."]] },
      { q: "Two hundred people want the last lamp in the same second. What does the code do?", o: [
        ["Reads the stock, checks it in the code and writes the new number", "breaks", "Several people read \"1 left\" before anyone writes. You sell the same lamp many times."],
        ["One update with the condition \"stock > 0\"", "works", "The database puts them in a row. One update changes a row, all others change none, and your code says \"sold out\"."],
        ["Locks the whole products table for each order", "price", "The number is right. But a person who buys a chair now waits for all the people who want the lamp."]] },
      { q: "19 of 20 requests are for product pages. How do you serve them?", o: [
        ["Cache everything, also the price in the checkout", "breaks", "The price changed 30 seconds ago, and somebody pays the old one. Or pays for a lamp that is gone."],
        ["Cache the pages for a minute, and read price and stock again in the checkout", "works", "An old price on a page is annoying. An old price in the payment is a complaint. Only the second one needs the truth."],
        ["No cache, straight from Postgres", "price", "Always correct, and one system less. It is often the right start. Add the cache when you have measured that you need it."]] },
      { q: "People type \"lapm\" and should find the lamp. There are 3,000 products.", o: [
        ["The search functions of Postgres", "works", "Full text and the extension pg_trgm (similar spelling) are enough for a few thousand products. Nothing to keep in step."],
        ["A search engine. The code writes to Postgres, then to the search engine", "breaks", "One crash between the two, and a product can be bought but never found. Nobody sees an error."],
        ["A search engine, filled through an outbox table", "price", "Correct, and better ranking. But you now run a second system and a worker for 3,000 rows."]] },
      { q: "The daily sales report runs for 40 seconds.", o: [
        ["On the main database, at any time", "price", "Fine at night. During the sale, it takes memory and disk from the customers."],
        ["On a replica", "works", "The customers do not notice it. The numbers are a little behind, and for yesterday's report nobody cares."],
        ["In a separate analytics database with its own data stream", "price", "Made for this work, but too much for a few thousand orders a day. Think about it at hundreds of millions of rows."]] },
    ],
    sketch: ["Product pages: browser, then cache (60 seconds), then app, then Postgres", "Checkout: app, then Postgres. Never the cache", "Search over products: Postgres", "Reports: a replica of Postgres"],
    tables: `create table shop_products (
  id int primary key, name text not null, price_cents int not null,
  stock int not null check (stock >= 0)          -- never below zero
);
create table shop_orders (
  id bigint generated always as identity primary key,
  customer_id int not null, status text not null default 'open',
  created_at timestamptz not null default now()
);
create table shop_order_items (
  order_id bigint references shop_orders, product_id int references shop_products,
  quantity int not null check (quantity > 0),
  price_cents int not null,                      -- the price of that day, a copy on purpose
  primary key (order_id, product_id)
);
create index on shop_orders (customer_id, created_at);`,
    why: "One database for everything that is about money. Copies (cache, replica) only for questions where a minute does not matter. The rule \"stock is never below zero\" stands in the table, so a bug in the code cannot break it.",
    grows: "First more cache for the pages, then more replicas for reading. The checkout itself stays small: even a very good day has few payments in a second compared with page views.",
  },
  chat: {
    decisions: [
      { q: "The question that everybody asks all the time: \"the last 50 messages of this room\". How do you store a message?", o: [
        ["One row for each message, with the key (room, number)", "works", "The key leads directly to the end of one room. The number of all other messages does not matter."],
        ["One row for each message, with an index on the time", "breaks", "The newest messages in the index belong to all rooms. For a quiet room, the database reads through millions of others."],
        ["One document for each room, with a list of its messages", "breaks", "The list never stops growing. Every new message changes a large document, and in MongoDB the limit is 16 MB."]] },
      { q: "10 million messages a day. Which store?", o: [
        ["Redis, because a chat must be fast", "breaks", "Everything must fit into memory, every year more. And with the usual setting, a crash can cost the last second of messages."],
        ["Postgres", "works", "10 million a day is 116 in a second on average. One server can do that. Later you split the table into partitions."],
        ["DynamoDB, with the room as key", "price", "It fits, because the main question is known and simple. The price: a new question (\"all messages with a photo\") needs a new index or a copy, and one very busy room can reach the limit of its partition."]] },
      { q: "The green dot: who is online now? One million people are.", o: [
        ["A column last_seen in the users table, written every 10 seconds", "breaks", "One million people every 10 seconds are 100,000 updates in a second, and each leaves an old version of the row behind. All that for a dot."],
        ["A key in Redis for each person that disappears after 30 seconds", "works", "Written often, read often, and worthless after a minute. If Redis restarts, all dots are wrong for half a minute."],
        ["Every phone asks all the other phones", "breaks", "In a group of 500 people, that is about 250,000 questions in each round."]] },
      { q: "The number of unread messages next to each room.", o: [
        ["Store the number of the last message that each person has read", "works", "Last number of the room minus last number read. One small write when somebody opens the room."],
        ["Count the messages each time", "price", "Correct and simple. But a person with 80 rooms causes 80 counts each time the app opens."],
        ["A counter for each member, plus one with every message", "price", "Very cheap to read. But one message in a group of 5,000 people becomes 5,000 writes."]] },
      { q: "Two people write in the same moment. Which message is first?", o: [
        ["The clock of the phone decides", "breaks", "Some phones are minutes wrong. Answers then stand above their questions."],
        ["The database gives each message the next number of its room", "works", "One order for everybody. The row of the room is locked for a moment, so this is per room and not for the whole app."],
        ["The clock of the server decides", "price", "Good enough for many apps. Several servers differ a little, so sort by time and then by id."]] },
    ],
    sketch: ["Messages, rooms, members: app servers, then Postgres", "Who is online, who is typing: app servers, then Redis", "New messages: the app servers send them to the open phones"],
    tables: `create table rooms (
  id bigint primary key, last_number bigint not null default 0
);
create table members (
  room_id bigint references rooms, user_id bigint not null,
  last_read bigint not null default 0,
  primary key (room_id, user_id)
);
create table messages (
  room_id bigint references rooms, number bigint not null,
  user_id bigint not null, body text not null,
  created_at timestamptz not null default now(),
  primary key (room_id, number)                  -- this is the main question
);
create index on members (user_id);               -- "my rooms"`,
    why: "The main question decides the key. What may never get lost (messages) is in Postgres. What is worthless after a minute (the dot) is in Redis. An expiring key costs nothing to clean up.",
    grows: "Partitions by time, then old messages in cheaper storage. After that, split by room: almost every question is about one room, so the room is a natural key for sharding, or for DynamoDB.",
  },
  booking: {
    decisions: [
      { q: "Two people book room 12 for the same night at the same moment. What stops the second one?", o: [
        ["The code looks whether the room is free, then saves the booking", "breaks", "Both look, both see \"free\", both save. This is the classic double booking."],
        ["One row for each room and night, and this pair must be unique", "works", "The database refuses the second row, whatever the code does, and on how many servers it runs."],
        ["A lock in Redis for the room", "price", "It helps to keep order. But a lock has a time limit, and it can end while the work still runs. You need the rule in the database anyway."]] },
      { q: "The guest needs ten minutes to pay. How do you keep the room?", o: [
        ["An open transaction until the payment is done", "breaks", "It holds a connection and a lock for ten minutes. With 50 guests in the payment, the whole site waits for a connection."],
        ["Save the booking with the state \"held\" and a time when it ends", "works", "Short transactions, and everybody sees the state. A small job frees what is too old."],
        ["Do not keep it. Who pays first gets the room", "price", "Simple, and fine for cheap things. Here, some guests pay and then get their money back. They will not return."]] },
      { q: "People search 50 times more than they book. Where do the searches go?", o: [
        ["To a copy that is some seconds behind. The booking checks again", "works", "A room that was taken 5 seconds ago appears in the list. The unique rule catches it. This happens rarely, and the message is honest."],
        ["To the main database", "price", "Always correct, and right for the start. One day, the searches slow down the bookings, and only the bookings earn money."],
        ["To a cache that is one day old", "breaks", "In August, half of the list is gone already. People click, read \"not available\", and leave."]] },
      { q: "You ask the payment service for 200 euros. No answer comes. Now?", o: [
        ["Send the payment again", "breaks", "Perhaps only the answer got lost. Then the guest has paid twice."],
        ["Say \"failed\" and free the room", "breaks", "Perhaps the money is gone. Now the guest has paid and has no room."],
        ["Send it again with the same idempotency key", "works", "The service knows the key and does the work only once. You save this key together with the booking, before the first try."]] },
      { q: "How do you store \"the night of 12 August\"?", o: [
        ["As a date, and the time zone with the hotel", "works", "A night in a hotel is a date on its wall calendar. It does not change with the place of the guest."],
        ["As a moment: 12 August, 00:00 in UTC", "breaks", "In New York, this moment is still 11 August. Somebody arrives a day early."],
        ["As the text the guest typed", "breaks", "\"12/08\" is August or December. The database cannot sort it, compare it or refuse it."]] },
    ],
    sketch: ["Search: app, then a replica (seconds behind)", "Booking: app, then Postgres. The pair of room and night is unique", "A worker frees old holds, and asks again about open payments"],
    tables: `create table hotels (id int primary key, name text not null, time_zone text not null);
create table hotel_rooms (id int primary key, hotel_id int not null references hotels);
create table bookings (
  id bigint generated always as identity primary key, guest_id bigint not null,
  state text not null check (state in ('held', 'paid', 'cancelled')),
  held_until timestamptz,
  payment_key uuid not null unique default gen_random_uuid()   -- the same for every try
);
create table nights (
  room_id int references hotel_rooms, night date,
  booking_id bigint not null references bookings on delete cascade,
  primary key (room_id, night)                   -- no double booking, ever
);                                               -- after a cancel or an old hold: delete these rows
create index on nights (booking_id);`,
    why: "A rule in the database makes the most expensive mistake impossible. Everything that is only for looking may be a little old. Nothing slow happens inside a transaction.",
    grows: "The searches grow, not the bookings. So copies, and later a search engine for \"sea view, quiet, under 100 euros\". The table with the nights stays in one place.",
  },
  assistant: {
    decisions: [
      { q: "Where do the texts, the rights and the embeddings live?", o: [
        ["Texts and rights in Postgres, and the embeddings in the same database", "works", "One query can say \"similar, of this company, and this person may see it\". One transaction changes a text and its embeddings."],
        ["Texts and rights in Postgres, the embeddings in a vector database", "price", "A good choice when you have measured that you need it. But each delete and each change of rights must now arrive in two systems."],
        ["Everything only in the vector database", "breaks", "Embeddings are a copy, made by one model. When you change the model, you need the original texts, and the rights and relations are missing too."]] },
      { q: "The company has secret documents. How do you keep them out of the answers?", o: [
        ["Write in the prompt that the model must not use secret texts", "breaks", "The text is already in the request. A clever question, and it is in the answer."],
        ["Search the best 10 texts, then remove those that the person may not see", "breaks", "Nothing leaks, but if 9 of the 10 are forbidden, the model gets one text and answers badly. Nobody knows why."],
        ["The search itself looks only at texts that the person may see", "works", "The best 10 of the allowed texts. The model never receives the others, so it cannot repeat them."]] },
      { q: "The travel rules have changed. What happens with the old version?", o: [
        ["Calculate the new embeddings, then replace the old pieces in one transaction", "works", "At every moment, the search sees one complete version. The slow part, calculating, happens before the transaction."],
        ["Add the new version. The search will find the better one", "breaks", "Both texts are nearly the same, so both are found. The assistant quotes last year's rule, with a source."],
        ["Build everything again each night", "price", "Simple, and it repairs itself. But a deleted document can still be quoted until the night, and you pay for all embeddings again and again."]] },
      { q: "At 14:00, a person leaves the finance team. When do the finance documents disappear for them?", o: [
        ["At once. The search checks the rights in the database for each question", "works", "One place for the rights, asked each time. This is a cheap question."],
        ["After the nightly copy of the rights", "breaks", "Ten hours in which a person without the right can ask for salaries."],
        ["Some seconds later. The change is sent through an outbox to the vector database", "price", "Acceptable for many companies. Say this number to the client, and measure it. A stopped worker makes hours out of seconds."]] },
      { q: "What do you keep of each conversation?", o: [
        ["The messages, for 24 hours in Redis", "breaks", "The complaint comes after a week: \"your assistant told me this\". You cannot look."],
        ["One JSON file for each conversation", "price", "Easy to show again. But \"what did we pay for company 12 in May?\" means opening all files."],
        ["A row for each message, with model, tokens, cost and the texts that were used", "works", "You can answer \"why did it say this?\", \"what does it cost?\" and \"which answers used the wrong document?\"."]] },
    ],
    sketch: ["Question: app, then Postgres, which searches only allowed pieces", "Then the model, with the question and the best pieces", "Then Postgres again: answer, tokens, pieces used", "New document: a worker cuts it, calculates embeddings, and replaces the old pieces in one step"],
    tables: `create table documents (
  id bigint primary key, company_id int not null, title text not null, version int not null default 1
);
create table document_teams (                    -- who may read it
  document_id bigint references documents on delete cascade, team_id int, primary key (document_id, team_id)
);
create table pieces (
  id bigint generated always as identity primary key,
  document_id bigint not null references documents on delete cascade,
  body text not null, model text not null,       -- which model made the numbers
  embedding real[] not null                      -- with pgvector: vector(1536)
);
create table answers (
  id bigint generated always as identity primary key, company_id int not null, user_id bigint not null,
  question text not null, answer text not null, model text not null,
  tokens_in int not null, tokens_out int not null, piece_ids bigint[] not null,
  created_at timestamptz not null default now()
);
create index on pieces (document_id);
create index on answers (company_id, created_at);`,
    why: "The rights and the texts are the truth. Embeddings are a copy that you can throw away and build again. The model receives only what this person may see. Each answer leaves a trace.",
    grows: "First an approximate index (HNSW) for the vectors, and measure what it misses. A vector database comes when this is not enough, filled through an outbox. The rights stay in Postgres.",
  },
};
