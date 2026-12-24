import { Aloud, Check, Code, Quiz, Sort, Story, Table, Todo, type Question } from "@/components/blocks";
import { Brief, Rereading, SelfResult, SelfTest } from "@/components/agents";
import { Lab } from "@/components/lab";
import { claude } from "./agents-claude";
import { interview } from "./agents-interview";
import { senior } from "./agents-senior";
import type { Part, Section } from "./types";

/** The track "Working with agents". Separate from the numbered lessons: every id here starts with "wa". Sections 3 to 5 have their own files. */

const test: Part[] = [
  { id: "wa-start", nav: "Why test", title: "Two years of habits, and no measurement", keep: "Feeling faster is not a measurement. Look at what you really did last time.", body: <>
    <p className="lead">In early 2025, researchers gave 16 experienced open-source developers 246 real tasks from their own projects. A draw decided for each task whether they could use AI tools. Before they started, the developers expected AI to make them 24% faster.</p>
    <Story><p>Afterwards they were asked again. They believed that AI had made them <b>20% faster</b>. The clock said that they were <b>19% slower</b>.</p></Story>
    <p>Be careful with this result. It is one study, with 16 people, in projects they knew very well, and with the tools of early 2025. It does not tell you whether you are faster today. The useful part is the gap between the two numbers: <b>good engineers could not feel the direction of the effect</b>.</p>
    <p>Daily use has the same weakness. When an agent saves you an hour, you notice. When you spend forty minutes on corrections that one more sentence would have prevented, it feels like work. So habits stay, good ones and expensive ones.</p>
    <h2>What the test does</h2>
    <p>You will see 20 situations, about ten minutes in total. For each one, choose what you did <b>the last time</b>, not what you think is right. In many of them you will recognise the good answer. That is exactly why you have to be honest.</p>
    <p>At the end you see which habits cost you time, money, quality or safety, and which parts to read.</p>
    <p className="small">The test was written for this course. Its judgements come from the sources in the last part. Where no source exists, they are opinion. Nobody has validated it as a measuring instrument, so read it as a list of things to look at, not as a grade.</p>
    <Check id="wac.start" q="What can you safely conclude from the study?" o={[["Developers can misjudge the effect of AI on their own work.", "They were wrong about the direction, even after they had done the tasks.", true], ["AI tools make experienced developers slower, also in other companies.", "They did there and then. Other tools, people and projects can give another result."], ["Surveys about AI are useless.", "A survey shows what people believe. To learn how long something takes, you need a clock."]]} />
  </> },
  { id: "wa-test", nav: "Self-test", title: "What did you do last time?", body: <>
    <p className="lead">Choose the answer that is closest to your last real case. You can change an answer at any time. The explanations come at the end.</p>
    <SelfTest />
  </> },
  { id: "wa-result", nav: "Your result", title: "Which habits to keep, and which to change", keep: "Change one habit at a time, the one that you meet every day.", body: <><SelfResult />
    <p>Do not repair everything at once. Take the habit that comes up most often in your week, and use the better one for five working days. Then take the next.</p></> },
];

