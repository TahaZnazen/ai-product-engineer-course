import { SplitBench } from "@/components/deep";
import { SqlLab } from "@/components/lab";
import { Buckets, Guess, Interview, Reveal, Rows, Story } from "@/components/story";
import type { Part } from "../types";

/* "Go deeper" for databases. The reports of GitHub and GitLab could only be checked through a search, and the text says so. */
const Split = () => <Story id="p-db-deepfail" screens={[
  { h: "43 seconds, and a day of repair", need: ["first"], next: "Why not simply go back?", body: <>
    <p>October 2018. During maintenance, GitHub&apos;s data centre on the US east coast loses its connection for 43 seconds. The site then works badly for 24 hours and 11 minutes. In these seconds, a tool did what it was built for: it saw no primary database in the east, and made the copy in the west the new primary. What was the problem?</p>
    <Guess k="first" right={0} o={[
      ["Both sides had writes of their own", <p key="1">Yes. The copy is always a little behind. The last writes in the east had not reached the west yet, and the west now accepted new ones. This is called a <b>split brain</b>, here with a clean change of roles, but with two histories.</p>],
      ["The databases in the west were too small for the load", <p key="2">The distance was a problem: the application in the east now talked to a database on the other side of the country. But this alone would have been over quickly.</p>],
      ["The backups of the last night couldn't be read", <p key="3">They could be used, and loading them took hours. This was a reason for the length, and not the cause.</p>]]} />
  </> },
  { h: "Why not simply go back?", need: ["split", "why"], next: "The decision", body: <>
    <p>The connection works again. Choose what to do with the two histories:</p>
    <SplitBench k="split" />
    <Reveal k="why" label="Explain the result">
      <p>Each way costs something. Both places gave out the same numbers to different orders, so a program can&apos;t put them together. Somebody has to decide for each order.</p>
      <p>You choose this price long before the accident: with <b>asynchronous</b> replication, a write is quick and the last ones can be lost. With <b>synchronous</b> replication, nothing is lost, and each write waits for the other coast.</p></Reveal>
  </> },
  { h: "The decision", need: ["decide"], next: "What would have helped?", body: <>
    <p>You lead the repair. The site could be back in one hour, with a few seconds of lost data. Or in a day, complete. What did GitHub do?</p>
    <Guess k="decide" right={2} o={[
      ["Back in one hour, and an apology for the lost data", <p key="1">For some products, this is right. A game can lose a few seconds.</p>],
      ["Back in one hour, and repair the data later in secret", <p key="2">Users work with wrong data meanwhile, and each hour adds new contradictions.</p>],
      ["A day of bad service, and no lost data", <p key="3">Yes. They wrote that they put the integrity of the data above the time to recover. For the work of developers, a missing comment is worse than a slow day. This decision belongs to the business, and it should be made before the accident.</p>]]} />
    <p>Two words that interviewers expect: <b>RPO</b> is how much data you may lose, in time. <b>RTO</b> is how long the repair may take.</p>
  </> },
  { h: "What would have helped?", need: ["help"], next: "Another night", body: <>
    <Buckets k="help" groups={["Helps", "Doesn't help here"]} items={[
      { t: "No automatic change to a place so far away", a: 0, why: "Inside one region, the change is quick and the copy is nearly complete. To the other coast, a person decides." },
      { t: "Waiting two minutes before the change", a: 0, why: "43 seconds would have passed. The price: in a real accident, two minutes more." },
      { t: "More copies of the database in the west", a: 1, why: "All of them would have been behind by the same seconds." },
      { t: "Playing the accident once per quarter", a: 0, why: "Then you know that loading a backup takes ten hours, before it matters." },
      { t: "A faster network between the coasts", a: 1, why: "The copy would be closer, and never exact. And this network was the part that failed." }]} />
  </> },
  { h: "Another night: the wrong window", need: ["wrong"], next: "Interview", body: <>
    <p>January 2017, GitLab, shortly before midnight. A copy is broken. A tired engineer wants to delete the empty folder on the copy, and types the command on the primary. After two seconds they stop it. Of about 300 GB, 4.5 are left. Then the team looks for the backup, and finds that the usual ones don&apos;t work. A copy made by hand six hours earlier saves them. What is the lesson?</p>
    <Guess k="wrong" right={1} o={[
      ["This engineer should not have had these rights", <p key="1">Somebody has to be able to repair a database at night. The next person would also be tired.</p>],
      ["Nobody had restored a backup for a long time", <p key="2">Yes. The command was the trigger. A backup that is restored each week, by a program that complains, turns the accident into an hour of work.</p>],
      ["Databases must not be repaired at night", <p key="3">They break at night as well.</p>]]} />
    <p>GitLab published everything, also the notes of the night. Many teams changed their backups because of it.</p>
  </> },
  { h: "Interview", body: <Interview ask="Your primary database disappears. Do you switch to the copy automatically?" answer={<>&quot;Within one region yes, if the copy is nearly up to date and the old primary is surely switched off. Otherwise two of them accept writes. To another region, a person decides, because the last writes can be missing there. Before that, I&apos;ve agreed with the business how much data we may lose, and how long we may be down. And we practise it, so that nobody does it for the first time at night.&quot;</>}
    more={[
      ["How do you make sure that the old primary is really off?", "It's called fencing: take away its network, its disk or its address before the new one starts. \"It doesn't answer\" isn't enough, because it may only be unreachable for me."],
      ["How do you notice that a backup is broken?", "A job restores it every week on another machine, runs a few queries, and compares the numbers with production. If the job doesn't run, this is also an alarm."],
      ["Both sides have different orders with the same number. What now?", "I keep the side with more writes as the truth, and export the rest of the other one. For these, somebody checks what the customer saw. With UUIDs in place of a counter, at least the numbers wouldn't collide."]]}
    keep="Decide before the accident how much you may lose, and how long it may take."><p className="small">Sources: <a href="https://github.blog/2018-10-30-oct21-post-incident-analysis/">GitHub, October 21 post-incident analysis</a> and <a href="https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/">GitLab, postmortem of January 31</a>. Checked in December 2026 through a web search that quotes them. I couldn&apos;t open the pages from here. The orders in the experiment are invented.</p></Interview> },
]} />;

