import { Aloud, Check, Code, Quiz, Sort, Story, Table, Todo, type Question } from "@/components/blocks";
import { Lab } from "@/components/lab";
import { Costs, Memory, NextWord, Sampling, Tokens } from "@/components/play";
import { snippets } from "./snippets";
import type { Lesson, Part } from "./types";

const quiz: Question[] = [
  { id: "l1q.1", part: "l1-why", q: "A client says: \"The AI looked in its database and found the wrong price.\" What is the best correction?", o: [
    ["The model has no database here. It wrote a price that fits the sentence.", "Unless you give it the price or a tool to look it up, it only predicts text.", true],
    ["The database inside the model is out of date and needs a refresh.", "There is no table of facts inside to refresh. There are only learned numbers that make some words more likely."],
    ["The model searched the internet and picked a bad page.", "A model does not search unless your code gives it a search tool."]] },
  { id: "l1q.2", part: "l1-tokens", q: "Your app is cheap in English. A client in Japan reports a bill twice as high for similar messages. What do you check first?", o: [
    ["The number of tokens for the same message in both languages.", "The same meaning can need many more tokens in another language, and you pay per token.", true],
    ["Whether the Japanese office has a slower connection.", "Speed does not change the price."],
    ["Whether the model charges more for Japanese.", "The price per token is the same. The number of tokens is what changes."]] },
  { id: "l1q.3", part: "l1-choice", q: "You set temperature to 0 and the model still invents an order number. Why?", o: [
    ["The most likely next words were wrong, and 0 always takes the most likely.", "Temperature changes how the model picks. It does not add knowledge.", true],
    ["Temperature 0 is not low enough.", "It cannot go lower. At 0 the top word always wins."],
    ["The random numbers came from a bad source.", "At 0 there is nothing random in the choice."]] },
  { id: "l1q.4", part: "l1-invent", q: "Which change does the most to stop invented delivery dates?", o: [
    ["Look the date up in your system and put it in the message.", "Then the right answer is in front of the model. It copies instead of guessing.", true],
    ["Write \"do not hallucinate\" in the instructions.", "The model does not know which of its sentences are invented, so the order is hard to follow."],
    ["Ask the model how sure it is.", "It writes a likely-looking number. That number is a prediction too."]] },
  { id: "l1q.5", part: "l1-memory", q: "A customer gives their name in message 1. In message 9 the model asks for it again. What is the most likely cause?", o: [
    ["Your code stopped sending message 1.", "The model only knows what is in this call. Long chats are often cut to save tokens.", true],
    ["The model forgets things after a few minutes.", "It never remembered. Time plays no role."],
    ["The customer changed their name.", "Then it would use the new name. It would not ask."]] },
  { id: "l1q.6", part: "l1-cost", q: "Output tokens cost five times more than input tokens. Which task is dominated by output cost?", o: [
    ["Write a 2,000-word report from a short brief.", "Little goes in, a lot comes out.", true],
    ["Read a 40-page contract and answer yes or no.", "Almost all the tokens are input."],
    ["Sort an email into one of five folders.", "The answer is one word."]] },
  { id: "l1q.7", part: "l1-cost", q: "Ten messages in a chat cost far more than ten separate questions. Why?", o: [
    ["Each new call sends all the earlier messages again.", "Message 10 pays again for the nine before it, and for their answers.", true],
    ["The price per token goes up during a chat.", "The price stays the same. The amount grows."],
    ["The model thinks longer when it knows you.", "It does not know you. It reads a longer text."]] },
  { id: "l1q.8", part: "l1-learn", q: "Why did ChatGPT feel so different from the GPT-3 model of 2020?", o: [
    ["It was also trained to follow instructions, with people rating answers.", "The InstructGPT work showed a small model with this training beating a much larger one without it.", true],
    ["It was the first Transformer.", "The Transformer is from 2017, and GPT-3 already was one."],
    ["It was connected to live facts.", "The first version was not. It answered from training alone."]] },
  { id: "l1q.9", part: "l1-job", q: "The bill tripled this week, with the same number of users. What do you open first?", o: [
    ["Your log of input and output tokens per call.", "It shows whether calls got longer, more frequent or both. If you do not log usage, you can only guess.", true],
    ["The price page.", "Worth a look, but prices rarely triple. Your own calls change much more often."],
    ["The prompt, to make it shorter.", "That is a fix before a cause. First find out which calls grew."]] },
  { id: "l1q.10", part: "l1-invent", q: "A model answers 100 questions about your product and never says \"I don't know\". What does that tell you?", o: [
    ["Some of the answers are probably guesses, and you cannot see which.", "Guesses sound the same as facts. Give it a way to say \"not found\", then test that it uses it.", true],
    ["It knows the product well.", "It would sound the same if it knew nothing."],
    ["The questions were too easy.", "You cannot tell from its tone. You have to check the answers."]] },
];

