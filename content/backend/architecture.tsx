import { Code, Table } from "@/components/blocks";
import { Designer } from "@/components/design";
import { Lab } from "@/components/lab";
import { Buckets, Guess, Hunt, Interview, Reveal, Rows, Story } from "@/components/story";
import type { Part } from "../types";

/* Parts in steps, see docs/writing-lessons.md. The decisions of the three cases are in designs.ts. */
const Styles = () => <Story id="p-styles" screens={[
  { h: "The problem: one small change, four deployments", need: ["sort"], next: "What you give up", body: <>
    <p>A startup with eight engineers split its product into 14 services. Now an order needs a new field "delivery note". The team changes the services order, cart, warehouse and email, and has to deploy them in the right order on the same day.</p>
    <p>What is this architecture?</p>
    <Guess k="sort" right={2} o={[
      ["A good microservice architecture", <p key="1">The promise of microservices is that a team can change and deploy its service <i>alone</i>. That is missing here.</p>],
      ["A monolith", <p key="2">A monolith would need one change and one deployment.</p>],
      ["A distributed monolith", <p key="3">Yes. The parts depend on each other as in a monolith, and are connected by a network that can fail. It has the disadvantages of both.</p>]]} />
  </> },
  { h: "What changes when a call goes over the network", need: ["lost", "why"], next: "Three styles", body: <>
    <p>In one process, <code>placeOrder()</code> calls <code>reserveStock()</code>. After the split, the same line is an HTTP request. What did you get for free before?</p>
    <Buckets k="lost" groups={["Still free", "Now your job"]} items={[
      { t: <>Both changes happen or none</>, a: 1, why: "There's no common transaction any more. You need an outbox or a saga." },
      { t: <>The call always returns</>, a: 1, why: "It can time out, and you don't know whether it was executed. You need timeouts, retries and idempotency keys." },
      { t: <>The compiler checks the parameters</>, a: 1, why: "The other service can be a different version. You need contracts and compatible changes." },
      { t: <>One stack trace shows the whole way</>, a: 1, why: "You need request ids and distributed tracing." },
      { t: <>You can write clean functions with clear names</>, a: 0, why: "Exactly. Good boundaries don't need a network." }]} />
    <Reveal k="why" label="What you get in return">
      <p>Teams that deploy independently. Parts that scale separately, such as video processing on GPU machines. Failures that stay in one part, if you have built it carefully. Different languages where it matters. These are mostly solutions for problems of <i>large organisations</i>.</p></Reveal>
  </> },
  { h: "Three styles, and when to use each", need: ["match"], next: "Find the boundaries", body: <>
    <Table head={["Style", "What it is", "Use it when"]} rows={[
      ["Monolith", "One application, one deployment, one database", "The start of nearly every product"],
      ["Modular monolith", "One deployment, but modules with clear interfaces and their own tables", "The product grows, one to about five teams"],
      ["Microservices", "Services with their own data and their own deployment", "Many teams block each other, or parts have very different needs"]]} />
    <Buckets k="match" groups={["Monolith", "Modular monolith", "Separate service"]} items={[
      { t: <>Three founders look for their first customers</>, a: 0, why: "The product will change completely. The cheapest way to change it is one code base." },
      { t: <>Four teams work in one repository and break each other's code</>, a: 1, why: "They need boundaries: modules that can only be used through their public functions, checked by a tool. Splitting comes later, if at all." },
      { t: <>The PDF conversion needs much memory and crashes twice a day</>, a: 2, why: "A good reason to split off this one part. It has another load, another risk and a small interface." },
      { t: <>Machine learning in Python, the product in TypeScript</>, a: 2, why: "Two languages with different libraries. A small service with one or two endpoints is normal here." }]} />
    <p>Shopify runs its core as a large modular monolith. So "monolith" doesn't mean small or old.</p>
  </> },
  { h: "Find the boundaries", need: ["cut"], next: "Split an old system", body: <>
    <p>You want to divide a shop into modules. Which division needs the fewest changes across modules when a feature is added?</p>
    <Guess k="cut" right={1} o={[
      ["By technical layer: controllers, services, database access", <p key="1">Every feature touches all three. This is a layout inside a module and not a division into modules.</p>],
      ["By business area: catalogue, orders, payments, shipping", <p key="2">Yes. "Gift wrapping" changes orders and nothing else. In domain-driven design, such an area is called a <b>bounded context</b>. The word "product" can mean something different in each: a text with pictures in the catalogue, a weight in shipping.</p>],
      ["By table: a module for customers, one for products, one for orders", <p key="3">Then every action needs all of them. "Place an order" would have no home.</p>]]} />
    <p>The hard rule is about data: <b>a module never reads the tables of another one</b>. As soon as two parts share tables, neither can change its schema alone, whether they run in one process or in two.</p>
  </> },
  { h: "Split an old system", need: ["way"], next: "Interview", body: <>
    <p>A monolith is ten years old, and management wants a complete new version in 18 months. What do you suggest?</p>
    <Guess k="way" right={0} o={[
      ["Replace it in small parts, one by one", <p key="1">Yes, behind the same address. This is the <b>strangler fig</b> pattern: a proxy sends <code>/invoices</code> to the new part and everything else to the old one. Each step brings a benefit, can be undone, and the project can stop at any time.</p>],
      ["Write everything new, then switch", <p key="2">For 18 months, users get nothing new, while the old system has to be maintained and changes further. Hundreds of rules exist only in the old code, and nobody remembers why. These projects often fail.</p>],
      ["Leave it, never change a running system", <p key="3">It may be right for a part that nobody has to change. Where every change takes weeks, the costs grow each year.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="Monolith or microservices for a new product?" answer={<>"A modular monolith. In the beginning we don't know the right boundaries, and moving code between modules is easy, between services it's expensive. I keep modules by business area, with public functions and their own tables. I'd split off a service when there's a concrete reason: teams block each other, or a part has another load, another language or other security needs. Microservices solve organisational problems, and they bring network failures and distributed data."</>}
    more={[
      ["How do you enforce module boundaries?", "With a tool in CI that forbids imports of internal files, with separate database schemas and roles, and with a person responsible for each module. Without checks, boundaries disappear within months."],
      ["What belongs in the first service that you split off?", "Something with a small interface, few shared tables and a clear benefit, such as sending emails or converting files. Not the core of the business."],
      ["Two services need the same customer data. What do you do?", "One owns it. The other asks through the API, or keeps a copy of the fields it needs, updated through events. It never reads the other database directly."],
      ["What does Conway's law say?", "Systems get the structure of the organisation that builds them. If one team owns three services, they'll grow together. So I plan the boundaries of teams and of systems together."]]}
    keep="Good boundaries first, the network only for a concrete reason. A module owns its data." /> },
]} />;

const Structure = () => <Story id="p-structure" screens={[
  { h: "The problem: a rule that can't be tested", need: ["lines"], next: "Separate decision and action", body: <>
    <p>A refund endpoint has grown over two years. You want to change one rule: refunds up to 30 days, not 14. Press the lines that contain a business rule:</p>
    <Hunt k="lines" name="Endpoint" rows={["app.post('/refunds', async (req, res) => {", "  const order = await db.orders.find(req.body.id);", "  if (Date.now() - order.paidAt > 14 * DAY) return res.status(422).end();", "  const user = await db.users.find(order.userId);", "  const cents = user.plan === 'pro' ? order.cents : order.cents - 500;", "  await payments.refund(order.ref, cents);", "  if (cents > 100_000) await slack.send('#finance', order.id);", "  await db.orders.update(order.id, { status: 'refunded' });"].map((x) => [x])}
      bad={{ "2.0": "The time limit. To test it, you need a database, a web server and a clock that you can change.", "4.0": "The fee depends on the plan.", "6.0": "Large refunds are reported. This rule is hidden between two technical calls." }}
      fine="This line gets data, stores data or calls another system. It's technical." />
    <p>Three rules in eight lines, mixed with five technical calls. The same rules are probably also in the admin area, slightly different.</p>
  </> },
  { h: "Separate the decision from the action", need: ["test"], next: "Write it", body: <>
    <p>Divide the code into three steps: load the data, <b>decide</b>, act. The decision is a pure function. It gets everything as a parameter, also the time, and returns what should happen:</p>
    <Code>{`const [order, user] = await load(orderId);              // 1. load
const decision = decideRefund(order, user, new Date()); // 2. decide, no I/O
if (!decision.ok) return problem(422, decision.reason);
await carryOut(decision);                               // 3. act`}</Code>
    <p>How do you now test "on day 31, a refund is refused"?</p>
    <Guess k="test" right={0} o={[
      ["Call decideRefund with two dates", <p key="1">Yes. One line, no mock, less than a millisecond. You can test all combinations. This style is called <b>functional core, imperative shell</b>.</p>],
      ["Change the clock of the test server", <p key="2">That was necessary before. Now the time is a parameter.</p>],
      ["Mock the database and the payment provider", <p key="3">The decision doesn't know them any more.</p>]]} />
  </> },
  { h: "Write it", next: "Direction of dependencies", body: <Lab id="be-decide"><p>Take the rules out of the endpoint. The result is data, so the caller can store it, show it, or ask for an approval first.</p></Lab> },
  { h: "Direction of dependencies", need: ["arrow"], next: "How much structure?", body: <>
    <p>The rules shouldn't know which database or which provider you use. In a <b>ports and adapters</b> structure, also called hexagonal architecture, the core defines what it needs as an interface, and the outside implements it:</p>
    <Code>{`// core: says what it needs
export type Payments = { refund(ref: string, cents: number, key: string): Promise<void> };

// outside: one implementation for each provider, and one for tests
export const stripePayments = (client: Stripe): Payments => ({ ... });`}</Code>
    <p>Where is such an interface worth it?</p>
    <Buckets k="arrow" groups={["Worth it", "Too much"]} items={[
      { t: <>The payment provider</>, a: 0, why: "You need a stand-in for tests, and a second provider is realistic." },
      { t: <>The language model</>, a: 0, why: "Models change every few months. One place for retries, costs and recording is useful from the first day." },
      { t: <>Postgres, "in case we change the database one day"</>, a: 1, why: "It rarely happens, and the interface hides what makes Postgres useful: transactions, constraints, joins. Put the queries into functions with good names, that's enough." },
      { t: <>The clock</>, a: 0, why: "A parameter now is the smallest interface there is, and it makes time testable." },
      { t: <>A helper function that formats a price</>, a: 1, why: "It has one implementation and no I/O. Call it directly." }]} />
  </> },
  { h: "How much structure?", need: ["amount"], next: "Interview", body: <>
    <p>A colleague suggests for a new CRUD endpoint: controller, service, repository, an interface for each, a factory and three mapping classes. The service only calls the repository. Your opinion?</p>
    <Guess k="amount" right={1} o={[
      ["Yes, consistency is more important", <p key="1">Consistency has a value. But every reader opens eight files to find one query, and every new field changes all of them.</p>],
      ["Handler and query are enough for now", <p key="2">Yes, until there are rules. A layer that only passes things on has a cost and no benefit. Add the structure when the first rule appears. That's a small change if handler and query are clean.</p>],
      ["Everything in one file for the whole service", <p key="3">The opposite extreme. Group by feature: everything about refunds in one folder.</p>]]} />
    <Rows name="a layout that works for many products" head={["folder", "content"]} rows={[["refunds/http.ts", "parse, login, status codes"], ["refunds/rules.ts", "pure decisions"], ["refunds/store.ts", "queries"], ["shared/", "very little"]]} />
  </> },
  { h: "Interview", body: <Interview ask="How do you structure the code of a backend service?" answer={<>"By feature, not by technical type, so that a change stays in one folder. Within a feature, I separate three things: the HTTP layer with validation and status codes, the business rules as pure functions, and the access to database and other systems. Rules get data and the current time as parameters, which makes them easy to test. I put interfaces in front of external providers, where I need a stand-in. For simple endpoints without rules, I leave layers out."</>}
    more={[
      ["What do you think of clean architecture?", "Its main idea is right: rules shouldn't depend on frameworks or databases. Many projects copy all its layers without having rules that need protection. I take the direction of dependencies and as few layers as possible."],
      ["Where do transactions belong?", "In the function that carries out the use case, because it knows what belongs together. Not in a single query function, and not in the pure rules."],
      ["How do you handle errors?", "Expected results, such as \"too late for a refund\", are return values that the caller has to handle. Unexpected ones, such as a lost connection, are exceptions, caught in one place and turned into a 500 with a request id."],
      ["When do you remove duplicated code?", "When it is the same rule, so both places must always change together. Two pieces that only look the same today will develop separately, and a common function would soon be full of parameters."]]}
    keep="Load, decide, act. Keep the decision free of I/O, and add structure where there are rules." /> },
]} />;

/** The three cases have the same steps: questions, numbers, decisions, failures, interview. */
const CasePay = () => <Story id="p-case-pay" screens={[
  { h: "The task", need: ["ask"], next: "The numbers", body: <>
    <p><b>"Design the checkout and payments of an online shop."</b> This is all you get. In an interview, the first five minutes are for questions. Which answers would change your design?</p>
    <Buckets k="ask" groups={["Changes the design", "Ask later"]} items={[
      { t: <>Which countries and payment methods?</>, a: 0, why: "A bank transfer takes days. So \"paid\" can't be the direct result of a request." },
      { t: <>Who stores the card data?</>, a: 0, why: "The answer should be: a provider. If not, security rules determine the whole system." },
      { t: <>Is there a marketplace with several sellers per order?</>, a: 0, why: "Then one payment is divided among several receivers, and the ledger becomes much more important." },
      { t: <>Which colour does the button have?</>, a: 1, why: "Obvious here. In real interviews, people lose minutes with details of the interface." },
      { t: <>Which programming language?</>, a: 1, why: "The design is the same in all of them. Mention yours in one sentence." }]} />
    <p>Assume: one shop, Europe, cards and bank transfer, a payment provider, one million orders per month.</p>
  </> },
  { h: "The numbers", need: ["load"], next: "Decide", body: <>
    <p>One million orders per month. At peak times, ten times more than on average. How many payments per second?</p>
    <Guess k="load" right={0} inOrder o={[
      ["About 4", <><p key="1">Yes: 1,000,000 ÷ 30 days ÷ 86,400 seconds is 0.4 per second, times 10. One Postgres server handles far more. So the difficult part of this task isn't load. It is <b>correctness</b>, and you should say that.</p></>],
      ["About 400", <p key="2">That would be 100 times more. A month has about 2.6 million seconds, so one million per month is less than one per second.</p>],
      ["About 40,000", <p key="3">That's in the range of the largest card networks in the world.</p>]]} />
  </> },
  { h: "Decide", next: "What if it fails?", body: <><p>Five decisions. Each choice shows its consequence, and you can change it at any time.</p><Designer id="payments" /></> },
  { h: "What if it fails?", need: ["fail"], next: "Interview", body: <>
    <p>A good interviewer now attacks your design. Which part of it handles each failure?</p>
    <Buckets k="fail" groups={["Idempotency key", "Webhook and job", "Unique constraint"]} items={[
      { t: <>The customer presses "Pay" twice</>, a: 0, why: "Both requests carry the key of the same payment. The provider charges once." },
      { t: <>The customer pays and closes the browser before the return page</>, a: 1, why: "The webhook reports success, independent of the browser." },
      { t: <>Your server was restarted while the webhook arrived</>, a: 1, why: "The provider sends it again. If that fails as well, the job asks about all payments that are open for more than 15 minutes." },
      { t: <>A bug starts a second payment with a new key for the same order</>, a: 2, why: "Only one successful payment per order can be stored. The second one causes an error that alerts you, and is refunded." }]} />
  </> },
  { h: "Interview", body: <Interview ask="Explain your payment design in one minute." answer={<>"Card data goes directly to the provider. Our API saves an order and a payment as pending, and calls the provider with the payment id as idempotency key. The result comes through a signed webhook, which we store and process once. A job asks about payments that stay open, and a nightly comparison finds differences. Every movement of money is an entry in a ledger that is never changed. The load is small, so everything is in one Postgres database, and I spend the effort on correctness."</>}
    more={[
      ["Which statuses does an order have, and who may change them?", "Pending, paid, failed, cancelled. Only the processing of provider events sets paid. Each change is one conditional update, for example from pending to paid, so an old event can't change a cancelled order."],
      ["How do you handle partial refunds?", "Each refund is its own entry in the ledger with its own idempotency key. A check makes sure that the sum of refunds isn't larger than the payment, with a lock on the payment row during the check."],
      ["What do you monitor?", "The share of successful payments per method and country, the age of the oldest pending payment, unprocessed webhooks, and the differences of the nightly comparison. A falling success rate is a call at night."],
      ["How do you store money?", "As an integer in the smallest unit, with the currency. Never as a floating point number. And not every currency has two decimal places, for example the yen has none."]]}
    keep="Save before you call, repeat safely, and believe only the provider. Money is added to a ledger, never edited." /> },
]} />;

const CaseNotify = () => <Story id="p-case-notify" screens={[
  { h: "The task", need: ["ask"], next: "The numbers", body: <>
    <p><b>"Design a notification system."</b> It sounds small and appears in many interviews, because it has queues, limits, retries and users with wishes. Which requirement has the largest influence?</p>
    <Buckets k="ask" groups={["Changes the design", "Detail"]} items={[
      { t: <>Password codes must arrive within seconds, newsletters may take hours</>, a: 0, why: "Two classes with different promises. This leads to separate queues." },
      { t: <>Is a duplicate worse than a missing message?</>, a: 0, why: "It decides what happens after a crash. The answer differs by type." },
      { t: <>Users can choose the channel for each type</>, a: 0, why: "So the decision about the channel must be in one place, and as late as possible." },
      { t: <>The logo in the email</>, a: 1, why: "A template." }]} />
    <p>Assume: 5 million users, email, push and SMS, 10 million notifications per day, and sometimes a campaign to 500,000 people.</p>
  </> },
  { h: "The numbers", need: ["load"], next: "Decide", body: <>
    <p>10 million per day are about 116 per second on average. The email provider allows 100 per second, and a campaign puts 500,000 messages into the queue at once. How long does it take to send them?</p>
    <Guess k="load" right={1} inOrder o={[
      ["About 8 minutes", <p key="1">That would need 1,000 per second.</p>],
      ["About 83 minutes", <p key="2">Yes: 500,000 ÷ 100 = 5,000 seconds. More workers don't help, because the limit is on the other side. So the question is what else waits during these 83 minutes.</p>],
      ["About 14 hours", <p key="3">With 10 per second.</p>]]} />
    <p>The average already shows a second problem: 116 per second is more than 100. If all of them were emails, the queue would grow for ever. You need a higher limit, or fewer emails.</p>
  </> },
  { h: "Decide", next: "What if it fails?", body: <><p>Five decisions. Each choice shows its consequence, and you can change it at any time.</p><Designer id="notify" /></> },
  { h: "What if it fails?", need: ["fail"], next: "Interview", body: <>
    <Buckets k="fail" groups={["Retry later", "Never retry", "Alert a person"]} items={[
      { t: <>The provider answers with 429 or 503</>, a: 0, why: "Temporary. Increase the pause each time, and respect Retry-After." },
      { t: <>The address doesn't exist (hard bounce)</>, a: 1, why: "It will never work, and repeated attempts harm the reputation of your domain. Mark the address." },
      { t: <>The oldest urgent message has waited for five minutes</>, a: 2, why: "Users can't log in. This is a symptom that needs somebody now." },
      { t: <>A login code whose 10 minutes are over</>, a: 1, why: "A message can expire. Give each type a time limit and skip it afterwards." }]} />
  </> },
  { h: "Interview", body: <Interview ask="Explain your notification design in one minute." answer={<>"The product writes a notification with a type and data in the same transaction as the business change. A worker looks up the user's settings and creates one delivery per channel. Urgent and bulk messages have separate queues and separate shares of the provider's limit. Each delivery has an id that serves as idempotency key, is retried with growing pauses, and expires. Many events of the same kind are collected into a summary. Bounces come back through webhooks and block the address."</>}
    more={[
      ["How do you prevent somebody from getting a message at 3 a.m.?", "The settings contain the time zone and quiet hours. The worker sets next_try to the morning. Security messages ignore quiet hours."],
      ["How do you send a message to all 5 million users?", "Not by inserting 5 million rows in one request. A job reads the users in pages of some thousand, inserts deliveries, and remembers its position, so that it can continue after a crash."],
      ["Push arrives late or never. What can you do?", "Push services give no guarantee of delivery. For important things, the app also shows an inbox from the database, and an email follows if the message wasn't read."],
      ["Would you buy this instead?", "Often yes. There are services for templates, channels and settings. I'd keep the interface in our code and the user's consent in our database, so that we can change the service."]]}
    keep="Say what happened, and let one place decide who hears about it, where and when. Never let bulk block urgent." /> },
]} />;

const CaseDocs = () => <Story id="p-case-docs" screens={[
  { h: "The task", need: ["ask"], next: "The numbers", body: <>
    <p><b>"Design the backend for an assistant that answers questions about uploaded documents."</b> The typical question for AI product engineers. What should you ask first?</p>
    <Buckets k="ask" groups={["Changes the design", "Ask later"]} items={[
      { t: <>Who may see which document?</>, a: 0, why: "Permissions have to be part of the search. They can't be added later in the prompt." },
      { t: <>How large are the documents, and how many are there per question?</>, a: 0, why: "One contract of 20 pages can go into the prompt completely. 10,000 documents need a search." },
      { t: <>What does a wrong answer cost?</>, a: 0, why: "A wrong lunch menu or a wrong dose. It decides on sources, on refusals and on human checks." },
      { t: <>May data leave the EU?</>, a: 0, why: "It limits the choice of provider and region." },
      { t: <>Which embedding model?</>, a: 1, why: "It can be changed later if you store the original text. Measure before you discuss it." }]} />
    <p>Assume: 500 companies, 20,000 users per day with 10 questions each, documents up to 300 pages, answers with sources.</p>
  </> },
  { h: "The numbers", need: ["cost"], next: "Decide", body: <>
    <p>200,000 questions per day. Each one sends about 6,000 tokens and receives 400. As an example price, take 3 dollars per million input tokens and 15 dollars per million output tokens. What does a day cost?</p>
    <Guess k="cost" right={2} inOrder o={[
      ["About 50 dollars", <p key="1">Calculate the input again: 200,000 × 6,000 is 1.2 billion tokens.</p>],
      ["About 500 dollars", <p key="2">Closer, but still too low.</p>],
      ["About 4,800 dollars", <><p key="3">Yes. Input: 1,200 million × 3 = 3,600 dollars. Output: 80 million × 15 = 1,200 dollars.</p><p>So the largest cost is the context. Better selected passages, a cache for repeated parts and a smaller model for simple questions save more than any server optimisation.</p></>]]} />
    <p>And the time: if an answer takes 8 seconds and at peak 20 questions per second arrive, 160 answers run at the same time (Little's law). For your server that's easy, because it only waits. Check whether the provider's limits allow it.</p>
  </> },
  { h: "Decide", next: "What if it fails?", body: <><p>Five decisions. Each choice shows its consequence, and you can change it at any time.</p><Designer id="docs" /></> },
  { h: "What if it fails?", need: ["fail"], next: "Interview", body: <>
    <Buckets k="fail" groups={["Handled by the job", "Handled by the stream", "Found by evaluation"]} items={[
      { t: <>Page 180 of a PDF can't be read</>, a: 0, why: "Mark this page as failed, continue with the others, and show the user what is missing. Without a hint, the assistant would say \"the document doesn't mention it\"." },
      { t: <>The model breaks off in the middle of an answer</>, a: 1, why: "An error event. The partial text is stored with the status failed, and the reserved budget is corrected." },
      { t: <>After a change of the prompt, answers quote the wrong page more often</>, a: 2, why: "No exception, no error in the logs. Only saved questions with known answers show it before your users do." },
      { t: <>A worker is restarted after 200 of 300 pages</>, a: 0, why: "The progress is stored per page, so it continues at page 201." }]} />
  </> },
  { h: "Interview", body: <Interview ask="Explain your design for the document assistant in one minute." answer={<>"Documents go directly to object storage. A job extracts text, splits it and calculates embeddings, with progress per page. For a question, the API checks the permission and the budget, searches only the passages that this user may see, and calls the model. The answer is streamed as events with sources. Text, sources, prompt version, model and cost are stored for each answer. The model has no rights of its own, so an instruction hidden in a document can't do harm. An evaluation with saved questions runs before every change."</>}
    more={[
      ["How do you reduce hallucinations?", "Good passages first, because most wrong answers come from a bad search. The model has to name its source, and the code checks that the quoted passage exists. If the search finds nothing suitable, the answer is \"not found in your documents\"."],
      ["When don't you need a vector search?", "If the relevant documents fit into the context at an acceptable price, or if people search for exact terms such as contract numbers. Then full text search is better. Often a combination of both wins."],
      ["A customer wants all data deleted. What has to happen?", "Files, text, embeddings, stored conversations, caches and logs, and what the provider keeps according to its contract. It only works if every table has the id of the organisation from the beginning."],
      ["How do you keep the provider exchangeable?", "One module for model calls with our own types, prompts stored per model, and the evaluation as a test for the change. The code is the smaller part. The prompts and the quality take the time."]]}
    keep="The code decides what the model may see, do and spend. The model only writes the answer."><p className="small">The prices are an example to calculate with, not the price of a certain model.</p></Interview> },
]} />;

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const architecture: Part[] = [
  part("be-styles", "Architecture styles", "Monolith, modules, microservices", "What a network between two functions costs, and when it's worth it.", <Styles />),
  part("be-structure", "Code structure", "The structure of the code", "Separate rules from I/O, so that you can test and change them.", <Structure />),
  part("be-case-pay", "Case: payments", "Case: checkout and payments", "Low load, high damage. A design in which every step can fail and nobody pays twice.", <CasePay />),
  part("be-case-notify", "Case: notifications", "Case: a notification system", "Email, push and SMS for five million users, without waking them at night.", <CaseNotify />),
  part("be-case-docs", "Case: AI documents", "Case: an assistant for documents", "Uploads, search with permissions, streaming, budgets and failures in one system.", <CaseDocs />),
];
