import { Code, Table } from "@/components/blocks";
import { Lab } from "@/components/lab";
import { AlertBench, ConfigBench, DeployBench, LayerBench, Logs, ShutdownBench, SuiteBench } from "@/components/ops";
import { Buckets, Guess, Hunt, Interview, Reveal, Rows, Story } from "@/components/story";
import type { Part } from "../types";

/* Parts in steps, see docs/writing-lessons.md. The experiments are in ops.ts, and tests/ops.test.ts checks the numbers in the text. */
const Sources = ({ children }: { children: React.ReactNode }) => <p className="small">Sources: {children}. Checked in December 2026 through a web search that quotes them. I couldn't open the pages from here.</p>;

const Config = () => <Story id="p-config" screens={[
  { h: "The problem: wrong settings, and nothing complains", need: ["bench", "why"], next: "Fail at startup", body: <>
    <p>A service reads its settings with <code>Boolean(env.DEBUG)</code>, <code>Number(env.TIMEOUT_MS)</code> and <code>{"`Bearer ${env.API_KEY}`"}</code>. Someone deploys it with small mistakes in the environment. See what the program works with:</p>
    <ConfigBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>Environment variables are always strings. Every non-empty string is true, also <code>"false"</code>. <code>Number("30s")</code> is <code>NaN</code>, and a timer with <code>NaN</code> fires at once, so every request to the other service is cancelled. A missing key becomes the text "undefined" and causes a 401 somewhere else.</p>
      <p>The process starts, the health check is green, and the error appears later in a place that has nothing to do with the cause.</p></Reveal>
  </> },
  { h: "Fail at startup", need: ["when"], next: "Write it", body: <>
    <p>Settings come from outside, so they need the same validation as a request body: one schema, parsed once, before the server accepts traffic. When a setting is wrong, what should the process do?</p>
    <Guess k="when" right={1} o={[
      ["Use a default and log a warning", <p key="1">Good for a page size. Dangerous for a key, a database address or a payment mode: a production server that silently falls back to the test database is worse than one that doesn't start.</p>],
      ["Print all problems and exit", <p key="2">Yes, this is <b>fail fast</b>. In a rolling deployment, the new version never becomes healthy, so the old one keeps running and no user notices.</p>],
      ["Start, and answer 500 where the setting is used", <p key="3">Then users find the mistake, perhaps days later, on a page that is rarely opened.</p>]]} />
    <p>The rest of the code imports the typed result and never touches <code>process.env</code>. All settings are visible in one file.</p>
  </> },
  { h: "Write it", next: "Where secrets live", body: <Lab id="be-config"><p>Turn the raw environment into a typed configuration. All problems must be reported at once: nobody wants to deploy five times to find five missing variables.</p></Lab> },
  { h: "Where secrets live", need: ["places"], next: "A leaked key", body: <>
    <p>A <b>secret</b> gives access to something: a database password, an API key, a signing key. Other settings, such as a log level, can be public. Is this place acceptable for a secret?</p>
    <Buckets k="places" groups={["Fine", "Not here"]} items={[
      { t: <>In a private Git repository, in <code>config.ts</code></>, a: 1, why: "Everybody with access to the code gets production access, and the value stays in the history, in every clone and in every fork." },
      { t: <>In a secret manager of the cloud provider</>, a: 0, why: "Access is limited per service, each read is recorded, and a new version can be added without a new build." },
      { t: <>In a variable called <code>NEXT_PUBLIC_API_KEY</code></>, a: 1, why: "Next.js copies such variables into the JavaScript that the browser downloads. Vite does the same with VITE_. Anything in the browser is public." },
      { t: <>In a <code>.env</code> file on your laptop that Git ignores</>, a: 0, why: "For development keys, yes. Production keys don't belong on laptops." },
      { t: <>As a build argument while the image is built</>, a: 1, why: "It can be read from the history of the image. Pass secrets when the container starts." }]} />
    <p>The best secret is one that doesn't exist. Cloud platforms can give a service an identity with <b>short-lived credentials</b>, so there is no key to copy.</p>
  </> },
  { h: "A key was pushed to GitHub", need: ["leak"], next: "Interview", body: <>
    <p>A colleague pushed a live payment key two minutes ago. What is the first thing you do?</p>
    <Guess k="leak" right={2} o={[
      ["Remove the commit from the history", <p key="1">It's worth doing later. But bots scan public repositories all the time, and clones and caches keep the old commit. Assume that the key is known.</p>],
      ["Make the repository private", <p key="2">Whoever copied it still has it.</p>],
      ["Create a new key, revoke the old", <p key="3">Yes, this is <b>rotation</b>. Between the two steps, you switch the application to the new key. Only a revoked key is harmless. Then check the logs of the provider for use since the leak, and add a scanner that blocks secrets before the push.</p>]]} />
    <p>Rotation without downtime needs a moment in which both keys work. Design for this from the start: a service that checks signatures should accept the current and the previous key.</p>
  </> },
  { h: "Interview", body: <Interview ask="How do you handle configuration and secrets in a service?" answer={<>"Configuration comes from the environment, so the same build runs in every stage. I validate all of it with a schema at startup and exit with a clear message if something is wrong. Secrets come from a secret manager with access per service. They never go into the repository, the image, the logs or the client bundle. Every secret can be rotated without downtime, and I'd rather use short-lived credentials than a fixed key."</>}
    more={[
      ["Are environment variables safe for secrets?", "They are common and acceptable, with known risks: they appear in crash reports, in debug pages, and in every child process. Mounted files or reading from the secret manager at startup reduce that. I'd explain the risk and choose by the data we protect."],
      ["How do you change a setting without a deployment?", "For behaviour such as a limit or a feature flag, I use a store that the service reads regularly. For addresses and keys I prefer a restart, because then it's always clear which value is in use."],
      ["How do you separate staging from production?", "Different accounts, keys and databases, and no shared secret. A mistake in staging must not be able to reach production data. I also check at startup that a live payment key isn't used in a test environment."]]}
    keep="Validate the configuration at startup and refuse to run with a wrong one. If a secret leaks, revoke it first." /> },
]} />;

const Tests = () => <Story id="p-tests" screens={[
  { h: "The problem: 100% coverage, and the mistake goes live", need: ["bench", "why"], next: "What to test where", body: <>
    <Code file="Shipping costs in cents">{`if (total < 0) throw new Error("negative total");
if (country !== "DE") return 1500;
return total >= 5000 ? 0 : 490;`}</Code>
    <p>Three test suites cover this function. I put one mistake after another into the code, for example <code>&gt;</code> in place of <code>&gt;=</code>. How many of the six does each suite notice?</p>
    <SuiteBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>The first suite calls the function in all ways and compares nothing. <b>Coverage</b> is 100%, because every line ran, and it finds nothing. The second one checks normal cases and misses the limits: exactly 50 euros, a negative total, a large order from abroad.</p>
      <p>What you just did is called <b>mutation testing</b>. It measures what coverage can't: would a test fail if the code were wrong?</p></Reveal>
  </> },
  { h: "What to test on which level", need: ["level"], next: "Mock or not?", body: <>
    <Table head={["Level", "Good at", "Cost"]} rows={[
      ["Unit test: a function without I/O", "Rules, calculations, limits, parsers", "Milliseconds. Says nothing about the connections"],
      ["Integration test: your code with a real database", "Queries, constraints, transactions, permissions", "Seconds. Needs a container or a database per run"],
      ["Contract test: against the format of another service", "Breaking changes between teams", "Both sides have to take part"],
      ["End-to-end test: the whole system through the browser or the API", "The few flows that earn money: sign up, pay", "Slow, and sometimes fails without a reason"]]} />
    <Buckets k="level" groups={["Unit", "Integration", "End-to-end"]} items={[
      { t: <>A coupon can't make the total negative</>, a: 0, why: "A pure rule with many cases. Test dozens of them in a few milliseconds." },
      { t: <>A user can't read the invoice of another company</>, a: 1, why: "The filter is in the query, so the real query has to run." },
      { t: <>A new customer can register and pay</>, a: 2, why: "Many parts have to work together, and the company loses money when they don't." },
      { t: <>Two parallel orders can't sell the last item twice</>, a: 1, why: "Only a real database has the locks that decide this." }]} />
  </> },
  { h: "Mock or not?", need: ["mock"], next: "Tests that disturb", body: <>
    <p>A <b>mock</b> replaces a dependency with a stand-in that you control. This test is green, and the endpoint fails in production. Why?</p>
    <Code>{`db.query = vi.fn().mockResolvedValue([{ id: 1 }]);
await getOrders(7);
expect(db.query).toHaveBeenCalledWith(
  "select * from orders where custmer_id = $1", [7]);`}</Code>
    <Guess k="mock" right={1} o={[
      ["The mock returns the wrong type", <p key="1">Possible in general. Look at the SQL.</p>],
      ["The test only repeats the code", <p key="2">Yes, and with it the typo: <code>custmer_id</code>. A mock accepts everything. The test also breaks on every harmless change of the query, so it costs work and finds nothing.</p>],
      ["The test has no assertion", <p key="3">It has one. It checks how the code does something and not what comes out.</p>]]} />
    <p>Use the real thing for what you own, such as the database. Replace what you don't control or what costs money: payments, email, the clock, a language model. Put these behind a small interface, and check the real one with a few separate tests.</p>
  </> },
  { h: "Tests that nobody trusts", need: ["flaky"], next: "Test AI features", body: <>
    <p>A <b>flaky test</b> passes and fails without a change of the code. A suite has 200 tests, and each one fails by chance in 0.5% of the runs. How often is the whole run red although nothing is wrong?</p>
    <Guess k="flaky" right={2} inOrder o={[
      ["In 0.5% of the runs", <p key="1">That's one test. The run needs all 200 to pass.</p>],
      ["In about 10%", <p key="2">Higher: 1 − 0.995<sup>200</sup>.</p>],
      ["In about 63%", <p key="3">Yes. People start to press "run again" without reading, and a real failure gets the same treatment. Repair a flaky test at once, or take it out until it is repaired.</p>]]} />
    <p>Usual causes: a fixed <code>sleep</code> in place of waiting for a condition, tests that share data, the current time, and the order of results without <code>order by</code>.</p>
  </> },
  { h: "Test AI features", need: ["ai"], next: "Interview", body: <>
    <p>An endpoint calls a language model, and the answer differs each time. Which checks belong in the normal test run on every commit?</p>
    <Buckets k="ai" groups={["Every commit", "Separate evaluation"]} items={[
      { t: <>An answer that isn't valid JSON leads to one retry, then to a clear error</>, a: 0, why: "This is your code. A stand-in returns the broken answer, always the same." },
      { t: <>The summary contains the important points</>, a: 1, why: "This is the quality of the model. It needs many examples, a score and a threshold. Lesson 3 is about this." },
      { t: <>The assistant can't call the refund tool without approval</>, a: 0, why: "A rule in your code. It has to hold for any output of the model." },
      { t: <>The new model version is at least as good as the old one</>, a: 1, why: "Run the evaluation when a prompt or a model changes. It costs money and minutes." }]} />
  </> },
  { h: "Interview", body: <Interview ask="How do you decide what to test?" answer={<>"I start from the risk: what would hurt users or cost money if it broke? Rules with many cases get unit tests with their limits. Queries, permissions and transactions get integration tests against a real database. A handful of end-to-end tests cover the flows that earn money. I don't chase a coverage number, because coverage only shows that a line ran. For every bug in production, I first write a test that fails, then I fix it."</>}
    more={[
      ["How do you add tests to old code without any?", "I don't start with a big rewrite. Before I change something, I write tests at the outside, for example on the HTTP level, that record the current behaviour. Then I can refactor in small steps and add unit tests where the rules are."],
      ["Integration tests are slow. What do you do?", "One database container for the whole run, a transaction or a fresh schema per test, tests in parallel, and no fixed waiting times. A suite that takes ten minutes is run less often, so speed is part of its value."],
      ["What do you think of test-driven development?", "It works well for rules with clear inputs and outputs and for bug fixes. For exploring an unknown API, I write the code first. What matters is that the test exists before the merge and that I have seen it fail once."],
      ["An AI wrote the code and the tests. What do you check?", "Whether the tests only repeat what the code does. I check the expected values against the requirement, look for missing limits, and break the code on purpose to see whether a test fails."]]}
    keep="A test is worth something if it fails when the code is wrong. Coverage doesn't measure that." /> },
]} />;

const Pipeline = () => <Story id="p-pipeline" screens={[
  { h: "The problem: \"it works on my machine\"", need: ["same"], next: "Containers", body: <>
    <p>The tests pass on your laptop. On the server, the same commit crashes with <code>Cannot find module './Invoice'</code>. The laptop is a Mac, the server runs Linux. What is the most likely cause?</p>
    <Guess k="same" right={0} o={[
      ["The file is called invoice.ts", <p key="1">Yes. The usual macOS file system ignores upper and lower case, and Linux doesn't. The same kind of problem comes from another Node.js version, a system library that is missing, or a dependency that was updated between two installs.</p>],
      ["Linux needs another import syntax", <p key="2">The language is the same. The file system is different.</p>],
      ["The server has too little memory", <p key="3">Then you'd see another message, or the process would be killed.</p>]]} />
    <p>Two tools remove this class of problems: a <b>lock file</b> with <code>npm ci</code>, so everybody gets the same dependency versions, and a <b>container image</b>, so every environment has the same system.</p>
  </> },
  { h: "Containers", need: ["vm"], next: "A slow build", body: <>
    <p>An <b>image</b> is a package with your program, the runtime and the libraries. A <b>container</b> is a running process that sees only the files of its image and has limits for CPU and memory. What does it share with the other containers on the machine?</p>
    <Guess k="vm" right={1} o={[
      ["Nothing, it's a small virtual machine", <p key="1">A virtual machine brings its own operating system kernel. A container doesn't, so it starts in much less time and is less isolated.</p>],
      ["The kernel of the operating system", <p key="2">Yes. A container is a normal process with a restricted view. That's why it starts quickly, and why a hole in the kernel can affect all containers of the machine.</p>]]} />
    <p>Containers are <b>disposable</b>. Files written inside are gone after a restart. Uploads belong in object storage, sessions in a database, logs on the standard output.</p>
  </> },
  { h: "Why the build takes so long", need: ["bench", "why"], next: "The pipeline", body: <>
    <p>Each instruction creates a <b>layer</b>. A layer comes from the cache as long as it and everything before it are unchanged. Compare two files after a change of one line of code:</p>
    <div className="two">
      <Code file="A">{`FROM node:24-slim
COPY . .
RUN npm ci
RUN npm run build`}</Code>
      <Code file="B">{`FROM node:24-slim
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build`}</Code></div>
    <LayerBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>In A, every change of the code changes the second layer, so all dependencies are installed again. In B, <code>npm ci</code> depends only on the two package files. The rule: what changes rarely comes first.</p>
      <p>Real files do three more things: they build in one stage and copy only the result into a small final image, run as a user without root rights, and use <code>.dockerignore</code> to keep <code>.env</code> and <code>node_modules</code> out.</p></Reveal>
  </> },
  { h: "The pipeline", need: ["order"], next: "Small changes", body: <>
    <p><b>Continuous integration</b> (CI) checks every change automatically before it is merged. <b>Continuous delivery</b> (CD) brings every checked change to production, or to a button that does it. Which steps should stop the release?</p>
    <Buckets k="order" groups={["Before the merge", "After the merge", "After the deployment"]} items={[
      { t: <>Types, linter, unit and integration tests</>, a: 0, why: "Fast, and the author still remembers the change. Aim for less than ten minutes." },
      { t: <>Build one image and give it the commit id as its name</>, a: 1, why: "Build once. The same image goes to staging and then to production, so you ship what you have tested." },
      { t: <>A smoke test: can a test user log in and place an order?</>, a: 2, why: "It checks the real environment, with its keys and network. If it fails, the pipeline rolls back." },
      { t: <>Compare error rate and p99 with the version before</>, a: 2, why: "Only real traffic shows some problems. Automatic rollback needs exactly this comparison." }]} />
  </> },
  { h: "Large or small releases?", need: ["size"], next: "Interview", body: <>
    <p>A team had two bad releases and wants fewer deployments: one per month, with a careful manual check. What happens to the risk?</p>
    <Guess k="size" right={1} o={[
      ["It falls, because there are fewer releases", <p key="1">Fewer events, but each one contains the changes of a month. If something breaks, hundreds of commits are possible causes, and going back removes all of them.</p>],
      ["It rises with the size of each release", <p key="2">Yes. A small change is easy to review, to test and to undo. Teams that deploy often invest in checks and quick rollback, and those make them safer.</p>]]} />
    <p>To merge unfinished work every day, hide it behind a <b>feature flag</b>. The code is in production and nobody sees it. The next part uses this.</p>
  </> },
  { h: "Interview", body: <Interview ask="Describe a good path from a commit to production." answer={<>"A pull request runs types, tests and security checks in a few minutes. After the merge, the pipeline builds one image with the commit id and runs it in staging with a smoke test. The same image goes to production in steps: first a small part of the traffic, then everything, while error rate and latency are compared with the old version. If they get worse, it goes back automatically. Database changes run separately and stay compatible with both versions."</>}
    more={[
      ["What makes a good container image?", "Small, with a fixed base version, built in several stages, without secrets, and started as a user without root rights. It handles the stop signal, writes logs to the standard output, and has health endpoints."],
      ["Do you need Kubernetes?", "Not for a few services. A managed container platform gives deployments, scaling and health checks with much less work. Kubernetes pays off with many services or special needs, and if somebody has the time to run it."],
      ["What is infrastructure as code?", "Servers, networks and permissions are described in files, for example with Terraform, and changed through review like code. You can see who changed what, and create a second environment that is the same."],
      ["The pipeline takes 40 minutes. How do you shorten it?", "I measure each step first. Usual gains: cache dependencies, run test groups in parallel, run only what a change can affect, and move rare long tests to a nightly run."]]}
    keep="Build once, test that artefact, and ship it in small steps that you can undo." /> },
]} />;

const Deploy = () => <Story id="p-deploy" screens={[
  { h: "The problem: a harmless rename", need: ["bench", "why"], next: "Expand and contract", body: <>
    <p>The column <code>name</code> should be called <code>full_name</code>. The code is changed, the migration is one line, all tests are green. Four servers are replaced one after the other while users work. Try the plans:</p>
    <DeployBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>During a <b>rolling deployment</b>, the old and the new version run at the same time on one database. After the rename, the old servers ask for a column that is gone. If the code goes first, the new servers ask for one that isn't there yet.</p>
      <p>The third plan has no errors and is worse: old servers write into <code>name</code>, new ones read <code>full_name</code>. Users see outdated names, and nothing alerts you.</p></Reveal>
  </> },
  { h: "Expand and contract", need: ["order"], next: "Rules for migrations", body: <>
    <p>The fourth plan works, because every step is compatible with the version before and after it. This is <b>expand and contract</b>, also called parallel change:</p>
    <ol><li><b>Expand:</b> add the new column. The old code ignores it.</li><li>Deploy code that writes both columns and still reads the old one.</li><li><b>Backfill:</b> copy the old values in small batches.</li><li>Deploy code that reads the new column.</li><li>Deploy code that no longer writes the old one.</li><li><b>Contract:</b> drop the old column, some days later.</li></ol>
    <p>After step 4, a bug appears, and you go back to the version of step 2. Is any data lost?</p>
    <Guess k="order" right={0} o={[
      ["No", <p key="1">Correct. Step 4 still writes both columns, so the old one is up to date. That's the reason for step 5 being separate.</p>],
      ["Yes, everything written since step 4", <p key="2">That would happen if step 4 had stopped writing the old column. This is why it is a step of its own.</p>]]} />
  </> },
  { h: "Which migrations are safe?", need: ["safe"], next: "Stop a server", body: <>
    <p>The table has 50 million rows and is in constant use. Can this run during the day?</p>
    <Buckets k="safe" groups={["Yes", "Not like this"]} items={[
      { t: <code>alter table orders add column note text</code>, a: 0, why: "Only the description of the table changes. Set a lock_timeout anyway: if a long query is running, the change waits, and all later queries wait behind it." },
      { t: <code>create index on orders (customer_id)</code>, a: 1, why: "It blocks all writes until it's finished. create index concurrently takes longer and lets writes continue." },
      { t: <code>update orders set total_cents = total * 100</code>, a: 1, why: "One transaction with 50 million changed rows: locks, a lot of disk, and replicas that fall behind. Work in batches of some thousand rows." },
      { t: <><code>alter table orders alter column id type bigint</code></>, a: 1, why: "It rewrites the whole table and blocks reads and writes during that time. Use expand and contract with a new column." },
      { t: <><code>drop column old_note</code>, while the running code still selects it</>, a: 1, why: "The statement is fast. The code fails. Contract only when no running version uses the column, and remember that many ORMs list every column." }]} />
  </> },
  { h: "Stop a server without losing requests", need: ["stop"], next: "Release in steps", body: <>
    <p>In every deployment, old processes are stopped. The platform sends the signal <code>SIGTERM</code> and ends the process by force after a while, in Kubernetes after 30 seconds unless you change it.</p>
    <ShutdownBench k="stop" />
    <p>This is a <b>graceful shutdown</b>: report "not ready", so the load balancer sends nothing new. Finish the requests in progress. Stop taking jobs. Close the database connections, then exit. Work that takes longer than the limit belongs in a job that can be repeated.</p>
  </> },
  { h: "Release in steps", need: ["canary"], next: "Write a feature flag", body: <>
    <Table head={["Method", "How", "Good for"]} rows={[
      ["Rolling", "Replace the servers one after the other", "The standard. Going back takes some minutes"],
      ["Blue-green", "A second full environment, then switch all traffic", "A quick way back. Double the servers for a while"],
      ["Canary", "1%, 10%, 50%, 100% of the traffic, with a comparison at each step", "Problems that only real traffic shows"],
      ["Feature flag", "The code is live, a setting decides who gets it", "Separating \"deployed\" from \"released\". Off within seconds"]]} />
    <p>In 2012, the trading firm Knight Capital installed new code on seven of eight servers. The new version used an old flag again, and on the eighth server that flag started code that nobody had used for years. In about 45 minutes, it sent millions of orders and lost over 460 million dollars. Which single measure would have helped most?</p>
    <Guess k="canary" o={[
      ["An automatic deployment that checks all servers", <p key="1">A good answer. The SEC criticised that nobody had to check the installation a second time. A pipeline compares the version on every server and reports a difference.</p>],
      ["Never use an old flag for a new purpose, and delete dead code", <p key="2">A good answer. Without the old code, the eighth server could have done nothing dangerous. Flags need an owner and a date on which they are removed.</p>],
      ["A quick way to stop everything", <p key="3">A good answer. The trades went on for about 45 minutes. A <b>kill switch</b> limits the damage of causes that nobody expected.</p>]]} />
  </> },
  { h: "Write a feature flag", next: "Interview", body: <Lab id="be-flag"><p>A flag for 10% of the users needs three properties: a user always gets the same answer, more percent only adds users, and two flags don't always choose the same people.</p></Lab> },
  { h: "Interview", body: <Interview ask="How do you change the database schema without downtime?" answer={<>"During a deployment, the old and the new code run at the same time, so each schema change has to work with both. I use expand and contract: add the new column, write to both, copy the old data in batches, switch reading, stop writing the old column, and drop it later. Each step is deployed separately and can be undone. On large tables, I avoid statements that lock for long, create indexes concurrently and set a lock timeout."</>}
    more={[
      ["How do you roll back a migration?", "Usually I don't. I roll back the code, and the schema stays, because every step was compatible with the version before. A migration that deletes data can't be undone, so it comes last and after a waiting time."],
      ["Should the application run migrations when it starts?", "With one instance it's convenient. With several, they start at the same time and need a lock, and a slow migration makes the health check fail. I prefer a separate step in the pipeline before the new code."],
      ["What are the risks of feature flags?", "Each one doubles the number of possible states. Old flags remain, and nobody knows whether they can be removed. I give each an owner and an end date, and test the combinations that can occur."],
      ["A canary with 1% of the traffic looks good. Is that enough?", "Only if 1% contains enough requests to see a difference, and the important kinds of users. With ten requests per minute it says nothing. Some problems, such as a memory leak, need hours."]]}
    keep="Two versions always run at the same time. Make every change compatible with both."><Sources><a href="https://www.sec.gov/news/press-release/2013-222">SEC, press release on Knight Capital</a></Sources></Interview> },
]} />;

const Observe = () => <Story id="p-observe" screens={[
  { h: "The problem: checkout fails for some customers", need: ["logs"], next: "What was the cause?", body: <>
    <p>Three customers report that they can't pay. Most orders work. These are the logs of a few seconds. Search for errors first, then press a request id to follow <i>one</i> request from beginning to end:</p>
    <Logs k="logs" />
  </> },
  { h: "What was the cause?", need: ["cause"], next: "Useful log lines", body: <>
    <p>What makes these checkouts fail?</p>
    <Guess k="cause" right={2} o={[
      ["The card was declined", <p key="1">That is another request (r-44) with status 402. A declined card is a normal result and shouldn't be logged as an error at all.</p>],
      ["Tax rates must be positive", <p key="2">That's the message of the last step. Look at what happened before it in the same request.</p>],
      ["A tax service is too slow", <p key="3">Yes, the one for Switzerland. It times out after 2 seconds, the code uses the rate 0 as a fallback, and a later check refuses 0. Only customers in Switzerland are affected. The error message alone would have sent you to the wrong place.</p>]]} />
    <p>You could see this because every line has a <b>request id</b>. The first service creates it, passes it on in a header, and every log line and job contains it.</p>
  </> },
  { h: "Useful log lines", need: ["lines"], next: "Personal data in logs", body: <>
    <p><b>Structured logs</b> are data, usually JSON, and not sentences. You can filter by field: <code>status = 500 and country = "CH"</code>. Press the lines that cause trouble:</p>
    <Hunt k="lines" name="Log calls" rows={["log.info({ order_id, status, ms }, 'request finished')", "log.info('User ' + email + ' logged in with ' + password)", "log.error('Something went wrong')", "catch (e) { log.error(e); throw e; }  // in every layer", "log.warn({ provider, attempt, ms }, 'retry after timeout')"].map((x) => [x])}
      bad={{ "1.0": "A password in the logs, readable by everybody with access to them, and kept in backups. And the sentence can't be filtered.", "2.0": "Which request, which user, which error? It says nothing that helps.", "3.0": "One failure appears four times, once per layer. Log it once, at the place that handles it." }}
      fine="Good: a fixed message with fields. You can count it and filter it." />
  </> },
  { h: "Remove secrets before writing", next: "Logs, metrics, traces", body: <Lab id="be-redact"><p>Rules in a style guide aren't enough, because one forgotten line writes a token into the logs. Put a filter into the logger, so that it works for everybody.</p></Lab> },
  { h: "Logs, metrics and traces", need: ["which"], next: "Measure AI features", body: <>
    <Table head={["Signal", "What it is", "Answers", "Cost"]} rows={[
      ["Metrics", "Numbers over time", "Is something wrong? Since when?", "Cheap, if the labels have few values"],
      ["Traces", "One request with all its steps and their times", "Where does the time go? Which service fails?", "Usually only a sample is kept"],
      ["Logs", "Single events with details", "What exactly happened to this customer?", "Grows with traffic, often the largest bill"]]} />
    <Buckets k="which" groups={["Metrics", "Traces", "Logs"]} items={[
      { t: <>Is the error rate higher than last week?</>, a: 0, why: "A counter for requests and one for errors, kept for months." },
      { t: <>The request takes 3 seconds and passes through five services. Which one is slow?</>, a: 1, why: "The trace shows a bar for every step." },
      { t: <>Why was order 8841 refunded twice?</>, a: 2, why: "A question about one case. For money, an audit table in the database is even better, because logs are deleted after some weeks." }]} />
    <p>One mistake is expensive: a metric with the label <code>user_id</code>. Each combination of labels is a separate time series, so 100,000 users make 100,000 series. This is called <b>high cardinality</b>. Put such values into logs or traces.</p>
    <p><b>OpenTelemetry</b> is the open standard for creating all three. With it, you can change the provider without changing your code.</p>
  </> },
  { h: "Measure AI features", need: ["ai"], next: "Interview", body: <>
    <p>An assistant answers with status 200 in 4 seconds, and the answer is wrong. Normal monitoring shows nothing. What do you record for each model call?</p>
    <Buckets k="ai" groups={["Record it", "Careful"]} items={[
      { t: <>Model, version of the prompt, input and output tokens, cost, time to the first token</>, a: 0, why: "This explains most changes in cost and speed. Without the version of the prompt, you can't connect a drop in quality to a change." },
      { t: <>The tools that were called, and their results</>, a: 0, why: "Most wrong answers of agents begin with a wrong or empty tool result." },
      { t: <>The full text of the conversation</>, a: 1, why: "It's the most useful record and contains personal data. Limit access, keep it for a short time, and tell the customers." },
      { t: <>Thumbs down, corrections, and questions that were asked again</>, a: 0, why: "The best source of new test cases for your evaluation." }]} />
  </> },
  { h: "Interview", body: <Interview ask="A customer says that checkout fails, and the dashboard looks fine. How do you find the cause?" answer={<>"I ask for the time and the request id, which our error page shows. With it, I read all log lines and the trace of that request, across services. Then I look for what the failing requests have in common, such as country, version or payment method, by grouping the errors by these fields. A dashboard with averages hides a problem that affects 2% of the users, so afterwards I add a metric or an alert for this group."</>}
    more={[
      ["What makes a system observable?", "I can answer new questions about its behaviour without deploying new code. That needs events with many fields, a request id that connects them, and the version and the customer in each event."],
      ["Which log levels do you use?", "Error means that somebody should look at it. Warn is unusual but handled, such as a retry. Info is for the important events of the business. Debug is off in production. If an error needs no action, it has the wrong level."],
      ["Logs cost more than the servers. What do you do?", "One line per request with all fields in place of ten lines, sampling of successful requests, all errors, shorter storage, and cheap storage for what the law requires."],
      ["How does the trace id get into a background job?", "It's part of the job's data. The worker continues the trace with it. The same goes for messages between services."]]}
    keep="Give every request an id and pass it on everywhere. Then you can follow one failure from the browser to the database." /> },
]} />;

const Incidents = () => <Story id="p-incident" screens={[
  { h: "The problem: alerts for everything except the outage", need: ["bench", "why"], next: "Good alerts", body: <>
    <p>From 14:00 to 14:40, 8% of the requests failed. Three rules could have called the engineer on duty. Compare them for the whole day:</p>
    <AlertBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>The CPU rule wakes somebody six times for batch jobs that work as planned, and misses the outage, because failing requests need little CPU. The second rule finds it at once and also calls for each single error. After some weeks, nobody reads its messages. This is <b>alert fatigue</b>.</p>
      <p>The third rule calls once, five minutes after the beginning.</p></Reveal>
  </> },
  { h: "Alert on symptoms", need: ["page"], next: "The first ten minutes", body: <>
    <p>A <b>symptom</b> is what users notice: errors, slow pages, missing messages. A <b>cause</b> is what's behind it: a full disk, high CPU, a dead process. Wake people for symptoms, and use causes on the dashboard. Would you call somebody at 3 a.m.?</p>
    <Buckets k="page" groups={["Call now", "Ticket for tomorrow", "Nothing"]} items={[
      { t: <>5% of the payments have failed for 10 minutes</>, a: 0, why: "Users are affected now, and somebody can do something." },
      { t: <>The disk of the database will be full in 6 days</>, a: 1, why: "Important, and not at night. If it were full in 4 hours, it would be a call: the exception to the rule about causes." },
      { t: <>One of eight servers was restarted automatically</>, a: 2, why: "The system repaired itself. Look at it if it happens every day." },
      { t: <>The oldest job in the queue has waited for 50 minutes, usually it's one</>, a: 0, why: "Users wait for emails and exports, although no request fails. Queues need their own alert on the age of the oldest job." },
      { t: <>The TLS certificate expires in 14 days</>, a: 1, why: "A classic cause of large outages. Renew automatically, and check the date anyway." }]} />
    <p>Google's book on reliability names four <b>golden signals</b> to measure for each service: latency, traffic, errors and saturation, which means how full the system is.</p>
  </> },
  { h: "The first ten minutes", need: ["first"], next: "What to do in which order", body: <>
    <p>14:05. Checkout fails for 8% of the customers, about 50 orders per minute. A deployment was finished at 13:58. You have a suspicion about the cause. What do you do?</p>
    <Guess k="first" right={1} o={[
      ["Find the bug, then deploy a fix", <><p key="1">With 10 minutes for the search, 10 for the fix and 15 for the pipeline, you lose about 1,750 orders. And a fix that was written in a hurry can be wrong.</p></>],
      ["Go back to the previous version", <p key="2">Yes. <b>Mitigate first, understand later.</b> Five minutes, about 250 orders. The time is a strong hint. If going back doesn't help, you have ruled out one cause quickly.</p>],
      ["Restart all servers", <p key="3">It sometimes helps for a short time, and it destroys information about the state. A version with a bug still has it after the restart.</p>]]} />
    <Table head={["Quick action", "When"]} rows={[
      ["Roll back", "Something was deployed shortly before"],
      ["Switch a feature flag off", "The problem is limited to one feature"],
      ["Move traffic away, or add servers", "One region or one server is ill, or the load is too high"],
      ["Reduce the service", "Turn off search or recommendations, so that checkout survives"]]} />
  </> },
  { h: "Work together in an incident", need: ["roles"], next: "Backups", body: <>
    <p>Twelve people join the call. Three of them change things in production at the same time. What is missing?</p>
    <Guess k="roles" right={0} o={[
      ["One person who leads", <p key="1">Yes, the <b>incident commander</b>. This person decides, distributes tasks and doesn't debug. Changes are announced in one channel before they are made, so everybody knows which one helped. A second person writes updates for support and customers.</p>],
      ["More engineers with access", <p key="2">More people without coordination make it slower.</p>],
      ["A better monitoring tool", <p key="3">It helps to find the cause. The problem here is that nobody knows who does what.</p>]]} />
    <p><b>Severity levels</b> are agreed on before, for example: SEV1, all customers can't pay, everybody helps. SEV2, one important function is broken. SEV3, a problem with a workaround, during working hours.</p>
  </> },
  { h: "The backup that nobody tested", need: ["restore"], next: "Learn from it", body: <>
    <p>On 31 January 2017, an engineer at GitLab.com wanted to clean up a database replica at the end of a long day and deleted the data directory of the <i>primary</i>. The regular backups didn't work, and nobody knew. A copy that a colleague had made by hand about six hours before saved the rest. What would you check first in your own company?</p>
    <Guess k="restore" right={2} o={[
      ["Whether a backup job exists", <p key="1">It existed there too.</p>],
      ["Whether the backup job reports success", <p key="2">Better. But an empty file can be a success for a script.</p>],
      ["When a backup was last restored", <p key="3">Yes. Only a restore proves that a backup works, and it shows how long it takes. Do it automatically and regularly.</p>]]} />
    <Rows name="two numbers to agree on with the business" head={["term", "question", "example"]} rows={[["RPO, recovery point", "How much data may we lose?", "5 minutes"], ["RTO, recovery time", "How long may it take?", "1 hour"]]} />
    <p>A replica isn't a backup: it copies the wrong <code>delete</code> within milliseconds.</p>
  </> },
  { h: "Learn from it", need: ["post"], next: "Interview", body: <>
    <p>Afterwards, the team writes a <b>postmortem</b>: what users noticed, a timeline, why it could happen, what limited the damage, and actions with an owner and a date. It is <b>blameless</b>. Which sentence belongs in it?</p>
    <Guess k="post" right={1} o={[
      ["\"The engineer deleted the wrong directory and will be more careful in the future.\"", <p key="1">Everybody was careful before, too. This changes nothing, and next time people will hide their mistakes.</p>],
      ["\"Two terminals looked the same, and one command could delete the data.\"", <p key="2">Yes. It describes conditions that you can change: a coloured prompt, no direct access, a protection against deletion.</p>],
      ["\"Root cause: human error.\"", <p key="3">That's where the analysis should start. Why was this error possible, and why did nothing stop it?</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="Tell me about an incident you handled." answer={<>"Use a real one, in this order: what users noticed and how many, how you found out, what you did first to limit the damage, how you found the cause, and what you changed so that it can't happen again. For example: error rate at 8% after a release, rolled back within six minutes, the cause was a migration that wasn't compatible with the old version, and since then the pipeline checks migrations. Name your own part and what you would do better."</>}
    more={[
      ["How do you set the threshold for an alert?", "From the service level objective. If 99.9% of the requests per month may succeed, 0.1% is the error budget. I alert when the budget is being used up much faster than planned: quickly for a steep rise, slower for a small one."],
      ["You're on call and don't know the service. What do you do?", "I open its runbook: what it does, its dashboard, the last deployments, how to roll back and whom to call. I mitigate, and I ask for help early. If there's no runbook, writing one is an action of the postmortem."],
      ["When is it right not to roll back?", "If the new version has already written data that the old one can't read, or if the problem is older than the deployment. Then I switch the feature off or fix forward. That's why migrations should be compatible."],
      ["What do you tell customers during an outage?", "What is affected, since when, that we're working on it, and when the next update comes. No guesses about the cause and no promise about the end."]]}
    keep="Stop the damage first, then look for the cause. Afterwards, change the conditions and not the people."><Sources><a href="https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/">GitLab, postmortem of 31 January</a>, <a href="https://sre.google/sre-book/monitoring-distributed-systems/">Google, Monitoring distributed systems</a></Sources></Interview> },
]} />;

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const operations: Part[] = [
  part("be-config", "Configuration", "Configuration and secrets", "Reject wrong settings at startup, keep keys out of code and logs, and know what to do when one leaks.", <Config />),
  part("be-tests", "Testing", "Testing: what is worth it", "Which test finds which mistake, why coverage is misleading, and when to mock.", <Tests />),
  part("be-pipeline", "CI/CD and containers", "CI/CD and containers", "The way from a commit to production: images, layers, pipelines and small releases.", <Pipeline />),
  part("be-deploy", "Deployments", "Deployments without downtime", "Schema changes with two versions running, graceful shutdown, canary releases and feature flags.", <Deploy />),
  part("be-observe", "Observability", "Logs, metrics and traces", "Find the cause of a failure that affects only some customers.", <Observe />),
  part("be-incident", "Incidents", "Alerts and incidents", "Whom to wake for what, what to do in the first ten minutes, and how to learn from an outage.", <Incidents />),
];
