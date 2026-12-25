import { Code, Table } from "@/components/blocks";
import { Lab } from "@/components/lab";
import { DualBench, FileBench, FirstBench, HookBench, LeaveBench, PollBench, ReconnectBench } from "@/components/link";
import { Buckets, Guess, Hunt, Interview, Reveal, Rows, Story } from "@/components/story";
import type { Part } from "../types";

/* Parts in steps, see docs/writing-lessons.md. The experiments are in link.ts, and tests/link.test.ts checks the numbers in the text. */
const Sources = ({ children }: { children: React.ReactNode }) => <p className="small">Sources: {children}. Checked in December 2026 through a web search that quotes them. I couldn't open the pages from here.</p>;

const Webhooks = () => <Story id="p-webhooks" screens={[
  { h: "The problem: anybody can say \"it was paid\"", need: ["bench", "why"], next: "The signature", body: <>
    <p>A payment provider reports a successful payment by calling your endpoint: <code>POST /webhooks/payments</code>. This is a <b>webhook</b>: an HTTP request from another company's server to yours. The URL is public. What happens if somebody else sends the same JSON?</p>
    <HookBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p><b>No check:</b> one <code>curl</code> command is enough to get goods for free.</p>
      <p><b>Parsed JSON:</b> <code>JSON.stringify(JSON.parse(body))</code> turns <code>2000.00</code> into <code>2000</code>. One changed byte gives another signature, so even genuine messages fail. Frameworks that parse the body automatically cause this problem all the time.</p>
      <p><b>Raw body:</b> correct for forged messages. But somebody who has recorded a genuine message can send it again. Only the last variant also refuses that.</p></Reveal>
  </> },
  { h: "How the signature works", need: ["guess"], next: "Write it", body: <>
    <p>You and the provider share a secret. The provider calculates an <b>HMAC</b>, a hash of the message and the secret, and sends it in a header. You calculate it again and compare. For Stripe, the header looks like this:</p>
    <Code>{`Stripe-Signature: t=1798200000,v1=5257a869e7...

signed text = "1798200000" + "." + raw body`}</Code>
    <p>Why is the time part of the signed text?</p>
    <Guess k="guess" right={1} o={[
      ["So that messages can be sorted", <p key="1">It doesn't guarantee an order. Messages can overtake each other.</p>],
      ["So that an attacker can't change it", <p key="2">Yes. You refuse messages that are older than five minutes. If the time weren't signed, an attacker would write the current one. This is protection against a <b>replay attack</b>.</p>],
      ["So that the hash is different each time", <p key="3">A side effect. The question is what an attacker with a recorded message can do.</p>]]} />
  </> },
  { h: "Write it", next: "Answer fast", body: <Lab id="be-verify"><p>In real projects, use the library of the provider. Write it once anyway, because the same scheme protects links in emails, uploads and calls between your own services.</p></Lab> },
  { h: "Answer fast, work later", need: ["lines"], next: "What else can go wrong", body: <>
    <p>The provider waits only a few seconds. If you don't answer with 2xx, it sends the message again, often for days. Press the lines that cause problems:</p>
    <Hunt k="lines" name="Handler" rows={["app.post('/webhooks/payments', async (req, res) => {", "  if (!(await verify(req.rawBody, req.headers))) return res.status(400).end();", "  const event = JSON.parse(req.rawBody);", "  await db.addCredits(event.customer, event.amount);", "  await createInvoicePdf(event);", "  await sendEmail(event.customer);", "  res.status(200).end();", "});"].map((x) => [x])}
      bad={{ "3.0": "The same event can arrive twice, for example if your answer got lost. Then the customer gets the credits twice.", "4.0": "A PDF can take seconds. The provider stops waiting and sends the event again while the first one is still running.", "5.0": "If the mail service is down, the whole handler fails, and the retry repeats everything before it." }}
      fine="This line is fine." />
    <p>The robust form has three steps: check the signature, insert the event into a table with its id as primary key, answer 200. A background job does the rest. If the id exists already, nothing happens.</p>
  </> },
  { h: "What else can go wrong", need: ["cases"], next: "Interview", body: <>
    <Buckets k="cases" groups={["Ignore it", "Ask the API", "Change the design"]} items={[
      { t: <>"subscription cancelled" arrives before "subscription created"</>, a: 1, why: "The order isn't guaranteed. Treat the event as a hint, load the current state of the subscription through the API, and store that." },
      { t: <>An event with an id that you have already processed</>, a: 0, why: "Normal. Answer 200, otherwise it comes again." },
      { t: <>Your server was down for two days, and some events never came</>, a: 1, why: "Providers give up at some point. A daily job that compares your data with the API of the provider finds the gaps. This is called reconciliation." },
      { t: <>You send webhooks yourself, and a customer enters <code>http://169.254.169.254/</code> as the address</>, a: 2, why: "Your server would call an internal address of the cloud, which can hand out credentials. This is SSRF. Allow only public addresses, and send from a network without internal access." }]} />
  </> },
  { h: "Interview", body: <Interview ask="Design an endpoint that receives payment webhooks." answer={<>"It reads the raw body and checks the HMAC signature and the timestamp. Then it saves the event with the provider's id as a unique key and answers 200 at once. A background job processes it in a transaction that also marks the event as done, so duplicates have no effect. I don't rely on the order: for important changes, the job loads the current state from the provider. A daily reconciliation finds events that never arrived."</>}
    more={[
      ["Why compare signatures in constant time?", "A normal comparison stops at the first different character. By measuring many attempts, an attacker could learn how many characters were right. Libraries offer a comparison that always takes the same time."],
      ["How do you change the secret without losing events?", "For some time, both secrets are valid: the handler accepts a signature from either. The sender can also send two signatures. After the change, the old secret is removed."],
      ["Webhook or polling?", "A webhook is faster and needs few requests, but you have to be reachable and handle duplicates. Polling is simple and complete. Many systems use both: webhooks for speed, a regular comparison for correctness."],
      ["How do you test it locally?", "The provider's command line tool or a tunnel sends real events to my machine. Automatic tests use saved events and sign them with a test secret."]]}
    keep="Check the signature on the raw bytes, save the event, answer 200. Do the work afterwards, and only once."><Sources><a href="https://docs.stripe.com/webhooks">Stripe, webhooks</a>, quoted by other guides</Sources></Interview> },
]} />;

const Uploads = () => <Story id="p-uploads" screens={[
  { h: "The problem: 200 uploads, and the API stops", need: ["memory"], next: "Upload directly", body: <>
    <p>Users can upload videos. The client sends them to your API, which holds each file in memory and passes it on to object storage. 200 users upload 50 MB at the same moment. What does the server need?</p>
    <Guess k="memory" right={2} o={[
      ["About 50 MB of memory", <p key="1">For one upload.</p>],
      ["Little, files are streamed", <p key="2">If the code really streams, the memory stays small. Many handlers read the whole body first. And the network is still used twice.</p>],
      ["At least 10 GB of memory", <p key="3">Yes, and every byte crosses the network twice. The process is killed, and with it all other requests. Streaming solves the memory. With 1 Gbit/s, the network is still busy for at least 80 seconds in each direction.</p>]]} />
    <p>An API server is good at short requests with a decision in them. Moving bytes is the job of the object storage, such as S3, R2 or Cloud Storage.</p>
  </> },
  { h: "Upload directly to the storage", need: ["presign"], next: "Never trust the file", body: <>
    <p>A <b>presigned URL</b> allows one operation on one object for a short time. Your server signs it with its key, and the browser uses it without knowing the key.</p>
    <ol><li>The client asks your API: "I want to upload a video, 48 MB".</li><li>The API checks the user and the limits, creates a row with the status <code>pending</code>, and returns a presigned URL.</li><li>The client uploads directly to the storage.</li><li>The storage reports the new object, or the client calls <code>/complete</code>. The API checks the object and sets <code>ready</code>.</li></ol>
    <p>The user said 48 MB. What prevents an upload of 4 GB?</p>
    <Guess k="presign" right={1} o={[
      ["The check in step 2", <p key="1">It only checks what the client <i>says</i>.</p>],
      ["A limit in the signature", <p key="2">Yes. On S3, a presigned POST can contain a condition for the size (<code>content-length-range</code>), and the storage refuses larger files. A simple presigned PUT has no such range, so check the size afterwards and delete what is too large.</p>],
      ["The expiry time of the URL", <p key="3">It limits when an upload can start, and not its size.</p>]]} />
  </> },
  { h: "Never trust the file", need: ["bench", "rules"], next: "Large files", body: <>
    <p>Your site shows profile pictures. Somebody uploads an HTML page and calls it <code>avatar.png</code>. Which check notices it?</p>
    <FileBench k="bench" />
    <Reveal k="rules" label="Show the rules">
      <p>Name and type come from the sender. If your site delivers this file from its own domain as HTML, the script runs with the session of whoever opens it. The rules:</p>
      <ul><li>Look at the content, and convert images into a new file. This also removes the location in photos.</li><li>Create the storage key yourself, for example <code>org_7/6f1c.png</code>. A name like <code>../../config</code> never becomes a path.</li><li>Deliver user files from another domain, with <code>X-Content-Type-Options: nosniff</code>.</li><li>Scan documents for malware if other users open them.</li><li>Keep the bucket private, and give out presigned URLs for reading after a permission check.</li></ul></Reveal>
  </> },
  { h: "Large files and bad connections", next: "Interview", body: <><p>An upload of 2 GB breaks off at 95%. With a single request, it starts again from zero. A <b>multipart upload</b> sends parts that can be repeated one by one and in parallel. On S3, a file can have up to 10,000 parts.</p><Lab id="be-parts"><p>Calculate which parts are still missing after an interruption.</p></Lab></> },
  { h: "Interview", body: <Interview ask="Design file uploads for a product with documents and videos." answer={<>"The client asks the API for permission. The API checks the user, the quota, type and size, creates a row with the status pending, and returns a presigned URL. The file goes directly to object storage, in parts if it's large. When the storage reports the object, a job checks the real type and size, scans it, creates previews and sets the status to ready. Reading works with short presigned URLs after a permission check. A cleanup job removes uploads that were never finished."</>}
    more={[
      ["Where do you store the metadata?", "In the database: owner, storage key, size, type, checksum and status. The file itself is only in the storage. The database decides who may read it."],
      ["Why not store files in Postgres?", "It works for small ones and has a real advantage: one transaction and one backup. With many or large files, the database, its backups and its replicas grow, and database storage is much more expensive."],
      ["The row says ready and the file is missing. How can that happen?", "There's no transaction across database and storage. So the order matters: upload first, then mark as ready. For deletion: mark the row first, then delete the object with a job that can be repeated."],
      ["How do you process an uploaded PDF for an AI assistant?", "The same way, with a longer job: extract the text, split it, calculate embeddings, each step with its own status. The user sees the progress and which file failed. The text of the document is untrusted input for the model."]]}
    keep="The API decides, the object storage moves the bytes. Trust neither the name nor the type of a file."><Sources><a href="https://docs.aws.amazon.com/AmazonS3/latest/API/sigv4-HTTPPOSTConstructPolicy.html">AWS, POST policy</a></Sources></Interview> },
]} />;

const Realtime = () => <Story id="p-realtime" screens={[
  { h: "The problem: the browser has to ask", need: ["bench", "why"], next: "The options", body: <>
    <p>A dashboard should show new orders as they come in. HTTP works in one direction: the client asks, the server answers. The simplest solution is to ask again and again, which is called <b>polling</b>. Compare:</p>
    <PollBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>With a pause of 5 seconds, 720 requests bring 12 messages. With 10,000 open dashboards, that's 2,000 requests per second, and nearly all answers are "nothing new". With 60 seconds, the load is small and the delay is long.</p>
      <p>Polling isn't wrong. For a status that changes every few minutes, or for 50 users, it's the cheapest solution, and it survives every network problem.</p></Reveal>
  </> },
  { h: "Four options", need: ["match"], next: "Lost connections", body: <>
    <Table head={["Option", "How", "Use it for", "Cost"]} rows={[
      ["Polling", "Ask every n seconds", "Rare changes, few users", "Delay, empty requests"],
      ["Long polling", "The server holds the request until something happens", "When proxies block the other two", "One open request per client"],
      ["Server-sent events (SSE)", "One long HTTP response with many messages", "Server to client: LLM text, progress, notifications", "Text only, one direction"],
      ["WebSocket", "Both sides send at any time", "Chat, games, shared editing", "Own protocol: you write login, reconnect and limits yourself"]]} />
    <Buckets k="match" groups={["Polling", "SSE", "WebSocket"]} items={[
      { t: <>An assistant shows its answer word by word</>, a: 1, why: "One direction, and only for the duration of the answer. Most model APIs use this format, too." },
      { t: <>Is my CSV export ready? It takes about three minutes</>, a: 0, why: "One question every few seconds is enough, and it works after closing the laptop." },
      { t: <>Several people draw on the same whiteboard</>, a: 2, why: "Many small messages in both directions, with a short delay." },
      { t: <>Live scores for 100,000 visitors</>, a: 1, why: "Everybody receives the same, nobody sends. If five seconds of delay are fine, polling a file from the CDN is cheaper still." }]} />
  </> },
  { h: "Connections break", need: ["lost", "lostwhy"], next: "Several servers", body: <>
    <p>A phone changes networks, a laptop sleeps, a deployment restarts the server. An open connection never stays open for ever. What does the client miss?</p>
    <ReconnectBench k="lost" />
    <Reveal k="lostwhy" label="Explain the result">
      <p>Without a position, five messages are gone, and nobody notices. So each message needs an increasing <b>id</b>. With SSE, the browser connects again on its own and sends the last id in the header <code>Last-Event-ID</code>. The server has to use it: read the missed messages from the database, then continue live. With WebSockets, you build the same yourself.</p>
      <p>One more thing: if a server with 10,000 connections restarts, all clients come back in the same second. Let them wait for a random time first (<b>jitter</b>). Spread over 30 seconds, that's about 330 per second.</p></Reveal>
  </> },
  { h: "Several servers", need: ["fan"], next: "Interview", body: <>
    <p>User A is connected to server 1, user B to server 2. A writes a message to B. Server 1 has no connection to B. What do you add?</p>
    <Guess k="fan" right={2} o={[
      ["Sticky sessions", <p key="1">They keep a client on the same server. A and B are still on different ones.</p>],
      ["Each server asks the database every second", <p key="2">It works at a small scale and is polling again, only on the server.</p>],
      ["A pub/sub system between the servers", <p key="3">Yes, for example Redis or NATS. Each server subscribes to the rooms of its clients and passes messages on. The message is saved in the database <i>first</i>, because pub/sub in Redis forgets what nobody received.</p>]]} />
    <Table head={["Also different from normal requests", "What to do"]} rows={[["Load balancer", "Raise the idle timeout, and send a heartbeat"], ["Login", "Check it at the start, and close the connection when it expires"], ["Slow client", "Limit the buffer, then disconnect"], ["Deployment", "Close the connections in steps"]]} />
  </> },
  { h: "Interview", body: <Interview ask="How would you push live updates to the browser?" answer={<>"First I ask how fast it has to be, in which direction data flows, and how many users are connected. If a delay of some seconds is fine, I poll. If only the server sends, I use server-sent events, because they are plain HTTP and the browser reconnects by itself. For both directions with little delay, I use WebSockets. In all cases, messages are stored with an id first, so that a client can catch up after a broken connection, and servers share them through pub/sub."</>}
    more={[
      ["How many WebSocket connections can one server hold?", "Tens of thousands of idle ones are possible, limited by memory and file descriptors. The real limit is usually the messages: one message to a room with 10,000 members is 10,000 sends."],
      ["Do you store every message?", "Messages of a chat, yes, before sending them. \"User is typing\" or a cursor position isn't stored: the next one replaces it anyway."],
      ["What's a known problem of SSE?", "With HTTP/1.1, browsers open at most six connections per domain, so six tabs block everything. HTTP/2 solves it. And proxies may collect the output, so buffering has to be switched off."],
      ["How do you check permissions on a WebSocket?", "Login when connecting, and a check for each subscription and each message: may this user read this room? Also check the Origin header, because browsers allow WebSocket connections from other sites."]]}
    keep="Choose the simplest option that is fast enough. Give every message an id, because every connection breaks."><Sources><a href="https://html.spec.whatwg.org/multipage/server-sent-events.html">WHATWG, Server-sent events</a></Sources></Interview> },
]} />;

const Streaming = () => <Story id="p-streaming" screens={[
  { h: "The problem: the user looks at a spinner", need: ["bench", "why"], next: "The format", body: <>
    <p>A model writes its answer piece by piece. If your backend waits for the last one, the user sees nothing for the whole time. Measure both:</p>
    <FirstBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>The answer isn't finished sooner. But the user starts to read after the first piece. The measure is the <b>time to first token</b> (TTFT). Real answers take many seconds, so the difference is much larger than here.</p>
      <p>Not everything should be streamed. If your code needs the complete result, for example JSON for a database, streaming brings nothing. Then show the progress in another way.</p></Reveal>
  </> },
  { h: "The format", need: ["chunks"], next: "Write the parser", body: <>
    <p>Most providers send server-sent events. Each event ends with an empty line:</p>
    <Code>{`event: delta
data: {"text":"Hel"}

event: delta
data: {"text":"lo"}

`}</Code>
    <p>Your code reads the response with <code>for await (const chunk of response.body)</code>. What is in one <code>chunk</code>?</p>
    <Guess k="chunks" right={2} o={[
      ["One event", <p key="1">Often, on your machine. This is why the mistake is found only in production.</p>],
      ["One line", <p key="2">The network knows nothing about lines.</p>],
      ["Any piece of the bytes", <p key="3">Yes: half an event, three events, or half of the character "é". Collect the text in a buffer, cut it at empty lines, and keep the rest. For the characters, use <code>{"new TextDecoder().decode(chunk, { stream: true })"}</code>.</p>]]} />
  </> },
  { h: "Write the parser", next: "Stop when the user leaves", body: <Lab id="be-sse"><p>The parser gets pieces of text of any size and returns the events that are complete.</p></Lab> },
  { h: "Stop when the user leaves", need: ["leave", "leavewhy"], next: "Failures in the middle", body: <>
    <p>The user reads two sentences, sees that the question was wrong and closes the page:</p>
    <LeaveBench k="leave" />
    <Reveal k="leavewhy" label="Explain the result">
      <p>Closing the connection to the browser doesn't stop your request to the model. You have to connect the two: when the client disconnects, call <code>abort()</code>, and pass the <code>signal</code> to the model call.</p>
      <Code>{`const stop = new AbortController();
req.on("close", () => stop.abort());
const stream = await callModel(messages, { signal: stop.signal });`}</Code>
      <p>The opposite can be right as well: a long agent task should continue. Then it belongs in a background job, and the page only shows its events.</p></Reveal>
  </> },
  { h: "Failures in the middle of an answer", need: ["cases"], next: "Interview", body: <>
    <p>The status 200 was sent with the first piece. After that, it can't be changed. Decide what to do:</p>
    <Buckets k="cases" groups={["Send an error event", "Save what is there", "Wait until it's complete"]} items={[
      { t: <>After half of the answer, the provider reports that it's overloaded</>, a: 0, why: "The client must be able to distinguish \"finished\" from \"broken off\". Send an event of the type error, and a done event only after a complete answer." },
      { t: <>The user stops the answer and asks a follow-up question</>, a: 1, why: "Store the partial text with the status \"stopped\". Otherwise the conversation has a gap, and the model doesn't know what the user has read." },
      { t: <>The model calls the tool <code>refund_order</code>, and its arguments arrive in pieces</>, a: 2, why: "Half of a JSON object isn't an instruction. Collect, validate against the schema, then execute." },
      { t: <>The answer has to pass a check for forbidden content</>, a: 2, why: "What was shown can't be taken back. Check the whole text, or each paragraph before you send it. This costs some of the speed." }]} />
    <p>If text appears only at the end although everything streams, something between server and browser collects it: a proxy, a compression, or a serverless platform. nginx has <code>proxy_buffering off</code> for this, or the header <code>X-Accel-Buffering: no</code>.</p>
  </> },
  { h: "Interview", body: <Interview ask="How do you stream an LLM answer from the backend to the browser?" answer={<>"The backend calls the model with streaming and passes the pieces on as server-sent events, with its own event types for text, tool calls, errors and the end. It never sends the provider's format or key to the client. When the client disconnects, the model call is aborted. At the end, the complete message and the token usage are saved, and a partial answer gets its own status. I measure the time to the first token and the total time."</>}
    more={[
      ["Why not call the model from the browser?", "The key would be public. And limits, permissions, cost control, logging and the choice of the model belong on the server."],
      ["The user reloads the page during an answer. What happens?", "In the simple version the answer is lost or stops. If it matters, generation runs in a job that stores the pieces with ids. The page connects again and continues after the last id that it has seen."],
      ["How do you handle a slow client?", "The pieces wait in a buffer. If I respect backpressure, my server reads more slowly from the model. For small texts that rarely matters, but I limit the buffer and set a maximum time."],
      ["Do serverless functions work for this?", "Often yes, but they have a maximum duration and some charge for the whole waiting time. For answers of several minutes, I use a normal server or a job."]]}
    keep="A chunk isn't an event. Buffer, cut at empty lines, and pass the abort signal on to the model."><Sources><a href="https://html.spec.whatwg.org/multipage/server-sent-events.html">WHATWG, Server-sent events</a></Sources></Interview> },
]} />;

const Events = () => <Story id="p-events" screens={[
  { h: "The problem: an order needs four other services", need: ["chain"], next: "Events", body: <>
    <p>After an order, the shop calls four other services: warehouse, invoice, email and loyalty points. Each call is part of the request, and each service works in 99.5% of the cases. How often does an order succeed?</p>
    <Guess k="chain" right={1} inOrder o={[
      ["99.5%", <p key="1">That's one service. The order needs all four.</p>],
      ["About 98%", <p key="2">Yes: 0.995<sup>4</sup>. One in 50 orders fails, sometimes because the loyalty points are down. The times add up as well.</p>],
      ["About 80%", <p key="3">Too pessimistic. It would be 80% with about 45 such services.</p>]]} />
    <p>Which of the four must happen <i>before</i> the customer gets an answer? Perhaps the warehouse, if the stock is tight. The others can happen some seconds later.</p>
  </> },
  { h: "Events instead of calls", need: ["kind"], next: "Two writes, one crash", body: <>
    <p>An <b>event</b> says that something has happened: <code>order_placed</code>. The order service publishes it once and doesn't know who listens. A <b>command</b> asks one receiver to do something: <code>send_invoice</code>.</p>
    <Table head={["", "Queue", "Publish/subscribe or log"]} rows={[
      ["Who gets a message?", "One worker", "Every group of subscribers"],
      ["Typical use", "Commands, background jobs", "Events for several teams"],
      ["After processing", "Deleted", "In a log like Kafka, it stays for days and can be read again"],
      ["Examples", "SQS, RabbitMQ, a table in Postgres", "Kafka, Google Pub/Sub, SNS"]]} />
    <Buckets k="kind" groups={["Direct call", "Event"]} items={[
      { t: <>Is this card valid? The customer waits</>, a: 0, why: "The answer decides what happens next. Use a timeout and an idempotency key." },
      { t: <>Update the search index after a product was changed</>, a: 1, why: "It can happen a second later, and the product page doesn't need to know about search." },
      { t: <>Read the price of the product for the shopping cart</>, a: 0, why: "A question needs an answer. Inside one application, it's a function call or a query." },
      { t: <>Four teams want to know about new customers</>, a: 1, why: "The fifth team subscribes, and nobody changes the code that registers customers." }]} />
  </> },
  { h: "Two writes and a crash", need: ["bench", "why"], next: "Consumers", body: <>
    <p>The order has to be saved, <i>and</i> the event has to be sent. These are two systems without a common transaction. Try three orders of the steps:</p>
    <DualBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>This is the <b>dual write</b> problem. If the database comes first, some orders never get an invoice. If the message comes first, invoices are sent for orders that don't exist.</p>
      <p>With a <b>transactional outbox</b>, the order and the event are saved in one transaction, the event as a row in the table <code>outbox</code>. A separate process sends the rows and marks them. If it crashes in between, it sends again: no message is lost, some come twice. This is <b>at-least-once delivery</b>.</p></Reveal>
  </> },
  { h: "Consumers must expect everything", need: ["order"], next: "Several steps", body: <>
    <p>Two events change an address. They arrive in the wrong order, because the first one was retried:</p>
    <Rows name="events for customer 7" head={["arrives", "version", "address"]} rows={[["1st", 5, "Bahnhofstrasse 9"], ["2nd", 4, "Hauptstrasse 1"]]} />
    <Guess k="order" right={1} o={[
      ["Save them as they come", <p key="1">Then the old address wins, and the customer's parcel goes to the wrong place.</p>],
      ["Ignore the lower version", <p key="2">Yes. An event is applied only if its own version is higher than the stored one: <code>update ... set version = $1 where version &lt; $1</code>, with the version of the arriving event as <code>$1</code>. Here 5 is already stored when version 4 arrives, and because 5 isn't smaller than 4, no row changes. This also makes duplicates harmless. Logs like Kafka keep the order for one key, if all events of a customer have the same key.</p>],
      ["Wait a few seconds and sort", <p key="3">How long is long enough? A retry can take minutes.</p>]]} />
    <p>What fails again and again goes to a <b>dead letter queue</b>, with an alert. Otherwise one broken message blocks all others behind it. For the user it means <b>eventual consistency</b>: for a moment, the systems don't agree, and the interface should say so ("invoice is being created").</p>
  </> },
  { h: "Several steps: a saga", next: "Interview", body: <><p>A trip consists of a flight, a hotel and a payment, in three systems. If the payment fails, the flight and the hotel must be cancelled. A <b>saga</b> is a sequence of local transactions, each with a <b>compensation</b> that undoes its effect. A compensation isn't a rollback: others have seen the booking, and a cancelled one remains visible.</p><Lab id="be-saga"><p>Write the core of it. In production, the progress is stored in the database, so that a crash in the middle can be continued. Tools like Temporal do exactly this.</p></Lab></> },
  { h: "Interview", body: <Interview ask="When do you use events, and what problems do they bring?" answer={<>"I use them when the sender doesn't need the result and several parts of the system react to the same fact. The sender stays fast and independent of the availability of the others. The price: the data is consistent only after a while, messages arrive twice or in another order, and a flow is harder to follow. So I use an outbox for sending, idempotent consumers with versions, a dead letter queue with an alert, and a trace id in every message."</>}
    more={[
      ["Is there exactly-once delivery?", "Not in general between two systems, because an acknowledgement can get lost. In practice it's at-least-once delivery with idempotent processing, so that the effect happens once. Kafka offers it inside Kafka, but not for an email that you send."],
      ["Kafka or a simple queue?", "A queue if one worker does a job once. Kafka if several teams read the same stream, if events must be read again later, or if there are very many. A table in Postgres with \"skip locked\" is enough for many products."],
      ["How do you change the format of an event?", "Like a public API: add fields, never rename or remove them. For a larger change, publish a new version next to the old one until nobody reads the old one."],
      ["What does an event contain: the id or all the data?", "Only the id keeps it small, but every consumer has to ask back and gets the current state, not the state at that time. All the data makes consumers independent, but couples them to the format. I take the fields that most consumers need, plus the version."]]}
    keep="Save the event in the same transaction as the data. Expect every message twice and out of order." /> },
]} />;

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const integration: Part[] = [
  part("be-webhooks", "Webhooks", "Webhooks", "Another company calls your server. Check who it is, and process each message once.", <Webhooks />),
  part("be-uploads", "File uploads", "File uploads", "Presigned URLs, large files, and why you can't trust what users upload.", <Uploads />),
  part("be-realtime", "Real-time updates", "Real-time updates", "Polling, server-sent events and WebSockets, and what happens when a connection breaks.", <Realtime />),
  part("be-stream", "Streaming LLM answers", "Streaming LLM answers", "Show the answer while it's written, stop paying when the user leaves, and handle failures in the middle.", <Streaming />),
  part("be-events", "Events", "Events between services", "Pub/sub, the outbox, consumers that survive duplicates, and sagas.", <Events />),
];
