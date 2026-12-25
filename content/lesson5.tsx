import { Aloud, Code, Quiz, Story as Box, Table, Todo, type Question } from "@/components/blocks";
import { AgainBench, CaseCosts, EdgeBench, LeftBench, LeftTexts, ManualBench, RunBench, ShapeBench, StepCosts } from "@/components/context";
import { Lab } from "@/components/lab";
import { Buckets, Guess, Hunt, Interview, Reveal, Rows, Story } from "@/components/story";
import { log } from "./context/run";
import { snippets } from "./snippets";
import type { Lesson, Part } from "./types";

/* Parts in steps, see docs/writing-lessons.md. The experiments are in context/run.ts, and tests/context.test.ts checks every calculated number in this text. */
const Clock = () => <Story id="p-l5-why" screens={[
  { h: "The problem: one line made it eight times more expensive", need: ["clock", "why"], next: "Why it grows", body: <>
    <p>The invoice assistant needs 20 steps for a case. Prompt caching is switched on. Then somebody adds one useful line at the top of the instructions: the current time. All tests pass. Run the three variants:</p>
    <RunBench k="clock" runs={[["No cache", { steps: 20, cache: false }], ["With a cache", { steps: 20 }], ["With a cache, and the time in line 1", { steps: 20, clock: true }]]} />
    <Reveal k="why" label="Explain the result">
      <p>With a cache, a case costs 31 cents. With the time in line 1, it costs 2.50 dollars, more than without any cache. The provider can reuse only a beginning that is exactly the same. Here the beginning is different in each request, so all of it is stored again at a higher price, and never read.</p>
      <p>No error appears, and the answers are the same. You see it only on the bill, or in the token counts of each response.</p></Reveal>
  </> },
  { h: "Why the cost grows faster than the work", need: ["steps", "double"], next: "What is in a request", body: <>
    <p>A model keeps nothing between two calls (<a href="#l1-memory">Memory</a>). So each step of the loop sends everything again: tools, rules, and all earlier results. Move the number of steps:</p>
    <StepCosts k="steps" />
    <p>Without a cache, 20 steps cost 2 dollars. What do 40 steps cost?</p>
    <Guess k="double" right={1} inOrder o={[
      ["4 dollars, twice as much", <p key="1">That would be true if each step cost the same. Step 40 sends 84,000 tokens, step 1 only 6,000.</p>],
      ["7.20 dollars, 3.6 times as much", <p key="2">Yes. There are twice as many steps, and the later ones are larger. With a cache it grows more slowly, from 31 to 76 cents, because the old part is read at a twentieth of the price.</p>],
      ["20 dollars, ten times as much", <p key="3">It grows faster than the number of steps, but not this fast.</p>]]} />
  </> },
  { h: "What is in a request", need: ["where"], next: "What you will build", body: <>
    <p>All of this together is the <b>context</b>: everything the model reads for one answer. Its maximum size is the <b>context window</b>. For each piece, there is a decision: must it be here, in this form, at this place?</p>
    <Table head={["Piece", "Typical trouble"]} rows={[
      ["Tools", "40 definitions, of which this case needs 4"],
      ["Rules", "Something in them changes with each request"],
      ["Documents", "Everything, because nobody decided"],
      ["History", "Old results that nobody needs any more"],
      ["Tool results", "60 fields where 7 are enough"]]} />
    <p>The assistant becomes slow and expensive after step 30. Which piece do you look at first?</p>
    <Guess k="where" right={2} o={[
      ["The rules, they are sent at every step", <p key="1">They are, but their size doesn&apos;t change. They can&apos;t explain why step 30 is worse than step 3.</p>],
      ["The tools, because there may be too many", <p key="2">Worth a look, but the same in all steps. Something that grows must be the reason.</p>],
      ["The tool results in the history", <p key="3">Yes. They are added at each step, and they stay. Usually they are the largest part of a long run.</p>]]} />
  </> },
  { h: "What you will build", next: "Interview", body: <>
    <p>By the end, you can say what one solved case costs, and which decisions made it so.</p>
    <Table head={["Part", "Question"]} rows={[["The cache", "What keeps it working, and what breaks it?"], ["Does it pay?", "When is a cache more expensive than none?"], ["A budget", "What has to be in the request?"], ["Tool results", "How small can they be?"], ["Long runs", "Clear, summarise or start again?"], ["Price per case", "Batch, small models and limits"], ["On the job", "Find the reason for a higher bill"]]} />
  </> },
  { h: "Interview", body: <Interview ask="Why does an agent cost so much more than a chat?" answer={<>&quot;A model has no memory, so each step sends the whole history again. An agent has many steps, and each adds a tool result. The cost of the input therefore grows faster than the number of steps. I use prompt caching for the part that stays the same, keep tool results small, and set a limit for steps and dollars per case.&quot;</>}
    more={[
      ["How do you notice a broken cache?", "In the token counts of each response. In a healthy loop, the tokens read from the cache grow with each step, and the written ones are only what is new. I watch the share of read tokens, and a test sends the same beginning twice."],
      ["Isn't the output more expensive?", "Per token yes, five times on most models. But an agent often reads a hundred times more than it writes. I look at the log before I decide where to save."],
      ["Client: can you give us a fixed price per document?", "After a sample. I run 50 of your documents, and give you the average, the most expensive ones and a limit. A long document or a retry can cost ten times the average."]]}
    keep="Each step sends everything again. What stays the same comes first, what changes comes last." /> },
]} />;

