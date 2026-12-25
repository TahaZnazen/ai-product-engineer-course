import { Table } from "@/components/blocks";
import { Lab } from "@/components/lab";
import { Buckets, Guess, Hunt, Interview, Reveal, Rows, Story } from "@/components/story";
import { BalanceBench, ChainBench, IdBench, MoveBench, QuorumBench, RingBench } from "@/components/sys";
import type { Part } from "../types";

/* Parts in steps, see docs/writing-lessons.md. The experiments are in sys.ts, and tests/sys.test.ts checks the numbers in the text. */
const Sources = ({ children }: { children: React.ReactNode }) => <p className="small">Sources: {children}. Checked in December 2026 through a web search that quotes them. I couldn't open the pages from here.</p>;

const Method = () => <Story id="p-method" screens={[
  { h: "The problem: a good engineer fails the interview", need: ["lines"], next: "The order of work", body: <>
    <p>"Design a service like Instagram." The candidate knows a lot and still gets a "no". Press the sentences that caused it:</p>
    <Hunt k="lines" name="The first ten minutes" rows={["\"I'd use Kafka, Cassandra and Kubernetes.\"", "\"Who uses it: millions of private users, or companies?\"", "\"It has to be highly scalable, so I'll take microservices.\"", "\"Should I design posting and the feed first, and leave stories out?\"", "\"I'll now explain the login in detail.\"", "\"At 50 uploads per second, storage will matter more than CPU.\""].map((x) => [x])}
      bad={{ "0.0": "Products before the problem. The next question is \"why Kafka?\", and there is no answer yet.", "2.0": "\"Scalable\" without a number. How many users, how many requests? Microservices don't make anything faster.", "4.0": "Every app has a login. Ten minutes on a solved problem are missing later for the interesting part." }}
      fine="Good. It asks for a limit, chooses a scope, or derives something from a number." />
    <p>The interviewer isn't looking for the correct architecture. They look for how you handle an unclear problem, what you ask, and whether you can give reasons.</p>
  </> },
  { h: "The order of work", need: ["time"], next: "Good requirements", body: <>
    <Table head={["Minutes", "Step", "Result"]} rows={[
      ["5", "Requirements", "3 functions, 3 properties, and what you leave out"],
      ["5", "Numbers", "Requests per second, storage, and which of them is difficult"],
      ["5", "API and data", "4 to 6 endpoints, the main tables, the most frequent query"],
      ["10", "High-level design", "Boxes and arrows, and the way of one write and one read"],
      ["15", "Deep dive", "One or two difficult points, with alternatives"],
      ["5", "Weaknesses", "What fails first, what you'd monitor, what you'd do next"]]} />
    <p>After 20 minutes, the interviewer asks a detailed question about your cache, but your design isn't finished. What do you do?</p>
    <Guess k="time" right={1} o={[
      ["Say that this comes later", <p key="1">It sounds as if you were avoiding the question. The interviewer chooses the direction.</p>],
      ["Answer briefly, then offer a choice", <p key="2">Yes: "Entries expire after 60 seconds, and a change deletes them. Should I go deeper here or finish the write path first?" You keep the overview, and the interviewer decides.</p>],
      ["Spend the rest of the time on the cache", <p key="3">Then nobody has seen that you can design a whole system.</p>]]} />
  </> },
  { h: "Good requirements", need: ["req"], next: "Trade-offs", body: <>
    <p><b>Functional requirements</b> say what the system does. <b>Non-functional requirements</b> say how well: how fast, how available, how consistent, how expensive. Only useful if they can decide something. Which ones can?</p>
    <Buckets k="req" groups={["Useful", "Too vague"]} items={[
      { t: <>"The system should be fast"</>, a: 1, why: "\"The feed appears within 300 ms at p95\" can be checked. It forces a cache or prepared data." },
      { t: <>"A post may appear up to a minute later for followers"</>, a: 0, why: "This permission allows queues, caches and copies. It's worth more than any technology." },
      { t: <>"No payment may be lost, even if a data centre fails"</>, a: 0, why: "It means that a write is confirmed only when a second place has it. That costs time per write." },
      { t: <>"100% available"</>, a: 1, why: "No system is. Ask what an outage costs: per minute, at night, for reading, for writing." },
      { t: <>"Reads are 100 times more frequent than writes"</>, a: 0, why: "It justifies extra work when writing to make reading cheap." }]} />
  </> },
  { h: "Trade-offs", need: ["say"], next: "What seniors do differently", body: <>
    <p>A <b>trade-off</b> names what you get <i>and</i> what you pay. Which sentence shows it?</p>
    <Guess k="say" right={2} o={[
      ["\"I'd keep the feed in Redis, because it's fast and all large platforms use it.\"", <p key="1">Fast compared with what? And what does it cost? Other platforms have other numbers.</p>],
      ["\"It depends.\"", <p key="2">True, and only the beginning. Say what it depends on.</p>],
      ["\"I prepare the feed: cheap reads, expensive writes, at 100 reads per write.\"", <p key="3">Yes: the decision, the benefit, the price, and the number that makes the price acceptable. Practise this form until it comes by itself.</p>]]} />
    <Rows name="a sentence that always works" head={["part", "example"]} rows={[["I choose", "one Postgres database"], ["because", "orders need transactions, 5 writes/s"], ["it costs", "one machine is the limit for writes"], ["I'd change it", "above some thousand writes/s"]]} />
  </> },
  { h: "What seniors do differently", need: ["level"], next: "Interview", body: <>
    <p>The same question is asked at every level. Mid-level candidates show a working design. Senior ones do more. Which of these are signs of a senior?</p>
    <Buckets k="level" groups={["Senior", "Any level"]} items={[
      { t: <>Suggests the simple version first and says at which number it breaks</>, a: 0, why: "It shows that complexity is a cost. Many reject candidates who start with the largest version." },
      { t: <>Knows what a load balancer does</>, a: 1, why: "Necessary, not sufficient." },
      { t: <>Speaks about operation without being asked: deployment, migration, alerts, cost</>, a: 0, why: "It comes from having run systems." },
      { t: <>Says "I don't know this product. I need a store that does X, and I'd check Y"</>, a: 0, why: "Honest and precise. Guessing details that are wrong damages trust more than a gap." }]} />
  </> },
  { h: "Interview", body: <Interview ask="How do you approach a system design question?" answer={<>"I start with the users and the two or three most important functions, and I say what I leave out. Then I estimate reads, writes and storage to see where the difficulty is. I define the API and the data, draw a simple design and follow one write and one read through it. After that, I go deep where the numbers or the requirements are difficult, compare alternatives, and finish with failures, monitoring and what I'd do next."</>}
    more={[
      ["The interviewer says nothing. What do you do?", "I say my assumptions aloud and ask for a decision at the important points: \"I assume a minute of delay is fine, is that right?\" Silence usually means that I should lead."],
      ["You notice after 30 minutes that your design is wrong. And now?", "I say it: \"With this load, the approach fails, because... I'd change it like this.\" Finding your own mistake is a strong signal. Defending it is a weak one."],
      ["How much should you know about products?", "One example for each type is enough: a relational database, a key-value store, a queue, a log, a cache, an object storage, a search engine. What matters are their properties and limits."]]}
    keep="Requirements, numbers, simple design, then depth. For every decision, say what it costs." /> },
]} />;

