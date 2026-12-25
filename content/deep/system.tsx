import { RolloutBench } from "@/components/deep";
import { Table } from "@/components/blocks";
import { Lab } from "@/components/lab";
import { Buckets, Guess, Interview, Reveal, Rows, Story } from "@/components/story";
import type { Part } from "../types";

/* "Go deeper" for system design. The report of Cloudflare could only be checked through a search, and the text says so. */
const Global = () => <Story id="p-sd-deepfail" screens={[
  { h: "A file that was twice as long", need: ["what"], next: "Why everywhere at once?", body: <>
    <p>18 November 2025. A large part of the web shows error pages, because Cloudflare stands in front of it. The team suspects an attack at first. Then they find a change of permissions in a database. Because of it, a query returned rows twice. Its result is a file with features for recognising bots, and the file was now twice as long. The program that reads it had a fixed limit, and stopped. What is the deepest problem?</p>
    <Guess k="what" right={1} o={[
      ["Somebody changed permissions without a test", <p key="1">The change was reasonable. That it would double the rows of another query was hard to see.</p>],
      ["Bad data could stop the program that serves all customers", <p key="2">Yes. A file with a mistake will come one day, from whatever source. The question is what the reading program does with it.</p>],
      ["The limit in the program was too low", <p key="3">A higher limit would have moved the day. Limits are good. Only the reaction to them was wrong.</p>]]} />
  </> },
  { h: "Why everywhere at once?", need: ["roll", "why"], next: "Data is code", body: <>
    <p>The file is created again every few minutes and sent to all machines, because attackers change quickly. Compare four ways to send a file with a mistake to 1,000 machines:</p>
    <RolloutBench k="roll" />
    <Reveal k="why" label="Explain the result">
      <p>Stages alone don&apos;t help. Somebody has to look after each stage, and that somebody is a program. Then 10 machines are down in place of 1,000. The part of a system that one mistake can reach is called the <b>blast radius</b>.</p>
      <p>The last way costs nothing: a machine checks the new file, and keeps the old one if it isn&apos;t good. A bot filter that is ten minutes old is much better than none.</p></Reveal>
  </> },
  { h: "Data is code", need: ["code"], next: "What do you do in the first hour?", body: <>
    <p>Most companies test code carefully before a release. What about these?</p>
    <Buckets k="code" groups={["Needs stages and a check", "Can go out directly"]} items={[
      { t: "A list of blocked addresses, created by a job", a: 0, why: "An empty list or one with your own addresses stops everything." },
      { t: "A feature flag for all customers", a: 0, why: "It changes the behaviour like a release. Begin with 1%." },
      { t: "A new prompt for the assistant", a: 0, why: "It changes every answer. Test cases first, then a small share." },
      { t: "A corrected spelling mistake in a help text", a: 1, why: "The worst case is another spelling mistake." },
      { t: "New prices, loaded from a spreadsheet", a: 0, why: "Check the limits: no price of zero, and no change of more than 30% without a person." }]} />
  </> },
  { h: "The first hour", need: ["hour"], next: "Interview", body: <>
    <p>Everything is down, and the errors come in waves: sometimes it works for some minutes. The team thinks of an attack. What do you do as the leader?</p>
    <Guess k="hour" right={2} o={[
      ["Everybody works on the defence against the attack", <p key="1">If the first idea is wrong, the whole team walks in the wrong direction. This is what costs the most time in many reports.</p>],
      ["Wait until the cause is clear, then act", <p key="2">Meanwhile, nothing works for the customers.</p>],
      ["Two groups: attack, and \"what changed?\"", <p key="3">Yes. Two ideas at the same time, and one person who keeps the overview. The waves had a simple reason: only a part of the database had the new permissions, so good and bad files alternated.</p>]]} />
    <p>The repair in the end: stop the creation of new files, put in a good old one by hand, and restart.</p>
  </> },
  { h: "Interview", body: <Interview ask="How do you make sure that one bad change doesn't stop everything?" answer={<>&quot;I treat configuration and data like code. A new version is checked, goes to a few machines first, and a program looks at the errors before it goes further. The program that reads it never stops because of a bad file: it keeps the last good one and raises an alarm. And there&apos;s a switch to turn a single function off, so that the rest continues. The question I ask of each part is: who else falls, if this one falls?&quot;</>}
    more={[
      ["Some data has to be everywhere in seconds, for example against an attack. And then?", "Then the check at the receiver matters more: size, form, a comparison with the last version. And even one minute on 1% of the machines finds the mistakes that stop a program."],
      ["Fail open or fail closed?", "It depends on the function. If the bot filter fails, let the visitors in. If the check of permissions fails, let nobody in. The decision is made for each function before the accident."],
      ["How do you find out why, if everything is down and also your dashboard?", "The tools for the emergency must not depend on the system that they watch. Status page, access and logs run somewhere else. I check this once a year by switching something off."]]}
    keep="Bad data will come. Decide what the reader does then, and how far it can spread."><p className="small">Source: <a href="https://blog.cloudflare.com/18-november-2025-outage/">Cloudflare, outage on November 18, 2025</a>. Checked in December 2026 through a web search that quotes it and other reports. I couldn&apos;t open the page from here. The 1,000 machines are a simulation.</p></Interview> },
]} />;