const Payments = () => <Story id="p-db-deepfix" screens={[
  { h: "The problem: 15 payments too many", need: ["same"], next: "How did it happen?", body: <>
    <p>The accounts team says: &quot;Some customers have paid twice.&quot; The customers say no. In the table, some payments are there two or three times. The payment provider sends its message again when your answer is slow, and each time a row was added.</p>
    <Rows name="payments" head={["id", "order_id", "provider_ref", "amount_cents"]} rows={[[7, 7, "pay_7", 1007], [301, 7, "pay_301", 500], [26, 26, "pay_26", 1026], [426, 26, "pay_26", 1026], [302, 8, "", 700], [303, 8, "", 700]]} />
    <p>Which rows are copies of the same payment?</p>
    <Guess k="same" right={1} o={[
      ["7 and 301, because they belong to the same order", <p key="1">Two payments for one order, with two numbers of the provider. This customer paid in two parts.</p>],
      ["26 and 426, they share the provider's number", <p key="2">Yes. This number is the identity of a payment. Order, amount and time can be equal by chance.</p>],
      ["302 and 303, because order and amount are the same", <p key="3">These are cash payments without a number. Perhaps somebody paid 7 euros twice. You can&apos;t know, so you ask, and don&apos;t delete.</p>]]} />
  </> },
  { h: "Before you delete anything", need: ["before"], next: "Repair it", body: <>
    <p>You&apos;re connected to production. What do you do first?</p>
    <Guess k="before" right={2} o={[
      ["Delete the copies quickly, since the reports are wrong", <p key="1">New copies arrive while you delete. And if the condition is wrong, real payments are gone.</p>],
      ["Switch off the messages of the provider", <p key="2">Then real payments are missing until you switch them on again.</p>],
      ["Save the affected rows, and count them with a select", <p key="3">Yes. First the select with the same condition: 15 rows expected. Then in one transaction: delete, compare the number, create the rule that prevents it, commit. The saved rows are your way back.</p>]]} />
  </> },
  { h: "Repair it", next: "Why the code wasn't enough", body: <SqlLab id="db-deeppay"><p>Two steps, and the second is the more important one. The starting text shows what a quick repair often does: look at the result.</p></SqlLab> },
  { h: "Why the code wasn't enough", need: ["code"], next: "Interview", body: <>
    <p>The code had a check: &quot;if this payment doesn&apos;t exist yet, add it.&quot; Why were there copies anyway?</p>
    <Guess k="code" right={0} o={[
      ["Two messages were checked at the same moment", <p key="1">Yes. Both looked, both found nothing, both added a row. The unique index decides in one step. After that, the code can write <code>on conflict do nothing</code> and answer 200, because a repeated message is normal.</p>],
      ["The check was only in the new version of the code", <p key="2">It would explain old copies, and not the new ones.</p>],
      ["The provider sent different numbers for one payment", <p key="3">Then the index wouldn&apos;t find it either. The numbers were the same.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="You find duplicate rows in production. How do you proceed?" answer={<>&quot;First I find out what makes two rows the same thing, and that&apos;s a question about the business. Then I count them, save them, and look at some by hand. In one transaction I remove the copies and add the unique constraint, so that the hole is closed at the same time. After that I look for the damage: reports, invoices, emails that were made from the copies. And I repair the code so that a repeat is a normal case.&quot;</>}
    more={[
      ["The table has 200 million rows. What changes?", "I delete in small portions, so that no long lock and no huge transaction appear. The index is built with `concurrently`, which works without blocking writes. If new copies arrive meanwhile, the building fails, and I clean up again."],
      ["Which of the copies do you keep?", "The one that others point to. I check the foreign keys first. If both are referenced, I move the references before I delete."],
      ["Would you rather repair it in the reports with distinct?", "As a help for today, perhaps. But each new report has to remember it, and a real second payment with the same amount would disappear."]]}
    keep="Find what makes two rows the same, close the hole, and only then clean up." /> },
]} />;

const Talk = () => <Story id="p-db-deeptalk" screens={[
  { h: "Question 1: \"Why is this query slow only sometimes?\"", need: ["q1"], next: "Next question", body: <>
    <p>A senior interview about databases. <b>&quot;The same query takes 5 ms for most customers, and 8 seconds for one. The index is used. Why?&quot;</b></p>
    <Guess k="q1" right={0} o={[
      ["\"This customer has far more rows.\"", <p key="1">Strong. Then compare the two plans. Data is rarely spread evenly. The plan that is right for 20 rows can be wrong for 2 million. Expect: &quot;And how do you repair it?&quot; For example with a better index, a limit, or numbers calculated in advance.</p>],
      ["\"The cache is cold for this customer.\"", <p key="2">Good for the first call. They said it&apos;s always this customer.</p>],
      ["\"The index is damaged and has to be built again.\"", <p key="3">Rare, and it wouldn&apos;t hit only one customer.</p>]]} />
  </> },
  { h: "Question 2: \"Just use serializable\"", need: ["q2"], next: "Next question", body: <>
    <p><b>&quot;To avoid all these races, set the database to serializable. Agreed?&quot;</b></p>
    <Guess k="q2" right={1} o={[
      ["\"Yes, correctness is more important than speed.\"", <p key="1">They ask: &quot;And what does your code do when the database refuses a transaction?&quot;</p>],
      ["\"Possible, if every transaction can be repeated.\"", <p key="2">Strong. At this level, the database cancels transactions that would contradict each other. The code has to try again, and a payment in the middle must not happen twice. Often one atomic update or a constraint is enough.</p>],
      ["\"No, it locks the whole table each time.\"", <p key="3">Not in Postgres. It watches for conflicts, and cancels one of the transactions.</p>]]} />
  </> },
  { h: "Question 3: \"We need one more column, today\"", need: ["q3"], next: "Next question", body: <>
    <p><b>&quot;Table with 500 million rows, 3,000 writes per second. We need a new column that must not be empty. How?&quot;</b></p>
    <Guess k="q3" right={2} o={[
      ["\"In a maintenance window at night, in one statement.\"", <p key="1">It may take an hour, and nobody can say it before.</p>],
      ["\"A new table with the column, and then we rename.\"", <p key="2">A lot of work, and the writes of the meantime have to be copied too.</p>],
      ["\"Add it empty, fill it in portions, then add the rule.\"", <p key="3">Strong. The rule is first added as <code>not valid</code> and checked later without a long lock. And a <code>lock_timeout</code> for each step, so that nobody waits behind you.</p>]]} />
  </> },
  { h: "Question 4: \"Your design is wrong\"", need: ["q4"], next: "The last one", body: <>
    <p><b>&quot;I would never do it like this. This will not scale.&quot;</b> You&apos;re still sure about your design. What do you say?</p>
    <Guess k="q4" right={0} o={[
      ["\"At which number does it break?\"", <p key="1">Strong. Add yours: &quot;I calculated with 200 writes per second.&quot; You turn an opinion into a number. Perhaps they know something about the load that you forgot to ask, and then you change your mind in front of them. This is a good moment, and not a defeat.</p>],
      ["\"You're right, let me take a distributed database.\"", <p key="2">They wanted to see whether you had a reason. Now they know.</p>],
      ["\"It has worked in my last three projects.\"", <p key="3">These had other numbers. It sounds like a habit.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="Tell me about a database decision that you regret." answer={<>&quot;We stored the state of an order in three boolean columns, because it was quick. After a year, there were orders that were paid and cancelled at the same time, and each report counted them differently. I replaced them with one column and a constraint, in small steps while the shop was running. The repair took three weeks, the constraint would have taken ten minutes. Since then, I ask of each table which wrong row it would accept.&quot; Tell your own story, with the price of the mistake.</>}
    more={[
      ["Why did nobody notice it for a year?", "Because each program looked at only one of the columns. A simple weekly query for impossible combinations would have found it on the first day."],
      ["How did you convince the team to spend three weeks?", "With the list of the 340 wrong orders and what each of them had cost. Say the true numbers of your story."],
      ["What would you do differently as a lead?", "A short review for every new table, 15 minutes with two people. Tables live longer than code."]]}
    keep="Turn opinions into numbers, and say what a mistake has cost." /> },
]} />;

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const deep: Part[] = [
  part("db-deepfail", "A real failure", "Two histories after 43 seconds", "What happened at GitHub and GitLab, and the decisions that you have to make before such a night.", <Split />),
  part("db-deepfix", "Repair it", "Repair payments that were counted twice", "Copies in a table of payments, on a system that is running.", <Payments />),
  part("db-deeptalk", "Hard interview", "Interview: databases under pressure", "Four questions where the first answer isn't enough.", <Talk />),
];
