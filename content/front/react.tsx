import { Code, Table } from "@/components/blocks";
import { Keys, PageBench, RenderBench, SearchBench } from "@/components/fe";
import { Lab } from "@/components/lab";
import { Buckets, Guess, Hunt, Interview, Reveal, Story } from "@/components/story";
import type { Part } from "../types";

const Sources = ({ children }: { children: React.ReactNode }) => <p className="small">Sources: {children}. Checked in December 2026 through a web search that quotes them. I couldn't open the pages from here.</p>;

const Render = () => <Story id="p-render" screens={[
  { h: "The problem: typing gets slow", need: ["bench", "why"], next: "What a render is", body: <>
    <p>A search field stands above a list with 200 rows. The list doesn't change while typing, but the letters appear with a delay. Count how often a row is rendered for ten letters:</p>
    <RenderBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>When state changes, React calls the component that owns it <i>and everything below it</i> again. With the state above the list, ten letters cause 2,000 calls. With <code>memo</code>, React skips a row whose props are the same. The third variant is the simplest: the state is where it's used, so the list isn't concerned at all.</p></Reveal>
  </> },
  { h: "What a render is", need: ["dom"], next: "When does it render?", body: <>
    <p>A <b>render</b> is a call of your function. It returns a description of the page. React compares it with the previous one (<b>reconciliation</b>) and changes only the differences in the DOM (<b>commit</b>). A component renders 100 times and returns the same each time. How often does the DOM change?</p>
    <Guess k="dom" right={0} o={[
      ["Never", <p key="1">Yes. So a render alone is often cheap, and "too many renders" is only a problem if you can measure it. Expensive are large lists and heavy calculations in the function.</p>],
      ["100 times", <p key="2">That would make React pointless. The comparison finds no difference.</p>]]} />
    <p>Because React may call your function at any time, also twice, it must be <b>pure</b>: the same input gives the same output, with no requests, no timers and no changes outside.</p>
  </> },
  { h: "When does a component render?", need: ["when"], next: "Memoisation", body: <>
    <Buckets k="when" groups={["It renders", "It doesn't"]} items={[
      { t: <>Its parent renders, its props are the same</>, a: 0, why: "Without memo, yes. Equal props alone don't prevent it. This surprises many people." },
      { t: <><code>setCount(5)</code>, and count is already 5</>, a: 1, why: "React compares with Object.is and normally stops there." },
      { t: <>A context that it reads gets a new value</>, a: 0, why: "Every reader renders, wherever it is. So a context with value={{ user, theme }} creates a new object, and with it renders, each time the provider does." },
      { t: <>A variable outside of React changes</>, a: 1, why: "React doesn't know about it. For external data, there's useSyncExternalStore, and state libraries use it." }]} />
  </> },
  { h: "Memoisation, and when to use it", need: ["memo"], next: "Interview", body: <>
    <p>You wrap the list in <code>memo</code>, and it still renders with every letter:</p>
    <Code>{`<List items={items} onDelete={(id) => remove(id)} />`}</Code>
    <Guess k="memo" right={1} o={[
      ["memo only works for small components", <p key="1">The size doesn't matter.</p>],
      ["onDelete is new in every render", <p key="2">Yes. It's a new function each time, and a new reference is a changed prop. <code>useCallback</code> keeps the function, <code>useMemo</code> keeps a calculated value.</p>],
      ["items must be a string", <p key="3">An array is fine, as long as it is the same array.</p>]]} />
    <p>Since October 2025, there is a stable <b>React Compiler</b> that adds this memoisation while building. In a project that uses it, you rarely write <code>useMemo</code> and <code>useCallback</code> by hand. It relies on your components being pure. And you still have to understand the idea, because old code and interviews are full of it.</p>
  </> },
  { h: "Interview", body: <Interview ask="When does React re-render, and how do you deal with slow renders?" answer={<>"A component renders when its state changes, when its parent renders, or when a context it reads changes. A render only calls the function. The DOM changes only where the result is different. If something is slow, I measure with the React Profiler first. Then I move state down to where it is used, or pass the expensive part as children. After that come memo and stable props, or the React Compiler, and for long lists showing only the visible rows."</>}
    more={[
      ["What does \"pass it as children\" change?", "The component with the state gets the expensive part as a prop. When its state changes, children is still the same object from the parent, so React skips it."],
      ["What does startTransition do?", "It marks an update as not urgent. Typing stays quick, and the large list is rendered in the background and can be interrupted. It doesn't make the work smaller."],
      ["Why are hooks not allowed inside conditions?", "React identifies state by the order of the calls. If one is left out in some renders, all following ones get the state of their neighbour."],
      ["What are Server Components?", "Components that run only on the server. They can read the database directly, and their code isn't sent to the browser. They have no state and no events. For those, a part marked with \"use client\" is placed inside."]]}
    keep="State renders everything below it. Put it as low as possible, and measure before you memoise."><Sources><a href="https://react.dev/blog/2025/10/07/react-compiler-1">React Compiler 1.0</a></Sources></Interview> },
]} />;

const State = () => <Story id="p-state" screens={[
  { h: "The problem: the note belongs to the wrong person", need: ["keys", "why"], next: "Too much state", body: <>
    <p>A list with a note for each person. Remove Anna, first with the index as key, then with the id:</p>
    <Keys k="keys" />
    <Reveal k="why" label="Explain the result">
      <p>React uses the <b>key</b> to recognise which row is which. With the index, the first row stays the first row and keeps its state: "note for Anna" is now next to Ben. With the id, the state goes with the person. In a real product, this is a text in the wrong field or a check mark at the wrong invoice.</p>
      <p>The index is only fine for lists that never change their order and have no state.</p></Reveal>
  </> },
  { h: "Too much state", need: ["derive"], next: "Where does state live?", body: <>
    <p>Everything that can be calculated from other state is not state. Press the lines that shouldn't exist:</p>
    <Hunt k="derive" name="A shopping cart" rows={["const [items, setItems] = useState([]);", "const [total, setTotal] = useState(0);", "const [isEmpty, setIsEmpty] = useState(true);", "const [coupon, setCoupon] = useState('');", "useEffect(() => { setTotal(sum(items)); }, [items]);"].map((x) => [x])}
      bad={{ "1.0": "The total follows from the items: const total = sum(items). Two sources for one fact will disagree at some point.", "2.0": "const isEmpty = items.length === 0.", "4.0": "An effect that copies state into state. The component renders twice, and in between it shows the old total." }}
      fine="This is real state: nothing else in the component tells you its value." />
    <p>The same goes for states that exclude each other. <code>isLoading</code>, <code>isError</code> and <code>isDone</code> allow 8 combinations, and most are nonsense. One field is better: <code>status: "loading" | "error" | "done"</code>.</p>
  </> },
  { h: "Where does state live?", need: ["where"], next: "State libraries", body: <>
    <Buckets k="where" groups={["Component", "URL", "Server cache", "Global store"]} items={[
      { t: <>Is this menu open?</>, a: 0, why: "Nobody else needs to know." },
      { t: <>Filter, sorting and page of a table</>, a: 1, why: "Then a reload, the back button and a link to a colleague work. This is often forgotten." },
      { t: <>The list of orders from the API</>, a: 2, why: "It isn't your data. It's a copy that gets old. TanStack Query or SWR handle loading, errors, sharing and refreshing." },
      { t: <>The current workspace, theme or language</>, a: 3, why: "Needed in many places and rarely changed. A context is enough for this." },
      { t: <>The text in a form before sending</>, a: 0, why: "Local, or in a form library when it has many fields. If losing it would hurt, save a draft." }]} />
  </> },
  { h: "Do you need a state library?", need: ["lib"], next: "Interview", body: <>
    <p>A team stores everything from the API in Redux: loading flags, errors, lists, single objects. 3,000 lines. What do you suggest?</p>
    <Guess k="lib" right={1} o={[
      ["A more modern store such as Zustand", <p key="1">Fewer lines, the same problem: somebody has to decide by hand when data is old.</p>],
      ["Separate server data from client state", <p key="2">Yes. The API data goes into a query cache. What remains is usually so little that <code>useState</code>, the URL and a small context are enough. A store is worth it for real client state with many readers, such as an editor or a drawing tool.</p>],
      ["Put everything into one large context", <p key="3">Then every change renders all readers.</p>]]} />
  </> },
  { h: "Interview", body: <Interview ask="How do you decide where state belongs?" answer={<>"First I ask whether it's state at all or can be calculated. Then: who needs it? One component keeps it local, siblings get it from their common parent. What should survive a reload or be shared by link goes into the URL. Data from the server isn't client state but a cache, and I use a query library for it. A global store is left for the few things that many distant components read and change."</>}
    more={[
      ["What is prop drilling, and is it bad?", "Passing props through components that don't need them. Two levels are fine and easy to follow. With more, I first try composition with children, then a context."],
      ["When useReducer and not useState?", "If several values change together, or if the next state depends on the kind of event. The reducer is a pure function and easy to test."],
      ["How do you reset a form when the user selects another customer?", "With a different key: <Form key={customer.id} />. React then creates a new component with fresh state. That's safer than an effect that clears every field."],
      ["Controlled or uncontrolled inputs?", "Controlled if I need the value while typing, for example for live validation. Otherwise the browser can keep it, and I read it with FormData when the form is sent. That's less code and fewer renders."]]}
    keep="Don't store what you can calculate. Keys are identities, and server data is a cache." /> },
]} />;

const Fetching = () => <Story id="p-fetch" screens={[
  { h: "The problem: results for the wrong search", need: ["bench", "why"], next: "Effects", body: <>
    <p>A search field asks the server with every letter. The user types "bern" and sometimes gets the results for "be". Try three variants:</p>
    <SearchBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>Answers don't arrive in the order of the questions. "be" matches the most, takes the longest, and overwrites the right result at the end. This is a <b>race condition</b> in the browser, and on your fast connection you never see it.</p>
      <p>Ignoring old answers repairs the display. Waiting for a short pause (<b>debounce</b>) also saves two of three requests. You need both.</p></Reveal>
  </> },
  { h: "What effects are for", need: ["effect"], next: "Write it", body: <>
    <p>An <b>effect</b> connects a component with something outside of React, and its <b>cleanup</b> ends the connection. React runs the cleanup before the next effect and when the component disappears:</p>
    <Code>{`useEffect(() => {
  const stop = new AbortController();
  load(query, stop.signal).then(setResults, ignoreAbort);
  return () => stop.abort();   // the next query makes this one worthless
}, [query]);`}</Code>
    <Buckets k="effect" groups={["Effect", "No effect"]} items={[
      { t: <>Subscribe to a WebSocket while the page is open</>, a: 0, why: "An external system, with a clear beginning and end." },
      { t: <>Calculate the filtered list when the filter changes</>, a: 1, why: "Calculate it while rendering." },
      { t: <>Send an order after a click on "Buy"</>, a: 1, why: "It's caused by an event, so it belongs in the event handler. In an effect, it could run twice." },
      { t: <>Set the focus into a field when a dialog opens</>, a: 0, why: "The DOM is an external system for React. For dialogs, the dialog element does it for you." }]} />
  </> },
  { h: "Write it", next: "What a query library does", body: <Lab id="fe-latest"><p>The same idea without React: only the answer to the latest question counts.</p></Lab> },
  { h: "What a query library does for you", need: ["lib"], next: "Optimistic updates", body: <>
    <p>A component shows a user. Which of these cases does <code>useEffect</code> with <code>fetch</code> handle by itself?</p>
    <Buckets k="lib" groups={["By itself", "You have to write it"]} items={[
      { t: <>Two components need the same user: one request, not two</>, a: 1, why: "Deduplication by key." },
      { t: <>Show the known data at once when going back, and refresh it in the background</>, a: 1, why: "This is called stale-while-revalidate. It makes an app feel fast." },
      { t: <>Try again after a network error</>, a: 1, why: "With a pause and a limit." },
      { t: <>Load the list again after an order was changed</>, a: 1, why: "Invalidation: \"everything with the key orders is old\"." },
      { t: <>Run the function after the component is on the screen</>, a: 0, why: "That's all it does." }]} />
    <p>So for data from an API, use TanStack Query, SWR or what your framework offers. The rest of your effects will be few.</p>
  </> },
  { h: "Optimistic updates", need: ["opt"], next: "Interview", body: <>
    <p>A click on "Like" should be visible at once, not after 300 ms. With an <b>optimistic update</b>, you show the expected result and correct it if the server refuses. Where is that a good idea?</p>
    <Buckets k="opt" groups={["Optimistic", "Wait for the server"]} items={[
      { t: <>Like, mark as read, move a card on a board</>, a: 0, why: "Nearly always successful, harmless if not, easy to undo." },
      { t: <>Pay</>, a: 1, why: "\"Paid\" and two seconds later \"sorry, no\" destroys trust. Show honestly that it's running." },
      { t: <>Send a chat message</>, a: 0, why: "Show it at once, marked as \"sending\". If it fails, it stays there with \"try again\". Never lose the text." },
      { t: <>Delete a customer with all data</>, a: 1, why: "Can't be undone. Ask before, then wait." }]} />
  </> },
  { h: "Interview", body: <Interview ask="How do you load data in a React app?" answer={<>"If the framework allows it, on the server, so the data is in the first HTML. In the browser I use a query library, which caches by key, avoids duplicate requests, repeats failed ones and refreshes in the background. Each view has four states that I design: loading, empty, error and data. If I write it by hand, I cancel or ignore old requests in the cleanup of the effect, because answers can arrive in the wrong order."</>}
    more={[
      ["What is a request waterfall?", "A component loads, shows its child, and only then the child begins to load. Each level adds a round trip. I start requests in parallel at the top, in the route or on the server."],
      ["Why does the effect run twice during development?", "React's strict mode mounts every component twice in development to find missing cleanups. If that causes a problem, the cleanup is wrong. In production it runs once."],
      ["Spinner or skeleton?", "Below about 300 ms, nothing: a short flash is worse. For longer times a skeleton with the size of the content, so that nothing jumps. For an action that the user started, a sign at the button."],
      ["How do you undo a failed optimistic update?", "I keep the state from before and put it back on an error, together with a message. And after success, I load the real state, because the server may have changed more than I expected."]]}
    keep="Answers arrive in any order. Cancel or ignore the old ones, and let a library handle the cache."><Sources><a href="https://react.dev/learn/synchronizing-with-effects">React, Synchronizing with Effects</a></Sources></Interview> },
]} />;

const Where = () => <Story id="p-where" screens={[
  { h: "The problem: an empty page for a second", need: ["bench", "why"], next: "Which one when?", body: <>
    <p>The same page can be created in different places: in the browser, on a server for each request, or once at build time. Compare when the user <i>sees</i> the content and when they can <i>use</i> it:</p>
    <PageBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>A <b>single-page application</b> (SPA) sends nearly empty HTML. The user waits for the JavaScript and then for the data. With <b>server-side rendering</b> (SSR), the content is in the HTML, but the buttons work only after the JavaScript has run. The visible page is connected with its code, which is called <b>hydration</b>.</p>
      <p>Less JavaScript helps in all cases. That's the idea of Server Components: parts without interaction send no code.</p></Reveal>
  </> },
  { h: "Which one when?", need: ["which"], next: "Hydration errors", body: <>
    <Table head={["Method", "HTML is created", "Good for", "Price"]} rows={[
      ["SPA", "In the browser", "Tools behind a login", "Late first content, weak for search engines"],
      ["SSR", "For each request", "Personal or often changing public pages", "A server that has to be fast and available"],
      ["SSG", "At build time", "Docs, blogs, marketing", "Changes need a new build"],
      ["ISR", "At build time, renewed after n seconds", "Shops with many products", "Somebody sees the old version for a moment"]]} />
    <Buckets k="which" groups={["SPA", "SSR", "SSG / ISR"]} items={[
      { t: <>An internal dashboard for 40 employees</>, a: 0, why: "No search engine, fast computers, long sessions. The simplest operation: static files." },
      { t: <>The documentation of an API</>, a: 2, why: "The same for everybody, rarely changed. Fastest and cheapest." },
      { t: <>Search results of a travel site, with current prices</>, a: 1, why: "Different for each search, must be fast, and should be found." },
      { t: <>50,000 product pages, the price changes once a day</>, a: 2, why: "Created once and renewed when needed. The price in the checkout comes from the server anyway." }]} />
  </> },
  { h: "Hydration errors", need: ["mis"], next: "Interview", body: <>
    <p>The console says "Hydration failed because the server rendered HTML didn't match the client". Which line causes it?</p>
    <Guess k="mis" right={1} o={[
      [`<p>{user.name}</p>`, <p key="1">The name comes from the same data on both sides.</p>],
      [`<p>{new Date().toLocaleTimeString()}</p>`, <p key="2">Yes. The server renders another time, in another time zone and language, than the browser. The same goes for <code>Math.random()</code>, <code>localStorage</code> and <code>typeof window</code>. Show such values after mounting, or pass them from the server as data.</p>],
      [`<p>{items.length}</p>`, <p key="3">The same data, the same number.</p>]]} />
    <p>React compares the first render in the browser with the HTML from the server. If they differ, it throws the HTML away and creates it again, and the advantage of the server is lost.</p>
  </> },
  { h: "Interview", body: <Interview ask="SSR, SSG or SPA: how do you choose?" answer={<>"I ask three things: does the page have to be found by search engines or be visible quickly for new visitors, is it the same for everybody, and how often does it change? The same for all and rarely changed: static, on a CDN. Public and different per request: server-rendered. Behind a login with much interaction: an SPA is fine and simple to run. Frameworks let me choose per page, so a product can have a static home page, server-rendered search and an app inside."</>}
    more={[
      ["What does SSR not solve?", "The JavaScript is still loaded and executed. If it's large, the page looks ready and doesn't react. So the amount of code matters in every variant."],
      ["What is streaming SSR?", "The server sends the frame of the page at once and slow parts later, in the same response. With Suspense, I mark which parts may come later."],
      ["Where does login information go with SSR?", "Into an HttpOnly cookie, because the server needs it for the first request. A token in localStorage isn't sent, so the server would render the page of a stranger."],
      ["Do you need Next.js?", "Not for a tool behind a login: Vite with a router is smaller and easier to understand. For public pages with server rendering, a framework saves a lot of work."]]}
    keep="Send content as HTML and as little JavaScript as possible. Choose per page, not per company." /> },
]} />;

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const react: Part[] = [
  part("fe-render", "How React renders", "How React renders", "What a render is, what triggers it, and when memoisation helps.", <Render />),
  part("fe-state", "State", "State: how much, and where", "Keys, derived values, the URL, server data, and when you need a library.", <State />),
  part("fe-fetch", "Loading data", "Loading data without wrong results", "Race conditions in the browser, effects, query libraries and optimistic updates.", <Fetching />),
  part("fe-where", "Where to render", "Browser, server or build time", "SPA, SSR, static pages and Server Components, and how to choose.", <Where />),
];