const Loader = () => <Story id="p-sd-deepfix" screens={[
  { h: "The problem: a server that believes everything", need: ["bad"], next: "What is a good check?", body: <>
    <p>Your platform for AI models loads its rules from a file each minute: which team may use which model, and the limits. Yesterday, the job that creates the file broke off in the middle. For eleven minutes, no team could use any model. What should the server have done?</p>
    <Guess k="bad" right={0} o={[
      ["Go on with the last good rules", <p key="1">Yes. Rules that are a few minutes old are nearly always right. After three bad files in a row, somebody has to look.</p>],
      ["Start again, to load the file a second time", <p key="2">It would load the same broken file, and now all connections are cut as well.</p>],
      ["Allow everything until a good file arrives", <p key="3">Then every team can use every model, without a limit. For these rules, that&apos;s the more dangerous direction.</p>]]} />
  </> },
  { h: "What is a good check?", need: ["check"], next: "Repair it", body: <>
    <p>The file is valid JSON, and contains 3 teams. Yesterday there were 41. Do you accept it?</p>
    <Guess k="check" right={1} o={[
      ["Yes, the form is right", <p key="1">Form is the first half. An empty list also has the right form.</p>],
      ["No, such a jump needs a person", <p key="2">Yes. Compare with the last version: if more than a fifth disappears, something is probably wrong. If it was on purpose, a person can confirm it.</p>],
      ["Yes, and write a warning into the log", <p key="3">Nobody reads the log before the calls from 38 teams.</p>]]} />
    <Rows name="three levels of a check" head={["level", "question", "example"]} rows={[["form", "can I read it?", "valid JSON, right types"], ["values", "is it possible?", "limits above 0, known models"], ["change", "is it likely?", "38 of 41 teams are gone"]]} />
  </> },
  { h: "Repair it", next: "Interview", body: <Lab id="sd-deepconfig"><p>Twenty lines that keep a server alive. The last two tests are about a mistake that is easy to miss: somebody outside changes the object that you hold.</p></Lab> },
  { h: "Interview", body: <Interview ask="How would you distribute configuration to 500 servers?" answer={<>&quot;The configuration is in version control, or a table with a history. A service publishes a version with a number. Servers ask for it regularly, check it, and keep the last good one, also on their disk for a restart. New versions go to a few servers first. Each server reports which version it uses, so I can see the difference. And going back means publishing the old version again.&quot;</>}
    more={[
      ["Why do the servers ask, and why don't you send it to them?", "Asking survives everything: a server that was off for an hour gets the current version. For quick changes I add a signal that says \"ask now\"."],
      ["What if a server starts, and the configuration service is down?", "It uses the last version from its disk. Without this, an accident of the small service would prevent every restart of the large one."],
      ["How do you test that the fallback works?", "I send a broken file on purpose, first in the test system, and later in production to a single server. A fallback that nobody has seen working is only a hope."]]}
    keep="Check form, values and change. If in doubt, keep what worked." /> },
]} />;