const Estimate = () => <Story id="p-estimate" screens={[
  { h: "The problem: a solution for load that nobody has", need: ["first"], next: "Two numbers", body: <>
    <p>A team plans a booking tool for hairdressers. Expected: 10,000 salons with 30 bookings a day each. The plan contains 12 servers, Kafka and a database cluster. How many bookings per second are that?</p>
    <Guess k="first" right={0} inOrder o={[
      ["About 3.5", <p key="1">Yes: 300,000 per day ÷ 86,400 seconds. Even with ten times more at peak, one small server and one database are enough. The calculation took 20 seconds and saves months.</p>],
      ["About 350", <p key="2">Divide again: 300,000 ÷ 86,400.</p>],
      ["About 3,500", <p key="3">That would be 300 million bookings a day.</p>]]} />
  </> },
  { h: "Numbers to remember", need: ["quick"], next: "Storage", body: <>
    <p>A day has 86,400 seconds. Calculate with <b>100,000</b>. Then one million per day is about 10 per second, or exactly 12. Peak is often 2 to 10 times the average.</p>
    <Rows name="rough orders of magnitude" head={["what", "about"]} rows={[["a simple query, data in memory", "below 1 ms"], ["a round trip in a data centre", "0.5 ms"], ["a round trip Europe to US", "100 ms"], ["one Postgres server, simple queries", "10,000 per second and more"], ["one Redis server", "100,000 per second"], ["one application server", "1,000 requests per second"], ["an LLM answer", "seconds"]]} />
    <p>These are estimates. Real values depend on hardware and queries, so say "roughly". An app has 50 million active users per day, and each opens it 10 times. How many requests per second on average?</p>
    <Guess k="quick" right={1} inOrder o={[
      ["About 500", <p key="1">500 million per day. One million per day is 10 per second.</p>],
      ["About 5,000", <p key="2">Yes: 500 million ÷ 100,000. At peak perhaps 20,000. Now a cache and several servers are worth talking about.</p>],
      ["About 50,000", <p key="3">One zero too many.</p>]]} />
  </> },
  { h: "Storage and traffic", need: ["disk"], next: "What limits the system?", body: <>
    <p>Two million photos per day, 500 kB each. How much storage per year?</p>
    <Guess k="disk" right={2} inOrder o={[
      ["About 1 TB", <p key="1">That's one day: 2 million × 0.5 MB.</p>],
      ["About 36 TB", <p key="2">Calculate again: 1 TB per day × 365.</p>],
      ["About 365 TB", <p key="3">Yes. And with three sizes per photo and copies, soon a petabyte. No database holds that: photos go to object storage, and only their addresses into the database. The rows themselves, 1 kB each, are only 730 GB per year.</p>]]} />
    <p>Always separate <b>data about things</b> from <b>the things</b>. The first is small and gets queried. The second is large and only gets delivered.</p>
  </> },
  { h: "What limits the system?", need: ["limit"], next: "Interview", body: <>
    <p>The purpose of the numbers is to find the one difficult dimension. What is it here?</p>
    <Buckets k="limit" groups={["Reads", "Writes", "Storage", "Money per request"]} items={[
      { t: <>A news site: 50 articles a day, 100 million page views</>, a: 0, why: "The same few pages for all. A CDN takes nearly everything." },
      { t: <>Sensors: 200,000 devices send a value every second</>, a: 1, why: "200,000 writes per second. Collect them, write in batches, and store sums in place of single values." },
      { t: <>Security cameras: 10,000 streams, kept for 30 days</>, a: 2, why: "Nobody watches most of it. Cheap storage and automatic deletion decide the cost." },
      { t: <>An assistant that sends 50,000 tokens with each question</>, a: 3, why: "A few requests per second are enough to make it expensive. Your servers have nothing to do." }]} />
  </> },
  { h: "Interview", body: <Interview ask="Estimate the load of a chat app with 100 million daily users." answer={<>"I assume 40 messages per user and day, so 4 billion per day, about 40,000 to 50,000 per second, and perhaps 150,000 at peak. With 200 bytes per message, that's 800 GB per day or roughly 300 TB per year, before copies. One server can't take this number of writes, so I'll split the data by conversation. If 10% are online at once, there are 10 million open connections, which means a few hundred connection servers."</>}
    more={[
      ["How exact do you have to be?", "The order of magnitude is enough. Whether 40,000 or 50,000 doesn't change the design. 50 or 50,000 does. I round, say my assumptions and write them down."],
      ["Peak or average?", "The system is built for the peak, storage is calculated with the average. If I don't know the pattern, I take a factor of 3 to 5 for a global product and more for one with fixed times, such as a sale."],
      ["How do you check an estimate in real life?", "With a load test on one instance and with the numbers of the current system. An estimate decides where to look. A measurement decides what to buy."]]}
    keep="One million per day is about ten per second. Estimate first, and design for the dimension that is difficult." /> },
]} />;

const Available = () => <Story id="p-available" screens={[
  { h: "The problem: five good parts make a worse system", need: ["bench", "why"], next: "Find the single point", body: <>
    <p>Load balancer, application, database, cache and login service each work 99.9% of the time. Your customer wants 99.9% for the whole product. Calculate:</p>
    <ChainBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>If all parts are needed, their availabilities are <i>multiplied</i>: five times 99.9% gives 99.5%, or almost 44 hours per year. Every dependency in the path makes the system worse.</p>
      <p>Copies work in the other direction: two servers with only 99% reach 99.99%, if one is enough and if they fail independently. So: <b>fewer needed parts, more copies</b>.</p></Reveal>
  </> },
  { h: "Find the single point of failure", need: ["spof"], next: "Failover", body: <>
    <p>A <b>single point of failure</b> (SPOF) is a part whose failure stops everything. A setup has three application servers in three data centres, one load balancer from the cloud provider, a database with a standby, and a job server. Press what else belongs on the list:</p>
    <Hunt k="spof" name="The setup" rows={["three application servers behind the load balancer", "all three read their configuration from one small server at startup", "database with a standby in another zone, automatic failover", "one job server that sends all emails", "TLS certificate, renewed by hand every year by one colleague", "code in Git, images in a registry"].map((x) => [x])}
      bad={{ "1.0": "If it's down, no server can start, exactly when you need new ones. Cache the last configuration on each server.", "3.0": "If it stops, no emails are sent, also no login codes. Run two workers on one queue.", "4.0": "An expired certificate stops everything at once, in all zones. People and manual steps are also single points." }}
      fine="This has copies, or it isn't needed for running requests." />
  </> },
  { h: "Failover isn't free", need: ["split"], next: "Limit the damage", body: <>
    <p>If the main database fails, the standby takes over. This is <b>failover</b>. The difficult part is to know that it failed. The connection between the two data centres is interrupted, and both databases are alive. The standby thinks that the main one is dead. What happens?</p>
    <Guess k="split" right={1} o={[
      ["Nothing, the standby waits", <p key="1">For how long? If the main one is really dead, the system stands still.</p>],
      ["Both accept writes", <p key="2">Yes, this is <b>split brain</b>: two different truths that nobody can merge later. The solution is a majority: with three voters, only the side with two may decide. This is why such clusters have an odd number of members.</p>],
      ["The clients choose the right one", <p key="3">They only see that one of them answers.</p>]]} />
    <Table head={["", "Active/passive", "Active/active"]} rows={[
      ["How", "The second one waits", "Both serve requests"],
      ["Good", "Simple, no conflicts", "No unused capacity, no switching time"],
      ["Price", "Seconds to minutes until it takes over. Test it regularly", "For writes, you need rules for conflicts or a division of the data"]]} />
  </> },
  { h: "Limit the damage", need: ["blast"], next: "Interview", body: <>
    <p>Copies protect against broken hardware. They don't help against a bad deployment or a request that crashes every server it reaches. On 4 October 2021, a maintenance command disconnected all data centres of Facebook, and all services were gone for about six hours. Everything depended on one network.</p>
    <p>The <b>blast radius</b> is the share of users who are hit by one failure. What makes it smaller?</p>
    <Buckets k="blast" groups={["Smaller", "No effect"]} items={[
      { t: <>Several complete, separate systems, each for a part of the customers (<b>cells</b>)</>, a: 0, why: "A bad deployment or a poisonous request reaches one cell. AWS recommends this for large systems." },
      { t: <>Three more servers in the same cluster</>, a: 1, why: "They run the same code and get the same configuration. They fail together." },
      { t: <>Changes go to one region first, and an hour later to the others</>, a: 0, why: "Also for configuration, not only for code. Many large outages began with a setting that was changed everywhere at once." },
      { t: <>The page also works without recommendations</>, a: 0, why: "Graceful degradation: a part that isn't necessary must not be able to stop the rest." }]} />
  </> },
  { h: "Interview", body: <Interview ask="How do you make a system highly available?" answer={<>"First I ask what an outage costs and which availability is really needed. Then I remove single points of failure: several instances in several zones, a database with a standby and automatic failover, queues with several workers. I keep the number of parts that every request needs small and let optional ones fail without harm. And because most outages come from changes, I roll out code and configuration in steps with a quick way back. Finally, I test the failover, because an untested one doesn't work."</>}
    more={[
      ["What does 99.9% mean?", "About 43 minutes of outage per month, or nearly 9 hours per year. 99.99% is about 4 minutes per month. With that, no person can react in time, so everything has to be automatic."],
      ["Do you need several regions?", "Rarely. Several zones in one region protect against most hardware failures. A second region is needed for users far away, for legal reasons, or if the outage of a region would be too expensive. It roughly doubles cost and complexity."],
      ["What's the difference between availability and durability?", "Availability: can I reach my data now? Durability: does it still exist? Object storage promises 99.999999999% durability and much less availability. A backup helps durability, a replica mostly availability."],
      ["What's a health check, and how can it cause an outage?", "The load balancer asks each server whether it can work. If the check includes the database and the database is slow for a moment, all servers are removed at once. So I check mainly the server itself."]]}
    keep="Every needed part lowers the availability, every independent copy raises it. Most outages come from changes."><Sources><a href="https://engineering.fb.com/2021/10/05/networking-traffic/outage-details/">Meta, details about the outage of 4 October 2021</a>, <a href="https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_fault_isolation_use_bulkhead.html">AWS, bulkhead architectures</a></Sources></Interview> },
]} />;

const Replicate = () => <Story id="p-replicate" screens={[
  { h: "The problem: three copies, three answers", need: ["bench", "why"], next: "Choose a consistency", body: <>
    <p>Data is stored on three servers, so that no failure loses it. A write is confirmed when W of them have it. A read asks R of them and takes the newest value. How often do you read an old value directly after a write?</p>
    <QuorumBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>With W=1 and R=1, two thirds of the reads hit a server that doesn't have the new value yet. With W=2 and R=2, the two groups always share at least one server, because 2 + 2 is more than 3. The rule is <b>W + R &gt; N</b>, and it is called a <b>quorum</b>.</p>
      <p>With W=3, a read from any server is correct. But if one server is down, nobody can write. That's the price of each guarantee: you wait for more servers and depend on them.</p></Reveal>
  </> },
  { h: "How consistent does it have to be?", need: ["need"], next: "What CAP really says", body: <>
    <p><b>Strong consistency</b>: every read sees the last write, as if there were only one copy. <b>Eventual consistency</b>: without new writes, all copies agree at some point. In between, there's a useful promise: <b>read your own writes</b>. What is needed?</p>
    <Buckets k="need" groups={["Strong", "Read your own writes", "Eventual"]} items={[
      { t: <>Is this username still free?</>, a: 0, why: "Two people must not get the same one. One place has to decide." },
      { t: <>I change my profile picture and reload the page</>, a: 1, why: "I must see it at once, otherwise I upload it again. Others can see it later. Read from the main copy for some seconds after a write by this user." },
      { t: <>The number of likes of a popular video</>, a: 2, why: "Nobody notices whether it's 10,412 or 10,418." },
      { t: <>May this person still open the document?</>, a: 0, why: "After a dismissal, old permissions are a security problem. At least, the delay must be short and known." }]} />
  </> },
  { h: "What CAP really says", need: ["cap"], next: "Three ways to replicate", body: <>
    <p>The network between two data centres is interrupted, and both sides get requests. This is a <b>partition</b>. A customer wants to withdraw money on side B, which can't ask side A for the current balance. There are only two options. Which are they?</p>
    <Guess k="cap" right={0} o={[
      ["Refuse, or answer with data that may be old", <p key="1">Yes, that's the <b>CAP theorem</b>: during a partition, a system has to give up either consistency or availability. You can't choose against partitions, because networks fail.</p>],
      ["Wait, or restart the server", <p key="2">Waiting without an end is the same as refusing.</p>],
      ["Buy a better network, or use more servers", <p key="3">It makes partitions rarer and not impossible.</p>]]} />
    <p>Partitions are rare. The daily decision is another one: should a write wait for the other copies (slower, safer) or not (faster, can be lost)? In interviews, say both. This extension is called <b>PACELC</b>.</p>
  </> },
  { h: "Three ways to replicate", need: ["ways"], next: "Interview", body: <>
    <Table head={["Way", "Writes go to", "Good", "Price"]} rows={[
      ["Single leader", "One server, copies follow", "No conflicts, transactions. Postgres, MySQL", "The leader limits writes, failover needed"],
      ["Multi-leader", "One leader per region", "Fast writes near the user", "Conflicts: two people change the same row"],
      ["Leaderless", "Any copies, with a quorum", "No failover. The idea of Amazon's Dynamo, used in Cassandra", "Conflicts, and fewer functions"]]} />
    <p>In a multi-leader system, two people change the title of the same document at the same moment. The rule is "last write wins". What does that mean?</p>
    <Guess k="ways" right={1} o={[
      ["Both changes are kept", <p key="1">That needs a data type made for merging, such as a CRDT. Editors for shared documents use those.</p>],
      ["One change is lost silently", <p key="2">Yes. And "last" depends on clocks that never agree exactly. Fine for a status, wrong for a shopping cart or a document.</p>],
      ["The second person gets an error", <p key="3">That would be optimistic locking, which needs one place that decides.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="Explain the CAP theorem with an example." answer={<>"If the network between two parts of a system fails, each part has to decide: refuse requests, and stay consistent, or answer, and risk old or conflicting data. For a bank balance I'd refuse. For a shopping cart or a feed I'd answer and merge later. Without a partition, a system can offer both. Then the question is latency: waiting for the copies makes a write slower and safer. The decision is made per function and not for the whole company."</>}
    more={[
      ["Synchronous or asynchronous replication?", "Synchronous: the write waits for the copy, nothing is lost at a failover, and a slow copy makes writes slow. Asynchronous is faster and can lose the last moments. A common compromise: wait for one of two copies."],
      ["How do you give a user read-your-own-writes with replicas?", "After a write, I read from the leader for some seconds, or I remember the position of the write and only ask a replica that has reached it."],
      ["What is consensus, for example Raft?", "Several servers agree on one order of entries, as long as a majority is alive. It's used for leader elections and configuration, for example in etcd. I use it through such a product and never write it myself."],
      ["Does W + R > N guarantee strong consistency?", "Not completely. A write that reached only one server and was reported as failed can still appear later, and concurrent writes need an order. It guarantees that a read meets the last confirmed write."]]}
    keep="W + R > N means that reads meet the last write. During a partition, choose: refuse or answer with old data."><Sources><a href="https://allthingsdistributed.com/2007/10/amazons_dynamo.html">Amazon, Dynamo (2007)</a></Sources></Interview> },
]} />;

const Shard = () => <Story id="p-shard" screens={[
  { h: "The problem: one more server, and the cache is empty", need: ["bench", "why"], next: "The ring", body: <>
    <p>Ten cache servers share the keys: <code>server = hash(key) % 10</code>. The load rises, and you add an eleventh. A moment later, the database behind the cache collapses. See why:</p>
    <MoveBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>With <code>% 11</code>, 91% of the keys belong to another server than before. All of them are missing there, so the database gets those requests. For a database that is divided in this way, 91% of the data would have to be copied.</p>
      <p>With <b>consistent hashing</b>, only about 1 in 11 keys moves: exactly the share of the new server.</p></Reveal>
  </> },
  { h: "How the ring works", need: ["points", "even"], next: "Write it", body: <>
    <p>Imagine all hash values as a circle. Every server gets a place on it: <code>hash("server-3")</code>. A key belongs to the next server clockwise. A new server takes over only the piece before it. But with one point per server, the pieces have very different sizes:</p>
    <RingBench k="points" />
    <Reveal k="even" label="Explain the result">
      <p>With one point each, the fullest server has three times the average. With 200 points per server, called <b>virtual nodes</b>, the differences even out. A stronger machine simply gets more points.</p></Reveal>
  </> },
  { h: "Write it", next: "Choose the key", body: <Lab id="sd-ring"><p>A frequent coding task for backend positions, and short if you know the idea.</p></Lab> },
  { h: "Choose the key", need: ["key"], next: "Hot keys", body: <>
    <p><b>Sharding</b> divides the rows of a table among several databases. The <b>shard key</b> decides where a row goes. A good one spreads the load, and the most frequent query needs only one shard. Which one do you take for the messages of a company chat?</p>
    <Guess k="key" right={2} o={[
      ["The date", <p key="1">All new messages go to the same shard, and the others have nothing to do.</p>],
      ["The id of the message", <p key="2">Perfectly spread. But "the last 50 messages of this channel" has to ask all shards.</p>],
      ["The id of the channel", <p key="3">Yes. One channel is one shard, and there are many channels. For a B2B product, the id of the customer is often even better: transactions, exports and deletion stay in one shard.</p>]]} />
    <p>What you lose: transactions and joins across shards, unique constraints over all shards, and simple reports. So first try indexes, a larger machine, replicas, and partitions inside one database.</p>
  </> },
  { h: "Hot keys", need: ["hot"], next: "Interview", body: <>
    <p>The spread is perfect, and one shard is still at 100%. It holds one customer with 40% of all the traffic. More shards don't help, because the customer still lies on one of them. What helps?</p>
    <Buckets k="hot" groups={["Helps", "Doesn't help"]} items={[
      { t: <>Give this customer an own shard</>, a: 0, why: "For that, you need a table that says which customer lives where, and not only a formula. Many companies do this from the beginning." },
      { t: <>Twice as many shards</>, a: 1, why: "The customer is still on one." },
      { t: <>A cache in front, if it's many reads of the same data</>, a: 0, why: "One popular product is read by everybody. A cache in each application server for a second is enough." },
      { t: <>Divide the key: <code>video-7#0</code> to <code>video-7#9</code> for a counter</>, a: 0, why: "Writes are spread over ten keys, and a read adds ten numbers. Good for likes and views." }]} />
  </> },
  { h: "Interview", body: <Interview ask="When and how do you shard a database?" answer={<>"As late as possible: when writes or data no longer fit on the largest reasonable machine, and indexes, replicas and archiving are used up. I choose a key that the most frequent queries contain and that spreads the load, usually the customer or the conversation. I start with many logical shards on few machines, and a table that maps them, so that I can move one shard later without a new formula. Queries across shards become batch jobs or go to an analytics database."</>}
    more={[
      ["How do you move a shard without downtime?", "Copy the data, replay the changes that happen meanwhile, compare, stop writes for this shard for a moment, switch the mapping, and keep the old copy for some days."],
      ["Hash or range?", "Hash spreads evenly but makes range queries expensive. Range keeps neighbours together, which is good for \"all orders in May\", and risks one hot end. Many systems combine them: hash by customer, then sort by time."],
      ["What about unique ids and email addresses?", "Ids are created without a central counter. For an email that must be unique over all shards, I need one additional small table or service, divided by the hash of the email."],
      ["Do modern databases do this for you?", "DynamoDB, Cassandra, CockroachDB and Citus for Postgres divide the data themselves. You still choose the key, and a bad key is as bad as before."]]}
    keep="Take the shard key from the most frequent query. Use a ring or a mapping, never modulo by the number of servers." /> },
]} />;

const Ids = () => <Story id="p-ids" screens={[
  { h: "The problem: two servers, the same number", need: ["bench", "why"], next: "Three good choices", body: <>
    <p>A single database counts 1, 2, 3 for you. With several databases, or with clients that create data offline, nobody counts centrally. Try four methods:</p>
    <IdBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>Counters on each server collide completely. The time in milliseconds isn't enough: 50 ids are created in the same millisecond, and both servers have the same clock. Random numbers are unique but have no order.</p>
      <p>The last one combines three numbers in 64 bits: time, server, and a number within the millisecond. This is a <b>Snowflake id</b>, invented at Twitter: 41 bits for the time, 10 for the machine, 12 for the counter, so 4,096 ids per millisecond and machine.</p></Reveal>
  </> },
  { h: "Three good choices", need: ["which"], next: "Write it", body: <>
    <Table head={["Id", "Size", "Good", "Price"]} rows={[
      ["Counter in the database", "8 bytes", "Small, sorted, simple", "One database. Shows how many orders you have"],
      ["UUID version 7", "16 bytes", "Any client can create it, sorted by time", "Long in URLs, and shows when it was created"],
      ["Snowflake", "8 bytes", "Small, sorted, very many per second", "Every machine needs its own number"]]} />
    <Buckets k="which" groups={["Counter", "UUID v7", "Snowflake"]} items={[
      { t: <>An internal tool with one Postgres database</>, a: 0, why: "The simplest that works." },
      { t: <>A mobile app creates notes without a connection</>, a: 1, why: "The phone needs an id before the server knows the note. And sending it twice does no harm." },
      { t: <>300,000 messages per second in many shards</>, a: 2, why: "Half the size of a UUID in each index, and sorted by time." }]} />
    <p>Why does the order matter? Database indexes are sorted. New ids at the end touch the same few pages, random ones touch pages everywhere, which is slower for large tables. That's the advantage of UUID v7 over the random v4.</p>
  </> },
  { h: "Write it", next: "Ids in public", body: <Lab id="sd-id"><p>Two details make it interesting: more than 4,096 ids in one millisecond, and a clock that goes backwards.</p></Lab> },
  { h: "Ids in public", need: ["guess"], next: "Interview", body: <>
    <p>Your invoice link is <code>/invoices/10432</code>. A customer changes it to <code>/invoices/10433</code> and sees somebody else's invoice. What's the solution?</p>
    <Guess k="guess" right={1} o={[
      ["Use random ids that can't be guessed", <p key="1">It makes it harder. But links are forwarded, appear in logs and in browser histories. An id isn't a permission.</p>],
      ["Check the access on every request", <p key="2">Yes: may this customer see this invoice? Random ids are an additional layer. They also hide how many invoices you write: with a counter, competitors can calculate your sales from two orders.</p>],
      ["Encrypt the number in the URL", <p key="3">The same problem as with a random id.</p>]]} />
    <p>For links that work <i>without</i> login, such as "reset password", the token has to be really random, at least 128 bits, valid for a short time, and usable once. A Snowflake id or a UUID v7 isn't suitable, because parts of them can be guessed.</p>
  </> },
  { h: "Interview", body: <Interview ask="How do you generate unique ids in a distributed system?" answer={<>"If one database is enough, its counter. If clients or several services create data, UUID version 7: no coordination, and sorted by time, which is good for indexes. If size and speed matter, a Snowflake id: time, machine number and a counter in 64 bits. There I have to assign the machine numbers uniquely and decide what happens when the clock goes backwards. For secrets such as links for a password reset, I use a real random token."</>}
    more={[
      ["What does Snowflake do if the clock goes backwards?", "It would create ids a second time. So it remembers the last time and waits until the clock has reached it, or refuses if the difference is large."],
      ["Can you sort events by such ids?", "Roughly. The clocks of two machines differ by some milliseconds, so the order across machines isn't exact. If the order matters, for example within a chat, one place has to assign the numbers."],
      ["Why not use a central service that hands out numbers?", "It's possible: each server gets a block of 1,000 numbers at a time, so one request is enough for 1,000 ids. It needs a highly available service and gives gaps, which is fine."],
      ["JavaScript receives a 64-bit id as a number. What happens?", "It is rounded, because numbers are exact only up to 2 to the power of 53. So APIs send such ids as strings."]]}
    keep="Counter for one database, UUID v7 for many creators, Snowflake for size. An id is never a permission."><Sources><a href="https://en.wikipedia.org/wiki/Snowflake_ID">Snowflake ID</a></Sources></Interview> },
]} />;

const Edge = () => <Story id="p-edge" screens={[
  { h: "The problem: fast in Frankfurt, slow in Sydney", need: ["far"], next: "CDN", body: <>
    <p>Your servers are in Frankfurt and answer within 50 ms. A user in Sydney opens the page. A round trip takes about 280 ms. Before the first byte arrives, the browser needs DNS, a TCP connection, TLS and the request: four round trips in the worst case. How long is that?</p>
    <Guess k="far" right={2} inOrder o={[
      ["About 330 ms", <p key="1">Only if a connection is already open.</p>],
      ["About 600 ms", <p key="2">Two round trips. Setting up the connection needs more.</p>],
      ["More than a second", <p key="3">Yes, about 4 × 280 + 50 ms. A faster server saves nothing here. The distance has to become shorter, or the number of round trips smaller.</p>]]} />
  </> },
  { h: "CDN: copies near the user", need: ["cdn"], next: "Load balancer", body: <>
    <p>A <b>content delivery network</b> (CDN) has servers in hundreds of cities. The connection ends there, and what can be cached never travels to Frankfurt. Which header fits?</p>
    <Buckets k="cdn" groups={["public, max-age=31536000, immutable", "public, max-age=0, s-maxage=60", "private, no-store"]} items={[
      { t: <><code>app.3f9a1c.js</code>, the name contains a hash of the content</>, a: 0, why: "It never changes. A new version has a new name. One year." },
      { t: <>The product page, the same for everybody</>, a: 1, why: "s-maxage is only for shared caches. The CDN asks your server once a minute, and the browser always asks the CDN." },
      { t: <>"My orders"</>, a: 2, why: "If a CDN stores this, the next visitor sees the orders of another person. This happens again and again in reality." }]} />
    <p>To update something at once, either change the name or send a <b>purge</b> to the CDN. Changing the name always works, also in browsers.</p>
  </> },
  { h: "How a load balancer decides", need: ["bench", "why"], next: "Layer 4 or 7", body: <>
    <p>Twenty servers, and one request in ten takes 20 times longer than the others, for example an LLM call among normal ones. Which strategy spreads the work best?</p>
    <BalanceBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p><b>Round robin</b> gives each server the same <i>number</i> of requests. If they have different sizes, that isn't the same <i>work</i>. <b>Least busy</b> is best, but it needs exact knowledge about all servers. With several load balancers, all of them see the same server as free and send everything there at once.</p>
      <p><b>Two random choices</b> is nearly as good and needs almost no knowledge: ask two, take the better one. A beautiful result that is used in many load balancers.</p></Reveal>
  </> },
  { h: "Layer 4 or layer 7", need: ["layer"], next: "Interview", body: <>
    <Table head={["", "Layer 4", "Layer 7"]} rows={[
      ["Sees", "Addresses and ports", "The HTTP request: path, headers, cookies"],
      ["Can", "Pass on any protocol, very fast", "Route by path, end TLS, retry, limit, compress"],
      ["Used for", "Databases, games, in front of layer 7", "Most web applications and APIs"]]} />
    <p>In front of it is DNS, which can send users to the nearest region. A region fails, and you change the DNS entry, which has a TTL of 60 seconds. When do all users arrive at the other region?</p>
    <Guess k="layer" right={1} o={[
      ["After 60 seconds", <p key="1">In theory. Some resolvers and programs keep entries longer than allowed, and open connections continue anyway.</p>],
      ["Most after a few minutes, some much later", <p key="2">Yes. This is why large providers use <b>anycast</b>: the same IP address is announced in many places, and the network finds the nearest. Then no DNS change is needed.</p>],
      ["At once", <p key="3">DNS answers are stored in many places: browser, operating system, provider.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="What happens when you type a URL and press Enter?" answer={<>"The browser checks its cache, then asks DNS for the address. It opens a connection, TCP and TLS, or QUIC with HTTP/3, usually to a nearby CDN server. If the CDN has the page, it answers directly. Otherwise the request goes on to a load balancer, which chooses a healthy application server. That checks the login, reads from a cache or the database and returns HTML. The browser parses it, loads CSS, JavaScript and images, and draws the page. Then I ask which part you'd like in more detail."</>}
    more={[
      ["How do you keep users logged in with many servers?", "The state is not on the server: a session in a shared store or a signed token. Sticky sessions work as well, but deployments and failures then log people out."],
      ["What else does a CDN do?", "It ends TLS near the user, absorbs attacks, compresses, converts images, and can run small programs. Even dynamic requests become faster, because the way to your server uses connections that are already open."],
      ["Who balances the load balancer?", "Cloud load balancers are themselves many machines behind one name. If I run my own, I use at least two with a shared address, or DNS entries for both."],
      ["What is a reverse proxy, and what is an API gateway?", "A reverse proxy stands in front of servers and passes requests on. A gateway is one with additional tasks for APIs: login, limits, keys, versions. It must not contain business rules, otherwise every team waits for it."]]}
    keep="Distance costs more than computing. Bring static content to the edge, and never cache what belongs to one person." /> },
]} />;

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const blocks: Part[] = [
  part("sd-method", "The method", "How to solve a design question", "Forty minutes, one unclear sentence. What to do in which order, and what the interviewer looks for.", <Method />),
  part("sd-estimate", "Estimation", "Estimate before you design", "Requests, storage and cost from a few assumptions, to find out what is difficult.", <Estimate />),
  part("sd-available", "Availability", "Availability and failures", "What 99.9% means, single points of failure, failover, and why most outages come from changes.", <Available />),
  part("sd-replicate", "Replication", "Replication and consistency", "Quorums, CAP without myths, and which data may be old.", <Replicate />),
  part("sd-shard", "Sharding", "Sharding and consistent hashing", "Divide data among servers, choose the key, and add a server without moving everything.", <Shard />),
  part("sd-ids", "Unique ids", "Unique ids without a counter", "UUID, Snowflake, and what an id must never be used for.", <Ids />),
  part("sd-edge", "CDN and load balancing", "From the user to your server", "Distance, caching at the edge, and how a load balancer chooses.", <Edge />),
];
