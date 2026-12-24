import { Aloud, Check, Code, Quiz, Sort, Story, Table, Todo, type Question } from "@/components/blocks";
import { Lab } from "@/components/lab";
import { FindErrors, Mask, ParseIt } from "@/components/play";
import { snippets } from "./snippets";
import type { Lesson, Part } from "./types";

const quiz: Question[] = [
  { id: "l2q.1", part: "l2-valid", q: "Your extraction returns valid JSON on 100% of documents. What have you proved?", o: [
    ["That your program can read every reply.", "The shape is right. The values can still be wrong, and only a comparison with the true values shows that.", true],
    ["That the values are right.", "A schema checks shape. \"PO-8831\" is a perfectly good text in the wrong field."],
    ["That the model understood the documents.", "It can fill every field with guesses and still be valid."]] },
  { id: "l2q.2", part: "l2-missing", q: "An invoice has no due date. Your schema says dueDate must be a date. What will probably happen?", o: [
    ["You get an invented date.", "You forced an answer, so the model gives one. Allow null.", true],
    ["You get an error, so you notice.", "Sometimes. But the easiest way to satisfy the schema is to write a date."],
    ["The field is left out.", "The schema does not allow that."]] },
  { id: "l2q.3", part: "l2-prompt", q: "The model writes long explanations around the category you asked for. Which fix is strongest?", o: [
    ["Use a schema with a list of the allowed categories.", "Then anything else is impossible, not only discouraged.", true],
    ["Write \"IMPORTANT: only the category!!!\"", "It helps most of the time. \"Most of the time\" still breaks your program some days."],
    ["Remove the first and last sentence with code.", "That works until the shape of the text changes."]] },
  { id: "l2q.4", part: "l2-schema", q: "Why store 12.50 euros as 1250?", o: [
    ["Whole numbers add up exactly. Decimals in JavaScript do not: 0.1 + 0.2 is not 0.3.", "And a check like net + tax = total then works without rounding tricks.", true],
    ["It uses fewer tokens.", "The difference is tiny and not the reason."],
    ["Models cannot write decimals.", "They can. The problem is your arithmetic and the check after it."]] },
  { id: "l2q.5", part: "l2-checks", q: "Which mistake will your code checks NOT catch?", o: [
    ["The customer's order number was put in the invoice number field.", "It is a normal-looking text. You find this with a test set, or when a person looks.", true],
    ["One line amount was read wrong.", "The lines no longer add up to the net amount."],
    ["The invoice was already paid last month.", "You can look it up in the list of paid invoices."]] },
  { id: "l2q.6", part: "l2-decide", q: "The reply is valid JSON, but the stop reason is \"max_tokens\". What do you do?", o: [
    ["Throw the reply away and try again with more room.", "It was cut. A list of 30 lines may have become a list of 12 and still look complete.", true],
    ["Use it, since it is valid.", "Valid is not complete. This mistake is silent, which makes it expensive."],
    ["Close the open brackets with code and use it.", "Then you have hidden the missing part from everyone."]] },
  { id: "l2q.7", part: "l2-measure", q: "You improved your prompt on 40 documents until all 40 were right. What accuracy do you tell the client?", o: [
    ["The accuracy on other documents that you did not look at while improving.", "You fitted the prompt to those 40. Only unseen documents tell you what comes next.", true],
    ["100%, with the 40 results as proof.", "It is true for those 40 and misleading for the next one."],
    ["100% minus a few points, to be careful.", "Taking off a few points is a guess. Measure it instead."]] },
  { id: "l2q.8", part: "l2-measure", q: "System A: 95% right, every mistake flagged for a person. System B: 97% right, mistakes not flagged. Which one for paying invoices?", o: [
    ["A. A flagged mistake costs a minute, a silent one can cost the whole payment.", "Count silent mistakes separately. For money they matter most.", true],
    ["B, because 97 is more than 95.", "The 3% go straight to the bank."],
    ["Either one. The gap is small.", "The gap in accuracy is small. The gap in damage is not."]] },
  { id: "l2q.9", part: "l2-how", q: "Constrained output removes words that do not fit the schema. What can it not do?", o: [
    ["Choose the true value among the values that fit.", "1190 and 1200 are both numbers. The schema has no opinion.", true],
    ["Stop text before the JSON.", "It does exactly that: the reply must start with {."],
    ["Keep a currency on the allowed list.", "It does that too."]] },
  { id: "l2q.10", part: "l2-prompt", q: "A colleague changes the prompt directly on the server. Next week the results are worse. What was missing?", o: [
    ["The prompt should live in Git and go through a test before release.", "A prompt is code: it changes what your product does.", true],
    ["Only senior people should edit prompts.", "Seniors break prompts too. The test catches both."],
    ["The prompt should be longer and more detailed.", "Perhaps, but nobody can say without the old version and a test."]] },
];

