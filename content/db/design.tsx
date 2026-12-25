import { Code, Table, Todo } from "@/components/blocks";
import { CachePlay, Crash, Designer, Lag, Load } from "@/components/design";
import { Lab } from "@/components/lab";
import { Buckets, Guess, Interview, Reveal, Story } from "@/components/story";
import type { Part } from "../types";
import { Play } from "./bits";

/* Parts in steps. The decisions of the four systems are in designs.ts. */
const Ask = () => <Story id="p-db-ask" screens={[
  { h: "The problem: an hour about Postgres or MongoDB", need: ["what"], next: "Five questions", body: <>
    <p>Two engineers discuss which database to use. After an hour, both still have good arguments. What is missing?</p>
    <Guess k="what" right={0} o={[
      ["What the system does all day", <p key="1">Yes. Each of them thinks of a different system, so both are right.</p>],
      ["A benchmark of both databases", <p key="2">With which data, and which questions? The benchmark would need the same answer first.</p>],
      ["Somebody who decides", <p key="3">It ends the discussion. The decision isn&apos;t better.</p>]]} />
  </> },
  { h: "Five questions before any product", need: ["five"], next: "Numbers", body: <>
    <Table head={["Question", "Example: a shop", "What it decides"]} rows={[
      ["What do we ask most often?", "\"Show this product.\" \"Show my orders.\"", "Keys, indexes, and what to copy"],
      ["What may never go wrong?", "Money and stock", "What is in one transaction"],
      ["How old may an answer be?", "The page: a minute. The payment: not at all", "Where a cache or a copy is allowed"],
      ["How much, and how fast does it grow?", "2,000 orders a day, 200 times more views", "If one server is enough"],
      ["Who may see what?", "Only their own orders", "Where rights are checked"]]} />
    <p>A client for a clinic says: &quot;Doctors look at a patient&apos;s file, and no appointment may be given twice.&quot; Which question is still open and changes the design?</p>
    <Guess k="five" right={2} o={[
      ["What may never go wrong", <p key="1">They said it: an appointment given twice.</p>],
      ["What is asked most often", <p key="2">The file of one patient. You can design for this.</p>],
      ["Who may see which file", <p key="3">Yes. In a clinic, this can be the most difficult part. Ask before you draw anything.</p>]]} />
  </> },
  { h: "Numbers calm people down", need: ["load"], next: "Interview", body: <>
    <p>&quot;We will have a million users&quot; sounds like a special database. Turn it into requests per second:</p>
    <Load />
    <p>A million users have an account, and 100,000 of them come on a normal day. Each reads 20 times and writes twice. What do you conclude?</p>
    <Guess k="load" right={1} o={[
      ["It needs several databases from the start", <p key="1">Look at the number again. One ordinary server handles it.</p>],
      ["One database is enough for the start", <p key="2">Yes. This is about 25 requests per second on average, and perhaps ten times as many at the busiest moment. Write the calculation into your design, so that anybody can check it.</p>],
      ["The number of users doesn't matter", <p key="3">It does, together with what each of them does.</p>]]} />
    <p>More about calculating: <a href="#sd-estimate">Estimate before you design</a>.</p>
  </> },
  { h: "Interview", body: <Interview ask="How do you choose a database for a new system?" answer={<>&quot;I don&apos;t begin with the database. I ask what the system does most often, what may never go wrong, how old an answer may be, how much data there is, and who may see what. Then I turn users into requests per second. For most products, one relational database is enough, and I start with it. If one question doesn&apos;t fit, I add a copy for exactly this question.&quot;</>}
    more={[
      ["The client can't answer your questions. What do you do?", "I write down my assumptions with numbers, and send them. People correct a wrong number much faster than they answer an open question."],
      ["Which answer changes the design most?", "What may never go wrong. It decides what has to be in one place and one transaction. Speed can be added later, correctness hardly."]]}
    keep="First what the system asks and what may never go wrong. The database is the answer." /> },
]} />;

