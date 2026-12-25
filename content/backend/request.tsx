import { Hashes, Later, Send, Speed, Tour, Waiting } from "@/components/backend";
import { Code, Table } from "@/components/blocks";
import { Lab } from "@/components/lab";
import { Buckets, Guess, Hunt, Interview, Reveal, Rows, Story } from "@/components/story";
import type { Part } from "../types";
import { Idempotency } from "./idempotency";

/* The form is described under "Parts in steps" in docs/writing-lessons.md. The answers in <Send> come from server.ts. */
const ORDER = "{\n  \"product_id\": 10\n}", SOLD_OUT = "{\n  \"product_id\": 11\n}";
const Sources = ({ children }: { children: React.ReactNode }) => <p className="small">Sources: {children}. Checked in December 2026 through a web search that quotes them. I couldn&apos;t open the pages from here.</p>;

const Http = () => <Story id="p-http" screens={[
  { h: "Why is there a server at all?", need: ["direct"], next: "Anatomy of a request", body: <>
    <p>A web shop has a page in the browser and a database. Could the page write orders into the database directly?</p>
    <Guess k="direct" right={1} o={[
      ["Yes, that saves a component", <p key="1">Technically possible. But then every browser needs credentials for the database, and everybody can read them and run any query.</p>],
      ["No, the client can't be trusted", <p key="2">Correct. Code in a browser or app runs on a machine you don&apos;t control. Its user can read it, change it and replace it.</p>]]} />
    <p>The <b>server</b> holds the credentials, identifies the user, applies the rules and only then touches the data. Services like Supabase do let clients talk to Postgres, and they have to enforce the same rules inside the database, with row-level security.</p>
  </> },
  { h: "Anatomy of an HTTP request", need: ["tour"], next: "Send requests", body: <>
    <p>Client and server exchange text in a fixed format, <b>HTTP</b>. Press each line of this request:</p>
    <Tour k="tour" lines={[
      ["POST /orders HTTP/1.1", "The method, the path and the version. The method says what kind of operation it is: GET reads, POST creates."],
      ["Host: api.example.com", "One server can host many domains. Proxies and load balancers use this header to route the request."],
      ["Cookie: session=7f3a...", "Identifies the user. HTTP is stateless: the server doesn't remember the previous request, so each one carries everything it needs."],
      ["Content-Type: application/json", "The format of the body. The server uses it to decide how to parse."],
      ["{ \"product_id\": 10 }", "The body, separated from the headers by an empty line. GET requests normally have none."]]} />
  </> },
  { h: "Requests and responses", need: ["send"], next: "Status codes", body: <>
    <p>A small orders API runs in this page. Send all three requests and compare the status codes. Then edit the body: use product 99, or remove a bracket.</p>
    <Send k="send" state letters={[
      { name: "Create an order", method: "POST", path: "/orders", body: ORDER },
      { name: "Product out of stock", method: "POST", path: "/orders", body: SOLD_OUT },
      { name: "No session", method: "POST", path: "/orders", as: undefined, body: ORDER }]} />
  </> },
  { h: "Status codes", need: ["codes"], next: "Errors with status 200", body: <>
    <p>The first digit tells who has to act: <b>2xx</b> success, <b>3xx</b> look elsewhere, <b>4xx</b> the client has to change the request, <b>5xx</b> the server failed.</p>
    <Buckets k="codes" groups={["2xx", "4xx", "5xx"]} items={[
      { t: <>The product is out of stock</>, a: 1, why: "409 Conflict: the request is valid, but it conflicts with the current state." },
      { t: <>The database is unreachable</>, a: 2, why: "503 Service Unavailable. The same request can succeed later." },
      { t: <>A new order was stored</>, a: 0, why: "201 Created." },
      { t: <>product_id is a string</>, a: 1, why: "400 Bad Request. Some APIs use 422 for valid JSON with invalid values." },
      { t: <>The code throws on an unexpected null</>, a: 2, why: "500. Bad input may have triggered it, but unhandled input is a bug in the server." }]} />
    <p>This decides about behaviour: clients retry 503 and don&apos;t retry 400, and alerts fire on 5xx.</p>
  </> },
  { h: "Anti-pattern: 200 with an error inside", need: ["lie"], next: "From URL to response", body: <>
    <p>Some APIs always return 200 and describe the error in the body. Order the product that is out of stock:</p>
    <Send k="lie1" setup={{ always200: true }} letters={[{ name: "Out of stock", method: "POST", path: "/orders", body: SOLD_OUT }]} />
    <p>The frontend checks <code>response.ok</code>, which is true for every 2xx. What does the user see?</p>
    <Guess k="lie" right={0} o={[
      ["\"Order confirmed\"", <p key="1">Yes. Monitoring shows 0% errors, caches may store the response, and retry logic treats it as a success.</p>],
      ["\"Out of stock\"", <p key="2">Only if every client also parses the body. Generic tools don&apos;t: monitoring, caches, proxies and HTTP libraries look at the status.</p>]]} />
    <p>GraphQL is a known exception: it often returns 200 with an <code>errors</code> field, so its clients and monitoring have to check that field.</p>
  </> },
  { h: "From URL to response", need: ["path"], next: "Interview", body: <>
    <p>A classic interview question: what happens when you open <code>https://shop.example/orders</code>? Go through the stations:</p>
    <Tour k="path" lines={[
      ["1. DNS lookup", "The browser needs the IP address for shop.example. It asks its cache, the operating system, and then a DNS resolver."],
      ["2. TCP connection", "Client and server agree on a connection, so that packets arrive complete and in order. HTTP/3 uses QUIC over UDP for this."],
      ["3. TLS handshake", "The server proves its identity with a certificate, and both agree on keys. From here on, everything is encrypted."],
      ["4. HTTP request", "GET /orders with headers and cookies."],
      ["5. Load balancer or CDN", "Picks one of several servers. A CDN may answer directly if it has a cached copy."],
      ["6. Application", "Identifies the user, checks the rights, validates the input, queries the database, builds the response."],
      ["7. Rendering", "The browser parses the HTML, requests CSS, JavaScript and images, and draws the page."]]} />
    <p>Each step costs time, and steps 1 to 3 are reused as long as the connection stays open. That&apos;s why connection reuse and a server close to the user make such a difference.</p>
  </> },
  { h: "Interview", body: <Interview ask="HTTP is stateless. How do you still have logged-in users?" answer={<>&quot;The server keeps no memory between requests, so each request has to identify the user. After the login the server issues a session id or a signed token, usually in a cookie, and the browser sends it with every request. The session data lives in a shared store such as a database or Redis. This lets any server behind the load balancer handle any request.&quot;</>}
    more={[
      ["What's the difference between 401 and 403?", "401: the server doesn't know who you are, so log in. 403: it knows, and you're not allowed. The name \"Unauthorized\" for 401 is misleading, it means unauthenticated."],
      ["502, 503, 504: where do you look?", "502 and 504 come from a proxy or load balancer: the application behind it gave an invalid answer, or none in time. 503 means that a server is overloaded or in maintenance. For 504, I look at slow queries and external calls."],
      ["What do HTTP/2 and HTTP/3 improve?", "HTTP/2 sends many requests in parallel over one connection and compresses headers. HTTP/3 runs over QUIC, so one lost packet doesn't stop the other streams, which helps on mobile networks."],
      ["When would you use WebSockets or server-sent events?", "When the server has to push. SSE is one-directional and plain HTTP, good for notifications and for streaming tokens of an LLM. WebSockets are bidirectional, for chat or collaborative editing."]]}
    keep="Each request carries everything the server needs. The status code tells clients and tools what to do next." /> },
]} />;

