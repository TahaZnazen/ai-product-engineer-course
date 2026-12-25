import type { Design } from "../db/designs.ts";

/** The two interface cases of the course "Frontend". They have no tables, `state` shows the types instead. */
export const frontDesigns: Record<string, Design> = {
  search: {
    decisions: [
      { q: "When do you ask the server?", o: [
        ["With every letter", "price", "The fastest suggestions, and five to ten times more requests. Fine if the answers come from a CDN or from memory."],
        ["After a pause of about 200 ms in typing", "works", "Most people type faster than that within a word. So there's about one request per word, and it still feels immediate."],
        ["After pressing Enter", "breaks", "That's a normal search. The suggestions come too late to help."]] },
      { q: "The user types on while a request is running.", o: [
        ["Show what arrives, in the order of arrival", "breaks", "A slow answer for \"be\" overwrites the results for \"bern\"."],
        ["Cancel it, and ignore late answers", "works", "Cancelling saves work. A cancelled request can still have been answered, so the field also ignores answers that don't fit the current text."],
        ["Lock the field until the answer is there", "breaks", "Letters get lost. Nobody uses such a field twice."]] },
      { q: "What is visible while new suggestions are loading?", o: [
        ["An empty list with a spinner", "breaks", "The list closes and opens with every letter. It flickers, and the page may jump."],
        ["The old suggestions, slightly pale", "works", "Calm, and often the wanted item is already in the old list. The new ones replace them when they arrive."],
        ["The old suggestions, without any sign", "price", "Calm as well. With a slow connection, the user doesn't know whether anything happens."]] },
      { q: "How does the keyboard work?", o: [
        ["Tab goes through the suggestions", "breaks", "The focus leaves the field, so typing on is impossible. And ten suggestions are ten stops on the way to the next field."],
        ["Arrow keys move a marked option", "works", "The focus stays in the field. This is the combobox pattern: role=\"combobox\", and aria-activedescendant names the marked option. Enter selects, Escape closes."],
        ["Only with the mouse", "breaks", "Excludes many people and slows down everybody who types."]] },
      { q: "Somebody deletes a letter: \"berne\" becomes \"bern\" again.", o: [
        ["Ask the server again", "price", "Correct. But the user waits for something that was on the screen two seconds ago."],
        ["Use the answer from a small cache in memory", "works", "A map from text to answer, for some minutes and at most 50 entries. Going back is instant."],
        ["Keep all answers in localStorage for ever", "breaks", "Prices and names change, and searches are personal data on a possibly shared computer."]] },
    ],
    sketch: ["Field: the text is state, the component renders at once with each letter", "After the pause: look in the cache, otherwise load(text, signal)", "Answer: only if it belongs to the current text", "List: options with ids, one of them active", "Selection: onSelect(item), close, focus stays in the field"],
    tables: "",
    state: `type State<T> = {
  text: string;                      // what is in the field
  shownFor: string;                  // the text that the items belong to
  items: T[];
  active: number;                    // -1: no option is marked
  status: "idle" | "loading" | "ready" | "error";
  open: boolean;
};
// Not in the state, because it follows from it:
// isStale = shownFor !== text
// isEmpty = status === "ready" && items.length === 0`,
    why: "Waiting reduces requests, cancelling and comparing make the result correct, and the cache makes it quick. The focus never leaves the field, so mouse, keyboard and screen reader use the same component.",
    grows: "More kinds of suggestions, such as products, categories and help, become groups in the same list. Loading and drawing stay with the caller, so the component doesn't change.",
  },
  assistantui: {
    decisions: [
      { q: "The model sends about 50 pieces of text per second. What do you do with each one?", o: [
        ["Set the state, and draw the whole conversation", "breaks", "With long answers, parsing the Markdown of all messages 50 times per second blocks the page. Typing and the stop button react late."],
        ["Draw the last message once per frame", "works", "The pieces are collected between two frames, and finished messages don't render again. The screen can't show more than one state per frame anyway."],
        ["Show the text when it's complete", "price", "Simple. The user looks at an empty message for 20 seconds."]] },
      { q: "The answer grows below the edge of the screen. Does the page scroll along?", o: [
        ["Always", "breaks", "The user scrolls up to read something again, and is pulled down 50 times per second."],
        ["Only while the user is at the end", "works", "Otherwise a button \"to the latest\" appears. The position shows what the user wants. Scrolling up stops the following, returning to the end starts it again."],
        ["Never", "price", "Quiet, and good for long answers that are read from the top. For short ones, people scroll by hand all the time."]] },
      { q: "The user presses \"Stop\".", o: [
        ["Hide the answer, the request goes on", "breaks", "You pay for text that nobody sees, and it may appear after a reload."],
        ["Cancel the request, keep the text", "works", "The model stops, and the message is marked as stopped. The part that was read stays, and the next question can refer to it."],
        ["Cancel the request and delete the text", "price", "Clean. But people often stop because they have already read what they need."]] },
      { q: "The assistant wants to send an email in the name of the user.", o: [
        ["It asks in the chat: \"Shall I send it?\" The user writes \"yes\"", "breaks", "What exactly is sent? The text in the question can be different from the call. And a \"yes\" to something else can be misunderstood."],
        ["A card shows the real call, with a button \"Send\"", "works", "The card shows recipient, subject and text, and also offers \"Edit\" and \"Don't send\". The user approves the data and not a description of it. The server executes only this stored call."],
        ["It sends, and shows \"Undo\" for ten seconds", "price", "Pleasant for harmless actions. It needs a real delay on the server, and nobody notices a mistake in ten seconds of reading."]] },
      { q: "The user edits an earlier question and sends it again.", o: [
        ["Change the text, keep all following answers", "breaks", "The answers below now belong to a question that nobody asked."],
        ["Create a new branch", "works", "The old version can still be reached, because each message knows its predecessor. The model gets only the messages of the current branch."],
        ["Delete everything after it", "price", "Simple and clear. A good answer from before is gone, so at least ask."]] },
    ],
    sketch: ["Send: the message appears at once with the status sending, the draft is cleared only after the server has it", "Stream: events go through one reducer, the screen is updated once per frame", "Messages: memoised, Markdown as elements, links and pictures only to allowed addresses", "Approval: the card shows the stored call, the button sends only its id", "Reload: load the conversation, then continue the stream after the last event id"],
    tables: "",
    state: `type Message = {
  id: string;
  parent: string | null;             // the message before: allows branches
  role: "user" | "assistant";
  text: string;
  sources: { title: string; url: string }[];
  tools: { id: string; name: string; status: "running" | "waiting" | "done" | "refused" }[];
  status: "sending" | "streaming" | "done" | "stopped" | "failed";
};
type State = { messages: Record<string, Message>; current: string | null; draft: string };`,
    why: "Every message says which state it is in, so there are no contradictions such as \"loading\" and \"failed\" together. The user keeps control: stop, scroll, edit, approve. And nothing that somebody wrote or read disappears.",
    grows: "Several conversations at the same time, voice, and answers that contain small interfaces such as tables with filters. For these, the model sends data and names a component that you have built. It never sends code.",
  },
};
