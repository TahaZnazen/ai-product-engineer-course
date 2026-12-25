import { FallBench, LoopBench, ReportBench } from "@/components/deep";
import { Table } from "@/components/blocks";
import { Lab } from "@/components/lab";
import { Buckets, Guess, Hunt, Interview, Reveal, Rows, Story } from "@/components/story";
import type { Part } from "../types";

/* "Go deeper" for evaluation, retrieval and agents: a real failure, a broken system to repair, and a hard interview. */
const Three = () => <Story id="p-gd-evalfail" screens={[
  { h: "Users complain, and the tests are green", need: ["first"], next: "Why the tests saw nothing", body: <>
    <p>August 2025. Users of Claude report worse answers. Some get strange characters in English text, some get wrong code, many notice nothing. The provider&apos;s own tests look normal. You are on the team. What do you assume?</p>
    <Guess k="first" right={2} o={[
      ["Users notice bad answers more after they read about them", <p key="1">This happens. It&apos;s also the most comfortable explanation, and nobody can check it.</p>],
      ["There's one bug, and all the reports describe it", <p key="2">Then somebody looks for one cause that explains everything, and finds none. That cost time here.</p>],
      ["The reports are data, even if the tests disagree", <p key="3">Yes. Two measurements contradict each other, so one of them is blind for something. In the end it was three separate bugs, which overlapped in time.</p>]]} />
    <Rows name="what had happened" head={["date", "event"]} rows={[["5 August", "requests go to the wrong servers, 0.8% of one model"], ["25 August", "wrong setting: rare characters in answers"], ["26 August", "new code for choosing words brings out an old bug"], ["29 August", "a normal change of the load balancing"], ["31 August", "worst hour of the first bug: 16%"], ["2 to 18 September", "repaired, one after the other"]]} />
  </> },
  { h: "Why the tests saw nothing", need: ["falls", "why"], next: "Separate the signals", body: <>
    <p>Take a test with 200 cases. How far does the result fall if only a part of the requests is affected?</p>
    <FallBench k="falls" />
    <Reveal k="why" label="Explain the result">
      <p>At 0.8%, the result falls by less than one point. Chance moves it by four. So a normal test can&apos;t see the bug for weeks, and users with many requests meet it every day. The report says that about 30% of the users of Claude Code who were active in this time had at least one request on a wrong server.</p>
      <p>The authors name a second reason: the model often recovers from a single mistake, so the final result still looks right. They write that they &quot;relied too heavily on noisy evaluations&quot;.</p></Reveal>
  </> },
  { h: "Separate the signals", need: ["slice"], next: "The old workaround", body: <>
    <p>The symptoms were different on each platform, and the rates too. From outside, it looked like random fluctuation. Which question helps most?</p>
    <Guess k="slice" right={0} o={[
      ["Which platform, model and day is worse?", <p key="1">Yes. An average over everything hides a group that is badly affected. If one group stands out, you compare its changes with the date.</p>],
      ["How high is the average quality over all requests?", <p key="2">This was the number that looked normal.</p>],
      ["Which of the users write the best reports?", <p key="3">Good reports help. But first you need to know what the affected requests have in common.</p>]]} />
    <p>This only works if each request is stored with these facts. For privacy reasons, the engineers couldn&apos;t simply read conversations. Your system will have the same limit, so plan which facts you may keep without the content.</p>
  </> },
  { h: "The old workaround", need: ["work"], next: "What would have found it?", body: <>
    <p>In December 2024, somebody had built a workaround for a rare bug. In August, the team believed that the cause was repaired, and removed it. But the workaround had also hidden a second, deeper bug. What should exist before you remove a workaround?</p>
    <Guess k="work" right={1} o={[
      ["A comment that explains why it was built", <p key="1">Very useful, and probably there was one. It described the bug that was known.</p>],
      ["A test that fails without it", <p key="2">Yes. Then removing it is an experiment with a result. And after the removal, you watch a small share of the traffic first.</p>],
      ["An agreement of the whole team in a meeting", <p key="3">Everybody in the meeting would have had the same wrong belief.</p>]]} />
  </> },
  { h: "What would have found it?", need: ["found"], next: "Interview", body: <>
    <Buckets k="found" groups={["Would help here", "Would miss it"]} items={[
      { t: "A test on the real production system, all the time", a: 0, why: "The bugs were in the servers and their routing. A test in the lab never met them. This is now done." },
      { t: "The same benchmark with twice as many questions", a: 1, why: "The chance part gets smaller, but the lab still has other servers than production." },
      { t: "A check for characters that don't belong in the answer", a: 0, why: "Cheap code, and it finds the second bug on the first day. It was added to the release process." },
      { t: "Reports of users, connected with the server and the version", a: 0, why: "A thousand users see more than any test. The link to the version makes it usable." },
      { t: "A stricter model as judge", a: 1, why: "It would judge the same few cases, on the same wrong system." }]} />
  </> },
  { h: "Interview", body: <Interview ask="Your evaluation is green, and users say the product got worse. What do you do?" answer={<>&quot;I believe both until I know more. The test may be too small to see a problem in 1% of the requests, or it may run on another system than the users. I look at complaints by version, platform and date, and read the affected cases. Then I compare the dates with all changes, also with harmless ones such as load balancing. Afterwards I add a test in production for exactly this symptom.&quot;</>}
    more={[
      ["How many cases do you need to see a fall of two points?", "With a system around 90%, roughly 4,000 per version, if they're separate groups. If the same cases run on both versions, far fewer, because I only look at the ones that changed."],
      ["Would you roll back without knowing the cause?", "Yes, if a change fits in time and going back is cheap. The search is calmer when the users are no longer affected. In this case, one change was rolled back on a second model as a precaution."],
      ["What do you tell the users?", "That we see the reports, what is confirmed, and when they'll hear more. And later the real causes. Saying \"we can't reproduce it\" ends the reports that you need."]]}
    keep="A green test says: this test saw nothing. Ask what it can't see."><p className="small">Source: <a href="https://www.anthropic.com/engineering/a-postmortem-of-three-recent-issues">Anthropic, a postmortem of three recent issues, September 2025</a>, read on 25 December 2026. The calculation with 200 cases is mine.</p></Interview> },
]} />;