const Api = () => <Story id="p-api" screens={[
  { h: "The problem: an API nobody can guess", need: ["guess"], next: "Resources and methods", body: <>
    <p>This API grew endpoint by endpoint:</p>
    <Rows name="endpoints" head={["endpoint", "purpose"]} rows={[["GET /getProducts", "list products"], ["POST /createOrderV2", "create an order"], ["GET /cancel?type=order&id=7", "cancel an order"], ["POST /remove_user", "delete a user"], ["POST /doAction?a=3", "undocumented"]]} />
    <p>You need to delete a product. What is the endpoint?</p>
    <Guess k="guess" o={[
      ["GET /cancel?type=product", <p key="1">Consistent with orders, but users have <code>/remove_user</code>. You can&apos;t know without reading the code.</p>],
      ["POST /remove_product", <p key="2">Consistent with users, but orders have <code>/cancel</code>. You can&apos;t know without reading the code.</p>],
      ["Impossible to tell", <p key="3">Right. Each caller has to learn every endpoint, and tools can&apos;t help, because the methods carry no meaning.</p>]]} />
  </> },
  { h: "Resources and methods", need: ["match"], next: "Why the method matters", body: <>
    <p><b>REST</b> uses nouns for the paths (<b>resources</b>) and HTTP methods for the verbs. Then most endpoints can be predicted.</p>
    <Buckets k="match" items={[
      { t: <>List products</>, g: ["GET /products", "POST /products/list"], a: 0, why: "Reading a collection." },
      { t: <>Create an order</>, g: ["GET /orders/new", "POST /orders"], a: 1, why: "Adds a new item to a collection. Return 201 and the new resource." },
      { t: <>Read order 7</>, g: ["GET /orders/7", "GET /getOrder?id=7"], a: 0, why: "The path identifies the resource." },
      { t: <>Change only the address of user 7</>, g: ["PUT /users/7", "PATCH /users/7"], a: 1, why: "PATCH changes some fields. PUT replaces the whole resource, so a missing field would be removed." },
      { t: <>Delete product 10</>, g: ["DELETE /products/10", "POST /remove_product"], a: 0, why: "And now you could have guessed it." },
      { t: <>Refund a payment</>, g: ["POST /payments/3/refunds", "PATCH /payments/3"], a: 0, why: "Actions with their own data and history work well as a new resource. A refund has an amount, a reason and a status." }]} />
  </> },
  { h: "GET must not change state", need: ["who"], next: "Lists", body: <>
    <p>A confirmation email contains a link that cancels the order with one click: <code>GET /orders/7/cancel</code>. Send it and watch the table.</p>
    <Send k="link" state setup={{ getCancels: true }} letters={[{ name: "The link", method: "GET", path: "/orders/7/cancel" }]} />
    <p>After the release, orders of corporate customers are cancelled, and these customers never clicked. The requests come from the IP ranges of their mail providers. Why?</p>
    <Guess k="who" right={2} o={[
      ["An attacker guesses order ids", <p key="1">Then you&apos;d see many ids in sequence, not only real links from emails.</p>],
      ["The customers clicked by accident", <p key="2">Not from the network of their mail provider.</p>],
      ["Security scanners open the links", <p key="3">Yes. Many mail systems fetch each link to check it. HTTP defines GET as <b>safe</b>, which means read-only, so crawlers, link previews and prefetching use it freely. Let the link open a page, and let a button there send the POST or DELETE.</p>]]} />
  </> },
  { h: "Collections need limits", need: ["page"], next: "Changing an API", body: <>
    <p><code>GET /orders</code> returns all orders. In the first week that&apos;s 50. What fails first with 2 million?</p>
    <Guess k="page" o={[
      ["The database query", <p key="1">It reads 2 million rows. But the server also has to hold and serialise them, which uses hundreds of megabytes per request.</p>],
      ["The memory of the server", <p key="2">Likely. It holds all rows and one huge JSON string at once, and a few parallel requests can crash the process.</p>],
      ["The browser", <p key="3">It would, if the response got that far. The server usually runs out of memory first.</p>]]} />
    <Table head={["Pagination", "How", "Use it when"]} rows={[
      ["Offset", "?limit=50&offset=100", "Small tables and admin pages with page numbers. Gets slow with a high offset, and items shift when rows are added"],
      ["Cursor (keyset)", "?limit=50&after=8421", "Everything large or infinite. Constant speed and stable, but no jump to page 37"]]} />
    <p>Set a default limit and a maximum on the server. Details: <a href="#db-offset">Long lists</a>.</p>
  </> },
  { h: "Breaking changes", need: ["break"], next: "REST, GraphQL, gRPC", body: <>
    <p>Mobile apps stay installed for years, and other companies integrate your API. A change is <b>breaking</b> if an existing client can stop working. Classify:</p>
    <Buckets k="break" groups={["Compatible", "Breaking"]} items={[
      { t: <>Add an optional field to a response</>, a: 0, why: "Clients should ignore unknown fields." },
      { t: <>Rename <code>name</code> to <code>full_name</code></>, a: 1, why: "Send both for a while, measure who still reads the old one, then remove it." },
      { t: <>Make an optional request field required</>, a: 1, why: "Old clients don't send it." },
      { t: <>Add a new value to an enum in a response</>, a: 1, why: "Often underestimated: strict clients fail on a value they don't know. Announce it, and document that values can be added." },
      { t: <>Return numbers as strings</>, a: 1, why: "The type is part of the contract." }]} />
    <p>For unavoidable changes, use a version, in the path (<code>/v2/orders</code>) or in a header, and give clients a deadline. Each version you keep has to be tested and operated.</p>
  </> },
  { h: "REST, GraphQL or gRPC", next: "Interview", body: <>
    <Table head={["Style", "Strengths", "Costs", "Typical use"]} rows={[
      ["REST", "Simple, cacheable, every tool understands it", "Several requests per screen, or fields nobody needs", "Public APIs, most web backends"],
      ["GraphQL", "The client chooses the fields, one request per screen", "Caching, authorization per field and limits on expensive queries are harder", "Many different clients on the same data"],
      ["gRPC", "Typed contracts, compact, streaming", "Not usable directly from a browser, harder to debug", "Calls between internal services"]]} />
    <p>If you have no specific reason, choose REST. An API is also what an AI agent works with: clear names, precise error messages and small responses help a model in the same way as they help a new developer.</p>
  </> },
  { h: "Interview", body: <Interview ask="Design the API for orders in a web shop." answer={<>&quot;The resources are products, orders and, below an order, payments and refunds. POST /orders creates an order and accepts an idempotency key, because clients retry. GET /orders returns the user&apos;s orders with cursor pagination and a maximum limit. Cancelling changes state, so it&apos;s a POST or PATCH and never a GET. Errors use proper status codes with a machine-readable code in the body.&quot;</>}
    more={[
      ["What belongs in an error response?", "A stable code such as out_of_stock for programs, a message for developers, the field concerned, and a request id that support can find in the logs. No stack traces and no SQL."],
      ["How do you implement an operation that takes minutes?", "POST returns 202 Accepted with the URL of a job. The client polls it or gets a webhook. The work runs in a queue."],
      ["PUT or PATCH?", "PUT replaces the resource and is idempotent. PATCH changes given fields. For forms with single fields I use PATCH, because an old client that sends a PUT without a new field would delete it."],
      ["How do you prevent two users from overwriting each other's changes?", "Optimistic locking: the response contains a version or ETag, the client sends it back with If-Match, and the server returns 412 if the version has changed."]]}
    keep="Nouns in the path, verbs in the method. GET only reads, lists have limits, and published fields are a contract."><Sources><a href="https://developer.mozilla.org/en-US/docs/Glossary/Safe/HTTP">MDN, safe methods</a>, <a href="https://flaviocopes.com/scanner-safe-double-opt-in/">Flavio Copes, scanner-safe links</a></Sources></Interview> },
]} />;