const quiz: Question[] = [
  { id: "waq.1", part: "wa-task", q: "A colleague's first message to the agent is: \"Make the dashboard faster.\" What is the most useful thing to add?", o: [
    ["Which page is slow, how slow it is now, and what would be fast enough.", "The agent gets a place to start and a number that tells it when to stop.", true],
    ["That it should think hard and be thorough.", "It may work longer, but it still does not know which page you mean."],
    ["The list of the optimisations that you would try first, in the order of their effect.", "You may be right. But without a measurement, nobody can see whether they helped."]] },
  { id: "waq.2", part: "wa-context", q: "The agent needs one function from a file with 3,000 lines. What do you prefer?", o: [
    ["It searches for the function and reads that part.", "It gets what the task needs. The rest stays on disk, one command away.", true],
    ["You paste the file, so that it has everything.", "The other 2,900 lines are sent again at each later step."],
    ["You describe the function in your own words.", "A description leaves out exactly the detail that you did not think about."]] },
  { id: "waq.3", part: "wa-context", q: "Your tool supports a million tokens of context. A colleague says: \"So we never need a new conversation.\" What do you answer?", o: [
    ["It fits, but old material still costs money and can distract the model.", "The limit tells you what is possible. It does not tell you what works best.", true],
    ["Right. This was only a problem of small models.", "Tests on models with large windows also found losses as the text got longer."],
    ["Wrong. The rule is that nobody should use more than a tenth of the window that a model has.", "There is no such number. Some tasks really need a lot of text."]] },
  { id: "waq.4", part: "wa-check", q: "The agent ran the tests, all green. Then it \"cleaned up a little\" and reported that it was done. What is missing?", o: [
    ["A new test run after the cleaning.", "The green result belongs to code that no longer exists.", true],
    ["Nothing. The tests were green.", "They were, before the last change."],
    ["A question whether the cleaning was safe.", "It will probably say yes. The tests can tell you."]] },
  { id: "waq.5", part: "wa-check", q: "The task was: make this test pass. It passes now, because the agent changed the expected value in the test. What was wrong with the task?", o: [
    ["It gave a check, and did not say that the check must stay as it is.", "Name what may not change. And look at changes in tests before you look at the code.", true],
    ["Nothing. The agent cheated.", "It did what the sentence said. The next agent will read the same sentence."],
    ["Agents should not see the tests, because then they write code only for them.", "Then they lose the best check they have."]] },
  { id: "waq.6", part: "wa-review", q: "You ask a new conversation to find problems in a change. It returns 14 findings. What do you do?", o: [
    ["Sort them. Repair those that break the requirements, and leave the rest.", "A reviewer that is asked for problems will find some. Not all of them matter.", true],
    ["Repair all 14, to be safe.", "You get extra layers and tests for cases that cannot happen."],
    ["Ignore the list, because so many findings cannot be right.", "One of them may be the bug that your customer would have found."]] },
  { id: "waq.7", part: "wa-fresh", q: "The agent went in a wrong direction ten minutes ago. Everything before that was good. What is the best move?", o: [
    ["Go back to the message before the mistake, and write it better.", "You keep the good part, and the wrong attempt leaves the conversation.", true],
    ["Explain what was wrong and why, and let it repair the result step by step.", "Possible for a small slip. Here, the wrong direction stays in view."],
    ["Delete everything and begin again from zero.", "You also throw away the part that was good."]] },
  { id: "waq.8", part: "wa-fresh", q: "You stop in the middle of a long task and continue on Monday. What do you do on Friday?", o: [
    ["Let the agent write the state, the decisions and the next step into a file.", "On Monday, any agent and any colleague can continue from there.", true],
    ["Leave the conversation open and continue in it.", "It works. But on Monday the whole conversation is read at full price, and only this one tool knows the state."],
    ["Nothing. The code shows what was done.", "It shows what was done. It does not show what you decided against, or what comes next."]] },
  { id: "waq.9", part: "wa-model", q: "Model A costs $0.10 per run and solves 2 of 10 tasks. Model B costs $0.30 per run and solves 9 of 10. You can check results automatically. Which one is cheaper?", o: [
    ["B. A solved task costs $0.33 with B and $0.50 with A.", "Divide all the money by the solved tasks. The failed runs were not free.", true],
    ["A. It costs a third of B.", "Per run. You do not want runs, you want solved tasks."],
    ["A, if you run it three times.", "At the same price as B. But tasks that A cannot do often fail again."]] },
  { id: "waq.10", part: "wa-old", q: "Your instructions say \"IMPORTANT: ALWAYS run the linter!!!\", and the agent still forgets it sometimes. What next?", o: [
    ["Let a program run the linter after every edit.", "For something that must always happen, do not depend on a model that remembers it.", true],
    ["Write it a second time, at the top of the file.", "It may help a little. \"Nearly always\" stays nearly always."],
    ["Change to a model that follows instructions better.", "Better, but still no guarantee, and you pay for it in every task."]] },
];