const Cache = () => <Story id="p-l5-cache" screens={[
  { h: "The problem: what does the cache still know?", need: ["again", "why"], next: "Where things belong", body: <>
    <p>A conversation with 36,100 tokens was sent one minute ago. Now it&apos;s sent again with one small change. How much can be read from the cache?</p>
    <AgainBench k="again" />
    <Reveal k="why" label="Explain the result">
      <p><b>Prompt caching</b> stores the beginning of a request, called the <b>prefix</b>. It counts from the start to the first difference. The order is always tools, then rules (the system prompt), then messages.</p>
      <p>So a new question at the end costs almost nothing. One changed word in the first message loses the conversation, but keeps tools and rules. Another order of the tools loses everything, although the model has the same tools.</p></Reveal>
  </> },
  { h: "Where things belong", need: ["place"], next: "Find the mistakes", body: <>
    <p>Sort by one question: how often does it change?</p>
    <Buckets k="place" groups={["At the beginning", "At the end", "Leave it out"]} items={[
      { t: "The rules for differences below 5 pounds", a: 0, why: "The same for all cases." },
      { t: "Today's date", a: 1, why: "The model needs it for due dates. In the last message, it breaks nothing." },
      { t: "The name of the person who asks", a: 1, why: "At the beginning, each user would get a separate cache. At the end, all of them share the rules." },
      { t: "The id of the request, for your log", a: 2, why: "The model can't do anything with it. Write it into your log." },
      { t: "The definitions of the tools, sorted by name", a: 0, why: "They always come first. A fixed order keeps them the same." }]} />
  </> },
  { h: "Find the mistakes", need: ["hunt"], next: "Where to set the mark", body: <>
    <p>This code builds a request. Three lines break the cache:</p>
    <Hunt k="hunt" name="request.ts" rows={[["const tools = await db.tools.findMany();"], ["const rules = await readFile(\"rules.md\", \"utf8\");"], ["const system = `Session ${crypto.randomUUID()}\\n${rules}`;"], ["const old = history.slice(-20);"], ["const last = { role: \"user\", content: question };"], ["return { tools, system, messages: [...old, last] };"]]}
      bad={{ "0.0": "A database without \"order by\" may return the rows in another order at any time. Sort them by name.", "2.0": "A new id in each request, in front of all the rules. Nothing after the tools can be read again.", "3.0": "From message 21 on, the first message drops out at each step. So the conversation begins differently each time. Remove a large part rarely, and not a little each time." }}
      fine="This line is fine. It gives the same text for the same input, or it stands at the end." />
  </> },
  { h: "Where to set the mark", need: ["mark"], next: "Write it", body: <>
    <p>With Claude, you say up to where the request is stored. This is a <b>breakpoint</b>, and there can be four. Below 512 tokens, nothing is stored on the current models. A response tells you what happened:</p>
    <Table head={["Field in the response", "Meaning", "Price per million, Opus 5.6"]} rows={[["cache_read_input_tokens", "Read from the cache", "$0.20"], ["cache_creation_input_tokens", "Stored now", "$5"], ["input_tokens", "The rest, without a cache", "$4"]]} />
    <p>1,000 people ask one different question each about the same manual. The only mark is at the very end, after the question. What happens?</p>
    <Guess k="mark" right={0} o={[
      ["Each request stores the manual, and nobody reads it", <p key="1">Yes. What is stored ends with the question, and no other request has the same question. Set the mark after the manual. In a conversation, a mark at the end is right, because the next request continues from there.</p>],
      ["The manual is read, only the questions are stored", <p key="2">This would need a stored piece that ends after the manual. Stored pieces end where a mark was.</p>],
      ["The provider returns an error for each request", <p key="3">There&apos;s never an error. That makes this mistake so expensive.</p>]]} />
  </> },
  { h: "Write it", next: "Interview", body: <Lab id="l5-build"><p>The function that you&apos;ll use in every assistant. The last test is the important one: the second request has to begin with the first one.</p></Lab> },
  { h: "Interview", body: <Interview ask="After a release, the share of cached tokens fell from 90% to zero. What do you do?" answer={<>&quot;Something at the beginning of the request changes now. I log two requests of the same conversation and compare them from the start. The first difference is the reason. Typical ones are a time or an id in the system prompt, tools in a changing order, or a history that is cut at the front. Then I add a test, so that it can&apos;t happen silently again.&quot;</>}
    more={[
      ["You compared them, and they are the same. What now?", "Then I look at the time between the requests, because the cache may have expired. Then at the model and its settings, for example the effort, which can also make the cache useless. And whether both requests run in the same workspace."],
      ["Can another company read our cached text?", "With Claude, caches are never shared between organisations, and on Anthropic's own API they're also separate for each workspace. A hit saves work for the same text. It doesn't show anyone a text that they didn't send themselves."],
      ["The rules have to change in the middle of a conversation. How?", "I add the new rule at the end, as a message. Current Claude models accept a system message there. If I changed the system prompt, the whole conversation would be paid again."],
      ["Does caching make the answers worse?", "No. The model works with the same text. Only the preparation of the beginning isn't repeated."]]}
    keep="The cache compares from the first character, and stops at the first difference."><p className="small">Source: <a href="https://platform.claude.com/docs/en/build-with-claude/prompt-caching">Claude, prompt caching</a>, read on 25 December 2026.</p></Interview> },
]} />;