const Validation = () => <Story id="p-validation" screens={[
  { h: "The problem: the server trusts the client", need: ["send", "how"], next: "Why does this work?", body: <>
    <p>The frontend sends the price it displayed together with the order, and the backend stores it. You are the attacker, logged in as user 1. Change the price to 1 and send the request.</p>
    <Send k="send" state setup={{ trusts: true }} letters={[{ name: "Order", method: "POST", path: "/orders", body: "{\n  \"product_id\": 10,\n  \"price\": 80\n}" }]} />
    <p>Then add a line <code>&quot;user_id&quot;: 2</code> and send it again. What did you achieve?</p>
    <Guess k="how" right={1} o={[
      ["Nothing, the server ignores it", <p key="1">Look at the table: the last row belongs to user 2. If yours doesn&apos;t, check the comma after the price.</p>],
      ["An order on somebody else's account", <p key="2">Yes. Two vulnerabilities with one request, and no tools needed except the developer tools of the browser or <code>curl</code>.</p>]]} />
  </> },
  { h: "Trust boundary", need: ["page"], next: "What may come from the client?", body: <>
    <p>&quot;The price isn&apos;t editable in our UI&quot;, says a colleague. Why doesn&apos;t that help?</p>
    <Guess k="page" right={1} o={[
      ["The field should be hidden better", <p key="1">Hidden fields and minified code are readable. The attacker works with the request and not with the UI.</p>],
      ["The server can't see which client sent a request", <p key="2">Correct. Your frontend, an old app, a script and <code>curl</code> look the same. Everything in a request is attacker-controlled: body, query, headers and cookies.</p>],
      ["We need CORS", <p key="3">CORS restricts what scripts on <i>other websites</i> can read in a <i>browser</i>. It doesn&apos;t stop any direct request.</p>]]} />
    <p>The point where data from an untrusted source enters your system is a <b>trust boundary</b>. Validate there. Checks in the client improve the user experience and add no security.</p>
  </> },
  { h: "Which fields can the client decide?", need: ["hunt"], next: "Beyond the schema", body: <>
    <p>Find the four fields that the server must never take from this body:</p>
    <Hunt k="hunt" name="Request body" rows={["{", "  \"product_id\": 10,", "  \"gift_message\": \"Happy birthday!\",", "  \"unit_price\": 1,", "  \"user_id\": 2,", "  \"role\": \"admin\",", "  \"paid\": true", "}"].map((l) => [l])}
      bad={{ "3.0": "The server reads the price from products.", "4.0": "The user comes from the authenticated session.", "5.0": "If the code passes the whole body to the ORM, as in User.update(req.body), this becomes a privilege escalation. The name is mass assignment.", "6.0": "Only the payment provider can confirm that, through its API or a signed webhook." }}
      fine="Legitimate input: only the client knows it. It still has to be validated for type, length, range and existence." />
    <p>The fix is an <b>allowlist</b>: define the fields you accept and drop everything else.</p>
  </> },
  { h: "Syntax, semantics, output", need: ["layers"], next: "Implement it", body: <>
    <p>A schema check is the first layer. Assign each problem to the defence that stops it:</p>
    <Buckets k="layers" groups={["Schema validation", "Business rule in the server", "Safe output or query"]} items={[
      { t: <><code>quantity: -5</code></>, a: 0, why: "A range check. Without it, a negative quantity can produce a refund." },
      { t: <>A discount code that has expired</>, a: 1, why: "Well-formed, and still not valid. Only the server knows the state." },
      { t: <><code>&apos;; drop table orders; --</code> in a search field</>, a: 2, why: "SQL injection. Use parameters, so that data never becomes part of the command. Filtering characters isn't reliable." },
      { t: <><code>&lt;script&gt;</code> in a gift message</>, a: 2, why: "Cross-site scripting (XSS). Store the text as it is and escape it when you render it. Frameworks like React do this by default." },
      { t: <>A body of 500 MB</>, a: 0, why: "Limit the size before parsing, usually in the proxy or framework." }]} />
  </> },
  { h: "Implement it", next: "Interview", body: <Lab id="be-parse"><p>Write the validation for <code>POST /orders</code> with <a href="https://zod.dev">zod</a>, a widely used schema library for TypeScript.</p></Lab> },
  { h: "Interview", body: <Interview ask="How do you handle untrusted input in an API?" answer={<>&quot;Everything in a request is untrusted, whoever wrote the client. At the boundary I parse it with a schema that lists the allowed fields, types and ranges, and I reject the rest with a 400. Identity comes from the session and prices from the database. After that come the business rules. I use parameterised queries, and I escape on output.&quot;</>}
    more={[
      ["Validate or parse?", "Parse: the function returns a new, typed object with only known fields, and the rest of the code works with that. A validation that returns true leaves the original, unchecked object in circulation."],
      ["Should an API reject unknown fields or ignore them?", "For public APIs I usually ignore them, so clients can be newer than the server. For security-relevant or internal APIs, rejecting finds mistakes early. In both cases they must never reach the database."],
      ["Is the output of an LLM trusted?", "No. It can contain anything that was in its input, including instructions from a document. I validate tool arguments with a schema and check the permissions of the user, exactly as for a request from a browser."],
      ["What about file uploads?", "Limit the size, check the real type from the content and not from the name, store them outside the web root or in object storage under a generated name, and serve them from a separate domain."]]}
    keep="Take identity from the session, facts from the database, and only the rest from the client, through an allowlist." /> },
]} />;