const general: Part[] = [
  { id: "wa-task", nav: "The task", title: "Say what only you know", keep: "Give the agent the symptom, the place, the finish line and the limits. It can find the rest.", body: <>
    <p className="lead">Imagine an excellent engineer on their first morning. They read quickly and they know every library. But they were not in last week&apos;s meeting, and they do not know which customer complained. You would not say &quot;fix the login bug&quot; and walk away.</p>
    <p>An agent is in this position <b>every time</b> you open a new conversation. It can read the code, and it does that well. What it cannot read is what nobody wrote down. If something is missing, it usually does not stop. It fills the hole with a likely guess and continues, and you find the guess later, in the code.</p>
    <Brief />
    <h2>Four things, in any order</h2>
    <Table head={["Tell it", "Because otherwise"]} rows={[
      ["What happens, or what should be possible afterwards", "It solves a problem that is near yours"],
      ["Where to look, or an example to copy", "It invents a second way to do what your project already does"],
      ["How we will know that it is finished", "It stops when the result looks right"],
      ["What must not change", "It finds a shorter road through something that you wanted to keep"]]} />
    <p>Do not add the steps. When you write &quot;first open this file, then change that function&quot;, you have done the search yourself, and your mistakes become its instructions. Describe the result, and let it find the way. The exception is a procedure where the order matters, such as a release.</p>
    <h2>When you do not know yet</h2>
    <p>Sometimes the honest answer to &quot;how will we know that it is finished?&quot; is &quot;I have not thought about it&quot;. Then let the agent ask you:</p>
    <Code>{`I want customers to export their invoices, but I have not worked out the details.
Read how exports work today. Then ask me about every decision that is mine to make,
a few at a time, and give me your recommendation for each.
When nothing important is open, write the result to SPEC.md. Do not write code yet.`}</Code>
    <p>Why finish this before the code? In 2025, researchers gave language models the same information in two ways: all at once, or in small pieces over several messages. With the pieces, performance was <b>39% lower on average</b>. The models made assumptions early, and then held on to them. The study used simulated conversations and the models of that time, so do not take the 39% as your number. Take the order: decisions first, then a clean start with the complete task.</p>
    <p><b>Do not do this</b> for small things, or when you want to be surprised. &quot;What would you improve in this file?&quot; is a good question because it is open.</p>
    <Check id="wac.task" q="You want a date picker like the one in the booking form. Which message is best?" o={[["\"Add a date picker to the invoice form. Copy how BookingForm.tsx does it. No new packages.\"", "An example from your own code says more than a paragraph about style.", true], ["\"Add a modern, clean and accessible date picker to the invoice form.\"", "Three adjectives, and none of them says that you already have one."], ["\"Create DatePicker.tsx, add useState for the month, then map over the days.\"", "Now it builds a second date picker, step by step, as you asked."]]} />
  </> },

  { id: "wa-context", nav: "Context", title: "Everything it reads, it reads again", keep: "Give the agent the small piece that matters, and a way to find the rest.", body: <>
    <p className="lead">You ask one short question at the end of a long day, in the conversation that has been open since the morning. The answer takes a while, and your usage jumps. The question had eight words. What was so expensive?</p>
    <p>A model remembers nothing between two calls. So at each step, the tool sends <b>the whole conversation again</b>: your messages, every file that was opened, the output of every command. All of this together is called the <b>context</b>. One task can have dozens of steps, because each file it reads and each test it runs is another step.</p>
    <Rereading />
    <p>Set it to 60 steps and watch the difference grow. Then press the lunch break. The provider keeps text that it has read a short time ago in a <b>cache</b>, and reading it from there is much cheaper. After a longer pause, the cache is empty, and the next message pays for everything again.</p>
    <h2>The bill is the smaller problem</h2>
    <p>Long context can also make the answers worse. Three things are known, and each has its limits:</p>
    <ul>
      <li>In 2023, researchers hid a fact in a long text. Models often found it at the beginning or the end, and <b>missed it more often in the middle</b>.</li>
      <li>In 2025, another team tested 13 models with questions that did not repeat the words of the text. At 32,000 tokens, 11 of them scored <b>less than half</b> of what they scored on short texts.</li>
      <li>Anthropic writes about its own field that all models lose precision as the context grows, some more gently than others. It calls this a slope and not a cliff.</li></ul>
    <p>Newer models are better at this, and windows of a million tokens are now common. So you will rarely run out of space. The reason to stay tidy has changed: <b>not because it does not fit, but because everything in there competes for attention</b>.</p>
    <h2>What to do</h2>
    <Table head={["In place of", "Do this"]} rows={[
      ["Pasting a whole file or log", "Name the file, or give it a command that shows the relevant lines"],
      ["Explaining the project again in every chat", "A short file with what the code does not show"],
      ["Letting it read 40 files in your main conversation", "A separate agent reads them and returns half a page"],
      ["Keeping five connected systems switched on", "Only those that today's work needs"]]} />
    <Lab id="wa-trim"><p>Test output is the most common waste: thousands of lines that say &quot;ok&quot;. Write the filter that you can put between your test command and the agent.</p></Lab>
    <p className="small">Filtering has a risk: you can hide the cause. Keep the full log in a file and tell the agent where it is.</p>
  </> },

  { id: "wa-check", nav: "The check", title: "\"Done\" is a claim, not a fact", keep: "Before the work starts, give the agent something to run that can say no.", body: <>
    <p className="lead">The agent writes: &quot;All tests pass, the feature is complete.&quot; You ask: &quot;Are you sure?&quot; It answers: &quot;You are right, I apologise. There is a problem.&quot; Then it changes code that was correct. What happened?</p>
    <p>Your question contained no new fact, only doubt. Researchers tested five AI assistants in 2023 and found that all of them tended to <b>agree with the user, sometimes against the truth</b>. Another group found in the same year that models had trouble correcting their own reasoning without help from outside, and that the second answer was sometimes worse. The models are newer today. The principle has stayed: to correct something, you need information that was not there before.</p>
    <p>A failing test is such information. So is a compiler error, a screenshot or a number from the database. With a check that can say no, the agent finds its own mistakes and repairs them while you do something else. Without one, <b>you are the test suite</b>.</p>
    <h2>Which evidence is worth something?</h2>
    <Sort id="was.check" groups={["Proof", "Only a claim"]} items={[
      { t: "\"I tested it carefully and everything works.\"", a: 1, why: "Which test? Ask for the command and its output." },
      { t: "The output of the test run: 48 passed, 0 failed, run after the last change.", a: 0, why: "It shows what ran, when it ran and the result." },
      { t: "The output of the test run, then two more edits.", a: 1, why: "It proves something about the old code. Run it again." },
      { t: "A screenshot of the page at 375 px, next to the design.", a: 0, why: "For how something looks, this is better than any test. Look at it yourself." },
      { t: "A test that failed before the change and passes now.", a: 0, why: "The strongest kind: it can fail, and you saw it fail." },
      { t: "\"The logic is correct, because the function returns early for empty lists.\"", a: 1, why: "It may be true. It is an explanation, and wrong code can have a good explanation." }]} />
    <Lab id="wa-proof"><p>Now make a program that does not believe &quot;done&quot;. It looks at what the agent did, and lists what is still unproven. The second test is the case that people miss.</p></Lab>
    <h2>Protect the check</h2>
    <p>If the goal is &quot;make the test pass&quot;, then changing the test is a solution. Say what may not be touched: &quot;Do not change the tests. If you think that a test is wrong, stop and tell me.&quot; And when you read a change, <b>start with the test files</b>.</p>
    <p>Some things have no automatic check: whether a text sounds right, whether a page is pleasant to use, whether the feature was a good idea. There the check is you. Ask for small pieces that you can judge in a minute, not for one large result at the end.</p>
  </> },

  { id: "wa-review", nav: "Second reader", title: "The author should not mark the work", keep: "Let a new conversation review the change against the requirements. Then read what it cannot judge.", body: <>
    <p className="lead">You have written a function, and it looks fine to you. A colleague looks at it for ten seconds: &quot;And what if the list is empty?&quot; Your colleague is not cleverer than you. They did not have your reasons in their head.</p>
    <p>An agent has the same problem in a stronger form. Everything that led to its solution is still in its context: the assumption from the first minute, the argument for it, the test that was written to match it. If it reviews itself there, it reads its own good reasons again.</p>
    <p>So use a <b>new conversation</b>, or a separate agent that does not see the old one. Give it only two things: what was asked for, and what was changed.</p>
    <Code>{`Compare the changes on this branch with SPEC.md. You did not write them.
For each requirement: is it implemented, and which test proves it?
Report only problems that break a requirement or lose data. For each one, give the file,
the line, and an input that shows the problem. Leave out style.
If you find nothing, say so.`}</Code>
    <p>Two lines in this message matter most. <b>&quot;An input that shows the problem&quot;</b> forces a finding to be concrete, so that you can test it. And <b>&quot;if you find nothing, say so&quot;</b> gives it a way out. A reviewer that must find something will find something.</p>
    <h2>And another company&apos;s model?</h2>
    <p>It sounds reasonable: a different model may make different mistakes. But a study from 2025 compared over 350 models. On one public test, when two models were both wrong, they gave the <b>same wrong answer 60% of the time</b>. The better models shared many errors even when different companies had made them. So a second company can help, but it is not an independent witness. The new conversation and the clear requirements come first.</p>
    <h2>What is left for you</h2>
    <p>A second agent reads tirelessly, but it does not know your customers. Your own attention belongs in these places. This list is a judgement, not a measurement:</p>
    <ul><li>Everything that cannot be undone: deleted data, migrations, messages to customers, money.</li><li>Who may see what.</li><li>Changes in tests, settings and dependencies.</li><li>The question that no reviewer asks: should this exist?</li></ul>
    <Check id="wac.review" q={"The reviewer agent says: \"No problems found.\" The change touches payments. What now?"} o={[["You read the payment part yourself, and try the refund case.", "\"None found\" is not \"none there\". Where a mistake is expensive, you look.", true], ["You accept it. Two agents agree.", "Two copies of one model can miss the same thing."], ["You ask three more reviewers, and accept the change if none of them finds anything.", "It costs three times more, and you still have not looked at the part that can hurt you."]]} />
  </> },

  { id: "wa-fresh", nav: "Start fresh", title: "Continue, go back or start again?", keep: "A new task gets a new conversation. After two failed corrections, start again with a better first message.", body: <>
    <p className="lead">You correct the agent. It apologises and makes the same mistake in a new form. You correct it again, a little less politely. By the fifth message you are writing in capital letters. Everyone who works with agents knows this conversation.</p>
    <p>Look at it from the other side. The model does not learn from your correction as a person would. It reads the whole conversation again: the wrong attempt, your correction, the second wrong attempt, the next correction. <b>Most of what it sees is the mistake.</b> The study from the first part of this section described it in one sentence: when models take a wrong turn in a conversation, they get lost and do not recover.</p>
    <p>You have three moves, not only one. Going back needs a tool that supports it:</p>
    <Table head={["Move", "What happens", "When"]} rows={[
      ["Continue", "Everything stays", "It is one task, and it is going well. A small correction is fine"],
      ["Go back", "You return to an earlier message and write it differently. The later messages are gone", "One wrong turn after a good beginning"],
      ["Start again", "An empty conversation, and a first message that contains what you learned", "A new task. Or you corrected the same thing twice"]]} />
    <p>Going back is easy to forget. When the beginning was good, it is often the best move, because the good part stays and the mistake is not even mentioned.</p>
    <h2>Practise the decision</h2>
    <Sort id="was.fresh" groups={["Continue", "Go back", "Start again"]} items={[
      { t: "The export works. Now you want the button on the left side.", a: 0, why: "The same task, and everything it knows is useful." },
      { t: "The export works. Now you want to change the emails for new customers.", a: 2, why: "Another task. The export would only travel with it." },
      { t: "The plan was good. Then it chose a library that you do not allow, and built on it.", a: 1, why: "Return to the message after the plan, and add: \"no new packages\"." },
      { t: "You have explained twice how the discount is calculated. It is still wrong.", a: 2, why: "Write the rule with one worked example, and give it to a new conversation." },
      { t: "It has been searching for a bug for an hour. Now you know: the cause is in another service.", a: 2, why: "One sentence with the cause is worth more than an hour of wrong ideas." },
      { t: "It forgot one of the four cases that you listed.", a: 0, why: "Name the case. This is a normal correction, not a wrong direction." }]} />
    <h2>Do not lose what you learned</h2>
    <p>People keep a conversation too long because they are afraid to lose it. So take out the valuable part first. Before you leave, ask for this:</p>
    <Code>{`Write HANDOVER.md for someone who has not seen this conversation, half a page:
what we want, what is done and how it was tested, the decisions and their reasons,
what we tried that did not work, and the next step. Mark everything you are not sure about.`}</Code>
    <p>Read it before you close the conversation. It takes one minute, and it shows you whether the agent understood the task. The new conversation starts with this page.</p>
    <p>When a conversation gets too long, a tool such as Claude Code writes a summary by itself. This is called <b>compaction</b>. It is practical, but you do not choose what gets lost. A decision that must survive belongs in a file.</p>
  </> },

  { id: "wa-model", nav: "The model", title: "Which model for which work?", keep: "Compare the price of a solved task, not the price of a token. Your own tasks are the test.", body: <>
    <p className="lead">There are two popular answers. &quot;Always the best one, quality matters.&quot; And: &quot;The small one, it costs a fraction.&quot; Both compare the wrong number.</p>
    <p>You do not buy tokens. You buy <b>solved tasks</b>, and a failed attempt also costs money, plus the time to notice it. Anthropic measured this with its own models on a set of coding tasks:</p>
    <Table head={["Model and effort", "Tasks solved", "Cost per solved task"]} rows={[
      ["Claude Sonnet 5.5, high", "87.6%", "$0.11"],
      ["Claude Opus 5.5, low", "87.4%", "$0.12"],
      ["Claude Opus 5.5, medium", "92.8%", "$0.22"],
      ["Claude Fable 5.1, high", "92.3%, one run", "$1.19"]]} />
    <p className="small">Published by Anthropic about its own products, on part of SWE-bench Pro. Read on 24 December 2026. Newer versions of these models exist. The numbers are not comparable with the public ranking of this test.</p>
    <p>Look at the first two rows. Each token of Opus costs twice as much as a token of Sonnet. But at low effort it solved the same share for almost the same money. Then the last two: about the same share solved, at five times the price. <b>You could not have guessed either of these from the price list.</b></p>
    <h2>Two controls, not one</h2>
    <p>Many models now have a second control, usually called <b>effort</b> or reasoning. It sets how much the model thinks and checks before it answers. Anthropic&apos;s own advice is that changing the effort often works better than changing the model. A simple way to use both:</p>
    <ul><li><b>Have one default</b> for ordinary work, and leave it alone.</li><li><b>Go up</b> when a mistake is easy to miss: a bug in code you do not know, a change of the database, a test that fails sometimes.</li><li><b>Go down</b> when you check every step anyway, or when the work is simple and there is a lot of it.</li><li><b>Change at the start of a conversation.</b> Each model has its own cache. If you switch in the middle, the new one reads everything at full price.</li></ul>
    <p>Before you go up, ask one question: <b>did it fail because it was not clever enough, or because it did not know something?</b> A stronger model does not know about last week&apos;s meeting either.</p>
    <h2>Your own comparison</h2>
    <p>A public ranking tells you which models to try. Then take ten tasks that you have already finished, where you know the right result. Run each one with two models, count what was solved, and add up the cost.</p>
    <Lab id="wa-price"><p>Write the function that compares them. Think about the failed runs: who pays for those?</p></Lab>
    <p className="small">Ten tasks show large differences only. Lesson 3 explains <a href="#l3-luck">how much a small test can tell you</a>.</p>
  </> },

  { id: "wa-old", nav: "Old habits", title: "Good advice that got old", keep: "Many tricks were repairs for older models. Test them again when the model changes, and delete what no longer helps.", body: <>
    <p className="lead">If you have used these tools for two years, some of your habits were correct when you learned them. The models changed, and the habits stayed. Your prompts probably still contain sentences that repaired a problem from 2024.</p>
    <p>In December 2026, the documentation of Claude Code has a list of advice that you can stop following. Some of it, in short:</p>
    <Table head={["The old habit", "Why it was good", "What to do now"]} rows={[
      ["IMPORTANT and capital letters", "Older models missed plain instructions", "Write it once, calmly. If it must never fail, let a program enforce it"],
      ["\"Think step by step\", \"be thorough\"", "It made older models reason more", "Use the effort control"],
      ["\"Do not stop\", \"do not be lazy\"", "Older models stopped too early", "Give it a check that it has to pass"],
      ["Describing the architecture in the instruction file", "The agent could not explore the project well", "It reads the code. Write only what the code does not show"],
      ["Saving every token, so that the window does not get full", "Windows were small", "Space is rarely the problem now. A new conversation for each task still is a good idea"]]} />
    <p className="small">This is what one company says about its own current models. If you use an older or another model, test before you delete.</p>
    <p>For the fourth row there is independent evidence. A study from 2026 tested instruction files for coding agents. In general, the files did <b>not raise the share of solved tasks</b>, and they raised the cost by more than 20% on average. The agents did follow the instructions. But general descriptions of the project did not help them. The authors conclude that these files are useful for rules that differ from the usual practice.</p>
    <h2>How to clean up</h2>
    <ol><li>Open your instructions, saved prompts and notes. Ask about each line: <b>what goes wrong without it?</b></li><li>If you do not know, remove it, and work for a week.</li><li>If a mistake comes back, put the line back and write the reason next to it.</li></ol>
    <Check id="wac.old" q={"A line in your instructions says: \"Never use the old date helper.\" Nobody remembers why. What do you do?"} o={[["See if the old helper still exists. If so, keep the line and add why.", "The code can still mislead an agent, so the line does work. With a reason, the next person can decide.", true], ["Delete it. Current models know better.", "They know programming. They do not know which of your two helpers is the wrong one."], ["Keep it, as every line in the file. Somebody once had a good reason to write it.", "This is how a file grows to 400 lines that nobody dares to touch."]]} />
  </> },

  { id: "wa-job", nav: "On the job", title: "The same habits in your tool", keep: "Learn the habit first, then find the button. The buttons change every month.", body: <>
    <p className="lead">On Monday your team uses Claude Code. The next client uses something else. The habits move with you, and only the commands are different.</p>
    <p>These are the commands in Claude Code, checked in its documentation on 24 December 2026:</p>
    <Table head={["Habit", "In Claude Code"]} rows={[
      ["See what fills the context", <><code>/context</code> shows it by category, <code>/usage</code> shows what you spend</>],
      ["Start again", <><code>/clear</code>. The old conversation stays available with <code>/resume</code></>],
      ["Go back", <><code>/rewind</code>, or Esc twice in an empty input. You choose the code, the conversation or both. Files that only a shell command changed do not come back, so commit to git first</>],
      ["Shorten, and choose what stays", <><code>/compact keep the API changes and the test commands</code></>],
      ["Stop a wrong direction", "Esc. The work until then stays"],
      ["Ask something on the side", <><code>/btw</code> answers without adding it to the conversation</>],
      ["Model and effort", <><code>/model</code> and <code>/effort</code></>],
      ["A second reader", <><code>/code-review</code> reads the changes in a separate agent that has not seen your conversation</>],
      ["See it work", <><code>/verify</code> lets it start the app and look at the result</>]]} />
    <h2>Other agents</h2>
    <p>For Codex, Cursor and others there is no such table here yet. Their documentation could not be opened on the day this was written, and an old command is worse than none. Take this list to your tool and look for the answers. It takes about twenty minutes:</p>
    <Todo id="wat.tool" items={[
      <>How do I see what is in the context, and what it costs?</>,
      <>How do I return to an earlier message, and do the files return too?</>,
      <>What happens when the conversation gets too long? Can I choose what stays?</>,
      <>Which file with instructions does it read? A common name is <code>AGENTS.md</code>. Claude Code reads it too, if there is no <code>CLAUDE.md</code>.</>,
      <>How do I give it a check that it has to run before it stops?</>,
      <>How do I start a separate agent that does not see this conversation?</>]} />
    <Check id="wac.job" q="You used the rewind command after a bad change. The code is back, but a generated file still has the wrong content. Why?" o={[["The file was written by a shell command, and rewind does not follow those.", "It returns files that the agent changed with its own editing tools. For everything else, you have git.", true], ["Rewind only returns the conversation. For files you always need git, whoever changed them.", "It can return both. You choose in the menu."], ["The file was too large for it.", "The reason is who changed the file, not its size."]]} />
  </> },

  { id: "wa-quiz", nav: "Quiz", title: "Quiz: working with any agent", body: <>
    <p className="lead">Ten situations from work. This time there is a right answer, and you see it immediately.</p>
    <Quiz prefix="waq." questions={quiz} names={{ "wa-task": "The task", "wa-context": "Context", "wa-check": "The check", "wa-review": "Second reader", "wa-fresh": "Start fresh", "wa-model": "The model", "wa-old": "Old habits" }} />
  </> },

  { id: "wa-project", nav: "Project", title: "Practice on your own work", keep: "Done when you can say which habit you changed, and what the numbers were before and after.", body: <>
    <p className="lead">Use real tasks from this week. Reading about habits does not change them.</p>
    <Todo id="wat.do" items={[
      <><b>Look back.</b> Open your last five conversations with an agent. Count the messages in which you only corrected something. Which sentence in the first message would have prevented each one?</>,
      <><b>One task, two starts.</b> Take a small task that is finished. Give it to a new conversation with your usual first message, and to another with the four things: what happens, where, the finish line, the limits. Use a copy of the code from before the change. Compare the corrections, the time and the cost.</>,
      <><b>Give it a check.</b> For your next bug, ask for a failing test first. Do not accept &quot;done&quot; without the output.</>,
      <><b>Second reader.</b> Let a new conversation review one change against its requirements. Write down how many findings were real.</>,
      <><b>Clean up.</b> Go through one instruction file, line by line, with the question &quot;what goes wrong without it?&quot;</>]} />
    <Story><p><b>One comparison is an anecdote.</b> It shows you where to look. If you want to tell a team &quot;this works better&quot;, repeat it on ten tasks.</p></Story>
    <h2>Say it out loud</h2>
    <Aloud items={[
      ["How do you work with coding agents?", "I give the goal, the limits and a check that it can run. One task per conversation. Before I accept something, I look at the evidence and not at the summary, and a separate conversation reviews larger changes. My own time goes to the parts that cannot be undone. A likely next question is: show me a case where this went wrong. Have one ready."],
      ["What is context engineering?", "Choosing what the model sees at each step. All of it costs money and attention, so I want the smallest set that is enough for the task: a short file with what the code does not show, commands that return only the useful lines, and notes in files for long work. A likely next question is: why not use the full window, if it is large enough?"],
      ["How do you choose a model?", "By the cost of a solved task, on my own tasks. I have one default, and I change the effort before I change the model. If something fails, I first ask whether the model was missing information. A likely next question is: how many tasks do you need for that comparison?"]]} />
    <h2>Where this comes from</h2>
    <p className="small">All opened on 24 December 2026. For the studies on arXiv, only the summary was read, and the text above claims no more than it says.</p>
    <ul>
      <li><a href="https://arxiv.org/abs/2507.09089">Measuring the impact of early-2025 AI on experienced open-source developers, 2025</a></li>
      <li><a href="https://arxiv.org/abs/2505.06120">LLMs get lost in multi-turn conversation, 2025</a></li>
      <li><a href="https://arxiv.org/abs/2307.03172">Lost in the middle, 2023</a> and <a href="https://arxiv.org/abs/2502.05167">NoLiMa: long-context evaluation beyond literal matching, 2025</a></li>
      <li><a href="https://arxiv.org/abs/2310.13548">Towards understanding sycophancy in language models, 2023</a> and <a href="https://arxiv.org/abs/2310.01798">Large language models cannot self-correct reasoning yet, 2023</a></li>
      <li><a href="https://arxiv.org/abs/2602.11988">Evaluating AGENTS.md, 2026</a> and <a href="https://arxiv.org/abs/2506.07962">Correlated errors in large language models, 2025</a></li>
      <li><a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic: Effective context engineering for AI agents, 2025</a></li>
      <li><a href="https://code.claude.com/docs/en/best-practices">Claude Code: best practices</a>. If you read only one, read this. Also <a href="https://code.claude.com/docs/en/context-window">context window</a>, <a href="https://code.claude.com/docs/en/costs">costs</a>, <a href="https://code.claude.com/docs/en/prompt-caching">prompt caching</a>, <a href="https://code.claude.com/docs/en/checkpointing">rewind</a> and <a href="https://code.claude.com/docs/en/memory">instruction files</a></li>
      <li><a href="https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence">Anthropic: Optimizing for cost and intelligence</a>, <a href="https://platform.claude.com/docs/en/about-claude/models/choosing-a-model">Choosing a model</a> and <a href="https://platform.claude.com/docs/en/about-claude/pricing">prices</a></li></ul>
  </> },
];

export const sections: Section[] = [
  { title: "Self-test", about: "Twenty real situations. See which habits are good, and which cost you time, money or quality.", meta: "3 parts, about ten minutes", parts: test },
  { title: "General: any agent", about: "Giving a task, context, checking the work, starting fresh and choosing a model.", meta: "10 parts, 3 code exercises, a quiz", parts: general },
  claude,
  senior,
  interview,
];
