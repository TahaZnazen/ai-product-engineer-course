import { Aloud, Code, Quiz, Story as Box, Table, Todo, type Question } from "@/components/blocks";
import { Lab } from "@/components/lab";
import { AnswerBox, Contracts, CutBench, KindTable, QuoteBench, RecallBench, SearchBox, SkipCosts } from "@/components/retrieval";
import { Buckets, Guess, Hunt, Interview, Reveal, Rows, Story } from "@/components/story";
import { snippets } from "./snippets";
import type { Lesson, Part } from "./types";

/* Parts in steps, see docs/writing-lessons.md. The contracts, questions and searches are in retrieval/, and tests/retrieval.test.ts checks every measured number in this text. */
const Wrong = () => <Story id="p-l6-why" screens={[
  { h: "The problem: a source, and still wrong", need: ["search", "why"], next: "The name for this", body: <>
    <p>A company has 30 supplier contracts. Its assistant searches them and answers with the best match. Ask for the early payment discount in contract CT-2291. The correct answer is 3% within 10 days.</p>
    <SearchBox k="search" how="section" methods={["meaning"]} starts={["What is the early payment discount in CT-2291?"]} />
    <Reveal k="why" label="Explain the result">
      <p>The first result is the discount clause of CT-2702: 1%. A model that gets this passage answers &quot;1%, see contract CT-2702&quot;, or worse, only &quot;1%&quot;. It has a source, sounds certain, and costs the company two percent of every invoice.</p>
      <p>The model isn&apos;t to blame. It never saw the right passage. All 30 contracts have such a clause with nearly the same words, and the clause itself doesn&apos;t say to which contract it belongs.</p></Reveal>
  </> },
  { h: "Retrieval, and what comes after it", need: ["guilty"], next: "What can go wrong", body: <>
    <p>Lesson 1 ended with a rule: put the facts into the request. <b>Retrieval</b> is the search that finds these facts. The pattern &quot;search, then let the model answer from the results&quot; is called <b>retrieval-augmented generation</b>, or RAG.</p>
    <p>So there are two steps that can fail, and each needs another repair. Which one is guilty?</p>
    <Buckets k="guilty" groups={["The search", "The answer"]} items={[
      { t: <>The right passage isn&apos;t among the results</>, a: 0, why: "No prompt and no larger model can repair this. The information is missing." },
      { t: <>The right passage is there, and the model mixes up two numbers in it</>, a: 1, why: "Here a better prompt, a stronger model or a check in code helps." },
      { t: <>The passage says &quot;clause 6 does not apply&quot;, and clause 6 is missing</>, a: 0, why: "Half of the information was found. The search has to bring both." },
      { t: <>Nothing in the contracts answers the question, and the model invents something</>, a: 1, why: "It must be allowed to say \"not found\", and you have to test that it does." }]} />
    <p>Always look at the search results first. Teams often change the prompt for weeks when the right passage never arrived.</p>
  </> },
  { h: "What you will build", next: "Interview", body: <>
    <p>This lesson uses the same 30 contracts and 60 questions from start to end. You will see one number rise with each step: the share of questions for which <i>all</i> needed passages are found.</p>
    <Table head={["Part", "Question"]} rows={[["Skip it?", "Do you need a search at all?"], ["Chunks", "What is one result?"], ["Words or meaning", "How do you compare a question with a text?"], ["Hybrid search", "Do two searches find more than one?"], ["Reranking", "Can a second look improve the order?"], ["Measure it", "How do you know that it works?"], ["On the job", "How does it look in Postgres, with permissions and checks?"]]} />
    <Contracts />
  </> },
  { h: "Interview", body: <Interview ask="What is RAG, and why does it still give wrong answers?" answer={<>&quot;The system searches for passages that fit the question, and the model answers from them. It fails in two places. The search can miss the right passage or bring a very similar wrong one. Or the passage is there, and the model reads it wrongly or adds something. I look at the two separately, because better prompts don&apos;t repair a bad search. Showing a source doesn&apos;t prove anything either: it can be the source of a wrong answer.&quot;</>}
    more={[
      ["Does RAG remove hallucinations?", "No, it reduces them. In a 2024 study of legal research tools with retrieval, the products still gave wrong or unsupported answers to between 17 and 33% of the questions."],
      ["A client asks: can it read all our contracts? What do you say?", "Yes, if they are readable text and we know who may see which one. Then I ask for 50 real questions with their correct passages. With them, I can show how often the right passage is found before anybody trusts an answer."],
      ["Why not train the model on the contracts?", "Training teaches style and patterns better than single facts. A changed contract would need a new training, nobody could see the source, and permissions per person would be impossible."]]}
    keep="First ask whether the right passage was found. Only then look at the answer."><p className="small">Source: <a href="https://arxiv.org/abs/2405.20362">Magesh and others, legal research tools, 2024</a>. I read the abstract, in December 2026.</p></Interview> },
]} />;