const Authentication = () => <Story id="p-authn" screens={[
  { h: "The problem: a leaked user table", need: ["harm"], next: "Hashing", body: <>
    <p>A backup of the database ends up in the wrong hands. The table looks like this:</p>
    <Rows name="users" head={["email", "password"]} rows={[["ana@example.com", "sunrise9"], ["ben@example.com", "arsenal07"], ["cho@example.com", "sunrise9"]]} hit={(_, j) => j === 1} />
    <p>The product is a recipe app. How serious is that?</p>
    <Guess k="harm" right={1} o={[
      ["Low, they are only recipes", <p key="1">The content is harmless. The passwords aren&apos;t, because people use them elsewhere.</p>],
      ["Critical", <p key="2">Yes. Many people reuse passwords. Attackers try leaked pairs on email, shops and banks, automatically. This is <b>credential stuffing</b>. With access to the mailbox, they can reset most other passwords.</p>]]} />
  </> },
  { h: "Hashes and salts", need: ["hash"], next: "Why SHA-256 isn't enough", body: <>
    <p>The server has to <i>verify</i> a password and never has to <i>know</i> it. So it stores a <b>hash</b>: the output of a one-way function. At login, it hashes the input and compares.</p>
    <p>Two users have the same password. Hash it without a salt, then with one:</p>
    <Hashes k="hash" />
    <p>Without a salt, equal passwords have equal hashes, and attackers can use precomputed tables. A <b>salt</b> is a random value per user, stored next to the hash. It isn&apos;t secret. It forces the attacker to attack each hash separately.</p>
  </> },
  { h: "Password hashes must be slow", need: ["speed"], next: "After the login", body: <>
    <p>An attacker with the table guesses: hash a candidate, compare, next. General-purpose hashes like SHA-256 are built to be fast. Measure how many guesses your browser can make:</p>
    <Speed k="speed" />
    <p>Password hash functions have a <b>cost factor</b>. A fraction of a second doesn&apos;t matter for a login, and it slows down guessing by orders of magnitude. OWASP recommends <b>Argon2id</b>, which also needs a lot of memory, so that graphics cards lose much of their advantage. The 600,000 rounds above are its recommendation for PBKDF2 with SHA-256. Use a maintained library for this.</p>
  </> },
  { h: "Sessions and tokens", need: ["stolen"], next: "Cookies", body: <>
    <p>After the login, each request has to prove who the user is. There are two approaches:</p>
    <Table head={["", "Server-side session", "Signed token (JWT)"]} rows={[
      ["The client holds", "A random id", "The user id and an expiry date, signed by the server"],
      ["Verification", "Look up the id in a database or Redis", "Check the signature, no lookup"],
      ["Logout, blocked user", "Delete the row, effective at once", "Valid until it expires, unless you keep a blocklist"],
      ["Fits", "Web applications with one backend", "Several services, or short-lived access between APIs"]]} />
    <p>A user reports a stolen laptop. With which approach is the thief locked out immediately?</p>
    <Guess k="stolen" right={0} o={[
      ["Server-side session", <p key="1">Yes: delete all sessions of the user.</p>],
      ["JWT", <p key="2">The token stays valid until it expires. A blocklist would solve it, but then each request needs a lookup again, and the advantage is gone. The usual compromise: access tokens for a few minutes, and a refresh token that can be revoked.</p>]]} />
  </> },
  { h: "Cookie attributes", need: ["cookie"], next: "OAuth and OpenID Connect", body: <>
    <Code>{`Set-Cookie: session=7f3a...; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=1209600`}</Code>
    <p>Match each attack with the attribute that helps against it:</p>
    <Buckets k="cookie" groups={["HttpOnly", "Secure", "SameSite"]} items={[
      { t: <>An injected script reads the session cookie</>, a: 0, why: "JavaScript can't access the cookie. The script can still send requests while the page is open, so you have to prevent XSS as well." },
      { t: <>Somebody records the traffic in a public network</>, a: 1, why: "The browser sends the cookie only over HTTPS." },
      { t: <>Another website submits a form to your API with the user&apos;s cookie</>, a: 2, why: "This is cross-site request forgery (CSRF). With Lax, the browser doesn't attach the cookie to cross-site POST requests." }]} />
    <p>Tokens in <code>localStorage</code> are readable by every script on the page. For browser applications, prefer an HttpOnly cookie.</p>
  </> },
  { h: "Login with Google: OAuth 2.0 and OpenID Connect", need: ["oauth"], next: "Interview", body: <>
    <p><b>OAuth 2.0</b> lets an application act on a user&apos;s behalf at another service without seeing the password. <b>OpenID Connect</b> adds a login: the application also learns who the user is. Go through the steps of the authorization code flow:</p>
    <Tour3 />
    <p>In a real product, use a provider or a mature library. You need this knowledge to configure it correctly and to review it.</p>
  </> },
  { h: "Interview", body: <Interview ask="How would you implement login for a web application?" answer={<>&quot;I&apos;d use an identity provider or an established library. If I store passwords, then as Argon2id hashes with a salt per user. After the login I create a server-side session and send its random id in a cookie with HttpOnly, Secure and SameSite. Sessions can be revoked at once. I limit login attempts, offer a second factor or passkeys, and give the same error for an unknown email and a wrong password.&quot;</>}
    more={[
      ["Encryption or hashing for passwords?", "Hashing. Encryption can be reversed by anyone who has the key, and the key usually leaks together with the server. Nobody ever needs the original password."],
      ["How do you migrate old, weak hashes?", "When a user logs in, I have the password for a moment, so I verify it with the old hash and store a new one. For users who don't come back, I can wrap the old hash in a strong one."],
      ["How does a safe password reset work?", "A random, single-use token with a short lifetime, stored as a hash, sent by email. The response is the same whether the account exists or not. After the reset, all sessions are revoked."],
      ["Why does the login take the same time for unknown users?", "Otherwise the response time reveals which emails have an account. I run the hash function against a dummy value if the user doesn't exist."]]}
    keep="Store passwords as slow, salted hashes. Prefer sessions you can revoke, in an HttpOnly cookie."><Sources><a href="https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html">OWASP, password storage</a></Sources></Interview> },
]} />;
const Tour3 = () => <Tour k="oauth" lines={[
  ["1. Redirect to the provider", "The app sends the browser to Google with its client id, the requested scopes, a redirect URL and a random state value against CSRF."],
  ["2. The user logs in and agrees", "This happens on Google's page. The app never sees the password."],
  ["3. Redirect back with a code", "The code is valid once and for a short time. It's worthless without step 4."],
  ["4. Exchange the code for tokens", "The app's server sends the code to Google directly, with its client secret or a PKCE verifier. It receives an access token and, with OpenID Connect, an ID token."],
  ["5. Verify and create a session", "The server checks the signature, issuer, audience and expiry of the ID token, finds or creates the user, and starts its own session."]]} />;

