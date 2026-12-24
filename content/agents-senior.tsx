import { Aloud, Check, Code, Quiz, Sort, Story, Table, Todo, type Question } from "@/components/blocks";
import { Harness, Repeat, Vote } from "@/components/agents";
import { Lab } from "@/components/lab";
import { snippets } from "./snippets";
import type { Part, Section } from "./types";

const quiz: Question[] = [
  { id: "wasnq.1", part: "wa-harness", q: "An agent does well in your colleague's tool and badly in yours. Both use the same model with the same settings. Where do you look?", o: [
    ["At what surrounds the model: tools, instructions, checks and what is in the context.", "The model is the same, so the difference must be there.", true],
    ["At the model. One of the two providers must have changed it.", "Possible, but rare. First compare what you control."],
    ["At the wording of the question.", "One part of it. The tools and the checks usually differ more."]] },
  { id: "wasnq.2", part: "wa-long", q: "An agent works through a list of 60 tasks overnight. In the morning it says that everything is finished. 22 tasks are open. What was missing?", o: [
    ["A list in a file, with a status that changes only after a check.", "Then \"finished\" is something that a program can count.", true],
    ["A clear sentence in the task, such as \"do not stop before everything on the list is done\".", "It believed that everything was done."],
    ["A larger context window.", "The list may have fitted. Nobody compared the end with the beginning."]] },
  { id: "wasnq.3", part: "wa-flows", q: "Every incoming invoice is read, checked and saved. The steps are always the same. What do you build?", o: [
    ["A fixed sequence in code that calls a model for the reading step.", "You know the steps, so there is nothing for an agent to decide.", true],
    ["An agent with three tools that finds its own way.", "It will usually take the same way, at a higher price, and sometimes a different one."],
    ["Three agents, one for each step, that pass the invoice on to each other.", "Two of the three steps do not even need a model."]] },
  { id: "wasnq.4", part: "wa-several", q: "A change needs a new database column, then a new API, then a new page. A colleague wants three agents at the same time. What do you say?", o: [
    ["One agent, step by step. Each step needs the result of the one before.", "Parallel work helps with independent pieces. These are not independent.", true],
    ["Good idea. It will take a third of the time.", "The API agent has to guess the column, and the page agent has to guess the API."],
    ["Good idea, with a fourth agent that coordinates.", "Now somebody also has to manage the guesses."]] },
  { id: "wasnq.5", part: "wa-models", q: "Three agents with the same model review a change. All three say that it is fine. How much more do you know than after one?", o: [
    ["A little. They can overlook the same thing for the same reason.", "Agreement is strong evidence only if the voices are independent.", true],
    ["Three times as much.", "Only if their mistakes had nothing to do with each other."],
    ["Everything you need. With three votes against none, a mistake is very unlikely.", "A majority of copies is still one opinion."]] },
  { id: "wasnq.6", part: "wa-measure", q: "The new setup solves 14 of 20 tasks. The old one solved 12, each task was run once. What do you do before you tell the team?", o: [
    ["Run every task several times, and look at which ones changed.", "Two tasks of difference can come from luck alone.", true],
    ["Tell them that it is 17% better, and explain how you measured it.", "Next week you may measure 11, and then you have to explain that too."],
    ["Add tasks that the new setup is good at.", "Then you measure your choice of tasks."]] },
  { id: "wasnq.7", part: "wa-measure", q: "Your agent answers customers. It is right in 90% of the runs. The team reports: \"With three attempts, we reach 99.9%.\" What is wrong?", o: [
    ["Customers get only one attempt.", "Without a check that recognises the good answer, three attempts are three different answers.", true],
    ["The calculation. It should be 97%.", "0.1 × 0.1 × 0.1 is 0.001, so 99.9% is right, if the runs are independent."],
    ["Nothing. That is how it is usually reported.", "It is often reported like this. For this product, it is the wrong number."]] },
  { id: "wasnq.8", part: "wa-cost", q: "Your monthly bill has doubled. What is your first step?", o: [
    ["Find out which tasks and which kind of tokens cause it.", "Often a few very long conversations are responsible. A cheaper model would not change that habit.", true],
    ["Switch everybody to a cheaper model.", "It may help, or it may cause more failed attempts. You do not know the reason yet."],
    ["Set a monthly limit for each person, so that it cannot happen again.", "Useful against surprises. But it stops the good work and the waste equally."]] },
  { id: "wasnq.9", part: "wa-alone", q: "An agent will repair failed builds every night. Which rule matters most?", o: [
    ["It may open a pull request, and it cannot merge.", "So the worst result is a bad proposal that somebody closes in the morning.", true],
    ["It must write a detailed report about its work.", "Helpful, but the report comes after the damage."],
    ["It should use the strongest model.", "A strong model with the right to merge can still merge a mistake."]] },
  { id: "wasnq.10", part: "wa-several", q: "Your system with four agents beats your old single agent. What do you compare it with before you keep it?", o: [
    ["One agent that gets the same amount of money.", "More tokens alone often help. You want to know whether the structure helps.", true],
    ["Four agents with a stronger model, to see how far this can go.", "Interesting later. It does not answer whether you need four."],
    ["Nothing. It is better than before.", "And it costs four times as much. Perhaps the money was the reason, and not the team."]] },
];