const Skip = () => <Story id="p-l6-skip" screens={[
  { h: "The problem: three weeks of work for 40 pages", need: ["cost", "why"], next: "Three ways", body: <>
    <p>A team builds a vector database, a pipeline and a search. The documents: 30 contracts, together about 15,000 tokens. Today&apos;s models accept up to a million. What does it cost to send everything with every question?</p>
    <SkipCosts k="cost" />
    <Reveal k="why" label="Explain the result">
      <p>With 15,000 tokens and prompt caching, a question costs a third of a cent. That is less than sending 6,000 tokens of search results, and nothing can be missed by a search that doesn&apos;t exist.</p>
      <p>With 200,000 tokens, everything costs 80 cents per question, or 4 cents from the cache. Search costs 2.4 cents in every case. So the size at which a search pays depends on how often somebody asks.</p></Reveal>
  </> },
  { h: "Three ways to bring facts into a request", need: ["way"], next: "What a long prompt costs besides money", body: <>
    <Table head={["Way", "Use it when", "Price"]} rows={[
      ["Everything in the prompt", "The documents fit, and they belong together", "Tokens and time with each question"],
      ["Look it up: a query with an exact value", "The question names the thing: a contract, a customer, an order", "You need the value, and clean data"],
      ["Search", "Many documents, and the question describes what it wants", "It can miss something. You have to build, measure and maintain it"]]} />
    <Buckets k="way" groups={["Everything", "Look it up", "Search"]} items={[
      { t: <>&quot;When does CT-2291 end?&quot; You have 40,000 contracts</>, a: 1, why: "Load this contract by its number. One contract has about 500 tokens here, a long real one perhaps 30,000." },
      { t: <>Questions about one staff handbook of 60 pages</>, a: 0, why: "Perhaps 40,000 tokens. With caching, that's cheap, and the model sees all exceptions." },
      { t: <>&quot;Which of our suppliers take back packaging?&quot; in 40,000 contracts</>, a: 2, why: "No exact value, and far too much text for one prompt." },
      { t: <>&quot;What did customer 4711 order in May?&quot;</>, a: 1, why: "That is a database query. An embedding of an order list would be slower and wrong." },
      { t: <>&quot;How many contracts have a penalty over 10%?&quot;</>, a: 1, why: "Counting needs all contracts, and a search returns the best few. Extract the penalty once per contract (lesson 2), store it in a column, and count with SQL." }]} />
  </> },
  { h: "What a long prompt costs besides money", need: ["long"], next: "Interview", body: <>
    <p>All documents would fit into the window. Which argument for a search remains?</p>
    <Guess k="long" right={1} o={[
      ["Models can't read long texts", <p key="1">They can, and they have become much better at it. Test it with your documents.</p>],
      ["Not everybody may see everything", <p key="2">Yes. What a person may not read must not be in the request. With permissions per document, a prompt for all isn&apos;t possible. More reasons: the answer takes longer to begin, similar documents get mixed up, and a source is easier to show when only five passages were used.</p>],
      ["Long prompts are forbidden by the providers", <p key="3">There&apos;s a limit, and here the documents are within it.</p>]]} />
    <p>A good order for a new project: begin with everything in the prompt, and measure. Add a lookup for exact values. Build a search when size, cost or permissions force you to.</p>
  </> },
  { h: "Interview", body: <Interview ask="When would you not build RAG?" answer={<>&quot;When the documents fit into the prompt. With caching this is often cheaper than a search, and nothing can be missed. When the question contains an exact key, such as a contract number, I look it up. And when the answer is a count or a sum, I need structured data and SQL. I build a search if there is too much text, if it changes often, or if permissions differ per document. I decide it with a small calculation and a test set.&quot;</>}
    more={[
      ["The window has a million tokens. Is RAG dead?", "No. A company has more than that, and permissions still apply. But the limit has moved: many small projects no longer need a search, and those that do can send larger passages."],
      ["Client: our competitor has a vector database, do we need one?", "First I'd ask what you want to find and in how much text. If it's one handbook, I can show you a working assistant this week without one. If it's 40,000 contracts, Postgres with a vector extension is probably enough."],
      ["What about 200,000 tokens and ten questions a day?", "At that rate, the cache has expired before the next question. Each one costs 80 cents, so 8 dollars a day. A search would cost cents, but building and maintaining it costs days. I'd start without and look at the numbers after a month."]]}
    keep="Fits into the prompt? Send it. Has an exact key? Look it up. Only the rest needs a search."><p className="small">Source: <a href="https://platform.claude.com/docs/en/about-claude/pricing">Claude prices</a>, December 2026.</p></Interview> },
]} />;

const Chunks = () => <Story id="p-l6-chunk" screens={[
  { h: "The problem: the same search finds 13% or 75%", need: ["cut", "why"], next: "Cut where the text cuts", body: <>
    <p>Before a search, documents are cut into pieces, called <b>chunks</b>. A chunk is what gets compared, found and sent to the model. Same contracts, same questions, same search. Only the cutting is different:</p>
    <CutBench k="cut" />
    <Reveal k="why" label="Explain the result">
      <p><b>Every 400 characters:</b> the cut falls into the middle of sentences. A number is in one piece, its condition in the next. Few clauses are complete.</p>
      <p><b>One piece per clause:</b> complete, but anonymous. &quot;The Customer can deduct 3%&quot; exists thirty times.</p>
      <p><b>With number and supplier:</b> each clause says where it comes from. This one line per piece brings more than any other change in this lesson.</p></Reveal>
  </> },
  { h: "Cut where the text cuts", need: ["where"], next: "A piece must stand alone", body: <>
    <p>Good borders are already in the document. What do you take as one piece?</p>
    <Buckets k="where" groups={["One section", "One entry", "Fixed size"]} items={[
      { t: <>Contracts, laws, manuals with headings</>, a: 0, why: "A clause is written as one thought. Split long ones at paragraphs, and repeat the heading in each part." },
      { t: <>Support tickets, questions and answers</>, a: 1, why: "Question and answer together. Separated, neither is useful." },
      { t: <>The transcript of a meeting without any structure</>, a: 2, why: "There are no borders, so take some hundred words with an overlap, and better a change of speaker as the border." },
      { t: <>A price list as a table</>, a: 1, why: "One row with the names of its columns. A row without its header is only numbers. Often a database table is the better place." }]} />
    <p>An <b>overlap</b> repeats the end of one piece at the start of the next, so that a sentence on the border is complete in one of them. It helps with fixed sizes, and it means more pieces and duplicate results.</p>
  </> },
  { h: "A piece must be understandable alone", need: ["alone"], next: "Write it", body: <>
    <p>Press the pieces that can&apos;t be understood without the rest of the document:</p>
    <Hunt k="alone" name="Pieces" rows={["Contract CT-2291, Northgate, clause 5: 3% discount if paid within 10 days.", "It falls by 1% per week, but by no more than 8%.", "During these five days, clause 6 does not apply.", "Refund policy, page 4: goods can be returned within 30 days.", "| 45 | 3% | 10 | 1% |"].map((x) => [x])}
      bad={{ "1.0": "What falls? In which contract? Add the heading and the name of the document.", "2.0": "Which five days, and what is clause 6? A reference to another clause is a reason to bring this clause as well.", "4.0": "A table row without its header." }}
      fine="Good: it says what it is about and where it comes from." />
    <p>Adding such a line is called <b>contextual retrieval</b>. If the document has titles and numbers, code can write it. If not, a small model can write one sentence per piece. That costs money once, when the document is loaded.</p>
  </> },
  { h: "Write it", next: "Large or small?", body: <Lab id="l6-chunk"><p>Split a document at its headings. The position in the original is needed later, to show the source and to check quotes.</p></Lab> },
  { h: "Large or small pieces?", need: ["size"], next: "Interview", body: <>
    <p>A colleague suggests whole pages of 1,000 words as pieces, &quot;so that nothing is separated&quot;. What happens to the search?</p>
    <Guess k="size" right={2} o={[
      ["It gets better, there is more to find", <p key="1">For the search by words, a little. For the search by meaning it&apos;s the opposite.</p>],
      ["Nothing changes", <p key="2">One vector now has to stand for twelve topics.</p>],
      ["Single facts get lost", <p key="3">Yes. A page about prices, returns and liability gets one vector, an average of everything. The question about returns fits a little to all pages and well to none.</p>]]} />
    <p>A common solution: <b>search small, send large</b>. The search compares single clauses, and the model gets the whole section or contract around the hit. Here a whole contract has about 500 tokens, so this is cheap, and the exceptions in clause 10 come along.</p>
  </> },
  { h: "Interview", body: <Interview ask="How do you choose the chunk size?" answer={<>&quot;I don&apos;t start with a number. I cut where the document has borders: sections, entries, rows. Each piece has to be understandable alone, so I add the title of the document and the heading. Very long sections are divided at paragraphs. Then I measure with real questions how often all needed passages are found, and change one thing at a time. If the answer needs the surroundings, I search in small pieces and send the larger section.&quot;</>}
    more={[
      ["What is the typical mistake?", "Taking the default of a library, some hundred characters with an overlap, and never looking at the pieces. I read twenty random ones aloud. If I don't understand them, the search won't either."],
      ["PDFs?", "They store positions of letters and not paragraphs. Tables and columns get mixed up. I check the extracted text first, and for scans I use a model that reads images. Bad text can't be repaired by a good search."],
      ["A document changes. What do you do?", "Cut it again, calculate the new vectors, and replace all old pieces of this document in one transaction. Otherwise the old and the new rule are both found."]]}
    keep="Cut where the text cuts, and let every piece say where it comes from." /> },
]} />;