const Pay = () => <Story id="p-l5-pay" screens={[
  { h: "The problem: caching made it more expensive", need: ["manual", "why"], next: "When it pays", body: <>
    <p>A support tool puts a manual with 60,000 tokens into each request. In the test, somebody asked every two minutes, and caching saved 83%. In production, a question comes every eight minutes. Run all four:</p>
    <ManualBench k="manual" />
    <Reveal k="why" label="Explain the result">
      <p>Storing costs more than sending: 5 dollars in place of 4. The stored text lives for five minutes after its last use. With eight minutes between two questions, every request stores the manual again, and nobody ever reads it. Ten questions cost 3 dollars in place of 2.40.</p>
      <p>Claude can also store for one hour. That costs 8 dollars per million, and here it&apos;s the right choice: 59 cents.</p></Reveal>
  </> },
  { h: "When does it pay?", need: ["second"], next: "Claude and Gemini", body: <>
    <p>Take the normal input price as 1. On Claude Opus 5.6, storing for five minutes costs 1.25, for one hour 2, and reading 0.05. How often must the same beginning be used within an hour, so that the one-hour cache is cheaper than none?</p>
    <Guess k="second" right={1} inOrder o={[
      ["2 times", <p key="1">Nearly. Storing and one read cost 2.05, and two normal requests cost 2.</p>],
      ["3 times", <p key="2">Yes. 2 + 0.05 + 0.05 = 2.10, against 3. The five-minute cache pays from the second use: 1.30 against 2.</p>],
      ["10 times", <p key="3">With such a low price for reading, it&apos;s much earlier.</p>]]} />
    <Table head={["Time between two requests", "Choice"]} rows={[["Under 5 minutes", "Five minutes. Each use starts the time again, at no cost"], ["5 to 60 minutes", "One hour"], ["Longer, or every text is different", "No cache. You would only pay more"]]} />
    <p>The time counts from the start of a request. If an answer takes four minutes, one minute is left.</p>
  </> },
  { h: "Claude and Gemini charge differently", need: ["compare"], next: "Speed and limits", body: <>
    <Table head={["Per million tokens", "Input", "Write", "Read", "Also"]} rows={[
      ["Claude Opus 5.6", "$4", "$5, or $8 for an hour", "$0.20", "You set the marks"],
      ["Claude Sonnet 5.6", "$2", "$2.50, or $4 for an hour", "$0.10", "You set the marks"],
      ["Gemini 4 Carbon", "$4", "No price listed", "$0.20", "Google Cloud price list, global"],
      ["Gemini 4 Neon", "$3", "$3.75 from 12 January 2027", "$0.15", "Google Cloud price list, global"],
      ["Gemini 3.1 Pro, up to 200,000 tokens", "$2", "No price listed", "$0.20", "Storage: $4.50 per million tokens and hour"]]} />
    <p>A client keeps 1 million tokens stored with Gemini 3.1 Pro, day and night, for a few questions per day. What do you say?</p>
    <Guess k="compare" right={2} o={[
      ["Fine, reading from a cache costs only a tenth of the price", <p key="1">Reading, yes. But storing goes on when nobody asks.</p>],
      ["Too much text for a request, it needs a cheaper model", <p key="2">The size may be fine. The price here depends on time, and not on the questions.</p>],
      ["Storage alone costs 108 dollars per day", <p key="3">Yes, 24 × 4.50. A few normal requests would cost a few dollars each. Delete a stored text when nobody needs it, or set a short life.</p>]]} />
    <p className="small">Prices from 25 December 2026. I couldn&apos;t open Google&apos;s own pages for developers, so look there for the minimum size and for what is cached automatically.</p>
  </> },
  { h: "Speed and limits", need: ["speed"], next: "Write it", body: <>
    <p>Money is one reason for a cache. The model also doesn&apos;t have to work through the stored part again, so the first word comes earlier. And on Anthropic&apos;s API, tokens read from the cache don&apos;t count towards the limit of input tokens per minute.</p>
    <p>Which of these requests gains most?</p>
    <Guess k="speed" right={1} o={[
      ["500 tokens of input, and an answer of 5,000 tokens", <p key="1">Nearly all the time and money go into writing the answer. A cache doesn&apos;t help there.</p>],
      ["80,000 tokens of input, and an answer of one line", <p key="2">Yes. Reading is nearly all of the work, and nearly all of it can be saved.</p>],
      ["80,000 tokens that are different for each customer and sent once", <p key="3">It&apos;s never read again. The cache would cost 25% more.</p>]]} />
  </> },
  { h: "Write it", next: "Interview", body: <Lab id="l5-run"><p>Use it to compare two designs before you build one of them. The numbers in this part were calculated in the same way.</p></Lab> },
  { h: "Interview", body: <Interview ask="When would you not use prompt caching?" answer={<>&quot;When the beginning isn&apos;t used again soon. Storing costs a quarter more than normal input, so without a second use I only pay more. That happens when requests are far apart, when each request has different text at the beginning, or when the prompt is very short. I measure the time between requests first. Between five minutes and an hour, I take the longer life.&quot;</>}
    more={[
      ["Requests come in waves, 50 at the same time. Does the cache help?", "Not for the first wave, if they really start together. A stored text can be read only after the first request has begun to answer. I send one request first, wait for its first words, and then send the other 49."],
      ["Would you keep a cache alive with empty requests?", "Perhaps for a short pause, because reading is so cheap. But it's one more thing that runs and can fail. First I check whether the one-hour cache is good enough."],
      ["Client: which provider is cheaper?", "For this list of prices, similar models cost about the same. The difference comes from the use: how often the same text returns, how long it's stored, and how many tokens each model needs for your documents. I'd run your 50 cases on both."]]}
    keep="A cache pays only if somebody reads it before it expires."><p className="small">Sources: <a href="https://platform.claude.com/docs/en/about-claude/pricing">Claude prices</a>, <a href="https://cloud.google.com/vertex-ai/generative-ai/pricing">Google Cloud prices</a>, both read on 25 December 2026.</p></Interview> },
]} />;

const Budget = () => <Story id="p-l5-budget" screens={[
  { h: "The problem: 40,000 tokens, and most of them don't matter", need: ["share"], next: "It costs quality too", body: <>
    <p>The assistant answers &quot;the contract has no discount&quot;. The contract was in the request, with the discount in clause 5. This is what one request contained, as a typical and invented example:</p>
    <Rows name="one request, step 18" head={["piece", "tokens"]} rows={[["42 tool definitions", "14,000"], ["rules", "3,000"], ["contract, complete", "5,000"], ["17 old tool results", "17,500"], ["question", "500"]]} />
    <p>The case uses four of the tools, and needs clause 5 and the last three results. What do you do first?</p>
    <Guess k="share" right={0} o={[
      ["Offer fewer tools and remove old results", <p key="1">Yes. They are nearly 80% of this request, and hardly any of it is needed. Then check whether the answer gets better, with the same test cases as before.</p>],
      ["Take a model with a larger context window", <p key="2">It all fitted. A larger window doesn&apos;t make the important sentence easier to find.</p>],
      ["Write \"read the contract carefully\" into the rules", <p key="3">This sometimes helps a little. The model still has to find one sentence among 40,000 tokens.</p>]]} />
  </> },
  { h: "Long context also costs quality", need: ["study"], next: "Three places", body: <>
    <p>A study from 2025 tested 13 models that accept at least 128,000 tokens. The questions didn&apos;t repeat the words of the text, so the models had to understand and not only match words. At 32,000 tokens, 11 of the 13 fell below half of their own result with short texts.</p>
    <p>Models have changed since then. What do you conclude for your project?</p>
    <Guess k="study" right={1} o={[
      ["Never send more than 32,000 tokens", <p key="1">The study tested certain models with one kind of question. It isn&apos;t a limit for yours.</p>],
      ["Test the same cases with short and with long context", <p key="2">Yes. Add typical old results to 20 of your test cases, and see how many answers change. This tells you how much your model and your task suffer.</p>],
      ["Newer models have solved it, so it can be ignored", <p key="3">Perhaps it&apos;s much better. Without a test, you hope. Providers themselves still write that quality falls when a conversation grows.</p>]]} />
  </> },
  { h: "Three places for information", need: ["place"], next: "What to do with 42 tools", body: <>
    <p>A <b>context budget</b> is a decision for each piece: it&apos;s always there, it can be fetched with a tool, or it stays out.</p>
    <Buckets k="place" groups={["Always there", "Can be fetched", "Stays out"]} items={[
      { t: "Amounts and dates of the invoice of this case", a: 0, why: "Each case needs them. Fetching them would only cost a step." },
      { t: "The contract of the supplier, 5,000 tokens", a: 1, why: "Only some cases need it. If yours nearly always do, put it in from the start: one step less." },
      { t: "The bank details of the supplier", a: 2, why: "Nobody needs them to explain a difference. What isn't there can't leak." },
      { t: "All earlier cases of this customer", a: 1, why: "Sometimes the answer is there. Give it a search, or a list with one line per case." },
      { t: "The rule that amounts above 1,000 pounds go to a person", a: 0, why: "It has to be there for each case. Your code should check it as well." }]} />
    <p>Fetching has a price too: one more step, one more second, and the model has to notice that something is missing.</p>
  </> },
  { h: "What to do with 42 tools", need: ["tools"], next: "Write it", body: <>
    <p>Tool definitions stand at the very beginning. If you change them during a conversation, the whole cache is lost. So how do you offer fewer?</p>
    <Guess k="tools" right={2} o={[
      ["At each step, offer only the tools that fit this step", <p key="1">Fewer tokens in each request, but each change of the list throws the cache away. In the first part, that was the difference between 31 cents and 2.50 dollars.</p>],
      ["Offer all 42, because reading from the cache is cheap", <p key="2">Cheap, yes. But similar tools get mixed up. If two of them are called get_payments and list_payments, the wrong one is sometimes chosen.</p>],
      ["Choose the set once per kind of case, and keep it", <p key="3">Yes. A case about a difference gets its four tools from the first to the last step. All cases of this kind share a cache.</p>]]} />
    <p>For hundreds of tools, Claude offers a <b>tool search</b>: the model sees only a search at first, and the definitions that it finds are added later in the conversation.</p>
  </> },
  { h: "Write it", next: "Interview", body: <Lab id="l5-fit"><p>A hard limit for the history. The difficult rule: a provider refuses a request with a tool result whose call is missing, and the other way round.</p></Lab> },
  { h: "Interview", body: <Interview ask="Models accept a million tokens. Why not send everything?" answer={<>&quot;Three reasons. The cost, because every step sends it again. The quality, because the important sentence competes with everything else. And the risk, because what is in the context can end up in the answer. So I decide for each piece whether it&apos;s always there, can be fetched, or stays out. And I test the same cases with more and with less, because it depends on the model.&quot;</>}
    more={[
      ["How do you know what to remove?", "I read ten complete requests from production, which hardly anybody does. Then I mark what the correct answer needed. Usually most of it is old tool results and tools that were never called."],
      ["What if the model doesn't fetch what it needs?", "Then I look at the name and the description of the tool first. If it's needed in most cases, I put it into the request. For important rules I don't rely on fetching: they're always there, and code checks them."],
      ["Where do you put a long document, before or after the question?", "Before it. It stays the same for several questions, so it can be cached. Anthropic also recommends long documents first and the question at the end, for better answers."]]}
    keep="For each piece: always there, fetched when needed, or out."><p className="small">Source: <a href="https://arxiv.org/abs/2502.05167">NoLiMa, 2025</a> (abstract).</p></Interview> },
]} />;