const When = () => <Story id="p-db-when" screens={[
  { h: "The problem: four good products, one bad design", need: ["four"], next: "Listen for the need", body: <>
    <p>An invented and common story: a team of four starts with Postgres, Redis, Elasticsearch and a vector database, &quot;so that we are ready&quot;. After six months, they have 300 users. What takes most of their time?</p>
    <Guess k="four" right={2} o={[
      ["The load of the 300 users", <p key="1">A laptop could carry them.</p>],
      ["Learning the four query languages", <p key="2">For some weeks. It isn&apos;t what stays.</p>],
      ["Four systems with updates, backups and alarms", <p key="3">Yes. And each new field has to be added in three places. Each product was good, and the design wasn&apos;t.</p>]]} />
  </> },
  { h: "Listen for the need", need: ["need"], next: "What first?", body: <>
    <p>Nobody asks for &quot;a search engine&quot;. They describe a problem. Which kind of store do you think of?</p>
    <Buckets k="need" groups={["Search engine", "Column store", "Object storage", "Key-value"]} items={[
      { t: "\"They can't find the lamp when they type lapm\"", a: 0, why: "Elasticsearch, OpenSearch. It keeps a list of texts for each word, sorts by fit, and forgives typing errors." },
      { t: "\"The report over three years takes minutes\"", a: 1, why: "ClickHouse, BigQuery, DuckDB. A sum reads one column, and not whole rows." },
      { t: "\"Users upload photos and PDFs\"", a: 2, why: "S3 and similar. Only address, size and owner go into the database." },
      { t: "\"One simple question, a huge number of times\"", a: 3, why: "DynamoDB, or Redis if the data may be lost." }]} />
  </> },
  { h: "What do you try first?", need: ["first"], next: "The surprise", body: <>
    <Table head={["The need", "First try", "The price of the special store"]} rows={[
      ["The same page again and again", "The right index", "Old data, and memory"],
      ["Typing errors", "Full text and pg_trgm in Postgres", "A copy that is behind"],
      ["Large reports", "A replica, or a table with daily sums", "Poor at changing single rows"],
      ["Texts with the same meaning", "pgvector in your Postgres", "Rights in two places"],
      ["Different fields for each customer", "A jsonb column", "Rules move into your code"],
      ["Photos and PDFs", "Nothing, use object storage at once", "File and row must stay together"]]} />
    <p>Search in 3,000 products should forgive typing errors. What do you build?</p>
    <Guess k="first" right={0} o={[
      ["pg_trgm in the Postgres that is there", <p key="1">Yes. For some thousand texts it&apos;s quick, and there&apos;s nothing to keep in step.</p>],
      ["A search engine, because it's the right tool", <p key="2">It is, for five million products. For 3,000 it&apos;s one more system to run.</p>],
      ["A language model that corrects the input", <p key="3">It works, costs money for each search, and needs a second.</p>]]} />
  </> },
  { h: "The surprise: new data isn't visible at once", need: ["stock"], next: "Interview", body: <>
    <p>In Elasticsearch, a change usually appears after about a second, and there&apos;s no promise. Which question must nobody ask it?</p>
    <Guess k="stock" right={1} o={[
      ["\"Which lamps are red?\"", <p key="1">If a new lamp appears a second later, nobody is hurt.</p>],
      ["\"Is this lamp still in stock?\"", <p key="2">Yes. For this, ask the database that holds the truth, at the latest when somebody pays.</p>],
      ["\"Which lamps are most popular?\"", <p key="3">A second of delay doesn&apos;t change the answer.</p>]]} />
    <p>Each special store is a <b>copy</b> for one kind of question. One place holds the truth, and each copy can be thrown away and built again.</p>
  </> },
  { h: "Interview", body: <Interview ask="Search in your shop is slow and bad. What do you do?" answer={<>&quot;First I look at real searches without a click, to see what &apos;bad&apos; means. For some thousand products, Postgres with full text and trigrams is often enough. If there are millions, or if ranking is important for the business, I add a search engine, filled from Postgres through an outbox. Price and stock are read from Postgres when the page is shown. And I can build the index again at any time.&quot;</>}
    more={[
      ["How do you keep the search engine up to date?", "A row in an outbox, in the same transaction as the change, and a worker that sends it. Once per night, a job compares the numbers in both systems."],
      ["When is a second store a mistake?", "When it can also change the truth. After a month, nobody knows which one is right."]]}
    keep="Each special store answers one kind of question. Add it as a copy." /> },
]} />;