const Meaning = () => <Story id="p-l6-words" screens={[
  { h: "The problem: \"footwear\" doesn't find shoes", need: ["search", "why"], next: "Search by words", body: <>
    <p>One contract says: &quot;Shoes that have been worn for less than a week can be swapped for another size.&quot; Search for it in other words, first by words, then by meaning. Then try the second question.</p>
    <SearchBox k="search" how="titled" methods={["words", "meaning"]} starts={["Who changes footwear that does not fit?", "What is the notice period of CT-3312?"]} />
    <Reveal k="why" label="Explain the result">
      <p>The question about footwear shares no important word with the clause. The search by words can&apos;t find it, the search by meaning puts it first.</p>
      <p>With the contract number it&apos;s the other way round. For the search by words, &quot;CT-3312&quot; is a rare word and decides everything. For the search by meaning, one number is nearly like the other, and the right clause isn&apos;t among the first three.</p></Reveal>
  </> },
  { h: "Search by words", need: ["rare"], next: "Search by meaning", body: <>
    <p>The usual formula is <b>BM25</b>. It rewards words of the question that are in the piece, and rare words count more. Which word decides in &quot;penalty for delay in CT-1093&quot;?</p>
    <Guess k="rare" right={1} o={[
      ["penalty", <p key="1">Important, but the topic exists in each contract, in different words.</p>],
      ["CT-1093", <p key="2">Yes. It&apos;s in 10 of 300 pieces. A word that is everywhere, such as &quot;supplier&quot;, hardly counts, and filler words such as &quot;for&quot; and &quot;in&quot; are removed.</p>],
      ["for", <p key="3">It&apos;s everywhere, so it says nothing.</p>]]} />
    <p>Strong for names, numbers, codes and technical terms. Cheap, quick, and you can see why something was found. Blind for other words: &quot;footwear&quot; and &quot;shoes&quot;, or &quot;penalty&quot; and &quot;liquidated damages&quot;.</p>
  </> },
  { h: "Search by meaning", need: ["how"], next: "Its limits", body: <>
    <p>An <b>embedding</b> is a list of numbers that a model calculates from a text. Texts with a similar meaning get similar lists. The search calculates one for the question and looks for the nearest ones. The part <a href="#db-ai">Data for AI</a> shows it with tables.</p>
    <p>The model on this page is small and open. It has 128 numbers per text and knows about 29,500 pieces of words. Larger models from a provider use 700 to 3,000 numbers and understand whole sentences better. What stays the same for all of them?</p>
    <Guess k="how" right={0} o={[
      ["Question and documents need the same model", <p key="1">Yes. The numbers of two models have nothing to do with each other. If you change the model, you calculate all documents again. So store the original text and the name of the model with each vector.</p>],
      ["The numbers can be read by people", <p key="2">A single number has no meaning that you could name.</p>],
      ["A score of 0.7 means 70% correct", <p key="3">The score only orders the results of one question. The next step shows this.</p>]]} />
  </> },
  { h: "What embeddings are bad at", need: ["limit"], next: "Interview", body: <>
    <p>Which question will the search by meaning probably get wrong?</p>
    <Buckets k="limit" groups={["Works", "Risky"]} items={[
      { t: <>&quot;Which supplier exchanges dead flowers?&quot;</>, a: 0, why: "It leads to the contract with the garden centre, although \"dead flowers\" is nowhere in the text. In our data, the exact clause still comes only in fourth place." },
      { t: <>&quot;Contracts <i>without</i> a penalty&quot;</>, a: 1, why: "A negation hardly changes the vector. It finds those with a penalty." },
      { t: <>&quot;Payment within 45 days&quot;, and not 30</>, a: 1, why: "Numbers are close to each other. Use a column and a filter." },
      { t: <>&quot;Article SKF-6204-2RS&quot;</>, a: 1, why: "A code has no meaning that the model has learned. This is a case for the search by words." }]} />
    <p>There&apos;s also a limit in principle: a paper from 2025 shows that with a given number of dimensions, there are combinations of documents that no question can return together. So don&apos;t expect one method to do everything.</p>
  </> },
  { h: "Interview", body: <Interview ask="Keyword search or embeddings?" answer={<>&quot;They fail in different places. The search by words is strong with names, numbers and technical terms, and blind for synonyms. Embeddings find other words with the same meaning, and mix up things that look alike, such as two contract numbers. For internal documents with many codes, I&apos;d begin with words, for questions of customers with meaning, and usually I end with both. I decide it with questions from real users, sorted by kind.&quot;</>}
    more={[
      ["Which embedding model do you take?", "One that is good in the languages of the documents, on my own questions and not only in a ranking. Then price, region and size. Claude's API has no embedding model of its own, Gemini's does. Changing later means calculating everything again."],
      ["How does an index for vectors work?", "With many vectors, comparing with all is too slow. An index such as HNSW walks through a network of neighbours and finds most of the nearest ones, not guaranteed all. I measure what it misses compared with the exact search."],
      ["Are embeddings harmless numbers?", "No. Parts of the text can be calculated back from them. They need the same protection as the documents, and they are deleted with them."]]}
    keep="Words find names and numbers. Meaning finds other words. Know which questions your users ask."><p className="small">Sources: <a href="https://arxiv.org/abs/2508.21038">On the limits of embedding-based retrieval, 2025</a> (abstract), <a href="https://platform.claude.com/docs/en/build-with-claude/embeddings">Claude, embeddings</a>. The model on this page is <a href="https://huggingface.co/minishlab/potion-base-8M">potion-base-8M</a> by MinishLab, MIT licence, shortened to 128 numbers.</p></Interview> },
]} />;