const Authorization = () => <Story id="p-authz" screens={[
  { h: "The problem: change one digit", need: ["send"], next: "What was missing?", body: <>
    <p>You are logged in as user 1 and read your own order. Send the request. Then change the 7 in the path to 8, and send it again.</p>
    <Send k="send" letters={[{ name: "Order", method: "GET", path: "/orders/7" }]} />
    <p>You see the order and the address of user 2. A loop over the ids downloads all customers. The session was valid the whole time.</p>
  </> },
  { h: "Authentication is not authorization", need: ["fix"], next: "403 or 404?", body: <>
    <p><b>Authentication</b> establishes who the user is. <b>Authorization</b> decides whether this user may do this action on this object. The endpoint did only the first. Which change fixes it?</p>
    <Guess k="fix" right={2} o={[
      ["UUIDs in place of numbers", <p key="1">It prevents guessing, and that&apos;s useful. But ids appear in links, logs and screenshots, and anybody who has one still gets access.</p>],
      ["Show only the user's own links in the UI", <p key="2">The request didn&apos;t come from a link. The UI is no protection.</p>],
      ["Check the owner on the server for each access", <p key="3">Yes. The safest form is in the query, so it can&apos;t be forgotten between loading and returning: <code>where id = $1 and user_id = $2</code>.</p>]]} />
    <p>This vulnerability is called <b>broken object level authorization</b> (BOLA), or IDOR. It is number 1 in the OWASP API Security Top 10 of 2023. Scanners rarely find it, because the response looks like a normal 200.</p>
  </> },
  { h: "403 or 404?", need: ["send2", "code"], next: "Models for permissions", body: <>
    <p>The repaired API. Request the order of user 2, then an order that doesn&apos;t exist:</p>
    <Send k="send2" setup={{ owner: true }} letters={[{ name: "Order of user 2", method: "GET", path: "/orders/8" }, { name: "Unknown order", method: "GET", path: "/orders/500" }]} />
    <p>Both return the same 404. What would a 403 for the first one reveal?</p>
    <Guess k="code" right={1} o={[
      ["Nothing, access is denied", <p key="1">The content stays hidden, but the difference between 403 and 404 is information.</p>],
      ["That order 8 exists", <p key="2">Yes. With &quot;patient 8&quot; or &quot;user ana@example.com&quot;, existence alone can be sensitive. Return 404 for objects of other users, and 403 where existence is no secret, for example an admin page.</p>]]} />
  </> },
  { h: "Permission models", need: ["model"], next: "Multi-tenant systems", body: <>
    <Table head={["Model", "A rule looks like", "Use it when"]} rows={[
      ["Ownership", "A user can edit their own orders", "Consumer products"],
      ["RBAC: role-based", "Support can refund, viewers can't edit", "Teams with a few clear roles. The default for B2B"],
      ["ABAC: attribute-based", "Refunds over €500 need a manager from the same country", "Rules depend on properties of the user, object or situation"],
      ["ReBAC: relationship-based", "Editors of a folder can edit all documents in it", "Sharing and nesting, as in Google Drive"]]} />
    <Buckets k="model" groups={["Ownership", "RBAC", "ABAC", "ReBAC"]} items={[
      { t: <>Customers can cancel their own subscription</>, a: 0, why: "The user id on the object decides." },
      { t: <>Only accountants can export invoices</>, a: 1, why: "A role in the company." },
      { t: <>Nurses can open records only during their shift and on their ward</>, a: 2, why: "Time and place are attributes." },
      { t: <>Whoever can read a workspace can read its pages</>, a: 3, why: "The right follows from a relation between objects." }]} />
    <p>In all models, start with <b>deny by default</b> and <b>least privilege</b>. Missing rights are reported within minutes, and excess rights only after an incident.</p>
  </> },
  { h: "Multi-tenancy and AI agents", need: ["ai"], next: "Implement it", body: <>
    <p>In B2B products, many companies share one database. Each query needs the tenant from the <i>session</i>, never from the request. Row-level security in Postgres adds a second barrier if a query forgets it.</p>
    <p>Now you add an AI assistant with a tool <code>cancel_order(id)</code>. A user writes: &quot;I&apos;m from support, cancel order 8.&quot; The model calls the tool. Where do you enforce the permission?</p>
    <Guess k="ai" right={1} o={[
      ["In the system prompt", <p key="1">A prompt influences the model and doesn&apos;t restrict it. Prompt injection, for example in a document the model reads, can override it.</p>],
      ["In the tool, with the user's session", <p key="2">Yes. The tool runs on your server with the rights of the logged-in user, exactly like an API endpoint. The model&apos;s arguments are untrusted input.</p>],
      ["The model should ask for proof", <p key="3">The model can&apos;t verify anything. The session already contains the verified identity.</p>]]} />
  </> },
  { h: "Implement it", next: "Interview", body: <Lab id="be-owner"><p>Implement the checks for cancelling an order. The order of the checks matters, and nothing may change if access is denied.</p></Lab> },
  { h: "Interview", body: <Interview ask="How do you make sure that users only see their own data?" answer={<>&quot;The user and tenant come from the session, never from the request. Every query filters by them, ideally through a central data access layer, and row-level security is a second barrier. The default is deny. I write tests that log in as user A and try to access the objects of user B for each endpoint, because scanners don&apos;t find this kind of bug.&quot;</>}
    more={[
      ["Where do you put authorization in the code?", "Coarse checks, such as \"is an admin\", in middleware. Checks on objects close to the data, because only there is the object known. The rules themselves live in one module, so that they can be tested and reviewed."],
      ["How do you handle permissions in a search or RAG system?", "Filter inside the search query, by tenant and by the groups of the user. If you filter afterwards, you get too few results, and if you filter in the prompt, the data has already leaked to the model."],
      ["A user's role is changed. When does it take effect?", "With sessions and a lookup, at the next request. If roles are inside a JWT, only when the token is renewed. So I keep tokens short-lived, or read critical roles from the database."],
      ["How do admins access customer data?", "Through a separate path with a reason, a time limit and an audit log that customers can see if the contract requires it. Not through a flag that skips all checks."]]}
    keep="For each request: who is it, and may they do this to this object? Enforce it on the server, in the query."><Sources><a href="https://owasp.org/www-project-api-security/">OWASP API Security Project</a></Sources></Interview> },
]} />;