const Report = () => <Story id="p-gd-evalfix" screens={[
  { h: "The problem: 94% in the report, angry customers", need: ["report", "why"], next: "Find the mistakes", body: <>
    <p>You take over an assistant for customer service. The weekly report says 94%. Three customers have waited two weeks for their refund. The same results, counted in three ways:</p>
    <ReportBench k="report" />
    <Reveal k="why" label="Explain the result">
      <p>The honest number is 72%, and for refunds 42%. Nobody lied. The report has small decisions in it that all point in the same direction.</p>
      <p>The refunds are only 12 of 96 results. In one average, they disappear.</p></Reveal>
  </> },
  { h: "Find the mistakes", need: ["hunt"], next: "Which one first?", body: <>
    <p>This is the code of the report. Four lines make the number too good:</p>
    <Hunt k="hunt" name="report.ts" rows={[["const cases = await load(\"results.jsonl\");"], ["const ran = cases.filter((c) => !c.tries.includes(\"crash\"));"], ["const ok = (c) => c.tries.some((t) => t === \"pass\");"], ["const right = ran.filter(ok).length;"], ["const all = ran.length;"], ["console.log(`${week}: ${Math.round((right / all) * 100)}%`);"]]}
      bad={{ "0.0": "The file contains 20 easy questions twice, because somebody added a list again. Nobody removes repeated inputs.", "1.0": "Cases that crash are left out. For a customer, a crash is the worst answer of all.", "2.0": "One good try of three is enough. A customer gets only one try.", "5.0": "One number for all kinds. The easy questions hide the refunds." }}
      fine="This line only calculates with what it gets. The mistake was made before, or comes after it." />
  </> },
  { h: "How do you tell the team?", need: ["tell"], next: "Repair it", body: <>
    <p>Tomorrow you show that 94% was really 72%. The product manager has already reported 94% to the board. What do you do?</p>
    <Guess k="tell" right={1} o={[
      ["Show the new number, and explain who made the mistakes", <p key="1">It&apos;s true, and from then on everybody hides their numbers from you.</p>],
      ["Show old weeks counted in both ways", <p key="2">Yes. Then it&apos;s visible that the product didn&apos;t get worse, only the measure got better. Bring the 7 refund cases, because these need a decision today.</p>],
      ["Change the report quietly, a little each week", <p key="3">The curve would show a decline that never happened. When somebody finds out, nobody believes any number.</p>]]} />
  </> },
  { h: "Repair it", next: "Interview", body: <Lab id="gd-report"><p>The four mistakes, and a list of the unstable cases. These are often the best place to start reading.</p></Lab> },
  { h: "Interview", body: <Interview ask="How can a test result be honest and still mislead?" answer={<>&quot;Through the decisions before the calculation: which cases are in it, what happens with crashes and repeats, and whether one of several tries is enough. Each is small, and they usually point in the friendly direction. So I write these rules above the number, show each kind of case separately, and read the failures. If a number surprises nobody for months, I check the code of the report.&quot;</>}
    more={[
      ["Is it ever right that one of three tries is enough?", "Yes, if the product really works like that: code checks the result, and tries again. Then I count the cost of the tries too. If nobody checks, the customer sees the first try."],
      ["Who should write the test cases?", "People who know the work, together with me. And cases from production. If only the developers write them, they test what they thought of."],
      ["How do you stop the test set from getting old?", "Each month, I take 20 random requests from production, and look which of them are like none in the set. New kinds get their own row."]]}
    keep="Before you believe a percentage, ask what was left out." /> },
]} />;