const Results = () => <Story id="p-l5-tools" screens={[
  { h: "The problem: one invoice, 818 tokens", need: ["shape", "why"], next: "Which fields", body: <>
    <p>The tool <code>read_invoice</code> returns what the accounting system returns. To explain a difference, the model needs the contract, the currency, two amounts, two dates and the number. Compare:</p>
    <ShapeBench k="shape" />
    <Reveal k="why" label="Explain the result">
      <p>Seven fields need about 33 tokens. The complete record needs 818 when it&apos;s formatted, 25 times more. One invoice doesn&apos;t matter. A list with 50 of them is 41,000 tokens against 1,650, and it&apos;s sent again at each later step.</p>
      <p>There&apos;s a second problem: the record has several amounts, several dates and two addresses. Each of them can be mistaken for the right one.</p></Reveal>
  </> },
  { h: "Design the result", need: ["fields"], next: "When there is too much", body: <>
    <p>An API for programs returns everything, because code ignores what it doesn&apos;t need. A model reads all of it. So put a small layer in between: a <b>tool result</b> is written for a reader.</p>
    <Buckets k="fields" groups={["Keep", "Change", "Drop"]} items={[
      { t: <code>amountDue: 312.4</code>, a: 0, why: "This is what the case is about." },
      { t: <code>statusCode: 30</code>, a: 1, why: "The model can only guess what 30 means. Write \"approved, not fully paid\"." },
      { t: <code>updatedAt: &quot;2026-12-18T02:00:13Z&quot;</code>, a: 2, why: "The time of a nightly job. It could be taken for the day of the payment." },
      { t: <code>id: &quot;INV-204&quot;</code>, a: 0, why: "Needed for the next call, and for the source in the answer." },
      { t: <code>trackingCategoryId: null</code>, a: 2, why: "Empty fields say nothing. If \"empty\" is important, say it in words." }]} />
  </> },
  { h: "When there is too much", need: ["cut"], next: "Errors are results too", body: <>
    <p>A customer has 312 open invoices, and the tool returns the first 20 so that the result stays small. The assistant says: &quot;The customer has 20 open invoices.&quot; What do you repair?</p>
    <Guess k="cut" right={0} o={[
      ["The result says \"20 of 312, sorted by age\"", <p key="1">Yes, and how to continue: with a filter, or with the next page. For &quot;how many&quot; and &quot;how much in total&quot;, offer a tool that counts in the database. A model shouldn&apos;t add up 312 amounts.</p>],
      ["The tool returns all 312, so that nothing is missing", <p key="2">Now it&apos;s complete and about 10,000 tokens long, even with seven fields each. The model has to count, which it does badly.</p>],
      ["The rules say \"there may be more invoices\"", <p key="3">Then it&apos;s unsure in each case, also when there are only three. The result knows it exactly.</p>]]} />
  </> },
  { h: "Errors are results too", need: ["error"], next: "Interview", body: <>
    <p>Which text helps the model most after a wrong call?</p>
    <Guess k="error" right={1} o={[
      ["Error 400: Bad Request", <p key="1">It knows that something was wrong, but not what. Often it tries the same call again.</p>],
      ["No invoice \"204\". Numbers look like \"INV-204\"", <p key="2">Yes. It says what is wrong and how to do it right, in one line. The next call is usually correct.</p>],
      ["The complete error with all 60 lines of the stack trace", <p key="3">Long, and it stays in the history. It can also show paths and addresses of your system that nobody outside should see.</p>]]} />
    <Table head={["Rule for a tool result", "Reason"]} rows={[
      ["Only fields that lead to a decision", "Fewer tokens, fewer mix-ups"],
      ["Words in place of codes", "The model can't look up your codes"],
      ["Say what was left out", "Otherwise a part is taken for the whole"],
      ["Set a maximum size in code", "One strange record mustn't fill the context"]]} />
  </> },
  { h: "Interview", body: <Interview ask="How do you design a tool for a model?" answer={<>&quot;I start with the decision that the model has to make, and return only what it needs for that, in words and with units. If something is cut, the result says how much is missing and how to get it. Errors say how to do it right. And there&apos;s a maximum size in code. It&apos;s closer to writing a short message for a colleague than to building an API.&quot;</>}
    more={[
      ["Why not give the model a general SQL tool?", "For exploring data with read rights it can be good. For a fixed task, a few narrow tools are easier to test, easier to protect, and the results are small. And I know which queries can happen."],
      ["The API belongs to somebody else, and you can't change it.", "I write my own function around it. It calls the API, checks the answer with a schema, and returns the small form. The complete answer goes into my log for later."],
      ["What if you dropped a field that is needed later?", "I notice it in the test cases. The id is always there, so the model could ask for details with a second tool. I add a field when a case needs it, not because it may be useful one day."]]}
    keep="A tool result is a short message to a reader. Say what matters, and what is missing." /> },
]} />;