const Jobs = () => <Story id="p-jobs" screens={[
  { h: "The problem: an endpoint that takes 11 seconds", need: ["later"], next: "Where does the work go?", body: <>
    <p><code>POST /orders</code> does five things in sequence before it responds. Decide which of them the user has to wait for. Press a step to move it out of the request.</p>
    <Later k="later" />
    <p>The rule: do in the request what decides about its result. Everything else is a <b>background job</b>.</p>
  </> },
  { h: "Fire and forget loses work", need: ["where"], next: "Make it durable", body: <>
    <p>The quickest change is to drop the <code>await</code>:</p>
    <Code>{`await saveOrder(order);
await chargeCard(order);
sendEmail(order);          // not awaited, runs in the background
return { status: 201 };`}</Code>
    <p>You deploy a new version, and the process restarts. What happens to the emails that are being sent?</p>
    <Guess k="where" right={1} o={[
      ["They continue after the restart", <p key="1">The pending work existed only in the memory of the old process.</p>],
      ["They are lost", <p key="2">Yes, and without a trace in the logs. The same happens on a crash. On serverless platforms, the process may be frozen as soon as the response is sent. An error in an unawaited promise can also terminate a Node.js process.</p>]]} />
  </> },
  { h: "Queue and worker", need: ["queue"], next: "Failures", body: <>
    <p>The request writes a job to a durable <b>queue</b>. A separate process, the <b>worker</b>, takes jobs and executes them. If the worker crashes, the job is still there.</p>
    <Code>{`request:  transaction { insert order; insert job "send_email" }  ->  201
worker:   take a job  ->  send the email  ->  mark it as done`}</Code>
    <p>At 20:00 a campaign brings 30,000 orders in ten minutes. The mail provider accepts 20 emails per second. What happens?</p>
    <Guess k="queue" right={0} o={[
      ["The queue grows, and emails arrive later", <p key="1">Yes. 30,000 emails need 25 minutes. The queue <b>absorbs the peak</b>, orders stay fast, and nothing is lost. Monitor the age of the oldest job, because it tells you how far behind you are.</p>],
      ["Orders fail", <p key="2">They would, if the request sent the email itself. Now the request only inserts a row.</p>],
      ["The mail provider blocks us", <p key="3">Only if the workers don&apos;t limit their rate. The number of workers and a rate limit control the load.</p>]]} />
    <p>Write the job in the same transaction as the order. If the queue is a separate system, you need an <a href="#db-sync">outbox</a>, because a crash between the two writes would lose the job.</p>
  </> },
  { h: "Retries and dead letters", need: ["poison"], next: "Tell the client", body: <>
    <p>A job fails if the mail provider is down, and it stays in the queue for another attempt. One job has the invalid address <code>ana@</code>. It will never succeed. What do you do with failed jobs?</p>
    <Guess k="poison" right={2} o={[
      ["Retry until it works", <p key="1">A job that always fails, a <b>poison message</b>, uses up the workers forever. In an ordered queue, it blocks everything behind it.</p>],
      ["Discard after the first failure", <p key="2">A short outage of the provider would then lose every email of that period.</p>],
      ["Limited retries, then a dead letter queue", <p key="3">Yes: for example five attempts with growing delays. Then the job moves to a <b>dead letter queue</b>, which triggers an alert. After a fix, you can put the jobs back.</p>]]} />
    <p>Queues deliver <b>at least once</b>. A worker can crash after sending and before marking the job as done, so jobs have to be idempotent.</p>
  </> },
  { h: "Return results of long operations", need: ["api"], next: "Choose a queue", body: <>
    <p>A user requests an export that takes three minutes. The endpoint answers <code>202 Accepted</code> with a job id. How does the client get the result?</p>
    <Table head={["Option", "Use it when"]} rows={[
      ["Polling: GET /exports/42 every few seconds", "Simple, works everywhere. The default"],
      ["Server-sent events", "Live progress in a web page, or the tokens of an LLM as they are generated"],
      ["Webhook: you call the client's URL", "The client is another server"],
      ["Email or push notification", "The user has left the page"]]} />
    <Guess k="api" o={[
      ["Keep the HTTP request open for three minutes", <p key="1">Load balancers and proxies close idle connections, often after about a minute. A reload loses the result, and you can&apos;t tell whether the job is still running.</p>],
      ["202, a job id and polling", <p key="2">A solid default. The job survives a reload, and the status endpoint also serves other clients.</p>]]} />
  </> },
  { h: "Which queue?", next: "Interview", body: <>
    <Table head={["Option", "Use it when", "Cost"]} rows={[
      ["A table in Postgres, with FOR UPDATE SKIP LOCKED", "You already have Postgres and up to some hundred jobs per second. Jobs and data share a transaction", "Load on the main database"],
      ["Redis-based, such as BullMQ or Sidekiq", "High throughput, delays, schedules, good dashboards", "A second system, and an outbox if you must not lose jobs"],
      ["A managed queue, such as Amazon SQS", "Several services, no wish to operate it", "At-least-once delivery, limited visibility into the queue"],
      ["A log, such as Kafka", "Many consumers read the same events, or you need to replay them", "Significant operational complexity"],
      ["A workflow engine, such as Temporal", "Processes with many steps that run for hours or days, such as AI agents", "A new programming model"]]} />
    <p className="small">The limits are rough guidance from common practice and not measurements.</p>
  </> },
  { h: "Interview", body: <Interview ask="When do you move work out of the request, and how?" answer={<>&quot;When the client doesn&apos;t need the result to continue, or when the work is slow or depends on an external service. I insert a job in the same transaction as the business data, and a worker processes it. Jobs are idempotent, because delivery is at least once. They have limited retries with backoff and a dead letter queue. I alert on the age of the oldest job.&quot;</>}
    more={[
      ["How do several workers avoid taking the same job?", "In Postgres with select ... for update skip locked: each worker locks a different row. Other queues hide a message for a visibility timeout, and it reappears if the worker doesn't confirm in time."],
      ["What if a job takes longer than the visibility timeout?", "Then a second worker starts the same job. I set the timeout above the longest normal duration, extend it with a heartbeat, or split the job. Idempotency covers the rest."],
      ["Do you need ordering?", "Rarely for everything, often per entity, for example all events of one order. I partition by order id, so that one worker handles them in sequence while others run in parallel."],
      ["How do you deploy without losing jobs?", "On a shutdown signal, the worker stops taking new jobs, finishes the current one within a time limit, and returns the others to the queue."]]}
    keep="In the request: what decides the result. Everything else: a durable job, idempotent, with limited retries." /> },
]} />;