const EvalTalk = () => <Story id="p-gd-evaltalk" screens={[
  { h: "Question 1: \"So your system is 91% accurate?\"", need: ["q1"], next: "Next question", body: <>
    <p>A senior interview about evaluation. The interviewer doesn&apos;t accept the first answer. You said that your assistant is right in 91% of 200 cases. They ask: <b>&quot;So your system is 91% accurate?&quot;</b></p>
    <Guess k="q1" right={2} o={[
      ["\"Yes, measured on 200 real cases from the client.\"", <p key="1">They continue: &quot;And with another 200?&quot; Now you have to explain what you should have said before.</p>],
      ["\"Probably more, because the test cases are quite hard.\"", <p key="2">A guess in your own favour. It weakens all the numbers that follow.</p>],
      ["\"Between 86 and 94%, for cases like these 200.\"", <p key="3">Strong. You know the uncertainty, and you say for which cases it&apos;s valid. Expect the question where the 200 come from.</p>]]} />
  </> },
  { h: "Question 2: \"You use a model as judge. Why should I trust it?\"", need: ["q2"], next: "Next question", body: <>
    <p><b>&quot;You use a model to judge a model. Why should I trust that?&quot;</b></p>
    <Guess k="q2" right={0} o={[
      ["\"I compared it with people.\"", <p key="1">Strong, if you did it separately for good and bad answers. Say both numbers: how many of the bad answers it finds, and how many good ones it wrongly rejects. If 90% of the answers are good, a judge that always says &quot;good&quot; agrees with you in 90%.</p>],
      ["\"It's a stronger model than the one that writes the answers.\"", <p key="2">A stronger model can still prefer long answers, or its own style.</p>],
      ["\"It gives a reason for every one of its decisions.\"", <p key="3">Reasons sound good, also when the decision is wrong.</p>]]} />
  </> },
  { h: "Question 3: \"Half of your cases changed. Is version B better?\"", need: ["q3"], next: "Next question", body: <>
    <p><b>&quot;Version B repairs 9 cases and breaks 5. Do you ship it?&quot;</b></p>
    <Guess k="q3" right={1} o={[
      ["\"Yes, it's a gain of 4 cases.\"", <p key="1">9 against 5 can easily be chance: with a coin, a result at least this uneven comes up in about 42% of the times.</p>],
      ["\"I read the 5 broken ones first. 9 against 5 can be chance.\"", <p key="2">Strong. It names both points: the number is weak, and one of the five may be a case that must never fail.</p>],
      ["\"No, because a new version must not break anything.\"", <p key="3">Then nothing can ever be shipped. The question is which cases may break.</p>]]} />
  </> },
  { h: "Question 4: \"We have no time for this\"", need: ["q4"], next: "The last one", body: <>
    <p>Now they play the manager: <b>&quot;We launch on Friday. We have no time for tests.&quot;</b></p>
    <Guess k="q4" right={0} o={[
      ["\"Give me two hours for 30 cases that would hurt us.\"", <p key="1">Strong. You accept the date, and protect the company from the worst. Most of the value is in the first 30 cases.</p>],
      ["\"Then I can't take responsibility for the launch.\"", <p key="2">Honest, and it ends the conversation. Sometimes this is right, after you have offered something.</p>],
      ["\"Okay, we'll add the tests after the launch.\"", <p key="3">After the launch there&apos;s another date.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="Tell me about a time when your evaluation was wrong." answer={<>&quot;My report said 94%, because crashes were left out and one of three tries was enough. I noticed it when customers waited for refunds that the report counted as right. I counted the old weeks again in the new way, so that everybody saw that the measure had changed and not the product. Since then, each kind of case has its own line, and the rules stand above the number.&quot; Use a true story of your own. The project of lesson 3 gives you one.</>}
    more={[
      ["What did it cost, and what did you change in how you work?", "Two weeks of wrong confidence. Now I read ten failures every week, also when the number is good. And a second person looks at the code of the report."],
      ["What would you build first in a new company?", "A list of 50 real cases with the right result, and a script that runs them in five minutes. No platform. When three people use it every day, we talk about tools."],
      ["Which metric would you remove?", "The average over everything. It's the number that's shown most and helps least."]]}
    keep="Give the number, its uncertainty, and the cases that it doesn't cover." /> },
]} />;

const Chatbot = () => <Story id="p-gd-ragfail" screens={[
  { h: "The answer was wrong, and the company paid", need: ["who"], next: "Where was the mistake?", body: <>
    <p>In 2022, a man asks the chatbot of Air Canada about a cheaper fare after a death in the family. It says that he can book now and ask for the discount afterwards. The page of the airline says the opposite: not after the journey. He books, asks, and gets nothing. In 2024 a tribunal in British Columbia decides. The airline had argued that the chatbot was responsible for its own words. What was the result?</p>
    <Guess k="who" right={1} o={[
      ["The customer loses, since the correct page was linked", <p key="1">The tribunal asked why a customer should trust one part of a website more than another.</p>],
      ["The airline pays, because the chatbot is part of its website", <p key="2">Yes, about 812 Canadian dollars with interest and fees. The amount is small. The sentence behind it isn&apos;t: a company is responsible for what its assistant says.</p>],
      ["The company that built the chatbot has to pay", <p key="3">It may be a question between the two companies. The customer has a contract with the airline.</p>]]} />
  </> },
  { h: "Where was the mistake?", need: ["where"], next: "Stop it with code", body: <>
    <p>We don&apos;t know how this chatbot worked inside. Imagine that you built it with a search over the website. The right page exists. Which failures would give exactly this answer?</p>
    <Buckets k="where" groups={["Possible", "Doesn't fit"]} items={[
      { t: "The search found an old version of the page", a: 0, why: "Then the answer is faithful to its source, and still wrong. Old pages must leave the index." },
      { t: "The search found the rule, and the exception was in another piece", a: 0, why: "The case of lesson 6: a rule without its exception." },
      { t: "The search found nothing, and the model filled the gap", a: 0, why: "It has read about such discounts of other airlines." },
      { t: "The answer took too long", a: 1, why: "A real problem, but it doesn't change the content." },
      { t: "The model mixed up \"before\" and \"after\" the journey", a: 0, why: "The right text was there. One word decides, and the answer sounds equally good." }]} />
    <p>Four causes with four different repairs. Without the stored request, nobody can say which one it was.</p>
  </> },
  { h: "Stop it with code", need: ["stop"], next: "What does the client want?", body: <>
    <p>Some answers cost money when they&apos;re wrong: prices, deadlines, refunds. How should the assistant treat them?</p>
    <Guess k="stop" right={2} o={[
      ["With a sentence below: \"This answer may contain mistakes\"", <p key="1">It didn&apos;t help the airline that the right page was linked. And customers stop seeing such sentences on the second day.</p>],
      ["With a stronger model for all questions about money", <p key="2">Fewer mistakes. The one that remains sounds even better.</p>],
      ["With the original text of the rule", <p key="3">Yes. For these topics, the model chooses the right rule, and the page shows its original text with the date. If no rule fits, a person takes over. The model may explain, but the rule is not written by it.</p>]]} />
  </> },
  { h: "What does the client want?", need: ["want"], next: "Interview", body: <>
    <p>Your client says: &quot;Then the assistant shouldn&apos;t answer such questions at all.&quot; These are 40% of all questions. What do you suggest?</p>
    <Guess k="want" right={0} o={[
      ["Begin with a list of rules that it may answer, and add to it", <p key="1">Yes. Twenty rules, checked by the people who own them, with test questions for each. The rest goes to a person. After a month you know which rules are missing.</p>],
      ["Agree, it's the only safe way", <p key="2">Safe, and customers ask why the assistant exists.</p>],
      ["Convince them that the risk is small, 812 dollars", <p key="3">That was one customer who went to a tribunal. How many just stayed away is unknown.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="Your assistant told a customer something wrong, and they relied on it. Walk me through the next day." answer={<>&quot;First the customer: a person decides, and usually we keep our word. Then the search for others who got the same answer. I load the stored request and see whether the right passage was found. If not, it&apos;s the search or an old page, and if yes, it&apos;s the answer. The case becomes a test. For this kind of question, the assistant shows the original rule from now on, or passes it to a person.&quot;</>}
    more={[
      ["Can the company refuse, because the terms say that the bot can be wrong?", "I'm not a lawyer. In the Canadian case, the company lost although the right page was linked. I'd never plan a product on that argument."],
      ["How do you find the other customers?", "With the log: the same source or the same rule in the answer. That's a reason to store which passages were used for each answer."],
      ["How do you keep old pages out of the index?", "The index is built from a list of valid documents, and each has an owner and a date. A daily job compares both. A page that has disappeared must disappear from the index on the same day."]]}
    keep="The company is responsible for what its assistant says. Where it costs money, show the rule itself."><p className="small">Sources: reports about Moffatt v. Air Canada, 2024 BCCRT 149, by <a href="https://www.mccarthy.ca/en/insights/blogs/techlex/moffatt-v-air-canada-misrepresentation-ai-chatbot">McCarthy Tétrault</a>, <a href="https://www.cbc.ca/amp/1.7116416">CBC</a> and the <a href="https://decisions.civilresolutionbc.ca/crt/crtd/en/525448/1/document.do">decision</a>. Checked in December 2026 through a web search that quotes them. I couldn&apos;t open the pages from here. This isn&apos;t legal advice.</p></Interview> },
]} />;

const Loop = () => <Story id="p-gd-agentfix" screens={[
  { h: "The problem: it worked in the demonstration", need: ["loop", "why"], next: "Which one is worst?", body: <>
    <p>An agent passed its demonstration. In the first week, three things happen. Run the same loop in each situation:</p>
    <LoopBench k="loop" />
    <Reveal k="why" label="Explain the result">
      <p>One timeout, and the whole case is lost. Two tools at the same time, and the results arrive in another order, so the payment is taken for the invoice. A search without results, and the model asks the same thing 1,000 times.</p>
      <p>None of these is a mistake of the model. The loop is ordinary code, and it was only tested with good weather.</p></Reveal>
  </> },
  { h: "Which one is worst?", need: ["worst"], next: "Find it in the code", body: <>
    <p>You can repair one before the weekend. Which?</p>
    <Guess k="worst" right={1} o={[
      ["The endless loop, because it costs money all weekend", <p key="1">A spending limit at the provider stops it until Monday, and somebody sees the bill.</p>],
      ["The swapped results, because nobody notices them", <p key="2">Yes. The other two are loud. This one gives a wrong answer that looks right, and somebody pays an invoice with it.</p>],
      ["The crash, because it happens most often", <p key="3">Often, and visible. The case can be run again.</p>]]} />
    <p>A rule for all repairs: first the silent mistakes, then the expensive ones, then the annoying ones.</p>
  </> },
  { h: "Find it in the code", need: ["hunt"], next: "Repair it", body: <>
    <p>Three lines cause the three problems:</p>
    <Hunt k="hunt" name="loop.ts" rows={[["for (;;) {"], ["  const say = model(results);"], ["  if (\"done\" in say) return say.done;"], ["  await Promise.all(say.calls.map(async (c) => {"], ["    const r = await tools[c.tool](c.args);"], ["    results.push(r);"], ["  }));"], ["}"]]}
      bad={{ "0.0": "No limit for steps, and nobody notices that the same step repeats.", "4.0": "If a tool throws an error, everything ends. An unknown tool name ends it too. The model could react to an error, if it saw one.", "5.0": "This adds results in the order in which they finish. The slow one comes last, whatever was asked first." }}
      fine="This line is fine here. Look for what happens when something is slow, fails or repeats." />
  </> },
  { h: "Repair it", next: "Run it again", body: <Lab id="gd-agent"><p>This is close to a real task in a senior interview: read somebody else&apos;s loop, and make it reliable without changing what it does.</p></Lab> },
  { h: "Run it again", need: ["good"], next: "Interview", body: <>
    <p>The same three situations with a repaired loop:</p>
    <LoopBench k="good" good />
    <Table head={["Still open", "Where it is solved"]} rows={[["The process dies in the middle", <a key="1" href="#sd-runner">Case: a platform for agents</a>], ["An action is done twice", <a key="2" href="#be-twice">Idempotency</a>], ["A document gives orders", <a key="3" href="#l7-follow">Rights, lesson 7</a>], ["One case costs 40 dollars", <a key="4" href="#l5-price">Limits, lesson 5</a>]]} />
  </> },
  { h: "Interview", body: <Interview ask="Here is an agent loop. What would you change before it goes to production?" answer={<>&quot;I look at what happens when something goes wrong. Errors of tools have to come back to the model as text. Results need a fixed connection to their calls. There are limits for steps, time and money, and a check for repeated steps. Each step is saved, so that a restart continues, and steps with an effect have a key. Then I test it with tools that fail on purpose, and not only with the demonstration.&quot;</>}
    more={[
      ["The model repeats a call. Is that always wrong?", "No, after a timeout it's right to try again. So I stop only after the third identical step in a row, and tell the model before that the same call gave the same result."],
      ["What should happen when a limit is reached?", "The work so far is saved, and a person gets it with the reason. A limit that throws everything away makes the case even more expensive."],
      ["Would you use a framework in place of your own loop?", "Often yes, because it has solved many of these. But I test exactly these situations with it, since I'm responsible for the result. And I want to see each step in the log."]]}
    keep="First the silent mistakes, then the expensive ones, then the annoying ones." /> },
]} />;

const AgentTalk = () => <Story id="p-gd-agenttalk" screens={[
  { h: "Question 1: \"Why not simply more agents?\"", need: ["q1"], next: "Next question", body: <>
    <p>A senior interview about agents. They have read that a team of agents was much better than a single one. <b>&quot;Why don&apos;t you use several agents?&quot;</b></p>
    <Guess k="q1" right={1} o={[
      ["\"Several agents are the future, I'd begin with them.\"", <p key="1">They ask: &quot;For which task?&quot; There&apos;s no reason in this answer.</p>],
      ["\"For broad research, yes.\"", <p key="2">Strong. Anthropic reports 90% better results in its own test of research tasks, and about 15 times as many tokens as a chat. The gain came mostly from reading more in parallel.</p>],
      ["\"Because they're too hard to test.\"", <p key="3">Harder, yes. But this is a reason for good tests, and not against the design.</p>]]} />
  </> },
  { h: "Question 2: \"It started 50 agents for a simple question\"", need: ["q2"], next: "Next question", body: <>
    <p><b>&quot;Your leading agent starts 50 helpers for a simple question. What do you do?&quot;</b> This really happened in an early version of the system at Anthropic.</p>
    <Guess k="q2" right={0} o={[
      ["\"Rules for the effort in the prompt, and a hard limit in code.\"", <p key="1">Strong. They wrote down how many helpers fit which kind of question. The limit in code is for the day when the rule is ignored.</p>],
      ["\"A stronger model for the leading agent.\"", <p key="2">It may judge the effort better, and has no idea what you want to pay.</p>],
      ["\"Only one helper is allowed from now on.\"", <p key="3">Then the broad questions, for which you built it, are slow again.</p>]]} />
  </> },
  { h: "Question 3: \"Every run is different. How do you test that?\"", need: ["q3"], next: "Next question", body: <>
    <p><b>&quot;Two runs take different ways. How do you write a test for this?&quot;</b></p>
    <Guess k="q3" right={2} o={[
      ["\"I compare the steps with a recorded good run.\"", <p key="1">Every other good way would fail the test.</p>],
      ["\"With temperature 0, so that the runs are the same.\"", <p key="2">They still differ a little, the results of the tools change, and you&apos;d test another system than your users have.</p>],
      ["\"I check the end result.\"", <p key="3">Strong. Add what must never happen on the way. For example: the case has the right state in the database, and no email was sent. Plus the number of steps and the cost.</p>]]} />
  </> },
  { h: "Question 4: \"The search is perfect, the answers are bad\"", need: ["q4"], next: "The last one", body: <>
    <p><b>&quot;In your tests, the search finds 95%. Users say the answers are useless. Where do you look?&quot;</b></p>
    <Guess k="q4" right={0} o={[
      ["\"At real questions. Perhaps my test questions are different.\"", <p key="1">Strong. Test questions written by developers use the words of the documents. Users write &quot;the thing from last week doesn&apos;t work&quot;.</p>],
      ["\"At the embedding model, it's probably too old.\"", <p key="2">It finds 95% in your test. A better one changes little, if the test is the problem.</p>],
      ["\"At the length of the answers, users like short ones.\"", <p key="3">Possible. But you&apos;re guessing before you have read ten of them.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="What is the hardest problem you had with an agent?" answer={<>&quot;The silent ones. Two tools ran at the same time, and the results came back in the wrong order, so a payment was taken for an invoice. No error, and the answer sounded right. I found it because my test compares the end state with the expected one, and reads the steps of each wrong case. The repair was one line. The lesson was to test with slow and failing tools from the first day.&quot; Take a problem that you really had, for example from the repair before this part.</>}
    more={[
      ["How long did it take to find it?", "Say the true number, and what would have made it faster. Usually it's a missing log of the steps with their inputs."],
      ["How do you update a system while agents are working?", "Old tasks finish on the old version, new ones start on the new version. Both run side by side for a while. Anthropic describes the same for its research system."],
      ["When would you replace the agent with normal code?", "As soon as the steps are always the same. I look at the log: if 90% of the cases take the same way, this way becomes code, and the agent gets the rest."]]}
    keep="Name the task, the price and the limit before you name the number of agents."><p className="small">Source for the numbers in questions 1 and 2: <a href="https://www.anthropic.com/engineering/multi-agent-research-system">Anthropic, how we built our multi-agent research system, June 2025</a>, the vendor&apos;s own test, read on 25 December 2026.</p></Interview> },
]} />;

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const evaluation: Part[] = [
  part("gd-evalfail", "A real failure", "Three bugs that the tests didn't see", "Quality fell for some users, and every test was green. What really happened, and what would have found it.", <Three />),
  part("gd-evalfix", "Repair it", "Repair a report that is too friendly", "94% on paper, and customers without their refund. The mistakes are in ten lines of code.", <Report />),
  part("gd-evaltalk", "Hard interview", "Interview: defend your numbers", "Four questions that don't accept the first answer.", <EvalTalk />),
];
export const agentsDeep: Part[] = [
  part("gd-ragfail", "A real failure", "The chatbot that promised a discount", "A wrong answer, a tribunal, and what you'd have to build to prevent it.", <Chatbot />),
  part("gd-agentfix", "Repair it", "Repair an agent that works only in the demonstration", "Three situations of the first week in production, and the loop behind them.", <Loop />),
  part("gd-agenttalk", "Hard interview", "Interview: agents and search under pressure", "More agents, different runs, and users who aren't happy.", <AgentTalk />),
];