const Long = () => <Story id="p-l5-long" screens={[
  { h: "The problem: it forgot the agreement", need: ["left", "why"], next: "Four ways", body: <>
    <p>A case has become long, so the history is replaced by a summary. The next message goes to the customer, by post, and offers to pay in instalments. Both had been excluded in the conversation. See what is left with each way:</p>
    <LeftBench k="left" />
    <Reveal k="why" label="Explain the result">
      <p>The summary reads well, and it has the number, the amount and the rule. What&apos;s missing are the two sentences that forbid something. A <b>summary</b> keeps what happened, and easily loses what must not happen.</p>
      <p>Clearing the old results lost the amount and the discount rule. That&apos;s less dangerous: they are in the accounting system, and a tool can read them again. An agreement from the conversation exists nowhere else.</p></Reveal>
    <LeftTexts />
  </> },
  { h: "Four ways, and what each one loses", need: ["choose"], next: "Clearing has a price", body: <>
    <Table head={["Way", "What you lose", "Good for"]} rows={[
      ["Keep everything", "Nothing. Cost and noise grow", "Most tasks under 50 steps or so"],
      ["Clear old tool results", "Data that can be read again", "Many reads, few decisions"],
      ["Summarise (compaction)", "Details, and nobody knows which", "Long conversations with people"],
      ["Start again with notes", "Everything outside the notes", "Work in clear sections"]]} />
    <p>An assistant works through 200 invoices of one supplier, one after another. What do you choose?</p>
    <Guess k="choose" right={1} o={[
      ["One conversation with a summary after every 20 invoices", <p key="1">The invoices hardly depend on each other. You would pay for a history that isn&apos;t needed, and mistakes from one invoice would travel to the next.</p>],
      ["A new conversation for each invoice", <p key="2">Yes. Each begins small and with the same cached rules. If invoice 137 fails, only this one is repeated. What they have in common, such as the contract, goes into all of them.</p>],
      ["One conversation, because the window is large enough", <p key="3">It may fit. But invoice 200 is then read together with 199 others, and it costs the most.</p>]]} />
  </> },
  { h: "Clearing has a price too", need: ["clear", "whyclear"], next: "Put it into a table", body: <>
    <p>60 steps, again with 2,000 new tokens per step. We compare keeping everything with two ways of clearing. Both leave the last five results:</p>
    <RunBench k="clear" size runs={[["Keep everything", { steps: 60 }], ["Clear a little at each step", { steps: 60, clear: "each" }], ["Clear much, and rarely", { steps: 60, clear: "rarely" }]]} />
    <Reveal k="whyclear" label="Explain the result">
      <p>Clearing at each step gives the smallest requests, and the highest bill: 3.23 dollars against 1.38 for keeping everything. Each time, the text changes near its beginning, and the cache is lost from there on.</p>
      <p>Clearing only when 50,000 tokens have collected costs 1.08 dollars, and no request has more than 57,050 tokens. So clear in large pieces. Claude&apos;s own function has a setting for this: how much must be removed at least.</p></Reveal>
  </> },
  { h: "Put it into a table", need: ["state"], next: "Interview", body: <>
    <p>The best way isn&apos;t a better summary. Important things leave the conversation at the moment they are decided, and go into your database: the agreement, the state of the case, what was already sent.</p>
    <Rows name="case_notes" head={["case", "kind", "text", "from"]} rows={[["INV-204", "forbidden", "no instalments", "message 5"], ["INV-204", "contact", "only by email", "message 5"], ["INV-204", "done", "bank asked, 3 December", "message 6"]]} />
    <p>Each request gets the notes of its case. How do they get into the table?</p>
    <Guess k="state" right={2} o={[
      ["A model reads the whole conversation at the end of the day", <p key="1">Too late for the letter this afternoon, and again a summary that can miss something.</p>],
      ["The user has to type them into a form", <p key="2">Reliable, if they do it. Most will not, because they have already said it.</p>],
      ["The model gets a tool for notes, and the user sees each one", <p key="3">Yes. It&apos;s written at once, and a person can correct it. Your code can also check it: a letter with the word &quot;instalments&quot; is stopped for this case.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="How do you handle a conversation that doesn't fit any more?" answer={<>&quot;First I ask whether it has to be one conversation, because separate tasks get separate ones. Then I remove old tool results, since they can be read again. Only after that I summarise. Decisions and prohibitions never live only in the history: they&apos;re stored as data and added to each request. And I test it with cases where an early message matters late.&quot;</>}
    more={[
      ["How do you test a summary?", "I take 20 long conversations and write down the facts that a later step needs. Then I count how many are still in the summary, prohibitions separately. It's the same idea as measuring a search."],
      ["Do the providers do this for you?", "Partly. Claude can clear old tool results, by default above 100,000 tokens and keeping the last three. It can also write the summary, which is called compaction. Both are still marked as beta. They don't know which sentence is important for my business."],
      ["When does the assistant need a memory across conversations?", "When a user would have to repeat something, such as preferences or open cases. I store it as rows with a source and a date, show it to the user, and let them delete it. In Europe, that's also a question of data protection."]]}
    keep="What must not be forgotten belongs in your database, and not in a summary."><p className="small">Sources: <a href="https://platform.claude.com/docs/en/build-with-claude/context-editing">Claude, context editing</a>, <a href="https://platform.claude.com/docs/en/build-with-claude/compaction">compaction</a>, read on 25 December 2026.</p></Interview> },
]} />;

const Price = () => <Story id="p-l5-price" screens={[
  { h: "The problem: 2% more text, five times the price", need: ["edge", "why"], next: "What can wait?", body: <>
    <p>A small model reads long reports. After a new paragraph in the instructions, the same work costs five times more. Compare two requests:</p>
    <EdgeBench k="edge" />
    <Reveal k="why" label="Explain the result">
      <p>Some models have a second price list for long prompts. For Claude Haiku 5.5 it begins above 100,000 tokens, and then the whole request costs more, also the first 100,000. Tokens from the cache count for the size as well. Gemini 3.1 Pro does the same above 200,000 tokens.</p>
      <p>Claude Opus 5.6 and Sonnet 5.6 have one price for all sizes. Such rules change, so read the price page of your model before you calculate.</p></Reveal>
  </> },
  { h: "What can wait?", need: ["wait"], next: "Cost per solved case", body: <>
    <p>With a <b>batch</b>, you hand in many requests together and get the answers later. Claude and Gemini take about half the price for this. With Claude, most batches are ready within an hour, and after 24 hours what isn&apos;t finished expires. Which work fits?</p>
    <Buckets k="wait" groups={["Batch", "At once"]} items={[
      { t: "Read last night's 3,000 invoices before 8 in the morning", a: 0, why: "Many single requests, and hours of time. The classic case." },
      { t: "Answer a customer in the chat", a: 1, why: "Nobody waits an hour in a chat." },
      { t: "Run the 500 test cases before a release", a: 0, why: "Half the price, so you can test more often. Plan the time for it." },
      { t: "An agent with 20 steps for one case", a: 1, why: "Each step needs the answer before it. You would wait 20 times for a batch." }]} />
    <p>Results come back in any order. Give each request your own id, and collect the expired ones for a second round.</p>
  </> },
  { h: "Cost per solved case", need: ["case", "cheap"], next: "Set limits", body: <>
    <p>The small model costs a fifteenth of the large one, and is right in 80% of the cases in place of 95%. A person repairs the wrong ones. Move the minutes that this takes:</p>
    <CaseCosts k="case" />
    <Guess k="cheap" right={0} o={[
      ["With one minute per repair, the large model is already cheaper", <p key="1">Yes. The people cost more than the tokens. The small model wins only if a mistake costs nearly nothing, or if code finds it and passes the case to the large model.</p>],
      ["The small model is always cheaper, by a factor of 15", <p key="2">For the calls, yes. A client pays for the whole process.</p>],
      ["The large model is always cheaper, because it's better", <p key="3">Look at zero minutes. For work where mistakes hardly matter, such as sorting for a search, the small one is right.</p>]]} />
    <p>So the number to report is the <b>cost per solved case</b>: calls, retries and the time of people, divided by the cases that are really solved.</p>
  </> },
  { h: "Set limits before the first user", need: ["limit"], next: "Interview", body: <>
    <Table head={["Limit", "Stops", "Example"]} rows={[
      ["Tokens per answer", "An answer that never ends", "8,000"],
      ["Steps per case", "A loop that repeats itself", "30"],
      ["Dollars per case", "One very large document", "$2, then a person"],
      ["Dollars per user and day", "Abuse, or a script", "$10"],
      ["Dollars per month, at the provider", "Everything that you forgot", "$1,500"]]} />
    <p>A case reaches its limit of 2 dollars. What should happen?</p>
    <Guess k="limit" right={1} o={[
      ["The loop stops, and the user sees an error message", <p key="1">Safe, but all the work is lost, and somebody has to begin again.</p>],
      ["It stops, saves what is known, and gives the case to a person", <p key="2">Yes. &quot;Contract and payments read, no reason found&quot; is already useful. And you get a list of expensive cases, which are the best ones to learn from.</p>],
      ["It goes on with a cheaper model until it's finished", <p key="3">A case that the strong model didn&apos;t solve in 30 steps is rarely one for the small model.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="The AI costs are too high. How do you bring them down?" answer={<>&quot;I look at the log before I change anything: which feature, which kind of tokens, which cases. Then I begin with what costs no quality: repair the cache, shorten tool results, use a batch for work that can wait. After that come things that can cost quality, such as less thinking or a smaller model, each measured on the same test cases. I compare the cost per solved case, not per call.&quot;</>}
    more={[
      ["Why not begin with the smaller model?", "It's one line to change, but it can make the results worse, and people then pay for it with their time. In our example, a repaired cache saved 88% without touching the quality."],
      ["Would you send easy cases to a small model and difficult ones to a large one?", "Only if I can recognise the easy ones reliably, best with a check in code after the small model. The second model is one more thing to test. And each model has its own cache."],
      ["Client: can you guarantee that it won't cost more than 1,500 per month?", "Yes, with a hard limit at the provider and one per case. But we have to agree what happens then: the work waits, or people do it. I'd set a warning at 70%."]]}
    keep="Count what a solved case costs, with the time of the people."><p className="small">Sources: <a href="https://platform.claude.com/docs/en/build-with-claude/batch-processing">Claude, batch processing</a> and the price pages of the part &quot;Does it pay?&quot;, read on 25 December 2026. The numbers for the two models are invented.</p></Interview> },
]} />;

const Job = () => <Story id="p-l5-job" screens={[
  { h: "The problem: the bill is eight times higher", need: ["log"], next: "Find the reason", body: <>
    <p>The number of cases is the same, the model is the same, and nobody complains. On Friday, the client asks about the costs. Find the cells that show when it began and what changed:</p>
    <Hunt k="log" name="input tokens per day" head={["day", "cases", "written", "read", "cost"]} rows={log}
      bad={{ "2.3": "On Wednesday, only half as many tokens are read from the cache. So it began in the middle of this day.", "3.3": "From Thursday on, nothing is read. The cache isn't used at all, although it's switched on: everything is written, again and again." }}
      fine="This is a result, or it is normal. Look for the number that explains it: what should be large on a good day?" />
  </> },
  { h: "Find the reason", need: ["reason"], next: "What to write into the log", body: <>
    <p>On Wednesday at noon there was a release. You compare two requests of the same conversation, before and after it:</p>
    <Rows name="beginning of the system prompt" head={["", "step 1", "step 2"]} rows={[["Tuesday", "You explain differences…", "You explain differences…"], ["Thursday", "Now: 14:03:20. You explain…", "Now: 14:03:41. You explain…"]]} />
    <p>The line was added because the assistant had calculated a due date wrongly. What do you do?</p>
    <Guess k="reason" right={2} o={[
      ["Take the release back completely", <p key="1">Good for the first hour, because it stops the cost. But then the due dates are wrong again.</p>],
      ["Write only the hour, so that it changes less often", <p key="2">Better, and still wrong: each hour, all running conversations are paid again. And the exact minute is lost.</p>],
      ["Move the time into the last message", <p key="3">Yes. The due dates stay right, and the beginning stays the same. For a due date, the day is enough. Or your code calculates it, which is safer.</p>]]} />
  </> },
  { h: "What to write into the log", need: ["code"], next: "What will it cost?", body: <>
    <p>One line per call is enough: time, feature, case, model, the four token counts, the seconds, and the reason why it stopped. Without the case, you can never say what a solved case costs. And one test for the cache:</p>
    <Code file="cache-check.ts">{snippets["cache-check.ts"]}</Code>
    <p>It needs a key and costs a few cents. When do you run it?</p>
    <Guess k="code" right={0} o={[
      ["Before each release, and an alarm watches production", <p key="1">Yes. The alarm: the share of read tokens over one hour falls below half of its normal value. For each change of code, there&apos;s also a free test: two built requests of a conversation must have the same beginning. You wrote it in the part &quot;The cache&quot;.</p>],
      ["Once, when caching is switched on", <p key="2">Then it worked. It breaks later, when somebody changes a line that seems harmless.</p>],
      ["Never, because the bill at the end of the month shows it", <p key="3">In our example, that would be about 8,800 dollars too late, with 20 working days.</p>]]} />
  </> },
  { h: "What will it cost per month?", need: ["month"], next: "Interview", body: <>
    <p>A client has 3,000 cases per month. You measured: 20 steps per case, 31 cents of input with the cache, and 6,000 tokens of output at 20 dollars per million. What do you say?</p>
    <Guess k="month" right={1} inOrder o={[
      ["130 dollars, roughly", <p key="1">Check the unit: a case costs 43 cents, and there are 3,000 of them.</p>],
      ["1,300 dollars, roughly", <p key="2">Yes: 0.31 + 0.12 = 0.43 per case. Without a cache, it would be about 6,400. A person who needs ten minutes per case, at 40 dollars per hour, costs 20,000.</p>],
      ["13,000 dollars, roughly", <p key="3">One zero too many. Such a mistake can end a project before it starts.</p>]]} />
    <Table head={["In the offer", "Why"]} rows={[
      ["The average, and the most expensive 5%", "A few cases cost most of the money"],
      ["What you assumed: cases, steps, documents", "If the number doubles, nobody is surprised"],
      ["The date of the prices", "They change during the project"],
      ["The hard limit, and what happens there", "This is the number that a client remembers"]]} />
  </> },
  { h: "Interview", body: <Interview ask="Tell me how you would estimate and control the cost of an AI feature." answer={<>&quot;I run 50 real cases and log the tokens of each call. From this I get the average, the expensive cases, and the share of the cache. I calculate the month and add the time of the people who check. Before it goes live, there are limits per case and per month, an alarm for the share of cached tokens, and one line per call with the case in it. Then I can explain each bill.&quot;</>}
    more={[
      ["You have no real cases yet. What do you say?", "A range with my assumptions: pages per document, steps, output. I give the low and the high end, and offer a small test with 20 documents, because that replaces guesses."],
      ["Which number would you put on a dashboard?", "The cost per solved case, per feature and week. Next to it, the share of cached tokens and the share of cases that reached a limit. These two explain most jumps."],
      ["The client wants to pay with their own key. Good idea?", "Often yes. They see the cost directly, their contract with the provider applies, and my margin isn't hidden in tokens. I need a limit on the key, and read access to the usage."]]}
    keep="Log the four token counts with every call, and the case that they belong to." /> },
]} />;

const quiz: Question[] = [
  { id: "l5q.1", part: "l5-why", q: "An agent now takes 30 steps in place of 15, without a cache. By how much does the input cost rise?", o: [
    ["By more than double, because later steps are larger.", "Each step sends all earlier results again.", true],
    ["By exactly double, there are twice as many calls.", "Only if each call had the same size."],
    ["By a little, because the rules are the same.", "The rules stay the same, but the history grows at each step."]] },
  { id: "l5q.2", part: "l5-cache", q: "You add the name of the user at the top of the system prompt. 2,000 users have one conversation per day. What happens?", o: [
    ["Users no longer share the cached rules.", "Each user stores their own copy. Put the name into the message.", true],
    ["Nothing, because the name stays the same during a conversation.", "Within one conversation, the cache works. But the first request of each user now stores all the rules."],
    ["Users could read the text of other users from the cache.", "A hit needs exactly the same text. It shows nobody anything new."]] },
  { id: "l5q.3", part: "l5-cache", q: "The tools of your agent come from a plugin system. The share of cached tokens jumps between 0 and 95%, without a pattern. What do you suspect?", o: [
    ["The order of the tools changes.", "They're at the very beginning. Sort them by name.", true],
    ["The provider's cache isn't reliable.", "Possible for single requests. For such jumps, compare your own requests first."],
    ["Some conversations are too short for the cache.", "Tools and rules alone are usually long enough, and the same for all."]] },
  { id: "l5q.4", part: "l5-pay", q: "A report is written every 20 minutes, always with the same 50,000 tokens of instructions. Which cache do you take?", o: [
    ["The one that lives for an hour.", "It's written once and read many times, and each use starts the hour again.", true],
    ["The one that lives for five minutes.", "It's always empty after 20 minutes, so you pay 25% more than without."],
    ["None, because 20 minutes are too long.", "Too long for five minutes, but not for an hour."]] },
  { id: "l5q.5", part: "l5-budget", q: "In long conversations, the assistant uses an old address of the customer. The new one is in the context too. What do you do?", o: [
    ["Remove old results, so that only the current address is there.", "Two answers in the context are a question of luck.", true],
    ["Write into the rules that the newest address counts.", "It helps if the model can see which one is the newest. Often it can't."],
    ["Take a model with a larger context window.", "Both addresses would still be in it."]] },
  { id: "l5q.6", part: "l5-tools", q: "A search tool returns 10 of 840 results. The assistant writes: \"There are 10 matching orders.\" What do you change?", o: [
    ["The result says \"10 of 840\" and how to narrow the search.", "The model can only know what is written there.", true],
    ["The tool returns all 840 results.", "Expensive at every later step, and the model has to count."],
    ["The rules forbid the assistant to mention numbers.", "Then it can't say correct numbers either."]] },
  { id: "l5q.7", part: "l5-long", q: "After a summary, the assistant orders from a supplier that the user had excluded in message 3. What's the best repair?", o: [
    ["Store such decisions as data, and add them to each request.", "And let the code of the order tool check it.", true],
    ["Make the summary twice as long.", "Perhaps the sentence is in it next time. Perhaps not."],
    ["Summarise later, when the window is nearly full.", "Then it happens later, and with even more lost."]] },
  { id: "l5q.8", part: "l5-long", q: "To save money, a colleague removes the oldest tool result at every step. The requests get smaller, and the bill rises. Why?", o: [
    ["The beginning changes each time, and the cache is lost.", "Remove much at once, and rarely.", true],
    ["The model needs more steps, because it forgets results.", "Possible, and worth a check. But the bill would also rise with the same number of steps."],
    ["Removing results is charged by the provider.", "There's no price for it. What costs is writing the changed text again."]] },
  { id: "l5q.9", part: "l5-price", q: "A small model costs $0.01 per case and is right in 85%. A large one costs $0.10 and is right in 97%. A wrong case costs $5 of work. Which one?", o: [
    ["The large one, about 25 cents against 76.", "0.10 + 0.03 × 5 = 0.25, and 0.01 + 0.15 × 5 = 0.76.", true],
    ["The small one, it costs a tenth.", "The calls do. The repairs cost much more than the calls."],
    ["The small one, and a second call checks each answer.", "The same model often misses its own mistakes. Measure it before you count on it."]] },
  { id: "l5q.10", part: "l5-job", q: "The bill doubled in one week. What do you open first?", o: [
    ["The log of token counts per day, feature and kind.", "It shows whether there are more cases, longer requests or a broken cache.", true],
    ["The price page of the provider.", "Prices rarely change overnight, and providers announce it. Check it second."],
    ["The settings, to choose a cheaper model.", "Then the bill falls, and the reason is still there."]] },
];

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
const parts: Part[] = [
  part("l5-why", "The clock", "Why each step costs more than the last", "What a request contains, and how one harmless line can multiply the bill.", <Clock />),
  part("l5-cache", "The cache", "Prompt caching, and what breaks it", "The provider remembers the beginning of a request, as long as it stays exactly the same.", <Cache />),
  part("l5-pay", "Does it pay?", "When a cache costs more than none", "Writing, reading and storing, with Claude and with Gemini.", <Pay />),
  part("l5-budget", "A budget", "What has to be in the request?", "Everything in the context costs money and attention. Decide for each piece.", <Budget />),
  part("l5-tools", "Tool results", "Seven fields in place of sixty", "How to return data to a model, what to leave out, and how to say that something is missing.", <Results />),
  part("l5-long", "Long runs", "Clear, summarise or start again", "Every way to shorten a conversation loses something. Choose what.", <Long />),
  part("l5-price", "Price per case", "Batch, small models and limits", "The cheapest call is often not the cheapest solution.", <Price />),
  part("l5-job", "On the job", "On the job: the bill is eight times higher", "Read a log, find the reason, and tell a client what it will cost.", <Job />),
  { id: "l5-quiz", nav: "Quiz", title: "Lesson 5 quiz", body: <>
    <p className="lead">Ten situations from real projects. Each one leads back to the part that explains it.</p>
    <Quiz prefix="l5q." questions={quiz} names={{ "l5-why": "The clock", "l5-cache": "The cache", "l5-pay": "Does it pay?", "l5-budget": "A budget", "l5-tools": "Tool results", "l5-long": "Long runs", "l5-price": "Price per case", "l5-job": "On the job" }} />
  </> },
  { id: "l5-project", nav: "Project", title: "Your project: a price per case", keep: "Done when you can say what a solved case costs, show how you lowered it, and no case can go over its limit.", body: <>
    <p className="lead">Your assistant works, and nobody knows what it costs. Now it gets one place where requests are built, a log, and a limit.</p>
    <Todo id="l5t" items={[
      <>Write one line per model call into a table: time, case, step, model, the four token counts, seconds, and why it stopped.</>,
      <>Run your 50 cases from lesson 3, and note the average cost, the most expensive case, and how many are right. This is your &quot;before&quot;. Set a spending limit at the provider first.</>,
      <>Build all requests with your <code>buildRequest</code>, and switch caching on. Add the free test: two requests of one conversation have the same beginning.</>,
      <>Write a small form for each tool result, with only the fields that lead to a decision. Say in it when something was cut.</>,
      <>Add limits for steps and dollars per case. When one is reached, save what is known and give the case to a person.</>,
      <>Run the 50 cases again. Put &quot;before, after, still right&quot; into your README, one line for each change.</>]} />
    <Box><p><b>For a client:</b> &quot;I find out why your AI bill is so high&quot; is a contract of a few days with a clear result. You need read access to the usage log and ten complete requests. The client gets a table: what costs how much, what to change, and what it saves.</p><p><b>For an interview:</b> &quot;A case cost 2.62 dollars. I changed the order of the request and nothing else, and it was 43 cents, with the same results on 50 cases.&quot; Use your own numbers.</p></Box>
    <h2>Say it out loud</h2>
    <Aloud items={[
      ["What did you do to lower the cost, and how do you know that the quality is the same?", "I ran the same 50 cases before and after each change. First the cache, then smaller tool results. Each change has a line with the cost and the number of right cases. One change made two cases worse, because I had dropped a field, so I put it back."],
      ["What happens if somebody uploads a document with 900 pages?", "The size is counted before the first call. Above a limit, the case goes to a person or to a batch at night. And the limit per case stops it if my estimate was wrong."],
      ["How do you explain tokens to a client?", "I don't, unless they ask. I speak about cost per case and per month, and compare it with what a case costs today. For the technical people, there's the log."]]} />
    <h2>Where this comes from</h2>
    <ul>
      <li>Claude: <a href="https://platform.claude.com/docs/en/about-claude/pricing">prices</a>, <a href="https://platform.claude.com/docs/en/build-with-claude/prompt-caching">prompt caching</a>, <a href="https://platform.claude.com/docs/en/build-with-claude/context-editing">context editing</a>, <a href="https://platform.claude.com/docs/en/build-with-claude/compaction">compaction</a>, <a href="https://platform.claude.com/docs/en/build-with-claude/batch-processing">batches</a></li>
      <li><a href="https://cloud.google.com/vertex-ai/generative-ai/pricing">Google Cloud, prices of Gemini</a></li>
      <li><a href="https://arxiv.org/abs/2502.05167">NoLiMa: long context beyond matching words, 2025</a></li></ul>
    <p className="small">Read on 25 December 2026, of the study only the abstract. The sizes of requests in this lesson are examples. The costs are calculated from them with the real prices, and no model was called. Your bill will be different, so measure it.</p>
  </> },
];
export const lesson5: Lesson = { n: 5, title: "Context, caching and cost", about: "What goes into a request, how to keep the cache working, and what a solved case costs.", parts };