const Shape = () => <Story id="p-db-shape" screens={[
  { h: "One order in one piece", need: ["name"], next: "Inside or beside?", body: <>
    <p>In the shop, an order is spread over three tables. A <b>document database</b> stores it as it&apos;s shown:</p>
    <Code file="One order as a document">{`{ "id": 97395, "status": "paid",
  "customer": { "id": 42, "name": "Omar" },
  "items": [ { "product": "Lamp", "quantity": 1, "price": 4900 } ] }`}</Code>
    <p>One read, no join. Then Omar changes his name. What happens?</p>
    <Guess k="name" right={1} o={[
      ["The database updates all documents with customer 42", <p key="1">It doesn&apos;t know that the two names are the same fact.</p>],
      ["The old name stays in all his orders", <p key="2">Yes, until your code changes each document. With tables, it&apos;s one row. For an old invoice, the old name may even be right. Decide it on purpose.</p>],
      ["The change is refused, because orders exist", <p key="3">There&apos;s no relation that could refuse it.</p>]]} />
  </> },
  { h: "Inside or beside?", need: ["in"], next: "Key and value", body: <>
    <p>The most important decision with documents: does something go inside, or does it get its own document? MongoDB&apos;s own advice: what is read together should be stored together.</p>
    <Buckets k="in" groups={["Inside", "Own document"]} items={[
      { t: "The items of an order", a: 0, why: "Few, and always read together with it." },
      { t: "The comments of a famous post", a: 1, why: "The list never ends, and a document can have at most 16 MB." },
      { t: "The price that was paid", a: 0, why: "It must not change afterwards." },
      { t: "The name of a customer, if it has to be right everywhere", a: 1, why: "Then it may be stored only once." }]} />
  </> },
  { h: "Key and value: fast for planned questions", need: ["keys"], next: "Which one fits?", body: <>
    <p>In DynamoDB, a <b>partition key</b> decides on which machine the data is, and a <b>sort key</b> gives the order inside. So the data can be spread over very many machines. The same idea, rebuilt in Postgres:</p>
    <Play id="keys" />
    <Reveal k="keys" label="Compare the first two examples"><p>The planned question reads 8 pages. The new one, &quot;all open orders&quot;, reads 1,429, the whole table, because the key says nothing about the status. In Postgres, you add an index. In DynamoDB, you create a second index with its own costs, or store the data twice.</p></Reveal>
  </> },
  { h: "Which one fits?", need: ["fit"], next: "Interview", body: <>
    <Buckets k="fit" groups={["Tables", "Documents", "Key and value"]} items={[
      { t: "A young product, and nobody knows the questions of next year", a: 0, why: "Tables answer questions that you haven't planned." },
      { t: "Content of web pages, each with other blocks", a: 1, why: "Read as a whole, and different in form." },
      { t: "Shopping carts of 50 million users", a: 2, why: "One known question: the cart of this user." },
      { t: "Invoices, payments and their reports", a: 0, why: "Relations, rules, and always new questions." }]} />
    <p>&quot;NoSQL, because then we don&apos;t have to design anything&quot; is the most expensive reason. The design doesn&apos;t disappear. It moves into your code.</p>
  </> },
  { h: "Interview", body: <Interview ask="SQL or NoSQL?" answer={<>&quot;It depends on the questions. If they&apos;re known, simple and very many, a key-value store scales well. If things are read as a whole and differ in form, documents fit. If there are relations, or I don&apos;t know the questions of next year, I take a relational database. So I usually start with Postgres. I can say which number would change my mind.&quot;</>}
    more={[
      ["What do you prepare before you use DynamoDB?", "A list of all questions, with their frequency. The keys follow from it. Without this list, I wouldn't begin."],
      ["MongoDB has transactions too. So what's the difference?", "It has them, and they cost more there. If I need them all the time, the data has relations, and tables fit better."]]}
    keep="Tables begin with the facts. Documents and keys begin with the questions." /> },
]} />;

const Cached = () => <Story id="p-db-cached" screens={[
  { h: "The problem: an old price", need: ["old"], next: "Delete, don't write", body: <>
    <p>A product page is opened 10,000 times per hour, and changes once a week. So the answer is kept in fast memory, a <b>cache</b>. Open the page, change the price, and open it again. Then do the same in the second mode:</p>
    <CachePlay />
    <Reveal k="old" label="Explain the difference"><p>With only an end time, customers see the old price until it&apos;s over. If the copy is deleted after a change, the next reader gets the new one. Filling a cache is easy. The difficult part is to know when it&apos;s wrong.</p></Reveal>
  </> },
  { h: "Delete, don't write", need: ["del"], next: "Three ways it goes wrong", body: <>
    <p><b>Cache-aside</b>, the usual way: when reading, look in the cache, then in the database. When changing, change the database, then <b>delete</b> the copy. Why not write the new price into the cache?</p>
    <Guess k="del" right={0} o={[
      ["Two changes at the same time can arrive in the wrong order", <p key="1">Yes. The older price can be written last, and stays. Deleting can be repeated without harm. Facebook described this choice, with this reason, in its paper about its caches.</p>],
      ["Writing into a cache is slower than deleting", <p key="2">Both take less than a millisecond.</p>],
      ["The new price may never be read by anybody", <p key="3">True, and a small gain. It isn&apos;t the main reason.</p>]]} />
  </> },
  { h: "Three ways it still goes wrong", need: ["wrong"], next: "Write it", body: <>
    <Buckets k="wrong" groups={["End time", "One asks, others wait", "Ask the database directly"]} items={[
      { t: "A slow reader puts the old price back, after the delete", a: 0, why: "Then the mistake lives for a minute, and not forever." },
      { t: "A popular copy ends, and 5,000 requests ask the database at once", a: 1, why: "This is called single flight. Or renew it shortly before the end." },
      { t: "The cache is down", a: 2, why: "And test it: can the database carry the load?" }]} />
    <p>Redis keeps its data in memory. With the recommended setting, a crash can cost about a second of writes. So use it for what you can lose or build again.</p>
  </> },
  { h: "Write it", next: "Interview", body: <Lab id="db-cache"><p>The two functions that a real project needs. The last test switches the cache off. Your shop must still sell.</p></Lab> },
  { h: "Interview", body: <Interview ask="How do you keep a cache correct?" answer={<>&quot;Not perfectly, and I say this first. I change the database, then delete the copy, and each copy has an end time for the day when the delete fails. Where an old answer costs money, such as the price in the checkout, I don&apos;t read from the cache. And the company and user are part of the key, so that nobody sees the page of somebody else.&quot;</>}
    more={[
      ["When would you not use a cache?", "To hide a missing index. The first reader still waits, and then I have two problems."],
      ["How do you choose the end time?", "I ask what an old answer costs. A list of countries can live for a day, a price for a minute. Then I look at the share of hits, and whether a longer time would change it."]]}
    keep="Change the database, delete the copy, and give every copy an end time."><p>The side of the code: <a href="#be-caching">Caching in the backend</a>.</p></Interview> },
]} />;