const parts: Part[] = [
  { id: "l2-why", nav: "Free text", title: "Free text breaks programs", keep: "People read meaning. Programs read shape. You need a reply with a guaranteed shape.", body: <>
    <p className="lead">Chat is the famous use of AI. The useful one, for most companies, is quieter: messy things go in, clean data comes out. Emails, scans, contracts and forms on one side. Rows in a database on the other.</p>
    <p>Accountants still type invoices by hand. Shipping offices copy container numbers from emails. This work is boring, expensive and easy to check, so it is a good first thing to sell. It also has one technical problem that you must solve before anything else.</p>
    <p>You ask a model for the supplier and the total. It gives you a good answer, as you would give a colleague. Your program is not a colleague. Here are four replies to the same question. Give each one to the program.</p>
    <ParseIt />
    <p>Reply 3 is the dangerous one. The first two crash, so you notice. The third passes and makes <code>NaN</code> somewhere later, perhaps in a report that goes to a client. <b>Prefer a loud failure over a quiet one.</b> You will meet this rule in every lesson.</p>
    <p>In the early days, people solved this with pleading. &quot;Reply ONLY with JSON. Do not add any text.&quot; Then they searched the reply for the first bracket, and tried again when it broke. Today you can do much better. First, though, you must be able to ask clearly.</p>
    <Check id="l2c.why" q={"Which process at a client is the best first project?"} o={[["Copying 400 supplier invoices a month into the accounting system.", "Repeated, dull, and every result can be checked against the paper.", true], ["Writing the yearly strategy for the board.", "It happens once a year, and nobody can say if it is right."], ["Answering legal threats.", "Rare, risky, and one mistake is very expensive."]]} />
  </> },

  { id: "l2-prompt", nav: "Prompts", title: "A good prompt is a good briefing", keep: "Write for a clever new colleague who knows nothing about this client.", body: <>
    <p className="lead">Forget secret phrases. Imagine a very capable person who starts today, has never seen this company and cannot ask you a question. Whatever they would need on paper, the model needs too.</p>
    <p>Here is a prompt that looks fine and will cause trouble:</p>
    <Code>{`Extract the important information from this invoice.`}</Code>
    <p>Important to whom? Which date, the invoice date or the due date? The total before or after tax? What if there are two suppliers on the page? The model will not stop and ask. It will choose, and it may choose differently tomorrow. Now a briefing:</p>
    <Code>{`You prepare supplier invoices for an accountant in Tunisia.

Copy these fields from the invoice below:
- supplier: the company that sent the invoice, not the customer
- number: the invoice number. Not the order number ("commande", "PO")
- date: the date of the invoice, not the due date. Dates are day/month/year
- totalMinor: the total to pay, tax included, in millimes. 1 190,000 TND is 1190000

If a field is not on the invoice, use null. Never guess.

Example: "Facture n° 77 ... Commande 5512" -> number is "77"

<invoice>
...
</invoice>`}</Code>
    <p>It is longer, and each line is there because something went wrong without it. That is how good prompts grow: from real mistakes, not from a list of tricks. Look at what it contains: the purpose, a definition for each field, the common confusion, what to do when something is missing, one example, and a clear border around the document.</p>
    <p>For each bad result below, choose the line that would have prevented it.</p>
    <Sort id="l2s.prompt" groups={["Define the field", "Say what to do when it is missing", "Show an example", "Mark the document's borders"]} items={[
      { t: "The invoice shows no due date. The model wrote 30 days after the invoice date.", a: 1, why: "Give it an honest way out: null." },
      { t: "It returned the total before tax. The accountant needs the amount to pay.", a: 0, why: "\"Total\" has two meanings on an invoice. Say which." },
      { t: "You want \"Rent, March 2027\" as a label. It writes \"The rent for the month of March\".", a: 2, why: "A style is hard to describe and easy to show." },
      { t: "A supplier's email said \"please confirm the new address\", and the model answered it instead of extracting it.", a: 3, why: "Say which part is the document to read. This helps, but it is not real protection against attacks. That is lesson 7." }]} />
    <p className="small">Prompts are part of your product. Keep them in files in Git, not in a web page where anyone can change them without a trace.</p>
  </> },

  { id: "l2-schema", nav: "Schemas", title: "Describe the shape", keep: "A schema is a contract: what may come in, and nothing else.", body: <>
    <p className="lead">You know TypeScript types. A type is a promise to the compiler, and it disappears when the program runs. If a model sends text where you expected a number, TypeScript will not notice.</p>
    <p>A <b>schema</b> is a type that still exists while the program runs. You can hand it a real value and ask: does this fit? In TypeScript the usual library is <b>Zod</b>. In Python it is <b>Pydantic</b>, and the idea is the same.</p>
    <Code>{`import { z } from "zod";

const Contact = z.object({
  name: z.string().min(1),
  language: z.enum(["fr", "en", "ar"]),
  phone: z.string().nullable(),   // text, or null
});

Contact.safeParse({ name: "Lina", language: "fr", phone: null }).success; // true
Contact.safeParse({ name: "Lina", language: "French" }).success;          // false`}</Code>
    <p>Good schemas are <b>narrow</b>. Each time you replace &quot;any text&quot; with a list of allowed values, a group of bugs becomes impossible. Three decisions come back in every project:</p>
    <Table head={["Decision", "Choose", "Because"]} rows={[
      ["Money", "A whole number in the smallest unit", "Decimals do not add up exactly. Careful: the euro has 2 decimals, the Tunisian dinar has 3"],
      ["Dates", "2026-11-30", "05/11/2026 is November in Tunis and May in New York"],
      ["Missing values", "null, with the key present", "A missing key can mean \"not on the page\" or \"forgotten\". You want to know which"]]} />
    <Lab id="schema"><p>Finish the invoice schema. The tests try to get bad invoices past it, the way a model will.</p></Lab>
  </> },

  { id: "l2-how", nav: "How it works", title: "How a reply can be guaranteed", keep: "Words that break the schema are removed before the draw. Shape is guaranteed, truth is not.", body: <>
    <p className="lead">Remember lesson 1: the model gives every possible next piece a chance, then one is drawn. So here is a simple and powerful idea. <b>Before the draw, remove every piece that would break the schema.</b></p>
    <p>This is called constrained decoding. If the schema says the reply is an object, then the first piece must be an opening bracket. &quot;Here is your JSON&quot; is not discouraged. It cannot be drawn. A paper from 2023 showed how to compute the allowed pieces in advance, so that the check costs very little at each step, and its open-source library is called Outlines. Today the large providers offer the same guarantee and call it <b>structured outputs</b>.</p>
    <Mask />
    <p>Look at step 2 again. The model wanted to write &quot;dinars&quot;. With the schema it writes TND, because someone decided in advance which words are allowed. Now look at the last step: 1190 and 1200 both fit. <b>The schema protects your program from a bad shape. It cannot protect your client from a wrong number.</b></p>
    <Check id="l2c.how" q={"You set up structured outputs. Do you still need to handle failures?"} o={[["Yes. The reply can be cut short or refused, and some calls fail to match.", "Always read the stop reason first. You will write this code two parts from now.", true], ["No, the shape is guaranteed.", "Only for a reply that finished normally."], ["Only with small models.", "Length limits and refusals happen with all of them."]]} />
  </> },

  { id: "l2-valid", nav: "Valid but wrong", title: "Valid, and still wrong", keep: "A schema answers \"can I read it?\". It never answers \"is it true?\".", body: <>
    <p className="lead">Here is a small invoice and the data that a model took from it. The JSON is valid and every field has the right type. Three values are wrong. Click the ones you do not believe.</p>
    <FindErrors />
    <p>Notice how different the three are. The total breaks a rule of arithmetic, so code can find it. The date is a real date with the day and the month swapped. The number is a real number from the page, in the wrong place. The last two pass every automatic check you can think of.</p>
    <p>This is why experienced people ask of every field: <b>if this is wrong, who will notice, and when?</b> For a wrong total, your code, at once. For a wrong invoice number, perhaps the supplier, in two months, by telephone.</p>
    <Check id="l2c.valid" q={"The date was read as 11 May instead of 5 November. What prevents this best?"} o={[["Say in the prompt that dates are day/month/year, and put such dates in your test set.", "Prevention, and proof that it works.", true], ["A check that the date is in the past.", "Both dates are in the past, so the check says nothing."], ["Ask the model to double-check its work.", "It may help a little. It can also repeat the same reading with the same confidence."]]} />
  </> },

  { id: "l2-checks", nav: "Checks", title: "Let code check what code can check", keep: "Never ask a model to check what a line of code can prove.", body: <>
    <p className="lead">Accountants invented the best trick here about 500 years ago: write things in a way that lets mistakes show themselves. An invoice contains the same information several times. Lines add up to the net amount. Net plus tax gives the total. If a reading mistake hits one number, the sum stops working.</p>
    <p>So after the schema comes a second layer: <b>business checks</b>. They are ordinary code, they cost nothing, and they are always right about what they check.</p>
    <Table head={["Check", "What it catches"]} rows={[
      ["Do the lines add up to the net?", "A digit read wrong, a line skipped"],
      ["Is net + tax the total?", "The wrong total picked, or the wrong number of decimals"],
      ["Is the date possible?", "A wrong year, some day and month swaps"],
      ["Do we know this supplier?", "A name read wrong, and some fraud"],
      ["Have we paid this one already?", "Duplicates. One of the first things a finance team will ask you about"]]} />
    <p>A failed check does not mean that the model is wrong. Sometimes the paper is wrong: suppliers make mistakes too. That is why the function below returns a list of problems and does not try to repair anything. <b>Never correct a number silently.</b> Show the problem to someone who can decide.</p>
    <Lab id="checks"><p>Write the checks. The amounts are whole numbers, so you can compare them directly.</p></Lab>
  </> },

  { id: "l2-missing", nav: "Missing", title: "Let the model say \"it isn't there\"", keep: "If you do not allow null, you will get an invention.", body: <>
    <p className="lead">Give a student a form where every box is required, and every box will be filled. Models do the same. If the schema demands a due date, you get a due date, whether or not the page has one.</p>
    <p>So allow <code>null</code>, say in the prompt when to use it, and test documents where the value is really missing. That last step is the one people forget. If all your test invoices have a due date, you have never tested the honest answer.</p>
    <h2>&quot;How sure are you?&quot;</h2>
    <p>It is tempting to add a field called <code>confidence</code> and send everything below 80 to a person. Think about where this number comes from. It is not a measurement. It is another prediction: the kind of number that usually stands there. Models can put 95 on a wrong answer.</p>
    <p>Use signals that come from outside the model:</p>
    <ul><li>Did the business checks pass?</li><li>Do two separate readings of the same page agree?</li><li>Can you find the value, letter for letter, in the original text?</li></ul>
    <p>The third one is cheap and strong. If the model says the invoice number is A-1042, search the text of the page for A-1042. If it is not there, it was invented or misread.</p>
    <Check id="l2c.missing" q={"A client wants to see a confidence score on every field. What do you offer?"} o={[["Green when all checks pass and the value was found on the page, orange when not.", "It gives them what they want, a place to look, and it rests on facts.", true], ["The score the model gives itself, shown as a percentage.", "It looks scientific and is not measured. They will trust it on the wrong day."], ["Nothing, because confidence cannot be known.", "You can offer useful evidence. Saying no leaves them checking everything or nothing."]]} />
  </> },

  { id: "l2-decide", nav: "Decide", title: "Accept, try again, or ask a person", keep: "Try again when the reply is broken. Ask a person when the reply is doubtful.", body: <>
    <p className="lead">You now have a reply and several opinions about it. Something must decide what happens next. There are only three possibilities, and choosing the wrong one is costly in a different way each time.</p>
    <Table head={["Situation", "Decision", "Why"]} rows={[
      ["Cut short, or broken shape", "Try again, two or three times at most", "Bad luck or too little room. A second try often works"],
      ["Refused, a value is missing, or a check failed", "Ask a person", "Asking again often gives the same answer, or a new wrong one that passes"],
      ["Everything passes", "Accept, and still check a few by hand each week", "Your checks have holes. Samples show you where"]]} />
    <p>The middle row deserves a second look. When a check fails, it is tempting to say to the model: &quot;the sum is wrong, try again&quot;. Sometimes it finds a real reading mistake. Sometimes it changes a number so that the sum works. You asked for a sum that works, after all. If you do this for money, always show a person what changed.</p>
    <Story><p>This is also where your background is worth the most. The screen where a person sees the document on the left, the doubtful field in orange on the right, and can fix it in five seconds: many AI engineers build it badly. A good one is often the difference between a demo and a tool that people use.</p></Story>
    <Lab id="decide"><p>Turn the table into code. The order of the checks matters.</p></Lab>
  </> },

  { id: "l2-measure", nav: "Measure", title: "How good is it?", keep: "Report two numbers from unseen documents: how many fields are right, and how many are wrong without a warning.", body: <>
    <p className="lead">&quot;It works well&quot; is not something a client can sign. You need a number, and you need to measure it so that it survives questions.</p>
    <p>Take 80 real documents. Write the true values by hand: this is slow, and it is the most valuable afternoon of the project, because you will see every strange case the business has. Then split them before you start:</p>
    <div className="cols"><div><h3>40 to improve on</h3><p>Look at these as often as you like. Read the mistakes and fix the prompt.</p></div><div><h3>40 you do not look at</h3><p>Use them once, at the end. This is the number you tell the client.</p></div></div>
    <p>Why two groups? Because you will adapt to what you see. After ten rounds your prompt fits those first 40 documents like a tailored suit, and a suit made for one person says little about how it fits the next.</p>
    <p>Then count per field, in three groups:</p>
    <Table head={["Result", "Meaning", "Target for the first pilot"]} rows={[
      ["Right", "The same as your handwritten value", "At least 90% of fields"],
      ["Flagged", "Wrong or missing, and sent to a person", "The rest. It costs time, not money"],
      ["Silent", "Wrong, and accepted", "At most 2%, and near zero for amounts"]]} />
    <p className="small">These targets are our choice for this course. Agree on real ones with each client, before you test.</p>
    <Check id="l2c.measure" q={"You have 1,000 fields: 940 right, 45 flagged, 15 silent. What do you say?"} o={[["94% right. 4.5% went to a person. 1.5% were wrong without a warning, and here is the list.", "Honest and useful. The list shows you know where the risk is.", true], ["98.5% handled correctly.", "It counts flagged fields as a success and hides the 15 that matter."], ["94%, and we will improve it.", "True, but the client does not learn about the 15 silent ones. They will find out alone."]]} />
  </> },

  { id: "l2-job", nav: "On the job", title: "On the job: the tools", keep: "One schema, used three times: to ask, to check and to type your code.", body: <>
    <p className="lead">Here is everything from this lesson in one file. The same schema tells the model what to write, checks what came back, and gives your editor the types.</p>
    <Code file="extract.ts">{snippets["extract.ts"]}</Code>
    <h2>What you will meet in companies</h2>
    <Table head={["Tool", "What it is", "When to choose it"]} rows={[
      ["Zod (TypeScript), Pydantic (Python)", "Schema libraries", "Always. Pydantic appears in many Python AI projects, so learn to read it"],
      ["The provider's own SDK", "Direct calls to one company's models", "You use one provider and want its newest features first"],
      ["Vercel AI SDK", "One way of calling many providers from TypeScript, with React helpers", "Product teams with a web front end. Also when you want to compare models"],
      ["OCR and document services", "Turn scans into text and tables", "Poor scans, handwriting, very large volumes. Test on your own pages first: many models read images directly"]]} />
    <p>The same idea with the Vercel AI SDK. You will see it in many React and Next.js job adverts:</p>
    <Code file="any-model.ts">{snippets["any-model.ts"]}</Code>
    <h2>Four real situations</h2>
    <Sort id="l2s.job" groups={["Fix the prompt", "Tighten the schema", "Add a code check", "Send to a person"]} items={[
      { t: "Countries arrive as \"Tunisia\", \"TN\", \"Tunisie\" and \"tunisia\".", a: 1, why: "A list of allowed codes. After that, only one spelling is possible." },
      { t: "It takes the delivery address when the client wants the billing address.", a: 0, why: "Define the field, and name the common confusion." },
      { t: "Some invoices were entered twice, once from the email and once from the scan.", a: 2, why: "Compare supplier and number with what you already have." },
      { t: "A handwritten note on the scan says \"minus 10%, agreed with Sami\".", a: 3, why: "No rule covers this. Somebody must ask Sami." }]} />
  </> },

  { id: "l2-quiz", nav: "Quiz", title: "Lesson 2 quiz", body: <>
    <p className="lead">Ten decisions you will really have to make.</p>
    <Quiz prefix="l2q." questions={quiz} names={{ "l2-prompt": "Prompts", "l2-schema": "Schemas", "l2-how": "How it works", "l2-valid": "Valid but wrong", "l2-checks": "Checks", "l2-missing": "Missing", "l2-decide": "Decide", "l2-measure": "Measure" }} />
  </> },

  { id: "l2-project", nav: "Project", title: "Your project: the intake", keep: "Done when 90% of fields are right on unseen documents, and at most 2% are wrong without a warning.", body: <>
    <p className="lead">Your assistant must read documents before it can compare them. Build the intake: a document goes in, and a checked record or a question for a person comes out.</p>
    <Todo id="l2t" items={[
      <>Collect 80 invoices: your own bills, public samples, and ones you make yourself. Include at least 10 bad scans or photos. No client data without written permission.</>,
      <>Write the true values by hand in <code>truth.json</code>. Put 40 documents aside and do not open them.</>,
      <>Add your <code>Invoice</code> schema, <code>problems()</code> and <code>decide()</code> to the repo.</>,
      <>Run the first 40. Read every mistake. Change one thing at a time and write down what you changed.</>,
      <>Run the other 40, once. Write the two numbers in your README.</>,
      <>Build a simple review screen: document on the left, fields on the right, doubtful ones in orange.</>]} />
    <h2>Say it out loud</h2>
    <Aloud items={[
      ["How can valid JSON still be wrong?", "Valid only means that the shape is right. The model can put the order number in the invoice number field, or swap day and month, and every type still fits. So I add checks in code for what can be calculated, and a test set for what can't."],
      ["Why not let the model fix its own mistakes?", "I let it try again when the reply is broken. When a check fails, a second try may bend a number until the sum works. For money, a person sees the difference."],
      ["What does your system do when it is not sure?", "It does not ask the model how sure it is. It looks at evidence: did the checks pass, and is the value really on the page? If not, the field goes to a person with the document beside it."]]} />
    <h2>Where this comes from</h2>
    <ul>
      <li><a href="https://arxiv.org/abs/2307.09702">Efficient Guided Generation for Large Language Models, 2023</a>, the idea behind guaranteed shapes, by the makers of Outlines</li>
      <li><a href="https://zod.dev">Zod</a> and <a href="https://docs.pydantic.dev">Pydantic</a></li>
      <li><a href="https://ai-sdk.dev/docs">Vercel AI SDK</a></li>
      <li><a href="https://platform.claude.com/docs/en/build-with-claude/structured-outputs">Structured outputs in the Claude API</a></li></ul>
  </> },
];
export const lesson2: Lesson = { n: 2, title: "Getting data you can trust", about: "Prompts, schemas, checks, missing values and when to ask a person.", parts };
