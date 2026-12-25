import { Tunnel } from "@/components/backend";
import { Aloud, Code, Table } from "@/components/blocks";
import { Lab } from "@/components/lab";
import { Buckets, Explain, Guess, Keep, Reveal, Story } from "@/components/story";
import { Play } from "../db/bits";

/* The style that is being tried: proper terms first, real systems, and an interview at the end. No characters. */
export const Idempotency = () => <Story id="again" screens={[
  { h: "The problem: a timeout tells you nothing", need: ["see", "why"], next: "Which requests can be retried?", body: <>
    <p>A client sends <code>POST /payments</code> and the connection times out. There are two possible causes. The request never reached the server, or the server processed it and the <b>response</b> got lost.</p>
    <p>Simulate both, then send a request that succeeds. Compare what the client knows with what the database contains.</p>
    <Tunnel k="see" />
    <Reveal k="why" label="Explain the result">
      <p>The client sees the same timeout in both cases. If it retries after a lost response, the customer pays twice. If it doesn&apos;t retry after a lost request, the payment never happens.</p>
      <p>And retries happen whether you plan them or not: users click again, HTTP clients and mobile SDKs retry on their own, and message queues deliver a message more than once. So the server has to handle duplicates.</p></Reveal>
  </> },
  { h: "Idempotent operations", need: ["methods"], next: "Make POST safe to retry", body: <>
    <p>An operation is <b>idempotent</b> if running it several times leaves the system in the same state as running it once. Those you can retry freely. Classify these:</p>
    <Buckets k="methods" groups={["Idempotent", "Not idempotent"]} items={[
      { t: <><code>GET /orders/7</code></>, a: 0, why: "It only reads. HTTP calls such methods safe, and every safe method is idempotent." },
      { t: <><code>PUT /users/7/email</code> with the new address</>, a: 0, why: "It sets a value. After the first call, repeating it changes nothing." },
      { t: <><code>DELETE /orders/7</code></>, a: 0, why: "The second call may return 404, but the state is the same: the order is gone. Idempotency is about the state, the response may differ." },
      { t: <><code>POST /payments</code></>, a: 1, why: "Each call creates a new payment. HTTP makes no promise for POST." },
      { t: <><code>update accounts set balance = balance - 100</code></>, a: 1, why: "It depends on the current value. \"Set balance to 400\" would be idempotent, but it can overwrite a change that somebody else made in between." }]} />
  </> },
  { h: "Idempotency keys", need: ["key"], next: "What about concurrent retries?", body: <>
    <p>The client generates a unique key, usually a UUID, once per <i>operation</i>. It sends the key in a header and reuses it for every retry:</p>
    <Code>{`POST /payments
Idempotency-Key: 5f0c1a9e-6b1d-4a53-9d0e-1c8c2f7f1b52

{ "amount": 12000, "currency": "eur" }`}</Code>
    <p>The server stores the key together with the response. If the key arrives again, it returns the stored response and doesn&apos;t execute the operation. Run the same failures with a key:</p>
    <Tunnel k="key" keys />
    <p>Stripe&apos;s API works like this. According to its documentation, it saves the status code and body of the first request for a key, returns an error if the parameters of a retry differ, and can remove keys after at least 24 hours.</p>
  </> },
  { h: "Concurrent retries", need: ["race", "ran"], next: "Compare the options", body: <>
    <p>Two requests with the same key arrive at the same moment. Each one runs <code>select</code>, finds no key, and charges the card. This is a <b>race condition</b>, more exactly <b>check-then-act</b>. How do you prevent it?</p>
    <Guess k="race" right={2} o={[
      ["Check in the code before inserting", <p key="1">That is the code that failed. Between the check and the insert, the other request does the same.</p>],
      ["Keep the keys in the server's memory", <p key="2">It fails as soon as you run a second instance behind a load balancer, and a restart loses all keys.</p>],
      ["A unique constraint on the key", <p key="3">Yes. Insert the key first and let the database decide who wins. The operation runs only if the insert succeeded.</p>]]} />
    <p>Here is the table and the queries in Postgres. Run all three examples:</p>
    <Play id="idem" />
    <Reveal k="ran" label="Explain the result">
      <p><code>on conflict do nothing returning key</code> returns one row for the winner and no row for everybody else. If the key exists with the status <code>pending</code>, the first request is still running, so you answer <b>409 Conflict</b> and the client retries a moment later. If it is <code>done</code>, you return the stored response.</p>
      <p>The page has one database connection, so you ran the inserts one after the other. With two real connections, the second insert waits until the first transaction ends, and then returns no row as well.</p></Reveal>
  </> },
  { h: "Options, and when to use each", next: "Implement it", body: <>
    <p>Keys are the general solution, but often there is a simpler one.</p>
    <Table head={["Option", "Use it when", "Cost"]} rows={[
      ["Make the operation idempotent: set a value, or upsert (insert or update)", "The request describes the final state: a profile, a setting, a sync of records", "None. Prefer it if it fits"],
      ["A unique constraint from the business", "A duplicate can be recognised by its content: one invoice per order, one vote per user", "Only works if a second one is never legitimate"],
      ["Idempotency key", "Two identical requests can both be intended: payments, orders, sending a message", "A table, expiry, and every client has to send the key"],
      ["Store the ids of processed messages", "You consume a queue or webhooks. Providers send the same event more than once", "A table, written in the same transaction as the work"]]} />
    <p>In AI products you meet the same problem with tools. If an agent calls <code>create_refund</code> and the call times out, the model will usually call it again. Derive the key from the step of the run and not from the model&apos;s output, so that a retry has the same key.</p>
  </> },
  { h: "Implement it", next: "Interview", body: <>
    <Lab id="be-key"><p>Implement the logic of the endpoint: new key, repeated key, and a key that is reused with a different amount. The store is in memory here, so concurrency is out of scope for this exercise.</p></Lab>
  </> },
  { h: "Interview", body: <>
    <Explain ask={<><b>&quot;How do you make sure a customer is never charged twice?&quot;</b> Answer in three or four sentences, then compare.</>}><b>A strong answer:</b> &quot;A timeout doesn&apos;t tell the client whether the payment went through, so it has to be able to retry safely. I make the endpoint idempotent: the client sends a key per payment and reuses it for retries. I insert the key under a unique constraint before I charge, so only one of two concurrent requests can win. Repeated requests get the stored response.&quot;</Explain>
    <h3>Likely follow-up questions</h3>
    <Aloud items={[
      ["The server crashes after charging the card, but before it stores the result. What happens?", "The key is there with the status pending, so I know that a payment was started and I don't know how it ended. I pass my own key on to the payment provider as its idempotency key. Then I can repeat the call: if the charge went through, the provider returns the original result, otherwise it charges now. A background job does this for rows that stay pending too long."],
      ["The same key arrives with a different amount. What do you do?", "I store a hash of the request with the key. If it differs, I reject the request with an error, 422 for example. It's a bug in the client, and returning the old response would hide it."],
      ["How long do you keep the keys?", "Longer than any client retries. For an API with interactive clients, 24 hours is common. If messages can wait in a queue for days, the keys have to live longer than that."],
      ["Who generates the key, and when?", "The client, when the user starts the operation and before the first attempt. If it generates a new key for each attempt, the key is useless. On the server I store it together with the user id, so that one user can't get another user's response."],
      ["Isn't this exactly-once delivery?", "No. Over a network you can't guarantee that a message arrives exactly once. You deliver at least once and make the processing idempotent, so that the effect happens once."],
      ["Would you add this to every endpoint?", "No. Only where a duplicate does harm and the operation isn't idempotent by itself. For a profile update, a PUT is enough."]]} />
    <Keep>A timeout is an unknown result, not a failure. Make writes idempotent, and let a unique constraint decide who wins.</Keep>
    <p className="small">Sources: <a href="https://docs.stripe.com/api/idempotent_requests">Stripe, idempotent requests</a>, <a href="https://developer.mozilla.org/en-US/docs/Glossary/Idempotent">MDN, idempotent</a>. Checked in December 2026 through a web search that quotes them. I couldn&apos;t open the pages from here.</p>
  </> },
]} />;