const Fresh = () => <Story id="p-db-fresh" screens={[
  { h: "For which screen?", need: ["lag"], next: "Five repairs", body: <>
    <p>Every copy is late: a cache, a replica, a search engine. When no new changes arrive, all become the same. This is <b>eventual consistency</b>. Move the delay, and see which screens hurt:</p>
    <Lag />
    <Reveal k="lag" label="What do you see?"><p>Some screens don&apos;t mind three seconds, and others hurt with a tenth of one. So &quot;is a delay okay?&quot; has no answer for a system. It has one for each screen.</p></Reveal>
  </> },
  { h: "Five repairs, from cheap to expensive", need: ["rep"], next: "The cable is cut", body: <>
    <Table head={["Repair", "Good for"]} rows={[
      ["1. Accept it, and write \"updated a minute ago\"", "Numbers, lists, reports"],
      ["2. Show the change at once in the browser", "Likes, comments"],
      ["3. Read your own changes from the primary", "\"I pressed Save, and it's gone\""],
      ["4. Look at the copy, check again in the primary at the end", "Free rooms, stock, tickets"],
      ["5. Always read from the primary", "Money, rights"]]} />
    <p>A hotel portal shows free rooms from a copy that is two seconds behind. Which repair fits?</p>
    <Guess k="rep" right={1} o={[
      ["Always read from the primary", <p key="1">People search 50 times for each booking. The primary would do 50 times the work, for answers that are nearly always the same.</p>],
      ["Check again when somebody books", <p key="2">Yes. The best one in this list: fast for everybody, and correct at the only moment that counts.</p>],
      ["Write \"updated two seconds ago\"", <p key="3">Honest, and the room is still booked twice.</p>]]} />
  </> },
  { h: "The cable is cut", need: ["cap"], next: "Interview", body: <>
    <p>Two data centres have the same data, and the connection between them breaks. Customers want to buy. You can refuse on one side (<b>correct</b>), or sell on both and repair it later (<b>available</b>). There&apos;s no third way. This is the <b>CAP theorem</b>.</p>
    <Buckets k="cap" groups={["Correct", "Available"]} items={[
      { t: "The last seats of a concert", a: 0, why: "Two people for one seat is worse than \"please try again\"." },
      { t: "Likes under a photo", a: 1, why: "They can be added up later." },
      { t: "Moving money between accounts", a: 0, why: "Nobody wants to repair this afterwards." },
      { t: "A shopping cart", a: 1, why: "Put both versions together. An item too much is harmless." }]} />
    <p>It&apos;s about the moment when the connection is broken. On a normal day, the choice is another one: fast, or surely new.</p>
  </> },
  { h: "Interview", body: <Interview ask="What is eventual consistency, and when is it acceptable?" answer={<>&quot;All copies become the same when no new changes arrive, but at a given moment one can be behind. For likes, search and reports, that&apos;s fine. For stock and money it isn&apos;t, so I check again in the main database at the end. I write a number next to each copy, for example at most five seconds, and measure it.&quot;</>}
    more={[
      ["\"It's nearly real time.\" What's wrong with this sentence?", "Nobody knows what it means, and the first complaint decides it. A number can be measured and has an alarm."],
      ["A user says: my change disappears and comes back. What is it?", "They write to the primary and read from different replicas, one fresh and one late. I let this user read from the primary for some seconds, or always from the same replica."]]}
    keep="Ask for each screen what an old answer costs."><p>More: <a href="#sd-replicate">Replication and consistency</a>.</p></Interview> },
]} />;

