import { Code, Table } from "@/components/blocks";
import { CopyBench, DelegateBench, EventBench, LayoutBench, LoopVarBench, Overflow } from "@/components/fe";
import { Lab } from "@/components/lab";
import { Buckets, Guess, Interview, Reveal, Story } from "@/components/story";
import type { Part } from "../types";

/* Parts in steps, see docs/writing-lessons.md. The experiments are in fe.ts and components/fe.tsx. */
const Paint = () => <Story id="p-paint" screens={[
  { h: "The problem: the same change, once fast and once slow", need: ["bench", "why"], next: "The way to the screen", body: <>
    <p>A table needs new column widths. The code goes through 1,000 elements, reads the width of each and sets a new one. Two variants with the same result:</p>
    <LayoutBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>The browser calculates sizes only when somebody needs them. If you change a style and then read a size, it has to calculate the whole layout <i>now</i>. In a loop, that happens 1,000 times. This is called <b>layout thrashing</b>. If you read everything first and write afterwards, it happens once.</p></Reveal>
  </> },
  { h: "From HTML to pixels", need: ["order"], next: "Smooth animations", body: <>
    <Table head={["Step", "Result", "Triggered by"]} rows={[
      ["Parse", "The DOM from the HTML, and the CSSOM from the CSS", "New HTML or CSS"],
      ["Style", "Which rules apply to which element", "Classes, hover"],
      ["Layout", "Position and size of every box", "width, font-size, new text"],
      ["Paint", "Colours, text and shadows as pixels", "color, box-shadow"],
      ["Composite", "The layers are put together, often on the GPU", "transform, opacity"]]} />
    <p>A <code>{"<script src=\"app.js\">"}</code> without other attributes stands in the head. What does the browser do when it gets there?</p>
    <Guess k="order" right={1} o={[
      ["It loads the script and continues with the HTML", <p key="1">That's what <code>defer</code> and <code>async</code> are for. With <code>defer</code>, scripts run in order after the HTML. With <code>async</code>, they run as soon as they are there. <code>type="module"</code> behaves like <code>defer</code>.</p>],
      ["It stops reading the HTML until the script has run", <p key="2">Yes, because the script could change the page with <code>document.write</code>. During this time, the user sees nothing. CSS also blocks the first paint, on purpose: otherwise the page would flash without styles.</p>],
      ["It runs the script at the end", <p key="3">Only with <code>defer</code> or as a module.</p>]]} />
  </> },
  { h: "Smooth animations", need: ["anim"], next: "Interview", body: <>
    <p>For 60 images per second, the browser has 16.7 ms for each. A side menu should slide in. Which property do you animate?</p>
    <Guess k="anim" right={2} o={[
      ["left", <p key="1">It changes the layout. The browser calculates positions again for each image, on the same thread as your JavaScript.</p>],
      ["width", <p key="2">Even more expensive: everything beside it moves as well.</p>],
      ["transform: translateX()", <p key="3">Yes. Only the last step is repeated, on a separate thread. The animation stays smooth even while JavaScript computes. The same is true for <code>opacity</code>.</p>]]} />
    <p>And respect <code>prefers-reduced-motion</code>: some people get dizzy from large movements.</p>
  </> },
  { h: "Interview", body: <Interview ask="How does the browser turn HTML into a page on the screen?" answer={<>"It parses the HTML into the DOM and the CSS into the CSSOM, combines them to find out the styles, calculates the layout, paints, and puts the layers together. Scripts without defer stop the parser, and CSS stops the first paint, so both decide how early something is visible. Later changes repeat only the necessary steps: a new width needs layout and paint, a transform only compositing. That's why I animate transform and opacity."</>}
    more={[
      ["What's the difference between reflow and repaint?", "Reflow, or layout, calculates positions and sizes again. Repaint only draws again, for example after a new colour. A reflow is always followed by a repaint."],
      ["What does requestAnimationFrame do?", "It calls a function right before the browser draws the next image. So changes are made once per image and not more often than they can be seen."],
      ["How do you find out why scrolling is not smooth?", "With a recording in the Performance panel, on a slow device or with a slowed CPU. I look for long tasks, and for layout and paint that repeat in each frame."],
      ["Which parts of the page can you exclude from the work?", "With content-visibility: auto, the browser skips layout and paint for areas that aren't visible. With contain, I promise that a part doesn't influence the rest."]]}
    keep="Read first, then write. Animate only transform and opacity." /> },
]} />;

const Js = () => <Story id="p-js" screens={[
  { h: "The problem: three buttons, one number", need: ["bench", "why"], next: "Closures", body: <>
    <p>Code creates functions in a loop, and each should remember its number. Later all of them say the same. This is one of the oldest interview questions, and the reason behind it causes bugs in React today.</p>
    <LoopVarBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>A function doesn't store the <i>value</i> of a variable from outside. It keeps the connection to the <i>variable</i>. With <code>var</code>, there's one variable for the whole loop, and it's 3 when the functions run. With <code>let</code>, every round has its own.</p></Reveal>
  </> },
  { h: "Closures", need: ["stale"], next: "References", body: <>
    <p>A function together with the variables around it is called a <b>closure</b>. In React, every render is a call of the component, with new variables. What does this counter show after five seconds?</p>
    <Code>{`const [n, setN] = useState(0);
useEffect(() => {
  const t = setInterval(() => setN(n + 1), 1000);
  return () => clearInterval(t);
}, []);`}</Code>
    <Guess k="stale" right={1} inOrder o={[
      ["5", <p key="1">It would with <code>{"setN((x) => x + 1)"}</code>, because React then passes in the current value.</p>],
      ["1", <p key="2">Yes. The effect runs once, and its function belongs to the first render, in which <code>n</code> is 0. Every second, it sets 0 + 1. This is a <b>stale closure</b>. The lint rule for the dependency list finds it.</p>],
      ["0", <p key="3">The first call does set it to 1.</p>]]} />
  </> },
  { h: "Values and references", need: ["copy", "copywhy", "eq"], next: "Write a debounce", body: <>
    <p>You copy a user and change the copy. What happens to the original?</p>
    <CopyBench k="copy" />
    <Reveal k="copywhy" label="Explain the result">
      <p>A variable with an object contains a <b>reference</b>. With <code>=</code>, both names mean the same object. The spread copies one level: the name is separate, but <code>address</code> is still the same object in both. This is a <b>shallow copy</b>.</p></Reveal>
    <p>React compares state with <code>Object.is</code>, that means by reference. What happens after <code>items.push(x); setItems(items)</code>?</p>
    <Guess k="eq" right={0} o={[
      ["Nothing on the screen", <p key="1">Yes. It's the same array as before, so React sees no change. Always create a new one: <code>setItems([...items, x])</code>. For the same reason, <code>{"{}"} === {"{}"}</code> is false.</p>],
      ["The list shows the new item", <p key="2">The array does contain it. But React doesn't look inside. It appears by accident at the next render for another reason, which makes the bug hard to find.</p>]]} />
  </> },
  { h: "Write a debounce", next: "Interview", body: <Lab id="fe-debounce"><p>Probably the most frequent coding task in frontend interviews. It needs a closure, a timer and attention to the arguments.</p></Lab> },
  { h: "Interview", body: <Interview ask="What is a closure, and where have you used one?" answer={<>"A closure is a function that keeps access to the variables of the place where it was created, even after that place has finished. I use it for example in a debounce, where the function remembers its timer, and every event handler in React is one. The typical mistake is a stale closure: a timer or an effect still sees the values of an old render. The solutions are correct dependencies, an updater function, or a ref."</>}
    more={[
      ["What's the difference between debounce and throttle?", "Debounce waits until nothing has happened for a while: search while typing. Throttle runs at most once per interval: scroll position, saving while drawing."],
      ["What is \"this\"?", "It depends on how a function is called: obj.f() gives obj, a plain call gives undefined in modules. Arrow functions have none of their own and take it from outside. That's why a method that is passed as a callback loses it."],
      ["== or ===?", "Always ===, because == converts types by rules that nobody remembers. The one accepted exception is x == null, which checks for null and undefined."],
      ["What's the difference between null, undefined and a missing field?", "In JavaScript, a missing field reads as undefined. In JSON, undefined doesn't exist: the field disappears, null stays. For an API, \"not sent\" and \"set to nothing\" are different messages, so I distinguish them."]]}
    keep="A function remembers variables, not values. React compares references, so change data by making a new object." /> },
]} />;

const Events = () => <Story id="p-fevents" screens={[
  { h: "The problem: the menu closes at once", need: ["bench", "why"], next: "Capture and bubble", body: <>
    <p>A click on a button opens a menu. A click anywhere on the page closes it. Now it never opens, because one click does both. How does the page hear about a click on a button?</p>
    <EventBench k="bench" />
    <Reveal k="why" label="Explain the result">
      <p>After the button, the event goes up through all parents. This is <b>bubbling</b>. The page gets the same click and closes the menu that was just opened. With <code>capture</code>, a handler is called on the way <i>down</i>, before the button.</p></Reveal>
  </> },
  { h: "stopPropagation is rarely the solution", need: ["stop", "stop2"], next: "Event delegation", body: <>
    <p>A colleague repairs it with <code>stopPropagation()</code> in the button. The menu works. What breaks?</p>
    <Guess k="stop" right={1} o={[
      ["Nothing", <p key="1">Not today. But other parts of the page wait for clicks as well.</p>],
      ["Everything that listens further up", <p key="2">Yes: another open menu doesn't close, and analytics don't see the click. Better: the handler on the page checks <code>menu.contains(event.target)</code> and ignores clicks inside. For new code, there are elements that do it themselves: <code>{"<dialog>"}</code> and the <code>popover</code> attribute.</p>],
      ["The button can't be clicked a second time", <p key="3">The button itself still gets every click.</p>]]} />
    <Buckets k="stop2" groups={["preventDefault", "stopPropagation", "Neither"]} items={[
      { t: <>A form should be sent with fetch and not reload the page</>, a: 0, why: "Loading the page is the default action of the browser. That is what you prevent." },
      { t: <>A click on "Delete" in a row must not open the row</>, a: 1, why: "One of the few good cases. Alternatively, check in the row whether the target was a button." },
      { t: <>A link opens another page in your app</>, a: 2, why: "Use a real link. A router prevents the default itself, and lets Ctrl+click open a new tab." }]} />
  </> },
  { h: "Event delegation", need: ["list"], next: "Interview", body: <>
    <p>A list gets new rows while the page is open. Each row has a button "Delete":</p>
    <DelegateBench k="list" />
    <p>With <b>event delegation</b>, one handler on the parent serves all children, also future ones, because events bubble. It finds the row with <code>event.target.closest("li")</code>. React does this for you: it registers its handlers once at the root of the app.</p>
  </> },
  { h: "Interview", body: <Interview ask="Explain event bubbling and event delegation." answer={<>"An event first goes down from the document to the element, that's the capture phase, and then back up through all parents, that's bubbling. Delegation uses this: one handler on a common parent looks at event.target and handles events of all children. It needs less memory and works for elements that are added later. stopPropagation breaks this for others, so I avoid it. preventDefault is something else: it stops the action of the browser, such as following a link."</>}
    more={[
      ["What's the difference between target and currentTarget?", "target is the element where the event began, for example an icon inside the button. currentTarget is the element whose handler is running. For reading data of the button, currentTarget is right."],
      ["Which events don't bubble?", "focus, blur, mouseenter and mouseleave, for example. For focus there are focusin and focusout, which do. React's onFocus also behaves as if it bubbled."],
      ["What is a passive event listener?", "It promises not to call preventDefault, so the browser can scroll without waiting for the handler. That's important for touch and wheel events."],
      ["How do you remove a listener that you added?", "With the same function reference, or more simply with an AbortController: pass its signal to several listeners and call abort() once."]]}
    keep="Events bubble. Put the handler on a common parent, and don't stop them for everybody else." /> },
]} />;

const Css = () => <Story id="p-css" screens={[
  { h: "The problem: a long file name hides the delete button", need: ["row", "why"], next: "Flexbox or grid", body: <>
    <p>The list looked perfect with "photo.jpg". Then a customer uploads a file with a long name. Try both styles:</p>
    <Overflow k="row" />
    <Reveal k="why" label="Explain the result">
      <p>An item in a flex row doesn't become smaller than its content, because its <code>min-width</code> is <code>auto</code>. The text pushes the button out of the box. <code>min-width: 0</code> allows shrinking, and then <code>text-overflow: ellipsis</code> can work. The same trap exists in a grid column with <code>1fr</code>. There, <code>minmax(0, 1fr)</code> helps.</p>
      <p>Always test layouts with the longest text, with an empty value, and in German.</p></Reveal>
  </> },
  { h: "Flexbox or grid?", need: ["which"], next: "Which rule wins?", body: <>
    <p><b>Flexbox</b> distributes items in one direction, and the content decides. <b>Grid</b> defines rows and columns, and the items are placed into them. What fits?</p>
    <Buckets k="which" groups={["Flexbox", "Grid", "Neither"]} items={[
      { t: <>A toolbar: buttons left, search on the right</>, a: 0, why: "One direction, items with their natural size." },
      { t: <>Product cards, as many per row as fit</>, a: 1, why: "grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)). It needs no media query." },
      { t: <>The page: header, side menu, content, footer</>, a: 1, why: "Rows and columns at the same time." },
      { t: <>A picture inside an article, with text flowing around it</>, a: 2, why: "This is what float was made for, and it's the only thing it should be used for today." },
      { t: <>Center one element in a box</>, a: 1, why: "display: grid; place-items: center. Flexbox needs one line more." }]} />
  </> },
  { h: "Which rule wins?", need: ["win"], next: "Responsive", body: <>
    <Code>{`#menu a { color: black; }
.link.active { color: red; }`}</Code>
    <p>A link with the classes <code>link active</code> is inside the element with the id <code>menu</code>. Which colour does it have?</p>
    <Guess k="win" right={0} o={[
      ["Black", <p key="1">Yes. The <b>specificity</b> counts ids first, then classes, then elements: (1,0,1) beats (0,2,0). The order in the file only matters if both are equal.</p>],
      ["Red, it comes later", <p key="2">Only if the specificity were equal.</p>],
      ["Red, two classes are more specific than one id", <p key="3">No number of classes beats an id.</p>]]} />
    <p>Then somebody writes <code>!important</code>, and the next person needs it, too. Keep specificity low: single classes, no ids. Tools such as Tailwind, CSS Modules or <code>@layer</code> make this a rule for the whole team.</p>
  </> },
  { h: "Responsive without a list of devices", need: ["resp"], next: "Interview", body: <>
    <p>A card appears in a wide main area and in a narrow side column, on the same large screen. It should change its layout when it is narrow. What do you use?</p>
    <Guess k="resp" right={1} o={[
      ["A media query for the width of the screen", <p key="1">The screen is wide in both cases. The card can't know where it is.</p>],
      ["A container query", <p key="2">Yes: <code>container-type: inline-size</code> on the parent and <code>@container (max-width: 400px)</code>. The component adapts to its place and not to the device.</p>],
      ["JavaScript that measures the width", <p key="3">It works, runs late, and causes a visible jump.</p>]]} />
    <p>For the rest: let content wrap, limit text to about 65 characters per line, use <code>rem</code> so that the font size of the user counts, and <code>clamp()</code> for sizes between a minimum and a maximum.</p>
  </> },
  { h: "Interview", body: <Interview ask="How do you build a layout that works on every screen?" answer={<>"I start with the content in one column, which already works on a phone, and add columns where there is space. Grid is for the page and for card lists with auto-fill, flexbox for rows of items. Components adapt to their container with container queries. I use relative units and let things wrap, instead of defining sizes for certain devices. I test with long texts, large fonts and 320 pixels width."</>}
    more={[
      ["What is the box model?", "Content, padding, border and margin. With box-sizing: border-box, width includes padding and border, which nearly every project sets for all elements."],
      ["z-index: 9999 and the menu is still behind the picture. Why?", "Its parent created a stacking context, for example through transform, opacity or its own z-index. Inside, numbers only count among siblings. Either move the element in the DOM, or use a dialog or popover, which lie in the top layer."],
      ["What's the difference between relative, absolute, fixed and sticky?", "relative moves an element from its normal place. absolute takes it out and positions it by the nearest positioned parent. fixed uses the window. sticky scrolls normally and then stays, but only within its parent."],
      ["Tailwind or plain CSS?", "Both work. Tailwind keeps styles next to the markup and prevents growing files, at the price of long class lists. What matters more are common values for spacing, colours and fonts."]]}
    keep="Let the content and the container decide, and test with the longest text." /> },
]} />;

const part = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const browser: Part[] = [
  part("fe-paint", "Rendering", "From HTML to pixels", "What the browser does before something is visible, and which changes are expensive.", <Paint />),
  part("fe-js", "JavaScript core", "Closures and references", "Two ideas that explain most surprises in JavaScript, and many bugs in React.", <Js />),
  part("fe-events", "Events", "Events", "How a click travels through the page, and how to use that.", <Events />),
  part("fe-css", "CSS layout", "CSS layout", "Flexbox, grid, specificity and components that adapt to their place.", <Css />),
];
