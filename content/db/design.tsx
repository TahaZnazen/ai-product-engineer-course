import { Aloud, Code, Story, Table, Todo } from "@/components/blocks";
import { CachePlay, Crash, Designer, Lag, Load } from "@/components/design";
import { Lab } from "@/components/lab";
import type { Part } from "../types";
import { Play, Verdict } from "./bits";

export const design: Part[] = [
  { id: "db-ask", nav: "Five questions", title: "Do not start with the database", keep: "First write down what the system asks, and what may never go wrong. The database is the answer, not the start.", body: <>
    <p className="lead">&quot;Should we use Postgres or MongoDB?&quot; Two engineers can discuss this for an hour. Both are right, because each thinks of a different system. The discussion ends when somebody asks: <b>what will the system do all day?</b></p>
    <p>A senior engineer asks five questions before any name of a product falls:</p>
    <Table head={["Question", "Example: a shop", "What it decides"]} rows={[
      ["What do we ask most often?", "\"Show this product.\" \"Show my orders.\"", "The keys, the indexes, and what to copy"],
      ["What may never go wrong?", "Money and stock", "What must be in one transaction, in one place"],
      ["How old may an answer be?", "The page: a minute. The payment: not at all", "Where a cache or a copy is allowed"],
      ["How much, and how fast does it grow?", "2,000 orders a day, 200 times more views", "If one server is enough"],
      ["Who may see what?", "Customers only their own orders", "Where the rights are checked"]]} />
    <h2>Numbers calm people down</h2>
    <p>&quot;We will have a million users&quot; sounds like a problem for a special database. Turn it into requests in a second, and look again:</p>
    <Load />
    <p>Compare it with a number that you know from the part about connections: 20 connections with queries of 5 ms can do 4,000 queries in a second. Most products never reach this. So for them, the question is not &quot;which database is fast enough&quot;, but &quot;which design stays correct&quot;.</p>
    <Verdict good="A page with five answers, before the first table. Everybody can disagree with a sentence on paper." bad="Choosing a database because a large company uses it. They have their numbers, not yours." cost="One hour. It can save the most expensive work that exists: moving a running system to another database." />
  </> },

  { id: "db-when", nav: "When to use which", title: "Listen for the sentence", keep: "Each special store answers one kind of question very well. Add it as a copy, and keep the truth in one place.", body: <>
    <p className="lead">Nobody will ask you for &quot;a search engine&quot;. They will say: &quot;Customers cannot find the lamp when they type <i>lapm</i>.&quot; Learn to hear the need behind the sentence, and what to try first.</p>
    <Table head={["Somebody says", "Think of", "But first try", "The price of the special store"]} rows={[
      ["\"The same page is loaded again and again\"", "A cache: Redis, Valkey", "The right index", "Old data, and memory"],
      ["\"They cannot find it when they make a typing mistake\"", "Search: Elasticsearch, OpenSearch", "Full text and pg_trgm in Postgres", "A copy that is behind"],
      ["\"The report over three years takes minutes\"", "Columns: ClickHouse, BigQuery, DuckDB", "A replica, or a table with daily sums", "Poor at changing single rows"],
      ["\"Find texts that mean the same\"", "Vectors: pgvector, Qdrant, Pinecone", "pgvector in your Postgres", "Approximate answers, and rights in two places"],
      ["\"Each customer has different fields\"", "Documents: MongoDB", "A jsonb column", "Rules and relations move into your code"],
      ["\"One simple question, but a huge number of times\"", "Key and value: DynamoDB", "Postgres with the right key, then partitions", "New questions are hard"],
      ["\"Users upload photos and PDFs\"", "Object storage: S3 and similar", "Nothing. Do this at once", "The file and its row must stay together"],
      ["\"It must work without a server, on the device\"", "SQLite", "Nothing. It is the right tool", "One writer at a time"]]} />
    <h2>Search engines</h2>
    <p>For each word, a search engine keeps a list of all texts that contain it. So it can sort by &quot;how well does it fit&quot;, and it forgives typing mistakes. What people forget: new data is <b>not visible at once</b>. In Elasticsearch, a change usually appears after about a second, and there is no promise. So nobody should read from it &quot;is this still in stock?&quot;.</p>
    <h2>Databases for analysis</h2>
    <p>They store each column on its own. A sum over a billion rows reads one column and not whole rows. They want their data in large portions: ClickHouse recommends at least 1,000 rows in one insert. If you send each click alone, you use it against its design.</p>
    <h2>Files</h2>
    <p>Put photos and PDFs into object storage, and only their address, size and owner into the database. A database can store files, but then each backup and each replica carries them too.</p>
    <Story><p>An invented, but very common story: a team of four starts with Postgres, Redis, Elasticsearch and a vector database, &quot;so that we are ready&quot;. After six months, they have 300 users and four systems that need updates, backups and alarms. Each new field must be added in three places. Every system was a good product. Four of them were a bad design.</p></Story>
    <Verdict good="Begin with one database. Add a store when one question is measured to be too slow or impossible." bad="A second place that can also change the truth. After a month, nobody knows which one is right." cost="Each store is one more backup, one more thing to update, one more alarm at night, and one more way to be out of step." />
  </> },

  { id: "db-shape", nav: "Documents and keys", title: "What do you give up without joins?", keep: "A relational database asks: what are the facts? A document or key-value database asks: what are the questions?", body: <>
    <p className="lead">In the shop, one order is spread over three tables. To show it, the database must collect the pieces. A document database asks: why not store the order as it is shown, <b>in one piece</b>?</p>
    <Code file="One order as a document">{`{ "id": 97395, "status": "paid",
  "customer": { "id": 42, "name": "Omar" },
  "items": [ { "product": "Lamp", "quantity": 1, "price": 4900 } ] }`}</Code>
    <p>One read, no join, and each order may have different fields. That is a real advantage. Now Omar changes his name. In how many documents does it stand? With tables, you change one row.</p>
    <h2>Inside, or next to it?</h2>
    <p>The most important decision with documents is whether something goes <b>inside</b> or gets its own document. MongoDB&apos;s own advice: what is read together should be stored together.</p>
    <Table head={["Inside the document", "In its own document"]} rows={[
      ["The items of an order. Few, and always read with it", "The comments of a famous post. The list never ends, and a document can have at most 16 MB"],
      ["The price on that day. It must not change", "The name of the customer, if it must be right everywhere"]]} />
    <h2>Key and value: fast, for the question you planned</h2>
    <p>DynamoDB goes further. You choose a <b>partition key</b>, which decides on which machine the data is, and a <b>sort key</b> for the order inside. This makes it possible to spread the data over very many machines. Here is the same idea, rebuilt as a table in Postgres:</p>
    <Play id="keys" />
    <p>The planned question reads <b>8 pages</b>. The new question reads <b>1,429 pages</b>, the whole table, because the key says nothing about the status. In Postgres, you add an index and you are done. In DynamoDB, you also create a second index with its own costs, or you store the data twice. And there, reads are &quot;eventually consistent&quot; if you do not ask for more: you can get an answer that is a moment old.</p>
    <Table head={["", "Good", "Not good"]} rows={[
      ["Documents", "Things that are read as a whole and differ in form: forms, settings, content of pages", "Many relations, and reports over everything"],
      ["Key and value", "Known, simple questions in very large numbers: sessions, shopping carts, events of a device", "A young product. You do not know its questions yet"],
      ["Tables", "Nearly everything else, and above all when you do not know what will be asked next year", "Writes that no single machine can take"]]} />
    <Verdict good="With DynamoDB: write a list of all questions before you create the table. No list, no DynamoDB." bad="&quot;NoSQL, because then we do not need to design anything.&quot; The design does not disappear. It moves into your code." cost="Copies of the same fact, and code that keeps them the same. MongoDB and DynamoDB have transactions too, but if you need them all the time, tables fit better." />
  </> },

  { id: "db-cached", nav: "Cache", title: "A copy that may be wrong", keep: "Change the database first, then delete the copy. And give every copy an end time, for the day when the delete fails.", body: <>
    <p className="lead">A product page is opened 10,000 times an hour. The product changes once a week. Asking the database 10,000 times for the same answer is a waste. So you keep the answer in fast memory. That is a <b>cache</b>, and the difficult part is not to fill it. It is to know when it is wrong.</p>
    <CachePlay />
    <p>Try this in the first mode: open the page, change the price, open the page again. Then do the same in the second mode.</p>
    <h2>The usual way</h2>
    <ol><li><b>Reading:</b> look in the cache. If it is not there, ask the database and put the answer in the cache, with an end time.</li><li><b>Changing:</b> change the database. Then <b>delete</b> the copy. The next reader fetches the new one.</li></ol>
    <p>This is called <b>cache-aside</b>. Why delete, and not write the new value? Because deleting can be repeated without harm. If two people change the price at the same time and both write into the cache, the older value can arrive last, and then it stays. Facebook described this choice, for the same reason, in its paper about its caches.</p>
    <h2>Three ways it still goes wrong</h2>
    <Table head={["What happens", "What you do"]} rows={[
      ["A slow reader fetched the old price before the change, and puts it into the cache after the delete", "The end time. The mistake lives for a minute, not for ever"],
      ["A very popular copy ends, and 5,000 requests ask the database in the same moment", "Let only one of them ask, and the others wait. Or renew it shortly before the end"],
      ["The cache is down", "Your code asks the database directly. Test this: can the database carry it?"]]} />
    <h2>What Redis is good for</h2>
    <p>Redis keeps its data in memory. This makes it fast, and it limits how much fits. It can also write to disk, but with the recommended setting, a crash can cost about <b>one second</b> of writes. So use it for what you can lose or build again: caches, sessions, counters, &quot;how many requests did this person send in the last minute&quot;. Not as the only place for orders.</p>
    <Lab id="db-cache"><p>Write the two functions that a real project needs. The last test switches the cache off. Your shop must still sell.</p></Lab>
    <Verdict good="Things that are read much more often than changed, and where a minute does not matter." bad="A cache to hide a missing index. The first reader still waits, and now you have two problems. Also bad: a key without the company or the user in it. Then one customer sees the page of another." cost="Old answers, a second system, and errors that you cannot repeat, because they are gone after a minute." />
  </> },

  { id: "db-fresh", nav: "Now or soon", title: "Correct now, or correct in a moment?", keep: "Ask for each screen: what happens if this is two seconds old? Nothing, or somebody loses money?", body: <>
    <p className="lead">Every copy is late: a cache, a replica, a search engine. If you wait long enough without new changes, all copies become the same. This is called <b>eventual consistency</b>. The word sounds like a mistake, but you live with it well: the number of likes, the weather, the balance on a printed statement.</p>
    <p>The question is never &quot;is a delay good or bad?&quot;. It is <b>&quot;for which screen?&quot;</b>. Move the slider:</p>
    <Lag />
    <h2>How to repair it, from cheap to expensive</h2>
    <Table head={["Way", "Good for"]} rows={[
      ["Accept it, and be honest: \"updated a minute ago\"", "Numbers, lists, reports"],
      ["Show the change at once in the browser, before the server answers", "Likes, comments. If it fails, take it back"],
      ["Read your own changes from the main database for some seconds", "\"I pressed Save, and it is gone\""],
      ["Look at the copy, but check again at the end in the main database", "Free rooms, stock, tickets. The best trick in this list"],
      ["Always read from the main database", "Money, rights, the last piece"]]} />
    <h2>The cable is cut</h2>
    <p>Now a hard case. Two data centres hold the same data, and the connection between them breaks. A customer wants to buy. You have two possibilities, and no third one:</p>
    <Table head={["You choose", "Then", "Good for"]} rows={[
      ["Correct", "One side says \"please try again later\"", "Money, seats, stock"],
      ["Available", "Both sides sell, and you repair the double sales afterwards", "Carts, likes, messages"]]} />
    <p>This is the <b>CAP theorem</b>, and interviewers like it. The useful part is the example, not the three letters. And note: it is about the moment when the connection is broken. On a normal day, the choice is a different one: fast, or surely new.</p>
    <Verdict good="Write a number next to each copy: &quot;at most 5 seconds behind&quot;. Then measure it, and set an alarm." bad="&quot;It is nearly real time.&quot; Nobody knows what this means, and the first complaint decides it." cost="Always correct means: all questions go to one place, and people wait when it is busy or gone." />
  </> },

  { id: "db-sync", nav: "Keep in step", title: "Two systems, one change", keep: "Do not write to two systems. Write to one, together with a note, and let a worker carry the note to the other.", body: <>
    <p className="lead">The shop saves a new product in Postgres and then in the search engine. Two lines of code. It works in every test and on every day, until the server restarts exactly between the two lines.</p>
    <Crash />
    <p>A transaction would solve this, but a transaction of Postgres ends at the door of Postgres. The search engine, the payment service and the email service are outside.</p>
    <h2>The note on the fridge</h2>
    <p>The trick: write a note into <b>the same database</b>, in the same transaction. &quot;Product 7 has changed, tell the search.&quot; Now both exist, or neither. A worker reads the notes and does the work. The table with the notes is called an <b>outbox</b>:</p>
    <Play id="outbox" />
    <p>In the second example, <code>skip locked</code> lets several workers take different notes without waiting for each other.</p>
    <h2>It arrives at least once</h2>
    <p>The worker sends the note, and then it crashes, before it writes down &quot;sent&quot;. After the restart, it sends it <b>again</b>. You cannot avoid this. You can only make it harmless: doing it twice must give the same result as doing it once. This is called <b>idempotent</b>. &quot;The price is 39&quot; can arrive twice. &quot;Subtract 10&quot; cannot.</p>
    <p>If the work itself cannot be repeated, the receiver remembers the numbers of the messages that it has done. Example three shows it, and here you write it:</p>
    <Lab id="db-once-only"><p>A worker sends you messages with points for a customer, and sometimes the same one twice. Give the points only once, also after a crash.</p></Lab>
    <h2>Which way when?</h2>
    <Table head={["Way", "When"]} rows={[
      ["Do not have a second system", "As long as possible"],
      ["Build the copy again each night", "Small data, and a day of delay is fine. It repairs itself"],
      ["Outbox and a worker", "The normal answer. Seconds of delay, nothing is lost"],
      ["Read the changes from the WAL (change data capture, for example Debezium)", "Many tables, or code that you cannot change. More to operate"]]} />
    <Verdict good="One place holds the truth. Each copy can be thrown away and built again, and you have tried it." bad="Two systems that both accept changes and send them to each other." cost="A worker that somebody must watch. The number to watch is the age of the oldest open note." />
  </> },

  { id: "db-ai", nav: "Data for AI", title: "What does an AI product have to store?", keep: "The rights belong in the search, not after it, and never in the prompt.", body: <>
    <p className="lead">An assistant that answers questions about company documents looks like a new kind of system. For the database, four things are new. The rest is a normal application.</p>
    <Table head={["What", "What is special"]} rows={[
      ["Pieces of text", "A document is cut into parts, because the model should get only what matters"],
      ["Embeddings", "Lists of numbers. Texts with a similar meaning have similar numbers. They are a copy, made by one model"],
      ["Conversations", "They grow quickly, and you need them for complaints, costs and tests"],
      ["What was used", "Which pieces, which model, which version of the prompt. Without this, nobody can explain an answer"]]} />
    <h2>The best three, but of what?</h2>
    <p>Two companies use the same assistant. A person of company 1 asks about holiday. The numbers here are made by hand, with three for each text. Real ones have hundreds or thousands. The queries are real:</p>
    <Play id="rights" />
    <p>Without a filter, the model gets the rules of the <b>other company</b>. If you filter afterwards, nothing leaks, but the result is <b>empty</b>: the best three were all from company 2. Only the filter inside the search gives good and allowed texts.</p>
    <p>The same trap waits in the index. With many vectors, you use an <b>approximate</b> index such as HNSW. It is fast because it looks only at promising places, so it can miss something. And in pgvector, the condition is applied after the index has collected its candidates. An example of its makers: 40 candidates, one row in ten fits the condition, so about 4 are left. Since version 0.8, it can continue searching until there are enough. You have to switch this on.</p>
    <h2>Three mistakes that come later</h2>
    <Table head={["Mistake", "Better"]} rows={[
      ["Changing the embedding model, and comparing new numbers with old ones", "Store the name of the model with each piece. Calculate all again, next to the old ones, then switch"],
      ["Deleting a document, but not its pieces", "on delete cascade in one database, or an outbox for two"],
      ["Treating embeddings as harmless numbers", "Parts of the text can be calculated back from them. OWASP lists this as a risk. Protect them like the text"]]} />
    <p>And also keep this from the part about transactions: calculating embeddings or asking a model takes seconds. Do it <b>before</b> the transaction, never inside.</p>
    <Verdict good="Text, rights and vectors in one Postgres, as long as you have not measured that it is too slow." bad="&quot;You must not talk about secret documents&quot; in the prompt. That is a request, not a lock." cost="Vectors are large: 1,536 numbers with 4 bytes are about 6 kB for each piece, often more than its text." />
  </> },

  { id: "db-shop", nav: "Design: a shop", title: "Design a shop with a big sale", keep: "Where money is, one place and one transaction. Everywhere else, a copy is allowed.", body: <>
    <p className="lead">You have read enough. Now decide. Each choice tells you what it causes, and you can change it. Some choices work, but have a price. In an interview, <b>the reason counts more than the choice</b>.</p>
    <Story><p>The client: 3,000 products, a few thousand orders a day. Every Friday at 18:00, a sale starts, with small numbers of very cheap lamps. Last Friday, 14 people paid for the last lamp.</p></Story>
    <p>Before you start, answer the five questions for yourself. What is asked most often? What may never go wrong?</p>
    <Designer id="shop" />
  </> },

  { id: "db-chat", nav: "Design: a chat", title: "Design a chat app", keep: "The question that is asked most often decides the key. Everything else follows.", body: <>
    <p className="lead">A favourite in interviews, because it sounds easy and has a trap in every corner.</p>
    <Story><p>The client: one million people are online in the evening, 10 million messages a day, groups with up to 5,000 people. A message may never get lost. The green dot next to a name may be wrong for a moment.</p></Story>
    <Designer id="chat" />
  </> },

  { id: "db-booking", nav: "Design: booking", title: "Design a hotel booking", keep: "The mistake that costs most must be impossible in the database, not only unlikely in the code.", body: <>
    <p className="lead">Two families stand at the desk with their luggage. Both have a confirmation for room 12. No fast page in the world repairs this.</p>
    <Story><p>The client: 2,000 hotels. People search 50 times for each booking. The payment service sometimes needs a minute, and sometimes its answer gets lost.</p></Story>
    <Designer id="booking" />
    <h2>The rule that makes it impossible</h2>
    <p>One row for each room and night, and the pair is the primary key. Try to book over somebody else:</p>
    <Play id="nights" />
    <p>The second example wants three nights, and only one is taken. Still, <b>none</b> of the three is saved: a statement works completely or not at all. If you rent by the hour and not by the night, Postgres has a stronger rule, the <b>exclusion constraint</b>: &quot;no two rows for the same room may overlap in time&quot;.</p>
  </> },

  { id: "db-assistant", nav: "Design: AI assistant", title: "Design an assistant over company documents", keep: "The model may only receive what the person may read. Then it cannot say too much.", body: <>
    <p className="lead">This is the system that many companies want today, and the one you will probably be asked about as an AI product engineer.</p>
    <Story><p>The client: 200 companies in one product. Each has some thousand documents, which change. Not everybody may read everything. In the first test, an intern asked &quot;what does the director earn?&quot;, and got an answer.</p></Story>
    <Designer id="assistant" />
  </> },

  { id: "db-yours", nav: "Say it out loud", title: "Defend your design", keep: "A good design is a list of reasons. If you know what would change your mind, you understand it.", body: <>
    <p className="lead">A senior engineer is not the person who knows the most databases. It is the person who can say <b>why this one, what it costs, and when it will no longer fit</b>.</p>
    <h2>Forty minutes in an interview</h2>
    <Table head={["Time", "What you do"]} rows={[
      ["5 minutes", "Ask the five questions. Write down the answers and the numbers"],
      ["5 minutes", "The tables and their keys, for the question that is asked most often"],
      ["10 minutes", "The simple system: one app, one database. Follow one request through it"],
      ["15 minutes", "Where does it break first? Repair this, and name the price"],
      ["5 minutes", "What did you leave out, and what would you measure?"]]} />
    <p className="small">The times are a suggestion. Follow the interviewer if they want to go somewhere else.</p>
    <h2>Now a real one</h2>
    <Todo id="dby" items={[
      <><b>Take a system that you know</b>, and answer the five questions on one page.</>,
      <><b>List every store</b> in it. For each: does it hold the truth or a copy? How is the copy built again?</>,
      <><b>Write a number next to each copy:</b> how old may it be? How old is it really?</>,
      <><b>Find a place</b> where the code writes to two systems. What happens after a crash between them?</>,
      <><b>Find a rule</b> that stands only in the code, and that would be expensive to break. Can the database hold it?</>,
      <><b>Write one page:</b> &quot;We chose X, because. It costs us. We will change it when.&quot;</>]} />
    <h2>Say it out loud</h2>
    <Aloud items={[
      ["SQL or NoSQL?", "It depends on the questions. If they are known, simple and very many, key-value scales well. If things are read as a whole and differ in form, documents fit. If there are relations, or I do not know the questions of next year, I take a relational database. I start with Postgres, and I can say which number would change my mind."],
      ["How do you keep a cache correct?", "Not perfectly, and I say this first. I change the database, then I delete the copy, and each copy has an end time. For questions where an old answer costs money, such as the price in the checkout, I do not read from the cache."],
      ["What is eventual consistency?", "All copies become the same when no new changes arrive, but at a given moment one can be behind. This is fine for likes and for search. For stock and money, I check again in the main database at the end."],
      ["You save an order and must send an email. How?", "In one transaction, I save the order and a row in an outbox. A worker reads the rows and sends. It can send twice after a crash, so I give each message a number, and the receiver ignores a number that it knows."],
      ["When do you add a vector database?", "When I have measured that pgvector is not enough: too slow, too many vectors, or the index disturbs the rest. Before that, one database is better, because rights, versions and deletes work in one transaction."],
      ["How do you prevent a double booking?", "With a unique rule in the database on room and night. Looking first and saving then does not work when two people do it at the same time. While the guest pays, the booking has the state held and an end time, and no transaction stays open."],
      ["We expect ten times more users. What do you do?", "First I ask what grows: reads, writes, data or connections. For reads, caches and replicas. For data, partitions. For connections, a pool. For writes, I look at what must be written at all. Sharding is the last step, and then I need a key that is in nearly every question."]]} />
    <h2>Where this comes from</h2>
    <p>The page counts and the empty search result were measured in the Postgres of this page. The clients in the four designs are invented, and so are their numbers. Which choice &quot;works&quot; is a judgment. Another good engineer may choose differently, with reasons.</p>
    <p className="small">Facts about Redis, DynamoDB, MongoDB, Elasticsearch, ClickHouse, pgvector and the outbox were checked in December 2026 with a web search that quotes these pages. The pages themselves could not be opened from here, so open them before you rely on a detail. What Redis, MongoDB or ClickHouse say about their own product is the word of the maker.</p>
    <ul>
      <li><a href="https://www.usenix.org/conference/nsdi13/scaling-memcache-facebook">Scaling Memcache at Facebook</a>, 2013. Why they delete and do not update</li>
      <li><a href="https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/">Redis: persistence</a>. What a crash can cost</li>
      <li><a href="https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadConsistency.html">DynamoDB: read consistency</a></li>
      <li><a href="https://www.mongodb.com/docs/manual/data-modeling/referencing/">MongoDB: inside or next to it</a></li>
      <li><a href="https://www.elastic.co/docs/deploy-manage/production-guidance/optimize-performance/indexing-speed">Elasticsearch: refresh</a>, <a href="https://clickhouse.com/docs/concepts/best-practices/selecting-an-insert-strategy">ClickHouse: inserts</a></li>
      <li><a href="https://microservices.io/patterns/data/transactional-outbox.html">Transactional outbox</a> and <a href="https://microservices.io/patterns/communication-style/idempotent-consumer.html">idempotent consumer</a>, by Chris Richardson</li>
      <li><a href="https://www.postgresql.org/about/news/pgvector-0.8.0-released-2952/">pgvector 0.8.0</a>, <a href="https://genai.owasp.org/llmrisk/llm082025-vector-and-embedding-weaknesses/">OWASP: weaknesses of vectors and embeddings</a></li></ul>
  </> },
];