const Talk = () => <Story id="p-sd-deeptalk" screens={[
  { h: "Question 1: \"Now it's ten times as much\"", need: ["q1"], next: "Next question", body: <>
    <p>A senior design interview. Your design for the assistant over company documents stands on the board. Now the interviewer changes the task. <b>&quot;Good. Next month, there are ten times as many users.&quot;</b></p>
    <Guess k="q1" right={2} o={[
      ["\"Then I'd split the database, and add a queue and a cache.\"", <p key="1">Three solutions, and no problem yet. They ask: &quot;What does the cache solve?&quot;</p>],
      ["\"No problem, the cloud grows automatically.\"", <p key="2">Some parts do. The limits of the model provider don&apos;t, and the bill does.</p>],
      ["\"Which part breaks first? Let me go through the numbers.\"", <p key="3">Strong. 20 questions per second become 200. The database hardly notices. The limit for tokens per minute at the provider is reached first, so you talk about this one.</p>]]} />
  </> },
  { h: "Question 2: \"Half the money\"", need: ["q2"], next: "Next question", body: <>
    <p><b>&quot;It costs 40,000 dollars per month. You have 20,000. What goes?&quot;</b></p>
    <Guess k="q2" right={0} o={[
      ["\"First I split the bill.\"", <p key="1">Strong. Probably the model is most of it. Then the ways that cost no quality: caching the beginning, shorter passages, a batch for the nightly work. Only after these a smaller model for simple questions, with a test.</p>],
      ["\"We take a smaller model for everything.\"", <p key="2">Perhaps it&apos;s enough. But you&apos;ve cut the quality before looking for waste.</p>],
      ["\"We limit each user to ten questions per day.\"", <p key="3">The most active users are the ones who pay for it.</p>]]} />
  </> },
  { h: "Question 3: \"The region is gone\"", need: ["q3"], next: "Next question", body: <>
    <p><b>&quot;Your cloud region is down for six hours. What do the users see?&quot;</b></p>
    <Guess k="q3" right={1} o={[
      ["\"Nothing, everything runs in two regions at the same time.\"", <p key="1">Then they ask what it costs, and how the writes of both regions come together. For an internal assistant, it&apos;s probably too much.</p>],
      ["\"What do six hours cost the client?\"", <p key="2">Strong. For an internal tool, a clear message and a restore in another region within some hours can be right. For a hospital it isn&apos;t. Say both prices.</p>],
      ["\"This hardly ever happens with a large provider.\"", <p key="3">It happens every few years, and the question was what happens then.</p>]]} />
  </> },
  { h: "Question 4: \"A customer wants everything deleted\"", need: ["q4"], next: "The last one", body: <>
    <p><b>&quot;A customer leaves and wants all their data deleted. Where is it?&quot;</b></p>
    <Guess k="q4" right={0} o={[
      ["\"In six places. Let me list them.\"", <p key="1">Strong: documents, pieces, vectors, logs, backups, and the provider of the model. For each place: how is it deleted, and after how long? Backups expire after 30 days, for example. The contract with the model provider says how long requests are kept there. A design where each row has the customer&apos;s id makes this easy.</p>],
      ["\"In the database. One delete with cascade.\"", <p key="2">The search index and the logs still have it, and the assistant would still quote it.</p>],
      ["\"We mark the customer as deleted.\"", <p key="3">Then nothing is deleted. For a mistake in the first days it&apos;s useful, as a first step before the real deletion.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="What is the weakest point of your design?" answer={<>&quot;The dependence on one model provider. If it&apos;s down, the assistant doesn&apos;t answer. For the start I accept this, because a second provider means double tests and other answers. I&apos;d show the found passages without an answer in that case, which is still useful. I&apos;d change my mind if an hour without it costs the client more than the second provider per month.&quot; Always have an answer to this question ready. It shows more than the design itself.</>}
    more={[
      ["Why didn't you say this at the beginning?", "Because the requirements came first. But the interviewer is right that weak points should come from me. After the first complete design, I name the two largest risks without being asked."],
      ["What would you do with three more months?", "The things that make it dependable: test cases from real questions, an exercise with a failed provider, and a page where the client sees costs and quality."],
      ["What would you build differently for ten users?", "Much less. One server, one Postgres, the documents in the prompt if they fit. I'd draw the line where this stops working, and that's when the larger design begins."]]}
    keep="When the task changes, ask what breaks first, and what it costs."><Table head={["If they say", "First ask"]} rows={[["Ten times as much", "Which part reaches its limit first?"], ["Half the money", "Where does it go today?"], ["It's down", "What does an hour cost?"], ["Delete it", "In how many places is it?"]]} /></Interview> },
]} />;

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const deep: Part[] = [
  part("sd-deepfail", "A real failure", "One file stops a large part of the web", "How a harmless change reached everything at once, and how far a mistake may spread.", <Global />),
  part("sd-deepfix", "Repair it", "Repair a server that believes every file", "A broken configuration, and eleven minutes without service.", <Loader />),
  part("sd-deeptalk", "Hard interview", "Interview: the task changes while you talk", "Ten times as many users, half the money, no region.", <Talk />),
];