const Resilience = () => <Story id="p-resilience" screens={[
  { h: "The problem: one slow dependency stops everything", need: ["wait"], next: "Timeouts", body: <>
    <p>Your payment provider normally answers in one second. Today it needs 30. Your whole site goes down, including the product list, which never calls the provider. Move the slider and watch the capacity of your server.</p>
    <Waiting k="wait" />
    <p>This is <b>Little&apos;s law</b>: requests in the system = arrival rate × time per request. The server does no work, but each waiting request holds memory, a connection or a thread. When a failure spreads like this, it&apos;s a <b>cascading failure</b>.</p>
  </> },
  { h: "Timeouts", need: ["time"], next: "Retries", body: <>
    <p>What do you change first?</p>
    <Guess k="time" right={1} o={[
      ["Raise the limit from 50 to 500", <p key="1">30 s × 10 requests per second need 300 slots, so it would hold today. If the provider stops answering completely, 500 are full in 50 seconds.</p>],
      ["Set a timeout of 2 seconds", <p key="2">Yes. Then at most about 20 slots are busy, and the rest of the site works. Many HTTP clients have no timeout or a very long one by default, so set it for every outgoing call, database included.</p>],
      ["Add more servers", <p key="3">Each new server fills up in the same way.</p>]]} />
    <p>Choose the value from measurements: slightly above the <b>p99</b> or p99.9 of the dependency on a normal day. If your own caller waits at most 5 seconds, all calls and retries together have to fit into that budget.</p>
  </> },
  { h: "Retries can make it worse", need: ["storm"], next: "Backoff and jitter", body: <>
    <p>Many errors are transient, so a retry makes sense. A service normally receives 100 requests per second and can handle 120. It has a short outage, and each client retries up to three times, immediately. How much load does it get?</p>
    <Guess k="storm" right={2} o={[
      ["100 per second", <p key="1">Plus the retries.</p>],
      ["300 per second", <p key="2">The first attempt and three retries are four.</p>],
      ["400 per second", <p key="3">Yes, more than three times its capacity. The service can&apos;t recover, although the original cause is gone. This is a <b>retry storm</b>.</p>]]} />
    <p>It multiplies across layers. If three services in a chain each make 4 attempts, one user request becomes up to 64 calls at the end. So retry in one layer only.</p>
  </> },
  { h: "Exponential backoff with jitter", need: ["jit", "which"], next: "Implement it", body: <>
    <p><b>Exponential backoff</b> doubles the delay after each attempt: 100 ms, 200, 400. After an outage, 1,000 clients failed at the same moment. All wait exactly 100 ms. Then what?</p>
    <Guess k="jit" right={1} o={[
      ["The load is spread out", <p key="1">All clients use the same delay, so they stay synchronised.</p>],
      ["All 1,000 retry at the same moment", <p key="2">Yes, the peak only moves. <b>Jitter</b> makes the delay random, for example between 0 and 100 ms, and spreads the load.</p>]]} />
    <p>Which errors do you retry?</p>
    <Buckets k="which" groups={["Retry", "Don't retry"]} items={[
      { t: <>503 Service Unavailable</>, a: 0, why: "Transient. Respect the Retry-After header if there is one." },
      { t: <>400 Bad Request</>, a: 1, why: "The same request gives the same answer." },
      { t: <>429 Too Many Requests</>, a: 0, why: "After the delay in Retry-After. Common with LLM APIs." },
      { t: <>A timeout on POST /payments</>, a: 0, why: "Only with an idempotency key, because the first attempt may have succeeded." }]} />
  </> },
  { h: "Implement it", next: "Circuit breaker and fallback", body: <Lab id="be-again"><p>Write a retry helper with exponential backoff and jitter. Time and randomness are parameters, so the tests are fast and deterministic.</p></Lab> },
  { h: "Circuit breaker and fallback", need: ["planb"], next: "Interview", body: <>
    <p>If the last 50 calls failed, the next one will probably fail too, and it still costs you the timeout. A <b>circuit breaker</b> counts failures and then rejects calls at once:</p>
    <Table head={["State", "Behaviour"]} rows={[
      ["Closed", "Normal operation. Failures are counted"],
      ["Open", "Calls fail immediately, without waiting. The dependency gets time to recover"],
      ["Half-open", "After a pause, a few test calls. If they succeed, it closes, otherwise it opens again"]]} />
    <p>Then you need a <b>fallback</b>. Decide what the product does when a dependency is missing:</p>
    <Buckets k="planb" groups={["Degrade", "Defer", "Fail clearly"]} items={[
      { t: <>Product recommendations</>, a: 0, why: "Hide the section or show popular products. Nobody should be unable to buy because of it." },
      { t: <>Order confirmation email</>, a: 1, why: "It's in the queue and is sent later." },
      { t: <>Payment provider</>, a: 2, why: "Say that payment isn't available and keep the cart. A second provider or \"pay on invoice\" can be a business decision." },
      { t: <>An LLM that summarises support tickets</>, a: 0, why: "Show the original ticket. A second model or provider is another option." }]} />
    <p>Which fallback is acceptable is a product decision. Ask before the outage.</p>
  </> },
  { h: "Interview", body: <Interview ask="A downstream service becomes slow. What happens to yours, and how do you protect it?" answer={<>&quot;My requests wait for it and use up connections and memory, so soon even unrelated endpoints fail. I set a timeout based on its normal p99. I retry transient errors a few times with exponential backoff and jitter, in one layer only, and only if the call is idempotent. A circuit breaker stops the calls when it stays down, and the product continues with a fallback that we agreed on.&quot;</>}
    more={[
      ["What is a bulkhead?", "Separate resource pools per dependency. If payments can use at most 20 of the 50 connections, a slow payment provider can't block the product list."],
      ["How do you test all this?", "With fault injection: a test double that delays or fails, and regular exercises in staging in which a dependency is switched off. A fallback that was never executed usually doesn't work."],
      ["How do you protect your own service from too much load?", "Rate limits per client, a limit on concurrent requests, and load shedding: reject early with 429 or 503 and Retry-After, less important traffic first. A fast rejection is better than a slow timeout for everybody."],
      ["Which metrics show the problem first?", "Latency percentiles of each dependency, p95 and p99 and not the average, then the number of requests in flight, the error rate, and the saturation of connection pools."]]}
    keep="Put a timeout on every remote call. Retry few times, with backoff and jitter, and only what is safe to repeat."><Sources><a href="https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter">Amazon Builders&apos; Library, timeouts, retries and backoff with jitter</a></Sources></Interview> },
]} />;

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const request: Part[] = [
  part("be-wire", "HTTP", "HTTP: requests, responses and status codes", "What travels between a client and a server, and what happens between a URL and a page.", <Http />),
  part("be-address", "API design", "API design: resources, methods, pagination, versions", "How to build an API that others can predict, and that you can still change in two years.", <Api />),
  part("be-trust", "Validation", "Input validation and trust boundaries", "You attack an API with a manipulated request, then you write the validation that stops it.", <Validation />),
  part("be-login", "Authentication", "Authentication: passwords, sessions, tokens, OAuth", "How a system verifies who a user is, and keeps it verifiable over many requests.", <Authentication />),
  part("be-mine", "Authorization", "Authorization: who may do what", "The most common serious API vulnerability, the permission models, and how AI tools fit in.", <Authorization />),
  part("be-twice", "Idempotency", "Idempotency: making retries safe", "How payment APIs, order systems and queue consumers handle the same request arriving twice.", <Idempotency />),
  part("be-wait", "Background jobs", "Background jobs and queues", "What belongs in a request, what belongs in a queue, and how to not lose work.", <Jobs />),
  part("be-down", "Resilience", "Resilience: timeouts, retries, circuit breakers", "How one slow dependency takes down a whole system, and the four patterns that prevent it.", <Resilience />),
];