const Hybrid = () => <Story id="p-l6-hybrid" screens={[
  { h: "The problem: each search misses something else", need: ["all", "why"], next: "Combine two lists", body: <>
    <p>One search is good with numbers, the other with paraphrases. Your users ask both kinds. Measure all three variants with the 48 questions that have an answer:</p>
    <RecallBench k="all" runs={[{ method: "words" }, { method: "meaning" }, { method: "both" }]} />
    <Reveal k="why" label="Explain the result">
      <p>Both together find more than either alone: 75% against 67 and 69%. This is <b>hybrid search</b>. The gain is real, and smaller than many articles promise. In the previous part, one line of text per piece brought far more.</p></Reveal>
  </> },
  { h: "How do you combine two lists?", need: ["add"], next: "Write it", body: <>
    <p>The search by words gives 11.9 points to its best hit, the search by meaning 0.66. What do you do with these numbers?</p>
    <Guess k="add" right={2} o={[
      ["Add them", <p key="1">Then the words always win: 11.9 plus 0.66 is still about 12. The two scales have nothing in common.</p>],
      ["Take the average", <p key="2">The same problem as with adding.</p>],
      ["Use only the places in the lists", <><p key="3">Yes. In <b>reciprocal rank fusion</b> (RRF), a piece gets 1 ÷ (60 + place) from each list, and the sums are compared. A piece that is quite good in both lists beats one that is excellent in one:</p><Rows name="two pieces" head={["piece", "words", "meaning", "sum"]} rows={[["A", "place 3", "place 4", "1/63 + 1/64 = 0.0315"], ["B", "place 1", "not found", "1/61 = 0.0164"]]} /><p>The number 60 comes from the paper that introduced it, and it makes the difference between neighbouring places small. It works without tuning, so it&apos;s a good start.</p></>]]} />
  </> },
  { h: "Write it", next: "When it hurts", body: <Lab id="l6-fuse"><p>About ten lines, and part of most search systems. It works for any number of lists.</p></Lab> },
  { h: "When the second search hurts", need: ["hurt", "whyhurt"], next: "Use what you know", body: <>
    <p>Look only at the 12 questions that use other words and name no contract, such as the one about footwear:</p>
    <RecallBench k="hurt" kind="meaning" runs={[{ method: "words" }, { method: "meaning" }, { method: "both" }]} />
    <Reveal k="whyhurt" label="Explain the result">
      <p>Here the combination brings nothing: 58%, the same as meaning alone. The search by words contributes hits that only share an unimportant word, and they take places from good ones. For the footwear question, the right clause falls from the first to the fourth place.</p>
      <p>So measure per kind of question. If your users never type codes or names, a second search is work without a benefit.</p></Reveal>
  </> },
  { h: "Use what you already know", need: ["filter", "whyfilter"], next: "Interview", body: <>
    <p>Back to the first question of this lesson. &quot;CT-2291&quot; isn&apos;t a word to compare. It&apos;s an exact value. Take it out of the question with a regular expression, and search only in this contract:</p>
    <RecallBench k="filter" kind="number" runs={[{ method: "meaning" }, { method: "both" }, { method: "filter" }]} />
    <Reveal k="whyfilter" label="Explain the result">
      <p>From 83 to 92% for questions with a number, and the danger is gone: a clause of another contract can&apos;t appear at all. This is a <b>metadata filter</b>. A question about CT-2292, which doesn&apos;t exist, now correctly finds nothing.</p>
      <p>Filter by everything that you know for certain: customer, permission, language, date, version. Without a pattern in the text, a small model can extract the values from the question, as in lesson 2.</p></Reveal>
  </> },
  { h: "Interview", body: <Interview ask="How would you improve a search that often misses the right document?" answer={<>&quot;First I collect the misses and sort them. If the pieces don&apos;t say what they belong to, I add title and heading. If questions contain numbers or names, I filter by them, or add a search by words. I combine two searches by their places, with reciprocal rank fusion. After each change I measure again, for each kind of question, because a change that helps one kind can hurt another.&quot;</>}
    more={[
      ["Do you need Elasticsearch for hybrid search?", "Not at the beginning. Postgres has full text search and, with pgvector, vectors, so both run in one query with the permissions. A search engine pays off with many documents, several languages or special ranking wishes."],
      ["Should a model rewrite the question first?", "In a chat, yes: \"and for the other one?\" can't be searched. A small model turns it into a complete question. For single questions it adds time and cost, so I measure whether it helps."],
      ["Client: why does it find the document in the old system and not here?", "Old systems search by words, and people have learned the right words. I'd take the queries from the old log as test questions. If a person finds something with a code, our search has to find it, too."]]}
    keep="Combine places, not scores. And what you know exactly is a filter, not a search." /> },
]} />;