const parts: Part[] = [
  { id: "l1-why", nav: "Next word", title: "It guesses the next word", keep: "A language model does not look things up. It predicts what text comes next.", body: <>
    <p className="lead">In 2022, a man in Canada asked an airline&apos;s website chatbot about cheaper tickets for a family funeral. The chatbot said he could buy a normal ticket and ask for the discount later. He did. The airline refused, because its real rule said the opposite.</p>
    <Story><p>He took the airline to a tribunal. The airline argued that it was not responsible for what its chatbot said. In February 2024 the tribunal disagreed and ordered it to pay <b>650.88 Canadian dollars</b>, plus interest and fees.</p>
      <p>The amount is small. The lesson is not: <b>when your software says something, your client has said it.</b></p></Story>
    <p>We do not know what technology that chatbot used. But today&apos;s AI models make this kind of mistake very easily, and to see why, you need to know the one thing they do. A language model receives some text and gives every possible next word a chance. One word is drawn, added to the text, and the whole thing starts again.</p>
    <p>That is all. Letters, code, poems and invoices come out of this one step, repeated. Try it with a real one:</p>
    <NextWord starts={["client", "client kova", "call client"]} notes={{ "client": "After \"client\", many names are possible, so no word has a high chance.", "client kova": "Now \"is\", \"paid\" and \"called\" make sense. Draw a few times: you will get different sentences.", "call client": "In the training text, a sentence starting with \"call\" always ended with \"today\". Pick a name and watch how sure the model becomes." }} />
    <p>Large models do the same, with a vocabulary of many thousands of word pieces and far more text behind them. That scale is why their guesses look like knowledge. Very often the most likely next word is also the true one. The trouble starts when it isn&apos;t, because nothing in the machine changes. A true sentence and a false one are made in the same way.</p>
    <Check id="l1c.why" q={"A model answers a question about your client's refund rule. You never gave it the rule. What did you get?"} o={[["A rule that sounds like refund rules in general.", "It predicts what such a rule usually looks like. It may be right by luck.", true], ["The client's rule, if the company is well known.", "Perhaps it saw the rule in training, perhaps an old one. You cannot tell from the answer."], ["An error, because the rule is missing.", "There is no error. Something is always the most likely next word."]]} />
  </> },

  { id: "l1-learn", nav: "Training", title: "Where the guesses come from", keep: "Training on text gives a model language. Training on feedback makes it helpful. Neither makes it truthful.", body: <>
    <p className="lead">Nobody wrote rules into the model. It learned by playing one game a huge number of times: hide the next word, guess it, compare, adjust.</p>
    <p>Each time the guess is poor, millions or billions of small numbers inside the model move a little, so the right word becomes slightly more likely. These numbers are called <b>weights</b>. After enough text, guessing the next word well requires grammar, style, and a lot about the world. To finish the sentence &quot;The capital of Tunisia is&quot;, it helps to have the answer somewhere in the weights.</p>
    <h2>Four steps that made today&apos;s models</h2>
    <Table head={["When", "What was new", "Why it matters to you"]} rows={[
      ["2017, Transformer", "Every word can look directly at every earlier word. This is called attention. Older models read word by word and lost the beginning of long texts.", "Training could be spread over many chips, so models could become very large."],
      ["2020, GPT-3", "The same idea with 175 billion weights. It could do a new task after seeing a few examples in the text.", "This is where prompting comes from. You describe the job and nobody retrains anything."],
      ["2022, InstructGPT", "People wrote and ranked answers, and the model was trained to prefer the good ones. People liked a version 100 times smaller than GPT-3 better than GPT-3 itself.", "The step from \"continues text\" to \"follows instructions\"."],
      ["2025, reasoning", "DeepSeek-R1 showed openly that models can learn to write long working-out before the answer, by rewarding correct results.", "Better on hard tasks, but the working-out costs tokens and time."]]} />
    <p>Look at the third row again, because it explains a behaviour you will fight with. People tend to prefer answers that are complete, polite and confident. A model trained on those preferences learns to sound complete, polite and confident, also when it is wrong.</p>
    <Check id="l1c.learn" q={"A client asks: \"Will the model learn from our customers' messages while we use it?\""} o={[["No. Using a model does not change its weights. Whether the provider keeps messages for later training is a contract question.", "Two separate things. Tell the client both, and read the provider's data terms with them.", true], ["Yes, it gets better with every conversation.", "The weights stay fixed while you use it. If it seems to learn within a chat, that is because the chat is sent again each time."], ["Yes, but only if you turn on memory.", "Memory features store text and send it again later. The model itself does not change."]]} />
  </> },

  { id: "l1-tokens", nav: "Tokens", title: "Tokens: the pieces you pay for", keep: "Models read tokens, not words. The same message can cost much more in another language or format.", body: <>
    <p className="lead">I have been saying &quot;word&quot;, but a model works with smaller pieces called tokens. A common word is often one token. A rare word, a name or a long number is cut into several.</p>
    <p>Why not use whole words? There are too many: every typo and every invoice number would need its own place in the vocabulary. Why not letters? Then every text becomes very long. Tokens are the compromise. A program goes through a lot of text and joins the pieces that often appear together, so common things become short and rare things stay long.</p>
    <Tokens samples={[["English", "The invoice total is due at the end of the month."], ["French", "Le total de la facture est dû à la fin du mois."], ["Japanese", "請求書の合計金額は月末までにお支払いください。"], ["Reference", "INV-2026-00417 / TN59 1000 6035 1835 9847 8831"], ["JSON", "{\"invoice_total\": \"1234.500\", \"currency\": \"TND\", \"due_date\": \"2026-12-31\"}"]]} />
    <p>Three things follow from this, and each one shows up in real projects:</p>
    <ul>
      <li><b>Price.</b> You pay per token. Researchers compared the same text across languages and found differences of up to 15 times in some cases. Newer tokenizers are better, so measure your own languages.</li>
      <li><b>Limits.</b> The maximum size of a request is counted in tokens too. A page of clean text and a page of tables are not the same size.</li>
      <li><b>Strange mistakes.</b> A model sees a reference number as odd fragments. That is one reason it can drop or swap a digit. Copying long numbers is a place to add a check.</li></ul>
    <Check id="l1c.tokens" q={"You must estimate the cost of reading 10,000 supplier emails for a client. What do you do first?"} o={[["Count tokens for 50 real emails with the provider's own counter.", "Fifty real ones show the average and the long ones. The provider's counter matches the bill.", true], ["Count the words and multiply by a rule of thumb.", "Fine for a first guess in English prose. Emails contain signatures, tables and other languages, where the rule fails."], ["Use any tokenizer library, they all agree.", "They don't. Each company cuts text in its own way, so another company's count can be clearly wrong."]]} />
  </> },

  { id: "l1-choice", nav: "Randomness", title: "Why the same question gets different answers", keep: "Randomness decides how the model picks a word. It never makes a wrong favourite right.", body: <>
    <p className="lead">The model gives you chances. Something still has to pick. You could always take the top word, but then stories become dull and the model can get stuck repeating itself. So normally the word is drawn at random, with likely words drawn more often.</p>
    <p><b>Temperature</b> changes the chances before the draw. Below 1, the favourite gets stronger. Above 1, the others catch up. At 0, the favourite always wins. <b>Top-p</b> removes the unlikely words: with 0.9, only the best words that together reach 90% can be drawn.</p>
    <Sampling />
    <p>Now choose <b>client wexa is in</b> and set the temperature to 0. You get the same city every time. It looks reliable, but the training text never said where Wexa is. Zero temperature gave you <b>the same invented answer, 20 times</b>. Consistent is not the same as correct.</p>
    <Lab id="chances"><p>This small function sits at the end of every language model. Write it once and temperature will never be a mystery again. The recipe: divide each score by the temperature, raise <i>e</i> to that power, then divide each result by the total.</p></Lab>
    <h2>What has changed on the job</h2>
    <p>Many tutorials tell you to set temperature to 0 for business tasks. Check your model first. Several recent models, including the current Claude models, <b>refuse the request</b> if you set your own temperature. They give you an <b>effort</b> setting instead: how much the model should think before it answers. And even where temperature 0 is allowed, providers do not promise the exact same text each time. If your product needs identical answers, save the first answer and reuse it.</p>
  </> },

  { id: "l1-invent", nav: "Inventing", title: "Why models invent things", keep: "A guess and a fact look the same from outside. Give the model the facts, a way to say \"not found\", and a check.", body: <>
    <p className="lead">In June 2023 a judge in New York fined two lawyers and their firm 5,000 dollars. Their brief cited six court decisions that did not exist. ChatGPT had written them, with names, dates and quotations. One lawyer said he had not believed it could make cases up.</p>
    <p>That lawyer had the wrong picture in mind: a search engine that finds or fails to find. You already have a better one. Ask our small model about two clients. The training text says where Kova is. It mentions Plim many times, but <b>never with a city</b>.</p>
    <NextWord starts={["client kova is in", "client plim is in", "client yari is in"]} notes={{ "client kova is in": "This is true: the training text says it many times.", "client plim is in": "The training text never says where Plim is. The model has no way to tell you that. A city must come next, so it gives you a city, and it looks almost as sure as it did for Kova.", "client yari is in": "Also never stated. A different client, a different confident guess." }} />
    <p>This is called <b>hallucination</b>. The word suggests a rare illness, but it is the normal machine working normally, on a question it has no answer for.</p>
    <p>Why don&apos;t companies train it away? They reduce it a lot. But a 2025 paper from OpenAI points at the exams. Most tests give one point for a right answer and nothing for &quot;I don&apos;t know&quot;. Think of a student in a multiple-choice exam with no penalty: guessing is always the better plan. Models are chosen by such tests, so they learn to guess.</p>
    <h2>What helps, in order</h2>
    <Table head={["What you do", "Why it works", "Where it fails"]} rows={[
      ["Put the facts in the request", "Copying from the text in front of it is far easier than recalling", "When your search brings the wrong document"],
      ["Allow \"not found\"", "Gives the honest answer a place to go", "It is still a prediction, so test how often it is used"],
      ["Check with code", "Does this order exist? Does the sum fit? Code does not guess", "Only for things code can check"],
      ["Show the source to a person", "They can check in seconds", "People stop checking once it is usually right"]]} />
    <Check id="l1c.invent" q={"A client wants a bot that answers questions about their 300-page staff handbook. What do you build first?"} o={[["Find the right pages with search, give them to the model, and show the page number with each answer.", "Facts in the request, and a source a person can open.", true], ["Choose the largest model, because it knows the most.", "It has never read this handbook. Size does not help."], ["Write \"only answer if you are 100% sure\".", "It has no reliable way to measure that. Its guess about Plim looked very sure too."]]} />
  </> },

  { id: "l1-memory", nav: "Memory", title: "A model remembers nothing", keep: "The model knows only what is in this request. What you send is your most important decision.", body: <>
    <p className="lead">ChatGPT seems to remember what you said ten minutes ago. It doesn&apos;t. The app keeps the conversation and sends all of it again, every time you press Enter.</p>
    <p>For the model, each request is the first moment of its life. The text you send is called the <b>context</b>, and it holds everything: your instructions, the chat so far, documents, tool results and the new question. Send only the newest message and see what happens.</p>
    <Memory />
    <p>So why not send everything, always? Current models accept very long requests, up to about a million tokens. There are three reasons to be careful. You pay for every token, each time. Long requests are slower. And more text can mean worse answers.</p>
    <p>That last one surprises people. In a 2023 study called <i>Lost in the Middle</i>, models were given many documents, with the answer in one of them. They did best when that document was at the beginning or the end, and clearly worse when it was in the middle. Newer models handle this better. The working rule still holds: <b>send what this question needs, and test with the answer in different places.</b></p>
    <Lab id="chat"><p>How much does a chat really send? Most people multiply the length of one message by the number of messages. Write the honest version and look at the result for ten turns.</p></Lab>
  </> },

  { id: "l1-cost", nav: "Cost", title: "Know the price before you build", keep: "Price per job = new input + cached input + output. Work it out before the client asks.", body: <>
    <p className="lead">&quot;What will this cost us per month?&quot; is often the second question a client asks. Few people selling AI can answer it on the spot. You will be one of them, because it is only arithmetic.</p>
    <p>There are three prices. <b>Input</b> is what you send. <b>Output</b> is what comes back, usually about five times more expensive per token. That includes the thinking a reasoning model does before its answer, even when you cannot see it. <b>Cached input</b> is text the provider has just read in an earlier call, such as your long instructions. It can cost 10 to 20 times less.</p>
    <Story><p>Example: an invoice needs 3,000 input tokens and gives 400 output tokens. The model costs $4 and $20 per million.</p>
      <p className="mono">3,000 × 4 + 400 × 20 = 20,000 → divided by a million = $0.02</p><p>Two cents per invoice. For 5,000 invoices a month, 100 dollars. If a person needs three minutes for each, that is 250 hours of work. Now you can have a serious conversation about price.</p></Story>
    <Costs />
    <p>Play with it until two things feel obvious. Long input is what makes most office tasks expensive, so caching often saves more than a cheaper model. And the small model costs a tiny fraction of the large one, so the right question is: <b>is the small one good enough for this job?</b> You cannot answer that by feeling. Lesson 3 shows you how to measure it.</p>
    <Lab id="cost"><p>You will use this function in every project, so write it properly once. Watch out for the cached tokens: this is a common way to get the bill wrong.</p></Lab>
  </> },

  { id: "l1-job", nav: "On the job", title: "On the job: find the cause first", keep: "Name the cause before you change anything.", body: <>
    <p className="lead">When an AI feature misbehaves, beginners rewrite the prompt. Sometimes it helps, and nobody knows why. Professionals first ask which part of the machine explains what they see. You now know the parts.</p>
    <p>Eight reports from users. For each one, choose the most likely cause.</p>
    <Sort id="l1s" groups={["Not in the request", "Too much sent", "Randomness", "Token pieces"]} items={[
      { t: "\"It told a customer we deliver to Malta. We don't.\" The delivery rules were never sent.", a: 0, why: "It had no rule, so it wrote a likely one. Send the rules." },
      { t: "\"I pressed the button twice and got two different summaries.\"", a: 2, why: "Normal. If it matters, save the first answer and show it again." },
      { t: "\"Answers became slow and expensive after 40 messages in the same chat.\"", a: 1, why: "Every call sends the whole history. Summarise or drop old turns." },
      { t: "\"The bank account number has one digit missing.\"", a: 3, why: "Long numbers are read in odd pieces. Copy them with code, or check them. Bank numbers have check digits for this." },
      { t: "\"It asked for the customer's name again, although she gave it at the start.\"", a: 0, why: "The start of the chat was no longer sent." },
      { t: "\"We gave it all 90 contracts at once and it missed a clause in contract 47.\"", a: 1, why: "The answer was buried in the middle. Find the right contract first, then ask." },
      { t: "\"It cannot count the letters in a product code.\"", a: 3, why: "It sees pieces, not letters. Use one line of code." },
      { t: "\"It recommended a product we stopped selling last month.\"", a: 0, why: "Training ended before that, and nobody sent the current list." }]} />
    <h2>Tools you will use</h2>
    <Table head={["Tool", "What for", "When you reach for it"]} rows={[
      ["The provider's console", "Keys, a page to try prompts, usage and spending limits", "On day one. Set a monthly limit before you write code"],
      ["The provider's SDK", "Calls the model from your code, with retries", "In almost every project"],
      ["Token counter", "Exact input size before you send", "For estimates, and to refuse huge files early"],
      ["Your own usage log", "Tokens, price, time and model for each call", "From the first call. You cannot rebuild it later"]]} />
    <p>A first call, with the two habits that beginners skip: check why the model stopped, and log what it used.</p>
    <Code file="first-call.ts">{snippets["first-call.ts"]}</Code>
    <p>Counting before you send:</p>
    <Code file="count.ts">{snippets["count.ts"]}</Code>
    <p className="small">These two need your own key, so they run on your computer and not in this page. Keep the key in a .env file that Git ignores. Never put it in front-end code: anyone can open the browser tools and copy it.</p>
  </> },

  { id: "l1-quiz", nav: "Quiz", title: "Lesson 1 quiz", body: <>
    <p className="lead">Ten situations from real work. Answer without looking back. A wrong answer here is cheap, and it tells you what to read again.</p>
    <Quiz prefix="l1q." questions={quiz} names={{ "l1-why": "Next word", "l1-learn": "Training", "l1-tokens": "Tokens", "l1-choice": "Randomness", "l1-invent": "Inventing", "l1-memory": "Memory", "l1-cost": "Cost", "l1-job": "On the job" }} />
  </> },

  { id: "l1-project", nav: "Project", title: "Your project: start the repo", keep: "Done when you predict the cost of 50 new requests and land within 20%.", body: <>
    <p className="lead">Your big project is an assistant that finds why invoices and payments do not match. Today you only build the floor it will stand on: one call, one log, one price.</p>
    <Todo id="l1t" items={[
      <>Create a private repo called <code>ai-desk</code>. Add TypeScript, the provider&apos;s SDK and a <code>.env</code> file that Git ignores.</>,
      <>In the provider&apos;s console, set a low monthly spending limit, for example $10.</>,
      <>Run <code>first-call.ts</code>.</>,
      <>Add your <code>costOfCall</code> function. After each call, add one line to <code>usage.jsonl</code>: time, model, tokens in, cached, out, price and seconds.</>,
      <>Write 50 short supplier emails, or ask a model to invent them. No real customer data. Send 10 and read the log.</>,
      <>Write down your prediction for all 50. Send them. Compare.</>]} />
    <h2>Say it out loud</h2>
    <p>Interviewers and clients ask these. Answer in your own words, then open the answer.</p>
    <Aloud items={[
      ["Why do models hallucinate, and why does temperature 0 not stop it?", "A model always predicts likely text. When it lacks the fact, something is still the most likely, so it writes that. Temperature 0 only means it always takes its favourite. If the favourite is wrong, you get the same wrong answer every time. What helps is giving it the facts, allowing \"not found\", and checking with code."],
      ["What will it cost to process our 20,000 documents a month?", "I count tokens on a sample of your real documents, multiply by the input and output price, and add a margin for retries and long ones. Then I give you a price per document and a monthly number, and I log the real cost from the first day so you can see it."],
      ["Does the model learn from our data?", "Using it does not change it. Whether the provider may store your messages or train on them depends on the plan and the contract, so we read those terms before we send customer data."]]} />
    <h2>Where this comes from</h2>
    <ul>
      <li><a href="https://decisions.civilresolutionbc.ca/crt/crtd/en/525448/1/document.do">Moffatt v. Air Canada, 2024</a>, the chatbot decision, with a <a href="https://www.mccarthy.ca/en/insights/blogs/techlex/moffatt-v-air-canada-misrepresentation-ai-chatbot">lawyer&apos;s summary</a></li>
      <li><a href="https://www.law.berkeley.edu/wp-content/uploads/2025/12/Mata-v-Avianca-Inc.pdf">Mata v. Avianca, 2023</a>, the invented court cases</li>
      <li><a href="https://arxiv.org/abs/1706.03762">Attention Is All You Need, 2017</a>, the Transformer</li>
      <li><a href="https://arxiv.org/abs/2005.14165">GPT-3, 2020</a>, <a href="https://arxiv.org/abs/2203.02155">InstructGPT, 2022</a> and <a href="https://arxiv.org/abs/2501.12948">DeepSeek-R1, 2025</a></li>
      <li><a href="https://arxiv.org/abs/2305.15425">Tokenizers and unfair prices between languages, 2023</a></li>
      <li><a href="https://arxiv.org/abs/2509.04664">Why Language Models Hallucinate, 2025</a></li>
      <li><a href="https://arxiv.org/abs/2307.03172">Lost in the Middle, 2023</a></li></ul>
  </> },
];
export const lesson1: Lesson = { n: 1, title: "How a model really works", about: "Next words, tokens, randomness, invented facts, memory and price.", parts };