const parts: Part[] = [
  { id: "wa-harness", nav: "The harness", title: "The model is only half of the agent", keep: "You choose the model, but you build the harness. That is where your work makes the difference.", body: <>
    <p className="lead">A racing driver in a car without brakes will not win. The same model, with the same abilities, repairs a bug in one tool and destroys the project in another. What is different is everything around it.</p>
    <p>This &quot;everything around it&quot; is called the <b>harness</b>: the loop that calls the model, the tools, the text it receives, the permissions, the checks and the limits. Claude Code is a harness, and Claude is the model inside it. When somebody says &quot;this agent is good&quot;, they always speak about both together.</p>
    <Harness />
    <p>You already know most of the pieces. A <code>CLAUDE.md</code>, a hook and a test command are parts of a harness. The step to senior level is to see them as <b>one system that you design</b>, and to ask after each failure: which part should have caught this?</p>
    <Table head={["What went wrong", "The weak reaction", "The change in the harness"]} rows={[
      ["It said \"done\", and a test was red", "\"Please test more carefully!\"", "A check runs before it can finish"],
      ["It used the old API", "Correct it in the chat", "One line in CLAUDE.md, or delete the old API"],
      ["It repeated the same repair ten times", "Watch it more closely", "Stop when two turns end with the same problems"],
      ["It changed a file that is off limits", "Capital letters", "A rule that blocks it"]]} />
    <p>The left reaction helps once. The right one helps every time, and everybody in the team.</p>
    <h2>Do not build too much</h2>
    <p>Each piece is based on an opinion about what the model cannot do. The models improve, and then the piece only costs time and money. The documentation of Claude Code now has a list of old advice that you can drop, for exactly this reason. So write next to each part why it exists, and remove it from time to time to see whether anything gets worse.</p>
    <Check id="wac.harness" q="Your harness splits every task into five small steps. You wrote it for a model from last year. A new model is out. What do you do?" o={[["Test the new model with and without the splitting.", "The splitting repaired a weakness. Perhaps the weakness is gone.", true], ["Keep it. It has worked for a year.", "It may now prevent the model from using its strength."], ["Remove it. New models do not need this.", "Probably. But then you replace one opinion with another."]]} />
  </> },

  { id: "wa-long", nav: "Long work", title: "Work that is longer than one conversation", keep: "Put the state into files. One task at a time, and a task is done only when a check says so.", body: <>
    <p className="lead">In 2025, engineers at Anthropic let an agent build a copy of a chat application, over many conversations. The model was strong. It still failed, again and again, in two ways.</p>
    <Story><p><b>It wanted everything at once.</b> It began too many features, the conversation became full in the middle, and the next one found half a building without a plan. <b>And it stopped too early.</b> A later conversation looked around, saw that much was already there, and declared the project finished.</p></Story>
    <p>Think of a team that works in shifts, where nobody remembers the shift before. Such a team needs what every hospital has: a handover. Their solution was made of simple files:</p>
    <Table head={["File", "What it does"]} rows={[
      ["A list of more than 200 features, each marked as not working", "\"Finished\" can be counted. The agent may change only the status, not the list"],
      ["A progress file, and a git commit after each feature", "The next conversation knows what happened, and can go back"],
      ["A script that starts the application", "Nobody has to find out again how it works"],
      ["A test in the browser at the beginning", "A broken state is found before something new is built on it"]]} />
    <p>And one rule: <b>one feature at a time</b>. Leave the project in a state that you would be willing to merge.</p>
    <Code file="features.json">{`[
  {
    "id": "export-pdf",
    "what": "A customer can download an invoice as a PDF",
    "steps": ["Open invoice 1042", "Click Download", "The file opens and shows 1 190.000 TND"],
    "works": false
  }
]`}</Code>
    <h2>The loop needs brakes</h2>
    <p>Between two conversations there is a program: it starts the agent, runs the check and decides whether to continue. The most important lines in it are those that <b>stop</b>.</p>
    <Lab id="wa-loop"><p>Write this loop. It has four ways to end. &quot;Stuck&quot; is the one that saves the most money: if a turn ends with the same problems as the one before, the next turn will probably not help.</p></Lab>
    <p>In Claude Code, you can get a simple version without writing code. <code>/goal all tests in tests/auth pass</code> lets a second model check after each turn whether the condition is true. A <code>Stop</code> hook does the same with your own program.</p>
    <p className="small"><b>Do not use this</b> for work that fits into one conversation. The files and the rules are overhead, and a clear task with a check is enough there.</p>
  </> },

  { id: "wa-flows", nav: "Workflows", title: "If you know the steps, write them down", keep: "Start with code that calls a model. Use an agent only where the next step cannot be known in advance.", body: <>
    <p className="lead">A company wants to sort its support emails. A team builds an agent with six tools, and it works. The same result needs one call to a model and a <code>switch</code> statement. The agent costs twelve times more and, once a day, does something that nobody understands.</p>
    <p className="small">An invented example, but a common pattern.</p>
    <p>In 2024, Anthropic proposed a distinction that many people use today. In a <b>workflow</b>, your code decides the order of the steps, and the model fills in single steps. In an <b>agent</b>, the model decides what comes next. The advice from the same article: take the simplest solution that works, and add complexity only when you can show that it helps.</p>
    <h2>Five patterns</h2>
    <Table head={["Pattern", "How it works", "Example"]} rows={[
      ["Chain", "One step after the other, with a check between them", "Outline, check the outline, write the text"],
      ["Routing", "First decide what kind of case it is, then handle each kind differently", "Refunds here, technical questions there"],
      ["Parallel", "Independent parts at the same time, or the same task several times", "Three reviewers: security, speed, accessibility"],
      ["Orchestrator and workers", "One model splits the task and distributes it, because the parts are not known before", "A change where nobody knows which files are affected"],
      ["Author and critic", "One writes, the other judges, until it is good enough", "A translation with clear criteria"]]} />
    <Sort id="was.flows" groups={["Fixed steps in code", "Agent"]} items={[
      { t: "Read an invoice, check the sum, save it.", a: 0, why: "Always the same three steps. Only the first one needs a model." },
      { t: "Find out why the build has been failing since yesterday.", a: 1, why: "What you do next depends on what you have just found." },
      { t: "Translate 400 product texts, and check the length.", a: 0, why: "A loop over a list. It is boring, and that is good." },
      { t: "Update a library, and repair what breaks.", a: 1, why: "Nobody knows before what will break." },
      { t: "Answer: is this message a complaint, a question or an order?", a: 0, why: "One call with three possible answers." }]} />
    <h2>The middle way for coding</h2>
    <p>Claude Code has <b>dynamic workflows</b>. Claude writes a script, and the script starts dozens or hundreds of agents. The order is fixed in code, and each single step is done by an agent. This is meant for large, regular work: moving 500 files to a new library, or checking a whole project, where a second group of agents checks every finding. You ask for it in your message, and <code>/workflows</code> shows the progress.</p>
    <p className="small">Checked on 24 December 2026. Each of these agents uses tokens. Try it on three files first.</p>
    <Check id="wac.flows" q="An agent does a task well. You notice that it takes the same five steps in 95% of the cases. What does this tell you?" o={[["That you could write the five steps as code, and keep the agent for the rest.", "You get a cheaper system that is easier to test. And you know which cases are unusual.", true], ["That the agent is reliable. Nothing should change, because it has found its way by itself.", "Reliable, yes. But you pay for a decision that is always the same."], ["That it needs more freedom to find better ways.", "It has already found the way."]]} />
  </> },

  { id: "wa-several", nav: "Several agents", title: "One agent or several?", keep: "Several agents help when the pieces are independent. For a chain of steps, use one.", body: <>
    <p className="lead">It is tempting to build a small company: a planner, a developer, a tester and a manager, all of them agents. It looks like progress. Then the tester waits for the developer, the developer has understood the planner differently, and the manager reports that everything is on schedule.</p>
    <p>Here is what is known. All of it comes from specific tests, and none of it is a law:</p>
    <ul>
      <li><b>It can help a lot.</b> For research with many independent questions, Anthropic measured in 2025 that a leading agent with helpers was 90% better than a single one, in its own internal test.</li>
      <li><b>It costs a lot.</b> The same team saw that agents use about 4 times as many tokens as a chat, and systems with several agents about 15 times as many.</li>
      <li><b>Often it helps little.</b> A study from 2025 examined seven systems with several agents. It found that the gains on popular tests are often minimal. It collected 14 kinds of failure in three groups: a poor design of the system, agents that misunderstand each other, and missing checks.</li></ul>
    <p>The same article by Anthropic says that most coding tasks have fewer parts that can really run at the same time than research has. That was in 2025, and the models are better today. The reason has not changed: <b>code belongs together, and questions do not have to</b>.</p>
    <h2>Three questions before you split</h2>
    <ol><li><b>Can each piece be finished without knowing the others?</b></li><li><b>Can I describe the piece completely in half a page?</b> The helper will know only that.</li><li><b>Who puts it together, and how do we notice that the pieces do not fit?</b></li></ol>
    <Sort id="was.several" groups={["One agent", "Several agents"]} items={[
      { t: "Compare five payment providers: price, countries, limits.", a: 1, why: "Five independent questions with the same form." },
      { t: "Change the way prices are calculated, in the database, the API and the page.", a: 0, why: "Each step depends on the one before." },
      { t: "Two bugs in two separate services.", a: 1, why: "Independent. Give each agent its own copy of the code." },
      { t: "Find the reason for an error that appears about once a day.", a: 0, why: "Start with one. If you have three real theories, three agents can each test one." },
      { t: "Check 120 pages for missing labels.", a: 1, why: "The same small task, 120 times. Each finding can be checked." }]} />
    <h2>In Claude Code</h2>
    <Table head={["Way", "Who coordinates", "When"]} rows={[
      ["Subagents", "Claude, in your conversation", "Side questions and reviews"],
      ["Several sessions, each in a worktree", "You", "Independent tasks. claude -w name creates the copy"],
      ["Dynamic workflow", "A script", "The same step for many items"],
      ["Agent team", "A leading agent. The members write to each other", "Experimental, and off by default. The documentation gives about 7 times the tokens when the members plan first"]]} />
    <p className="small">Checked on 24 December 2026.</p>
    <p>A <b>worktree</b> is a second folder of the same git project, with its own branch. Two agents in one folder see each other&apos;s half-finished work and start to &quot;repair&quot; it. The real limit is somewhere else, though: every result has to be read by somebody. If you can review two changes well, five agents do not make you faster.</p>
  </> },

  { id: "wa-models", nav: "Several models", title: "Running models together", keep: "First try one model with more or less effort. A second model has to beat that.", body: <>
    <p className="lead">If one model is good, are three better? The idea has many forms: ask several and take the majority. Let a cheap one work and a strong one help. Let one write and the other review. Some of these work. Which ones, and when?</p>
    <h2>Taking the majority</h2>
    <Vote />
    <p>With independent voices, the majority is clearly better. Now move the second slider. If the agents share their mistakes, the advantage disappears, and you still pay five times. In a study with over 350 models from 2025, two models that were both wrong agreed <b>60% of the time</b> on one of the tests. Better models had more errors in common, even across companies.</p>
    <p>A vote also needs answers that can be compared. For a number or a category, this is easy. For three different versions of a feature, there is no majority. There you need a check that finds the best one.</p>
    <h2>Dividing the work</h2>
    <Table head={["Form", "How it works", "What Anthropic measured with its own models"]} rows={[
      ["Cheap first, strong after a failure", "Every task starts cheap. If the check fails, it is repeated with more power", "About 97% solved for $0.17 per task. Everything at high effort: 95% for $0.29"],
      ["Strong one leads, cheap ones work", "The strong model splits the task, cheaper ones read and work", "Good for material that does not fit into one context: about a third cheaper, with a similar score. For one dependent chain, a single model was better"],
      ["Cheap one works, strong one advises", "The working model asks when it is stuck", "On one coding test 1.7 points better, at twice the cost. If it rarely asked, there was no gain"]]} />
    <p className="small">Published by the vendor, read on 24 December 2026. The first row was calculated from separate runs, and the small gain in it comes mostly from the second attempt. Claude Code had a function for the third form. It is being switched off in January 2027, and the documentation recommends one strong model.</p>
    <p>The first form is a good place to start, because it is simple and you can calculate its value. It has one condition: <b>a check that notices the failure</b>. Without a check, you do not know when to call the strong model.</p>
    <Lab id="wa-escalate"><p>Build it. The third test asks what you do when both fail. An honest &quot;I have no answer&quot; is better than a wrong one with a nice form.</p></Lab>
    <Check id="wac.models" q="You want to add a second model to your system. What do you compare it with?" o={[["The same model alone, at several effort levels.", "Most of the time, this simple change brings what the second model promised.", true], ["The system without any model.", "That is a different question, and you have already answered it."], ["The published numbers for the combination of models that you want to use.", "They tell you what to try. Your tasks are different."]]} />
  </> },

  { id: "wa-measure", nav: "Does it help?", title: "Measure your way of working", keep: "Twenty real tasks, several runs each, before and after. Everything else is a feeling.", body: <>
    <p className="lead">Your team has a new setup: three skills, two hooks and a reviewer agent. Everybody likes it. The manager asks: &quot;Is it better?&quot; Think of the 16 developers from the first part of this track. They were sure too.</p>
    <p>Lesson 3 of this course shows how to test an AI product. The same method works for your own tools. What is different: an agent does not only write an answer, <b>it changes something</b>. So look at the state at the end, and not at what it says about it.</p>
    <h2>A small test in one afternoon</h2>
    <ol>
      <li><b>Collect 20 tasks from the past</b>, from finished pull requests. Take also some where the agent failed. For a start, Anthropic recommends 20 to 50 tasks from real failures.</li>
      <li><b>For each task</b>, save the state of the code before it, the request, and a check. The tests from the real pull request are often good enough.</li>
      <li><b>Start each run clean.</b> A new copy of the code, a new conversation. Watch out for the git history: in Anthropic&apos;s own tests, Claude sometimes looked there and found traces of earlier attempts.</li>
      <li><b>Run each task at least three times</b> with the old setup and with the new one.</li>
      <li><b>Compare task by task</b>: solved, cost, time. And read the runs that failed.</li></ol>
    <h2>Why three times?</h2>
    <Repeat />
    <p>With 75% per run, at least one of three succeeds in 98% of the cases, and all three in 42%. Both numbers are true. People call them <b>pass@k</b> and <b>pass^k</b>. If you may choose the best of three drafts, the first one counts. If each run goes to a customer, the second one does.</p>
    <Lab id="wa-setups"><p>Write the report for your comparison. The third test shows why an average is not enough: the total is the same, and something that worked before is broken.</p></Lab>
    <h2>And in daily work?</h2>
    <p>Do not count lines of code, or how many changes come from AI. These numbers grow even when the work gets worse. Better questions: how long does it take from the idea to the finished change? How many changes had to be repaired within two weeks? How much time goes into reviews? None of these proves a cause alone. Together they show a direction.</p>
    <Check id="wac.measure" q="With the new setup, 15 of 20 tasks are solved, as before. Cost fell by 40%. But two tasks that always worked now fail. Is it better?" o={[["Look at the two tasks first. If they are important work, it is not.", "The total hides them. Perhaps one small repair is enough, and you keep the 40%.", true], ["Yes. It has the same quality for much less money, and that was the goal.", "The same number. Two things that people relied on are gone."], ["No. A setup must never break anything.", "Then you can never change anything. Decide which tasks may not fail, before you measure."]]} />
  </> },

  { id: "wa-cost", nav: "Cost", title: "Where the money goes", keep: "Shorten the conversations first, then lower the effort, then change the model. And count per solved task.", body: <>
    <p className="lead">Two developers use the same tool with the same model. One costs the company 80 dollars per month, the other 600. The second one does not work seven times more. Usually, they have long conversations.</p>
    <p className="small">Invented numbers. For orientation: Anthropic gives about $13 per developer and active day as the average in companies, and less than $30 for 90% of the users. Read on 24 December 2026.</p>
    <p>Look before you save. In Claude Code, <code>/usage</code> shows which skills, subagents and connections use how much, and it warns about long conversations. Then go through the list from the top. The first steps cost no quality:</p>
    <Table head={["Step", "What it saves", "What it costs"]} rows={[
      ["1. A new conversation for each task", "Reading old material again", "Nothing"],
      ["2. Do not change the model or the connected tools in the middle", "The cache stays valid", "Nothing"],
      ["3. Filter long output, and switch off what you do not use", "Tokens at every step", "An hour, once"],
      ["4. Better first messages, with a check", "Complete failed attempts", "One minute per task"],
      ["5. Lower the effort for simple work", "Thinking that is not needed", "Quality, if the work is not simple. Measure it"],
      ["6. A cheaper model for clear tasks", "The price per token", "More failures. Count per solved task"],
      ["7. Remove agents that do not help", "Complete extra conversations", "Perhaps a review that you will miss"]]} />
    <p>Many teams begin with step 6, because it is one setting. It is also the first step that can make the results worse.</p>
    <h2>The most expensive part is not on the bill</h2>
    <p>If an attempt fails and you notice it after 20 minutes, the tokens cost perhaps 50 cents. Your 20 minutes cost much more. So do not save where a person has to pay for it. A review that prevents one bug per week may be the best money you spend.</p>
    <h2>Set limits before you need them</h2>
    <p>For everything that runs without you, set a hard limit: for turns, for dollars, and for the month. A loop with an error does not get tired.</p>
    <Check id="wac.cost" q="A nightly job lets an agent check all 900 files. It costs $40 per night and finds about one real problem per week. What do you do?" o={[["Check only the files that changed that day.", "The same problems are found, for a small part of the money.", true], ["Use the cheapest model for all 900.", "It still reads 880 unchanged files, and may miss the one problem."], ["Stop it. One problem per week is not worth $280.", "Perhaps it is. It depends on the problem. But first remove the waste."]]} />
  </> },

  { id: "wa-alone", nav: "Without you", title: "Before you let it run alone", keep: "Five questions: What is done? Who checks? What may it touch? What stops it? Who approves?", body: <>
    <p className="lead">When you watch, a wrong assumption costs a minute. You see it, and you say so. When you sleep, the agent builds on it for eight hours, carefully and with good tests.</p>
    <p>So answer five questions before you leave. They come from the documentation of Claude Code, and they are useful for every agent:</p>
    <Table head={["Question", "A good answer", "A bad answer"]} rows={[
      ["How does it know that it is done?", "These 12 tests are green", "When everything is good"],
      ["How does it check itself?", "It runs the tests and reads the output", "It is careful"],
      ["What may it touch?", "Its own copy, one branch, no secrets", "Whatever it needs"],
      ["What stops it?", "20 turns, 5 dollars", "I will look in the morning"],
      ["Who approves the result?", "A person, in the pull request", "The tests"]]} />
    <h2>A script for many files</h2>
    <p><code>claude -p</code> runs once, without a dialogue. With it, an agent becomes a building block for a script:</p>
    <Code file="migrate.sh">{snippets["migrate.sh"]}</Code>
    <p>Read the limits in it. <code>dontAsk</code> refuses everything that is not on the list. Turns and dollars are capped for each file. A file that fails goes on a list and does not stop the others. And nothing is committed: you look at the changes in the morning.</p>
    <p><b>Try it with three files first.</b> Read all three results, improve the instruction, and then start the rest.</p>
    <p className="small">The options were checked in the documentation on 24 December 2026, and the script for correct syntax. It was not run with a real model for this lesson.</p>
    <h2>In a team</h2>
    <p>If agents write many changes, the review becomes the bottleneck. What helps, as a judgement and not as a measurement: small changes, a description that says what was tested and how, an automatic check before a person looks, and one person whose name is on it. &quot;The agent did it&quot; is not an answer to the question of who is responsible.</p>
    <Check id="wac.alone" q="Your agent repairs small bugs at night. For two months, every proposal was good. A colleague suggests that it may now merge by itself. What do you answer?" o={[["Perhaps for one harmless kind of change, with automatic tests and an easy way back.", "Extend trust in small steps, first where a mistake is cheap.", true], ["Yes. Two months are proof enough.", "They show that it was good at the bugs of these two months."], ["Never. A machine may not merge.", "Many teams let a program merge small library updates. The question is which changes, and how you get back."]]} />
  </> },

  { id: "wa-snquiz", nav: "Quiz", title: "Quiz: senior level", body: <>
    <p className="lead">Here the tempting answer often sounds modern. Look for the one that you could defend in front of a team.</p>
    <Quiz prefix="wasnq." questions={quiz} names={{ "wa-harness": "The harness", "wa-long": "Long work", "wa-flows": "Workflows", "wa-several": "Several agents", "wa-models": "Several models", "wa-measure": "Does it help?", "wa-cost": "Cost", "wa-alone": "Without you" }} />
  </> },

  { id: "wa-snproject", nav: "Project", title: "One agent against several", keep: "Done when you have a table with numbers, and a decision that you can explain with it.", body: <>
    <p className="lead">This experiment answers a question that most people only have opinions about. It needs an afternoon and a few dollars. The result is a very good story for an interview, whatever comes out.</p>
    <Todo id="wat.sn" items={[
      <><b>Choose one task</b> with a clear result. For example: find all problems with accessibility on five pages of your app.</>,
      <><b>Prepare the truth.</b> Write down which problems are really there, before any agent looks. Plant three yourself.</>,
      <><b>Set a budget</b> that is the same for every variant.</>,
      <><b>Variant A:</b> one agent, one conversation.</>,
      <><b>Variant B:</b> one agent for each page, and one that puts the results together.</>,
      <><b>Variant C:</b> like A, and then a new conversation that checks each finding.</>,
      <><b>Run each variant three times.</b> Note: real problems found, false alarms, dollars, minutes.</>,
      <><b>Write half a page:</b> what you would use, for which kind of task, and what the numbers do not show.</>]} />
    <Code file="result.md">{`| Variant             | Found (of 9) | False alarms | Dollars | Minutes |
|---------------------|--------------|--------------|---------|---------|
| A: one agent        |              |              |         |         |
| B: one per page     |              |              |         |         |
| C: one, then check  |              |              |         |         |`}</Code>
    <p>Before you start, write down which variant you expect to win. It is the best way to notice when you are wrong.</p>
    <h2>Say it out loud</h2>
    <Aloud items={[
      ["When would you use several agents?", "When the pieces are independent, or when the material does not fit into one context. I compare with a single agent that has the same budget. For steps that depend on each other, I use one agent, because every handover loses information."],
      ["How would you build a harness for long tasks?", "The state is in files: a list of tasks with a status, a progress note, a commit after each step. Each conversation takes one task. A task is done when a check passes, not when the agent says so. The loop stops at a limit for turns and money, and also when nothing improves. A person approves the result."],
      ["How do you know that your AI setup makes the team faster?", "From daily work alone, I do not know it for certain. I have a set of finished tasks that I run several times with the old and the new setup. In daily work, I watch the time from idea to finished change, and how much has to be repaired later. I do not count lines."],
      ["The costs are too high. What do you do?", "I look at where they come from. Usually it is long conversations. So first shorter conversations, a stable cache and filtered output, because they cost no quality. Then effort, and then the model, measured per solved task."]]} />
    <h2>Where this comes from</h2>
    <p className="small">All opened on 24 December 2026. For the two studies on arXiv, only the summary was read.</p>
    <ul>
      <li>Anthropic: <a href="https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents">Effective harnesses for long-running agents, 2025</a></li>
      <li>Anthropic: <a href="https://www.anthropic.com/engineering/building-effective-agents">Building effective agents, 2024</a>. If you read only one, read this. The article itself says that its remarks about tools are out of date. The patterns are not</li>
      <li>Anthropic: <a href="https://www.anthropic.com/engineering/multi-agent-research-system">How we built our multi-agent research system, 2025</a></li>
      <li>Anthropic: <a href="https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents">Demystifying evals for AI agents, 2026</a></li>
      <li>Anthropic: <a href="https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence">Optimizing for cost and intelligence</a></li>
      <li><a href="https://arxiv.org/abs/2503.13657">Why do multi-agent LLM systems fail?, 2025</a> and <a href="https://arxiv.org/abs/2506.07962">Correlated errors in large language models, 2025</a></li>
      <li>Claude Code: <a href="https://code.claude.com/docs/en/agents">ways to run agents in parallel</a>, <a href="https://code.claude.com/docs/en/workflows">workflows</a>, <a href="https://code.claude.com/docs/en/agent-teams">agent teams</a>, <a href="https://code.claude.com/docs/en/worktrees">worktrees</a>, <a href="https://code.claude.com/docs/en/goal">goal</a>, <a href="https://code.claude.com/docs/en/headless">running it from a script</a>, <a href="https://code.claude.com/docs/en/costs">costs</a> and <a href="https://code.claude.com/docs/en/advisor">the advisor, which is being switched off</a></li></ul>
  </> },
];
export const senior: Section = { title: "Senior level", about: "Harness, long work, workflows, several agents and models, measuring, cost and running alone.", meta: "10 parts, 3 code exercises, a quiz", parts };