const Rerank = () => <Story id="p-l6-rerank" screens={[
  { h: "The problem: it was found, in ninth place", need: ["top", "why"], next: "A second look", body: <>
    <p>You send the first five results to the model. How often is the right passage a little further down?</p>
    <RecallBench k="top" note="The same hybrid search. Only the number of results that count is different." runs={[{ name: "First 5", method: "both", top: 5 }, { name: "First 10", method: "both", top: 10 }, { name: "First 20", method: "both", top: 20 }]} />
    <Reveal k="why" label="Explain the result">
      <p>75% in the first five, 88% in the first ten, 92% in the first twenty. So the search does find most passages, but orders them badly. The gap between 5 and 20 is what a better order could gain. If it were small, reranking would be useless.</p></Reveal>
  </> },
  { h: "A second, more careful look", need: ["two"], next: "Is it worth it?", body: <>
    <p>A <b>reranker</b> is a model that gets the question and <i>one</i> passage together and says how well they fit. It reads both, so it notices that a clause belongs to another contract. Why don&apos;t you use it for everything from the start?</p>
    <Guess k="two" right={0} o={[
      ["It has to run once per passage", <p key="1">Yes. An embedding of a passage is calculated once and compared in microseconds. A reranker runs the model for every pair of question and passage. For 20 candidates that&apos;s fine, for 300,000 it isn&apos;t. So: a quick search for 20 to 100 candidates, then the careful order.</p>],
      ["It only works in English", <p key="2">There are models for many languages.</p>],
      ["It can't read contracts", <p key="3">Contracts are normal text for it.</p>]]} />
    <Table head={["What reorders", "Good", "Price"]} rows={[
      ["A reranking model", "Made for this, quick", "Another model or provider"],
      ["A small language model: \"which of these 20 fit?\"", "No new provider, you can explain rules", "Slower, and the answer has to be checked"],
      ["Nothing: send 20 passages", "Simplest. Models can ignore a lot", "More tokens per question, and more similar clauses to mix up"]]} />
  </> },
  { h: "Is it worth it?", need: ["order"], next: "Interview", body: <>
    <p>Anthropic published a test in 2024, about its own method, so read it as the result of a vendor. It counts how often the right passage was missing in the first 20:</p>
    <Rows name="missing in the first 20" head={["search", "missing"]} rows={[["embeddings", "5.7%"], ["with a line of context per piece", "3.7%"], ["and search by words", "2.9%"], ["and a reranker", "1.9%"]]} />
    <p>Your search takes 80 ms, and a reranker would add 300. Where do you begin?</p>
    <Guess k="order" right={1} o={[
      ["With the reranker, it is the strongest model", <p key="1">It can only reorder what was found. What is missing in the 20 candidates stays missing.</p>],
      ["With the pieces, then the searches", <p key="2">Yes. The context line costs nothing at question time and brought the most, there and here. Then comes the second search. A reranker is the last step, if the measurement shows a gap between 5 and 20.</p>],
      ["With a larger embedding model", <p key="3">Possible, and it means calculating everything again. First repair the text that it gets.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="What does a reranker do, and when do you add one?" answer={<>&quot;The first search has to be quick, so it compares prepared vectors or words. A reranker then reads the question together with each of the 20 to 100 best candidates and orders them again. I add it when I can measure that the right passage is often in the first 20 and not in the first 5. It costs some hundred milliseconds and a further model, and it can&apos;t bring back what the first search missed.&quot;</>}
    more={[
      ["How many passages do you send to the model?", "As few as needed for the hardest kind of question. Rules with exceptions need at least two. I measure 3, 5, 10 and 20 with the whole system, because more passages raise the chance that the right one is there, and also that a wrong one is used."],
      ["What is agentic search?", "The model gets the search as a tool and calls it several times: it reads results, changes the words, follows a reference to clause 6. Strong for difficult questions, slower and more expensive for simple ones. The same quality of pieces and filters is needed."],
      ["Reranking makes every answer 400 ms slower. The product manager complains.", "I'd show how many answers become right by it, and use it only for questions where the first search isn't clear, for example when the best results are close to each other."]]}
    keep="A reranker improves the order. It can't find what the search has missed."><p className="small">Source: <a href="https://www.anthropic.com/engineering/contextual-retrieval">Anthropic, Contextual Retrieval, 2024</a>, a test of the vendor.</p></Interview> },
]} />;

const Measure = () => <Story id="p-l6-measure" screens={[
  { h: "The problem: \"it finds everything\", with five questions", need: ["kinds", "why"], next: "The measure", body: <>
    <p>A demo with five questions works perfectly. All five were asked by the person who built it. Now measure 48 questions, sorted by kind:</p>
    <KindTable k="kinds" />
    <Reveal k="why" label="Explain the result">
      <p>The total of 77% hides everything important. With the filter, contract numbers reach 92%. Questions in other words stay at 58%, and no method on this page changes that. If your users ask like this, you know where to work: a stronger embedding model, better context, or a reranker.</p>
      <p>And whoever only tests with contract numbers believes that the search is nearly perfect.</p></Reveal>
  </> },
  { h: "Recall at k", need: ["need"], next: "Write it", body: <>
    <p><b>Recall at 5</b> asks: are the passages that the answer needs among the first five? It checks the search alone, without a language model, so it costs nothing and gives the same result each time. This question needs two passages:</p>
    <p>&quot;Northgate brought the shelving to our shop in Glasgow three days late. Can we deduct something?&quot;</p>
    <p>The search finds clause 6, the deduction for late delivery. Clause 10 says that Scotland has five additional days, and it is missing. How do you count this?</p>
    <Guess k="need" right={2} o={[
      ["As found", <p key="1">Then the measure is satisfied, and the answer is &quot;yes, 1%&quot;. That&apos;s wrong.</p>],
      ["As half found", <p key="2">Some measures do that. For a person who acts on the answer, half is wrong.</p>],
      ["As not found", <p key="3">Yes, if all passages are needed for a correct answer. So write down <i>all</i> of them for each test question. Rules with exceptions are the most dangerous ones, because the answer sounds right.</p>]]} />
    <p>Recall is about missing something. <b>Precision</b> is about how many of the results are useful. For a model that reads five passages, a missing one is usually worse than a useless one.</p>
  </> },
  { h: "Write it", next: "Questions without an answer", body: <Lab id="l6-recall"><p>The function that decides about every change in this lesson.</p></Lab> },
  { h: "Questions without an answer", need: ["score", "whyscore"], next: "Where do questions come from?", body: <>
    <p>A search always returns something. &quot;Does any contract allow payment in bitcoin?&quot; Look at the score of the best hit, and compare it with a question that has an answer:</p>
    <SearchBox k="score" how="titled" methods={["meaning"]} best={1} starts={["Does any contract allow payment in bitcoin?", "Which food can we reject because it is too warm?", "Who guarantees fair salaries for its workers?"]} />
    <Reveal k="whyscore" label="Explain the result">
      <p>The bitcoin question has the highest score of the three, 0.65, and there is no answer. In our data, the best scores of questions without an answer go from 0.31 to 0.65, those with an answer from 0.30 to 0.75. <b>No threshold separates them.</b></p>
      <p>So the search can&apos;t decide that something doesn&apos;t exist. The model has to read the passages and be allowed to say &quot;not found&quot;. Test this with your own questions: 10 to 20% of the test set should have no answer.</p></Reveal>
  </> },
  { h: "Where do the questions come from?", need: ["from"], next: "Interview", body: <>
    <Buckets k="from" groups={["Good source", "Be careful"]} items={[
      { t: <>The search log of the old system, especially searches without a click</>, a: 0, why: "Real words of real people, with their typing errors." },
      { t: <>Ask the people who answer these questions today for the last twenty</>, a: 0, why: "They also know which passages are needed, and which exceptions are often forgotten." },
      { t: <>A model writes a question for each clause</>, a: 1, why: "Quick, and too easy: it uses the words of the clause. Useful for a start, if you ask for other words and check them." },
      { t: <>Only questions that the system answers well</>, a: 1, why: "A test that can't fail. Every wrong answer from production belongs in the set." }]} />
    <p>50 questions with their passages are one or two days of work with an expert. It is the most valuable file of the project: with it, you can change model, database and provider and know within a minute whether it got better.</p>
  </> },
  { h: "Interview", body: <Interview ask="How do you evaluate a RAG system?" answer={<>&quot;In two parts. For the search, I have questions with all the passages they need, and measure recall at the number of passages that I send, for each kind of question. This is quick and free. For the answers, I check with code whether each quote is really in its source, and with people or a tested judge whether the statement follows from it. Some questions have no answer, and there I count how often the system says so. Both run before each change.&quot;</>}
    more={[
      ["Recall is 77%. Is that good?", "It depends on the kinds and on what a miss costs. If the misses are rare questions and the system says \"not found\", it can be useful today. If it misses exceptions and answers anyway, it's dangerous at 95% as well."],
      ["The search is right and the answers are bad. What now?", "Look at the prompt with its passages, exactly as it was sent. Often too many similar passages are in it, or the question needs a calculation. Then fewer passages, clear labels, or code for the calculation."],
      ["What do you watch in production?", "How often \"not found\" is the answer, which passages are used, thumbs down, and questions that are asked again in other words. Every week I read a sample, because nobody reports a wrong answer that sounds good."]]}
    keep="Test the search alone, by kind of question. Count a rule without its exception as not found." /> },
]} />;

const Job = () => <Story id="p-l6-job" screens={[
  { h: "The problem: a quote that nobody checked", need: ["quote", "why"], next: "From search to answer", body: <>
    <p>The assistant shows a quote with each answer. Users trust it because of that. But the quote is also written by the model. Check four answers with a few lines of code:</p>
    <QuoteBench k="quote" />
    <Reveal k="why" label="Explain the result">
      <p>The code searches the quote word for word in the contract that the answer names. A changed number, a wrong contract and an invented one are found, for free and every time.</p>
      <p>What it can&apos;t see: whether the quote really answers the question, and whether an exception is missing. That is a task for the evaluation and for people.</p></Reveal>
  </> },
  { h: "From search to answer", need: ["prompt"], next: "Permissions", body: <>
    <p>This is everything that the model gets. Press the button to see it. If you have added a key, you can send it to a real model:</p>
    <AnswerBox k="prompt" q="Northgate brought the shelving to our shop in Glasgow three days late. Can we deduct something under CT-2291?" />
    <p>Three details matter: each passage has a label with its source, the model must quote, and it has a fixed text for &quot;not found&quot; that your code can recognise. Passages are also untrusted text. If somebody can write into your documents, they can write instructions. That&apos;s the subject of lesson 7.</p>
  </> },
  { h: "Permissions belong in the query", need: ["perm"], next: "In Postgres", body: <>
    <p>The purchasing team may see all contracts, a shop manager only those of their shop. Where do you check this?</p>
    <Guess k="perm" right={1} o={[
      ["In the prompt: \"don't reveal contracts of other shops\"", <p key="1">The text is then already in the request. One clever question, and it&apos;s in the answer.</p>],
      ["In the search query itself", <p key="2">Yes: <code>where</code> comes before the ranking, so a forbidden passage is never a candidate. If you search first and remove afterwards, perhaps nothing is left of the five results. More in <a href="#db-assistant">Design: AI assistant</a>.</p>],
      ["After the answer, with a filter for names", <p key="3">Then you would have to recognise every fact that comes from a forbidden document.</p>]]} />
  </> },
  { h: "In Postgres", need: ["sql"], next: "Tools", body: <>
    <p>Everything from this lesson in one table and one query: words, meaning, filter, permission and fusion. It needs the extension pgvector:</p>
    <Code file="hybrid.sql">{snippets["hybrid.sql"]}</Code>
    <p>The query takes 30 candidates from each search. Why not only five?</p>
    <Guess k="sql" right={0} o={[
      ["A piece in place 9 of both lists can win", <p key="1">Yes. With only five from each list, the fusion never sees it. 20 to 100 candidates are usual, and they cost almost nothing.</p>],
      ["Postgres is quicker with 30", <p key="2">It&apos;s a little slower, but not noticeably.</p>],
      ["The model needs 30 passages", <p key="3">The model gets the final five. The candidates are only for the combination.</p>]]} />
  </> },
  { h: "Which tool?", need: ["tool"], next: "Interview", body: <>
    <Table head={["Tool", "What it does", "When"]} rows={[
      ["Postgres with pgvector", "Words, vectors, filters and permissions in one place", "The start of nearly every project"],
      ["Elasticsearch, OpenSearch", "Strong search by words, many languages, also vectors", "Already in the company, or search is the product"],
      ["Qdrant, Pinecone, Weaviate and others", "Only vectors, at a large scale", "Very many vectors, and Postgres was measured and is too slow"],
      ["Search service of a provider", "Upload files, ask questions", "A quick test. Look at how it cuts, filters and shows sources"]]} />
    <p>A client wants an assistant for 2,000 documents by the end of the month. They already have Postgres. What do you suggest?</p>
    <Guess k="tool" right={1} o={[
      ["A vector database, because it is made for this", <p key="1">2,000 documents are perhaps 40,000 pieces. That&apos;s small. You&apos;d get a second system to keep in step, and permissions in two places.</p>],
      ["The Postgres that they already have", <p key="2">Yes. No new contract, no new backup, and the time goes into good pieces and test questions, which decide the quality.</p>],
      ["Fine-tune a model with the documents", <p key="3">No sources, no permissions, and each change needs a new training.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="Design an assistant that answers questions about our contracts." answer={<>&quot;First I ask how many there are, who may see which one, and what a wrong answer costs. Contracts are cut by clause, and each piece carries number, supplier and version. A question with a number is a filter, the rest is a hybrid search in Postgres, always with the permissions in the query. The model answers only from the passages, with quotes that code checks, or says &apos;not found&apos;. If a clause refers to another one, I load the whole contract. And before anybody uses it, 50 real questions show how often the passages are found.&quot;</>}
    more={[
      ["How do you keep the index up to date?", "Loading a document is a job: extract, cut, embed, and replace the old pieces in one transaction. A version and a date are stored with each piece. A daily comparison finds documents that are missing or were deleted."],
      ["Can it compare all contracts, for example \"who has the best payment terms\"?", "Not with a search for the best five. I extract the important values once per contract into columns, with the checks from lesson 2, and then it's a normal query. The search is for the questions that nobody has foreseen."],
      ["What do you tell the client about errors?", "The measured number for each kind of question, and three examples of failures. I also say what the system does in these cases: it shows the source, it says \"not found\", and important decisions stay with a person."],
      ["What does it cost per question?", "Search and embedding are nearly free. The answer dominates: some thousand tokens in, some hundred out, so one to a few cents with a strong model. I log it per question from the first day."]]}
    keep="Permissions and exact values in the query, quotes checked by code, and a way to say that it isn't there." /> },
]} />;

const quiz: Question[] = [
  { id: "l6q.1", part: "l6-why", q: "The assistant gives a wrong delivery date, with a link to a real document. What do you look at first?", o: [
    ["The passages that were sent to the model for this question.", "They show at once whether the search or the answer failed.", true],
    ["The system prompt, and whether it says to be careful with dates.", "If the right passage was missing, no sentence in the prompt can help."],
    ["The model, because a stronger one makes fewer mistakes.", "A stronger one also answers from what it gets."]] },
  { id: "l6q.2", part: "l6-skip", q: "A client has one product manual with 25,000 tokens and about 300 questions per hour. What do you build?", o: [
    ["The whole manual in the prompt, with caching.", "Half a cent per question, and nothing can be missed.", true],
    ["A vector database with small pieces.", "More work, about four times the cost per question here, and it can miss something."],
    ["A fine-tuned model that knows the manual.", "It wouldn't know it reliably, and the next version of the manual needs a new one."]] },
  { id: "l6q.3", part: "l6-skip", q: "\"How many of our 900 contracts end this year?\" The search returns five contracts, and the model answers \"five\". What was the mistake?", o: [
    ["Counting needs all contracts, so it needs a column and SQL.", "Extract the end date once per contract, then count.", true],
    ["The search should have returned 50 results.", "Then the answer would be 50 at most. A search returns the best few, never all."],
    ["The model can't count to more than five.", "It counted correctly what it was given."]] },
  { id: "l6q.4", part: "l6-chunk", q: "Your pieces are single paragraphs from 400 policies. The right topic is found, but often from the wrong policy. What helps most?", o: [
    ["Put the title of the policy and the heading into each piece.", "Then the piece itself says where it belongs, for both kinds of search.", true],
    ["Make the pieces smaller, so that they are more precise.", "They'd be even more anonymous."],
    ["Return 20 pieces, so that the right policy is among them.", "It may be. But now the model has to choose among similar paragraphs without names."]] },
  { id: "l6q.5", part: "l6-words", q: "Technicians search for \"E-4417\". The search by meaning returns articles about other error codes. Why?", o: [
    ["Codes look alike to an embedding model.", "It has learned meanings of words. Add a search by words, or a filter for the code.", true],
    ["The vectors have too few dimensions.", "More of them hardly help with a code that the model has never learned."],
    ["The articles have to be embedded again.", "The same model gives the same vectors."]] },
  { id: "l6q.6", part: "l6-hybrid", q: "A colleague combines two searches by adding their scores. The search by meaning seems to have no influence. What do you suggest?", o: [
    ["Combine the places in the two lists.", "The scores have different scales, the places don't.", true],
    ["Multiply the second score by 20.", "It may look right today. The scores of BM25 change with every question and document."],
    ["Remove the search by meaning, it isn't needed.", "It was never really used, so you don't know."]] },
  { id: "l6q.7", part: "l6-rerank", q: "Recall is 78% at 5 and 79% at 50. Somebody wants to add a reranker. What do you say?", o: [
    ["It can hardly gain anything. The missing passages aren't among the 50.", "A better order needs something to order. Work on the pieces and the search.", true],
    ["Good idea, a reranker always improves the results.", "At best by one point here, for more time and cost."],
    ["Take 200 candidates, then the reranker has more to do.", "First measure recall at 200. Probably the same passages are missing."]] },
  { id: "l6q.8", part: "l6-measure", q: "Users ask about things that aren't in the documents. How do you prevent invented answers?", o: [
    ["The model may say \"not found\", and test questions without an answer check it.", "Only somebody who reads the passages can see that the answer isn't there.", true],
    ["Results below a score of 0.5 are thrown away.", "In our data, wrong and right results have the same scores."],
    ["The search returns nothing if it isn't sure.", "A search always has a nearest neighbour. It doesn't know what \"sure\" means."]] },
  { id: "l6q.9", part: "l6-job", q: "Every answer has a quote. What do you check with code?", o: [
    ["Whether the quote is word for word in the named document.", "This finds changed numbers, wrong sources and inventions.", true],
    ["Whether the quote is long enough to be convincing.", "Length proves nothing."],
    ["Whether the model says that it is sure about the quote.", "That is also only text."]] },
  { id: "l6q.10", part: "l6-job", q: "A shop manager must not see the contracts of other shops. Where is this enforced?", o: [
    ["In the condition of the search query, before the ranking.", "Then a forbidden passage never reaches the model.", true],
    ["In the list of results, before they go to the model.", "Nothing leaks, but perhaps nothing useful is left of the five results."],
    ["In the instructions of the model.", "Text is not a lock."]] },
];

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
const parts: Part[] = [
  part("l6-why", "The wrong source", "The answer has a source, and is wrong", "What a search for a model has to do, and how to see which half has failed.", <Wrong />),
  part("l6-skip", "Skip it?", "When you don't need a search", "Often the documents fit into the prompt, or the question names what it wants.", <Skip />),
  part("l6-chunk", "Chunks", "What is one result?", "How you cut documents decides more than which search you use.", <Chunks />),
  part("l6-words", "Words or meaning", "Search by words, search by meaning", "Two ways to compare a question with a text, and where each one is blind.", <Meaning />),
  part("l6-hybrid", "Hybrid search", "Two searches together", "How to combine them, when it helps, and why a filter is often better.", <Hybrid />),
  part("l6-rerank", "Reranking", "A second look at the results", "When the right passage is found, but too far down.", <Rerank />),
  part("l6-measure", "Measure it", "Measure the search alone", "One number per kind of question, and questions that have no answer.", <Measure />),
  part("l6-job", "On the job", "On the job: from search to answer", "Quotes checked by code, permissions, Postgres, and which tool to choose.", <Job />),
  { id: "l6-quiz", nav: "Quiz", title: "Lesson 6 quiz", body: <>
    <p className="lead">Ten situations from real projects. Each one leads back to the part that explains it.</p>
    <Quiz prefix="l6q." questions={quiz} names={{ "l6-why": "The wrong source", "l6-skip": "Skip it?", "l6-chunk": "Chunks", "l6-words": "Words or meaning", "l6-hybrid": "Hybrid search", "l6-rerank": "Reranking", "l6-measure": "Measure it", "l6-job": "On the job" }} />
  </> },
  { id: "l6-project", nav: "Project", title: "Your project: the contracts", keep: "Done when you can say, for each kind of question, how often all needed passages are found, and every quote is checked by code.", body: <>
    <p className="lead">Your assistant knows what is on an invoice and what was paid. Now it learns <i>why</i> a payment may be shorter: a discount, a deduction for late delivery, an exception in clause 10.</p>
    <Todo id="l6t" items={[
      <>Write 30 supplier contracts, or let a model write them and check them. Use different words for the same rule, and give five of them an exception. No real contracts of a client.</>,
      <>Write 60 questions with all the passages they need. At least 10 need two passages, and at least 10 have no answer.</>,
      <>First version without a search: load the contract by its number, and put it into the request. Note how many of the 60 questions this already solves.</>,
      <>Second version: cut by clause, add number and supplier, use <code>hybrid.sql</code>. Measure with your <code>recallAt</code> after each change, and keep the table.</>,
      <>Let the assistant explain a short payment with a quote. Check the quote with code. If it isn&apos;t found, a person gets the case.</>,
      <>Put the table &quot;kind of question, found before, found after&quot; into your README, with three questions that still fail.</>]} />
    <Box><p><b>For a client:</b> &quot;I test your documents with 50 of your questions&quot; is a good first contract of one week. The client gets a table with what can be found today and what can&apos;t, and three recommendations. They can use it even if they build with somebody else.</p><p><b>For an interview:</b> tell it as a story with numbers. &quot;The search found 23% of the passages. I didn&apos;t change the model. I added one line to each piece, and it was 75%.&quot; Use your own numbers.</p></Box>
    <h2>Say it out loud</h2>
    <Aloud items={[
      ["Your assistant said that a deduction is allowed, and it was wrong. What happened?", "The search found the rule and missed the exception in another clause. I noticed it because my test questions list all needed passages. The repair was to load the special conditions of the same contract whenever a rule is found, and to add ten such questions to the test set."],
      ["Which vector database do you use?", "Postgres with pgvector, because contracts, permissions and vectors belong together and there are few of them. I'd change when I measure that it's too slow. The quality came from the pieces and the test questions, and these would move with me."],
      ["How do you explain to a client that 80% found is enough, or isn't?", "I show what happens in the other 20%. If the system says \"not found\" and a person searches as before, 80% saves time from the first day. If it answers wrongly and nobody notices, it isn't ready, also at 95%."]]} />
    <h2>Where this comes from</h2>
    <ul>
      <li><a href="https://www.anthropic.com/engineering/contextual-retrieval">Anthropic, Contextual Retrieval, 2024</a>, with the test of a vendor</li>
      <li><a href="https://arxiv.org/abs/2405.20362">Legal research tools and invented answers, 2024</a></li>
      <li><a href="https://arxiv.org/abs/2508.21038">On the theoretical limits of embedding-based retrieval, 2025</a></li>
      <li><a href="https://github.com/pgvector/pgvector">pgvector</a> and <a href="https://www.postgresql.org/docs/current/textsearch.html">full text search in Postgres</a></li></ul>
    <p className="small">Checked in December 2026. Of the papers, I read the abstracts. All other numbers in this lesson are measured on this page, with invented contracts and a small open model. Your documents will give other numbers.</p>
  </> },
];
export const lesson6: Lesson = { n: 6, title: "Retrieval, and when to skip it", about: "Chunks, search by words and by meaning, reranking, and how to measure what is found.", parts };