const Sync = () => <Story id="p-db-sync" screens={[
  { h: "The problem: a crash between two lines", need: ["crash"], next: "The outbox", body: <>
    <p>The shop saves a new product in Postgres, then in the search engine. Two lines of code. It works in every test, until the server restarts exactly between them:</p>
    <Crash />
    <p>Why can&apos;t a transaction solve this?</p>
    <Guess k="crash" right={2} o={[
      ["It would take too long", <p key="1">Both together take some milliseconds.</p>],
      ["The search engine has no commit", <p key="2">Even if it had one, somebody would have to connect both.</p>],
      ["It ends at the border of the database", <p key="3">Yes. The search engine, the payment and the email are outside. A rollback in Postgres doesn&apos;t reach them.</p>]]} />
  </> },
  { h: "The outbox", need: ["box"], next: "At least once", body: <>
    <p>Write a message into <b>the same database</b>, in the same transaction: &quot;product 7 has changed&quot;. Now both exist, or neither. A worker reads the messages and sends them. This table is called an <b>outbox</b>:</p>
    <Play id="outbox" />
    <Reveal k="box" label="What does the second example do?"><p>The worker takes up to ten open messages, sends them, and marks them as sent. <code>skip locked</code> lets several workers take different ones without waiting for each other.</p></Reveal>
  </> },
  { h: "At least once", need: ["twice"], next: "Write it", body: <>
    <p>The worker sends a message, and crashes before it writes &quot;sent&quot;. After the restart, it sends it again. You can&apos;t avoid this. So a repetition must be harmless, which is called <b>idempotent</b>. Which messages are?</p>
    <Buckets k="twice" groups={["Harmless twice", "Not harmless"]} items={[
      { t: "\"The price is 39\"", a: 0, why: "The second time changes nothing." },
      { t: "\"Subtract 10 from the stock\"", a: 1, why: "Twice is 20. The receiver has to remember the number of the message." },
      { t: "\"Send an email to Omar\"", a: 1, why: "He gets two." },
      { t: "\"Product 7 is deleted\"", a: 0, why: "Deleting something that's gone does no harm." }]} />
  </> },
  { h: "Write it", next: "Which way when?", body: <Lab id="db-once-only"><p>A worker sends you messages with points for a customer, and sometimes the same one twice. Give the points only once, also after a crash.</p></Lab> },
  { h: "Which way when?", need: ["way"], next: "Interview", body: <>
    <Table head={["Way", "When"]} rows={[
      ["No second system", "As long as possible"],
      ["Build the copy again each night", "Little data, and a day of delay is fine. It repairs itself"],
      ["Outbox and a worker", "The normal answer. Seconds of delay, and nothing is lost"],
      ["Read the changes from the log (change data capture, for example Debezium)", "Many tables, or code that you can't change"]]} />
    <p>Which number do you watch in production?</p>
    <Guess k="way" right={0} o={[
      ["The age of the oldest open message", <p key="1">Yes. If it&apos;s five minutes old, the worker stands still, whatever else looks green.</p>],
      ["The number of messages per second", <p key="2">It says how much happens. At night it&apos;s zero, and that&apos;s fine.</p>],
      ["The processor load of the worker", <p key="3">A worker that hangs has a very low one.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="You save an order and must send an email. How do you make sure that both happen?" answer={<>&quot;In one transaction, I save the order and a row in an outbox. A worker reads the rows and sends. It can send twice after a crash, so each message has a number, and the receiver ignores a number that it knows. For email, I pass the number to the provider if it supports this. I watch the age of the oldest open row.&quot;</>}
    more={[
      ["Why not send first, and save afterwards?", "Then people get an email about an order that doesn't exist, if the saving fails."],
      ["Can you get \"exactly once\"?", "Not for the delivery between two systems. I get the same effect with at least once and a receiver that notices repetitions."]]}
    keep="Write to one system, together with a message. A worker carries it to the other."><p>With services and queues: <a href="#be-events">Events between services</a>.</p></Interview> },
]} />;

const Ai = () => <Story id="p-db-ai" screens={[
  { h: "The problem: the holiday rules of another company", need: ["right"], next: "Filter where?", body: <>
    <p>Two companies use the same assistant. Somebody of company 1 asks: &quot;How many days of holiday do I have?&quot; The search returns the three most similar texts. All three are from company 2. What went wrong?</p>
    <Guess k="right" right={1} o={[
      ["The embedding model doesn't know company names", <p key="1">It found texts about holiday, as it should.</p>],
      ["Nobody told the search whose texts are allowed", <p key="2">Yes. An <b>embedding</b> is a list of numbers for the meaning of a text. It says nothing about rights.</p>],
      ["Three results are too few", <p key="3">With ten, there would be some of company 1 too, and more of company 2.</p>]]} />
  </> },
  { h: "Filter where?", need: ["filter"], next: "The index can miss something", body: <>
    <p>The numbers here are made by hand, with three for each text. Real ones have hundreds. The queries are real. Compare them:</p>
    <Play id="rights" />
    <Reveal k="filter" label="Explain the results"><p>Without a filter, the model gets the rules of the other company. If you filter afterwards, nothing leaks, and the result is <b>empty</b>, because the best three were all from company 2. Only the filter inside the search gives good and allowed texts.</p></Reveal>
  </> },
  { h: "The index can miss something", need: ["hnsw"], next: "What else is stored?", body: <>
    <p>With many vectors, you use an <b>approximate</b> index such as HNSW. It collects candidates, and in pgvector the condition is applied afterwards. The makers give an example: 40 candidates, and one row in ten fits the condition. How many results are left, about?</p>
    <Guess k="hnsw" right={0} inOrder o={[
      ["4", <p key="1">Yes, even if you asked for 20. Since version 0.8, it can go on searching until there are enough. You have to switch this on.</p>],
      ["20", <p key="2">Only one in ten of the 40 candidates fits.</p>],
      ["40", <p key="3">This is the number before the condition.</p>]]} />
  </> },
  { h: "What else is stored?", need: ["store"], next: "Interview", body: <>
    <p>Pieces of text, embeddings, conversations, and what was used for each answer. Which of these habits is right?</p>
    <Buckets k="store" groups={["Good", "Will hurt"]} items={[
      { t: "The name of the embedding model with each piece", a: 0, why: "Numbers of two models can't be compared. With a new model, you calculate all again beside the old ones, then switch." },
      { t: "Embeddings in the open, because they're only numbers", a: 1, why: "Parts of the text can be calculated back from them. OWASP lists this as a risk." },
      { t: "Deleting a document, and its pieces later by hand", a: 1, why: "Somebody forgets it, and the assistant quotes a deleted document. Use on delete cascade." },
      { t: "Which pieces, model and prompt version made an answer", a: 0, why: "Without this, nobody can explain an answer." }]} />
    <p>Asking a model takes seconds, so do it before the transaction and never inside. And vectors are large: 1,536 numbers with 4 bytes are about 6 kB for each piece, often more than its text.</p>
  </> },
  { h: "Interview", body: <Interview ask="Which data does an AI assistant store, and where?" answer={<>&quot;Documents, their pieces with embeddings, conversations, and for each answer which pieces, model and prompt were used. I start with all of it in one Postgres with pgvector, because rights, versions and deleting then work in one transaction. The rights are a condition of the search, never a sentence in the prompt. A separate vector store comes when I&apos;ve measured that it&apos;s needed.&quot;</>}
    more={[
      ["How long do you keep conversations?", "As long as they're needed for complaints and tests, and no longer. The period is written down, and a job deletes them. Users should know it."],
      ["The search returns too few results for small companies. Why?", "The index collects candidates from all companies, and most are thrown away afterwards. I switch on the continued search, or give large customers their own partition."]]}
    keep="The rights belong in the search, not after it, and never in the prompt."><p>The complete search, with measurements: <a href="#l6-why">lesson 6</a>.</p></Interview> },
]} />;

const Decide = ({ id }: { id: string }) => <><p>Each choice tells you what it causes, and you can change it at any time. Some choices work, and have a price. In an interview, the reason counts more than the choice.</p><Designer id={id} /></>;

const Shop = () => <Story id="p-db-shop" screens={[
  { h: "The task", need: ["task"], next: "Decide", body: <>
    <p>The client: 3,000 products, a few thousand orders per day. Every Friday at 18:00, a sale begins, with small numbers of very cheap lamps. Last Friday, 14 people paid for the last lamp.</p>
    <p>What may be old, and what must be exact?</p>
    <Buckets k="task" groups={["May be a minute old", "Must be exact"]} items={[
      { t: "The page of a product", a: 0, why: "It's read 200 times more often than anything is bought." },
      { t: "The stock at the moment of paying", a: 1, why: "This is the mistake of last Friday." },
      { t: "The price in the checkout", a: 1, why: "An old price on a page is annoying. In a payment, it's a complaint." },
      { t: "\"4,812 people like this\"", a: 0, why: "Nobody counts." }]} />
  </> },
  { h: "Decide", next: "Friday, 18:00", body: <Decide id="shop" /> },
  { h: "Friday, 18:00", need: ["fail"], next: "Interview", body: <>
    <p>20,000 people press &quot;Buy&quot; for 50 lamps, and all wait for the same row. The site hangs, also for people who want a chair. What do you change?</p>
    <Guess k="fail" right={2} o={[
      ["The stock moves to the cache", <p key="1">Faster, and after a crash of the cache nobody knows how many lamps are sold.</p>],
      ["Each lamp gets its own database", <p key="2">The line for one lamp stays the same.</p>],
      ["Only some hundred may enter the checkout", <p key="3">Yes. A waiting room in front: for 50 lamps, 20,000 people don&apos;t have to reach the database. The rest see &quot;sold out&quot; from a cached page. And a <code>lock_timeout</code> keeps the line short.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="Explain your design for the sale in one minute." answer={<>&quot;Orders, payments and stock are in one Postgres, and one update decides who gets the lamp. The pages come from a cache and may be a minute old. The checkout reads price and stock again. In front of it, a waiting room limits how many people try at once. Emails and the search index are filled by a worker from an outbox. So a crash never leaves a payment without an order.&quot;</>}
    more={[
      ["Somebody puts the lamp in the cart and doesn't pay. What happens?", "The reservation has an end time of ten minutes, stored with the order. A job frees the ones that are over, and the update of the stock checks it."],
      ["What if the payment succeeds after the ten minutes?", "The provider's message arrives, and the lamp may be gone. Then I give the money back automatically, and tell the customer. This is rare, and it has to be designed."]]}
    keep="Where money is, one place and one transaction. Everywhere else, a copy is allowed." /> },
]} />;

const Chat = () => <Story id="p-db-chat" screens={[
  { h: "The task", need: ["ask"], next: "Decide", body: <>
    <p>The client: one million people are online in the evening, 10 million messages per day, groups with up to 5,000 people. A message may never get lost. The green dot next to a name may be wrong for a moment.</p>
    <p>Which question will the database get most often?</p>
    <Guess k="ask" right={0} o={[
      ["The last 50 messages of this conversation", <p key="1">Yes, at each opening of a chat. So the messages of one conversation have to be together, sorted by time.</p>],
      ["All messages that this person has written", <p key="2">Hardly anybody asks this.</p>],
      ["All messages that contain a word", <p key="3">The search is used from time to time. It can get its own copy.</p>]]} />
  </> },
  { h: "Decide", next: "What if it fails?", body: <Decide id="chat" /> },
  { h: "What if it fails?", need: ["fail"], next: "Interview", body: <>
    <p>A phone sends a message in a tunnel. No answer arrives, so it sends the message again. How do you avoid that the group sees it twice?</p>
    <Guess k="fail" right={1} o={[
      ["The server compares the text with the last message", <p key="1">Then nobody can write &quot;ok&quot; twice.</p>],
      ["The phone gives each message an id before sending", <p key="2">Yes. The id is unique in the table, so the second one changes nothing, and the server answers as if it had just arrived.</p>],
      ["The phone never sends a message again", <p key="3">Then messages from tunnels are lost, and this is the one thing that must not happen.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="Design the storage of a chat app." answer={<>&quot;The most frequent question is: the last messages of a conversation. So the key is the conversation, then a number that grows inside of it. The message is saved first, then sent to those who are online. Who was offline asks for everything after the last number they know. Who is online is kept in memory, because it may be wrong for a moment. For groups with 5,000 people, I store the message once, and not per person.&quot;</>}
    more={[
      ["How do you store \"read up to here\"?", "One number per person and conversation. Not one row per message and reader, which would be 5,000 rows for each message in a large group."],
      ["10 million messages per day. How long does one Postgres last?", "About 120 per second on average, so writing isn't the problem. With 1 kB each, it's 10 GB per day. After some months, I'd use partitions by time, or a store that is made to be spread by conversation."]]}
    keep="The question that is asked most often decides the key." /> },
]} />;

const Booking = () => <Story id="p-db-booking" screens={[
  { h: "The task", need: ["worst"], next: "Decide", body: <>
    <p>The client: 2,000 hotels. People search 50 times for each booking. The payment service sometimes needs a minute, and sometimes its answer gets lost. Last week, two families stood at the desk with a confirmation for room 12.</p>
    <p>Which mistake is the most expensive?</p>
    <Guess k="worst" right={2} o={[
      ["A search shows a room that has just been taken", <p key="1">Annoying. The guest chooses another one.</p>],
      ["A search takes two seconds", <p key="2">Some guests leave. It can be measured and improved.</p>],
      ["The same room is given twice", <p key="3">Yes. No fast page repairs this. So it has to be impossible, and not only unlikely.</p>]]} />
  </> },
  { h: "Decide", next: "Make it impossible", body: <Decide id="booking" /> },
  { h: "Make it impossible", need: ["nights"], next: "Interview", body: <>
    <p>One row for each room and night, and the pair is the primary key. Try to book over somebody else:</p>
    <Play id="nights" />
    <Reveal k="nights" label="Explain the second example"><p>It wants three nights, and only one is taken. Still, <b>none</b> of the three is saved: a statement works completely or not at all. If you rent by the hour, Postgres has a stronger rule, the <b>exclusion constraint</b>: &quot;no two rows for the same room may overlap in time&quot;.</p></Reveal>
  </> },
  { h: "Interview", body: <Interview ask="How do you prevent a double booking?" answer={<>&quot;With a unique rule in the database on room and night. Looking first and saving afterwards doesn&apos;t work when two people do it at the same time. While the guest pays, the booking exists with the state &apos;held&apos; and an end time, so no transaction stays open. The search can use a copy that is some seconds old, because the rule decides at the end.&quot;</>}
    more={[
      ["The payment service doesn't answer. What does the guest see?", "\"We are checking your payment\", and the room stays held. A job asks the provider with the same key. After that, the booking is confirmed or the room is free again."],
      ["Hotels sell on purpose more rooms than they have. Does your rule allow it?", "Not with one row per room. Then I'd count per room type and night, with a limit that the hotel sets. It's the same idea: one update with a condition decides."]]}
    keep="The most expensive mistake must be impossible in the database." /> },
]} />;

const Assistant = () => <Story id="p-db-assistant" screens={[
  { h: "The task", need: ["leak"], next: "Decide", body: <>
    <p>The client: 200 companies in one product. Each has some thousand documents, which change. Not everybody may read everything. In the first test, an intern asked &quot;what does the director earn?&quot;, and got an answer.</p>
    <p>What is the right repair?</p>
    <Guess k="leak" right={0} o={[
      ["The search returns only what this person may read", <p key="1">Yes. What the model never gets, it can&apos;t say.</p>],
      ["The prompt forbids answers about salaries", <p key="2">The text is still in the request. Another way of asking brings it out.</p>],
      ["Documents about salaries are removed", <p key="3">Then the HR team can&apos;t use the assistant.</p>]]} />
  </> },
  { h: "Decide", next: "A right is taken away", body: <Decide id="assistant" /> },
  { h: "A right is taken away", need: ["rev"], next: "Interview", body: <>
    <p>Monday, 9:00: a person leaves the finance team. At 9:05, they ask the assistant about the budget. The rights are copied into the search index once per night. What is the design mistake?</p>
    <Guess k="rev" right={1} o={[
      ["The copy should run every hour", <p key="1">Then the hole is an hour long. Better, and still a hole.</p>],
      ["A right is checked in a copy that may be old", <p key="2">Yes. For texts, an old copy is fine. For rights it isn&apos;t. Check the current rights in the query, or once more for the found pieces before they go to the model.</p>],
      ["The person should have been logged out", <p key="3">They still work in the company, in another team.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="Design the data for an assistant over company documents." answer={<>&quot;Documents, pieces with embeddings, and rights are in one Postgres, each row with the company. The search has the company and the rights of this person as a condition. A new version of a document replaces its pieces in one transaction. Embeddings are calculated by a worker, outside of it. For each answer, I store which pieces were used. So I can explain it, and find all answers that used a wrong document.&quot;</>}
    more={[
      ["When would you leave the single Postgres?", "When I measure that the search is too slow or disturbs the rest, perhaps from some million pieces. Then the vectors move, and the rights are checked once more in Postgres."],
      ["A customer wants their data in the EU. What changes?", "Database, backups, logs and the model provider have to be there. So the region is a property of the company, and it decides which installation serves it."]]}
    keep="The model may only receive what this person may read, now."><p>The complete architecture with costs: <a href="#be-case-docs">Case: assistant</a>.</p></Interview> },
]} />;

const Yours = () => <>
  <p className="lead">A senior engineer can say why this one, what it costs, and when it won&apos;t fit any more. Now with a system of your own.</p>
  <Todo id="dby" items={[
    <><b>Take a system that you know</b>, and answer the five questions on one page.</>,
    <><b>List every store</b> in it. For each: does it hold the truth or a copy? How is the copy built again?</>,
    <><b>Write a number next to each copy:</b> how old may it be? How old is it really?</>,
    <><b>Find a place</b> where the code writes to two systems. What happens after a crash between them?</>,
    <><b>Find a rule</b> that is only in the code, and that would be expensive to break. Can the database hold it?</>,
    <><b>Write one page:</b> &quot;We chose X, because. It costs us. We will change it when.&quot;</>]} />
  <p>How to use the time in a design interview: <a href="#sd-method">The method</a>. For harder questions, go on with <a href="#db-deepfail">Go deeper</a>.</p>
  <h2>Where this comes from</h2>
  <p>The page counts and the empty search result were measured in the Postgres of this page. The clients in the four designs are invented, and so are their numbers. Which choice &quot;works&quot; is a judgment. Another good engineer may choose differently, with reasons.</p>
  <p className="small">Facts about Redis, DynamoDB, MongoDB, Elasticsearch, ClickHouse, pgvector and the outbox were checked in December 2026 with a web search that quotes these pages. The pages themselves couldn&apos;t be opened from here, so open them before you rely on a detail. What Redis, MongoDB or ClickHouse say about their own product is the word of the maker.</p>
  <ul>
      <li><a href="https://www.usenix.org/conference/nsdi13/scaling-memcache-facebook">Scaling Memcache at Facebook</a>, 2013. Why they delete and do not update</li>
      <li><a href="https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/">Redis: persistence</a>. What a crash can cost</li>
      <li><a href="https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadConsistency.html">DynamoDB: read consistency</a></li>
      <li><a href="https://www.mongodb.com/docs/manual/data-modeling/referencing/">MongoDB: inside or next to it</a></li>
      <li><a href="https://www.elastic.co/docs/deploy-manage/production-guidance/optimize-performance/indexing-speed">Elasticsearch: refresh</a>, <a href="https://clickhouse.com/docs/concepts/best-practices/selecting-an-insert-strategy">ClickHouse: inserts</a></li>
      <li><a href="https://microservices.io/patterns/data/transactional-outbox.html">Transactional outbox</a> and <a href="https://microservices.io/patterns/communication-style/idempotent-consumer.html">idempotent consumer</a>, by Chris Richardson</li>
      <li><a href="https://www.postgresql.org/about/news/pgvector-0.8.0-released-2952/">pgvector 0.8.0</a>, <a href="https://genai.owasp.org/llmrisk/llm082025-vector-and-embedding-weaknesses/">OWASP: weaknesses of vectors and embeddings</a></li></ul>
</>;

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const design: Part[] = [
  part("db-ask", "Five questions", "Don't start with the database", "Five questions, and a small calculation, before any product is named.", <Ask />),
  part("db-when", "When to use which", "When a second store is worth it", "Hear the need behind a sentence, and know what to try first.", <When />),
  part("db-shape", "Documents and keys", "What do you give up without joins?", "Document and key-value databases, and the questions they are made for.", <Shape />),
  part("db-cached", "Cache", "A copy that may be wrong", "Filling a cache is easy. Knowing when it's wrong isn't.", <Cached />),
  part("db-fresh", "Now or soon", "Correct now, or correct in a moment?", "Every copy is late. The question is where it hurts.", <Fresh />),
  part("db-sync", "Keep in step", "Two systems, one change", "Why two lines of code aren't enough, and how an outbox solves it.", <Sync />),
  part("db-ai", "Data for AI", "What does an AI product have to store?", "Rights, embeddings, and an index that can miss something.", <Ai />),
  part("db-shop", "Design: a shop", "Case: a shop with a big sale", "14 people paid for the last lamp.", <Shop />),
  part("db-chat", "Design: a chat", "Case: a chat app", "A favourite in interviews: it sounds easy, and has a trap in every corner.", <Chat />),
  part("db-booking", "Design: booking", "Case: hotel booking", "Two families, one room.", <Booking />),
  part("db-assistant", "Design: AI assistant", "Case: the data of an assistant over documents", "The system that many companies want today.", <Assistant />),
  { id: "db-yours", nav: "Your design", title: "Defend your own design", keep: "A good design is a list of reasons. If you know what would change your mind, you understand it.", body: <Yours /> },
];
