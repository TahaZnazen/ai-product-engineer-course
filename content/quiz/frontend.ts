import { ask } from "./make";

export const browser = [
  ask("fe-paint", 2, "A loop sets the width of 500 elements, and reads the height of each one directly after. It's very slow. Why?",
    ["Each read forces a new layout.", "Read everything first, then write everything. The browser then calculates once."],
    ["Setting a style is slow in JavaScript.", "It's cheap. Calculating the layout 500 times isn't."],
    ["500 are too many.", "That's a normal number."]),
  ask("fe-js", 1, "In React, you add an item with `list.push(x)` and call `setList(list)`. The page doesn't change. Why?",
    ["It's the same array as before.", "React compares references. Make a new one: `setList([...list, x])`."],
    ["`push` works only after the next render.", "It works at once, on the old array."],
    ["`setList` needs a function as argument.", "It can have one, and doesn't need it here."]),
  ask("fe-events", 2, "A list has 2,000 rows with a delete button each. How do you handle the clicks well?",
    ["One handler on the list.", "Clicks bubble up. The handler looks at which button was pressed, also for new rows."],
    ["One handler on every button.", "It works, costs memory, and new rows need new handlers."],
    ["One handler that stops every event.", "Then other parts of the page miss their clicks."]),
  ask("fe-css", 1, "In a flex row, a long file name pushes the delete button out of the card. What repairs it?",
    ["`min-width: 0` on the name.", "Flex items don't get smaller than their content by default. Then it can be cut with an ellipsis."],
    ["`overflow: hidden` on the card.", "The button is then cut off, and nobody can delete."],
    ["A smaller font.", "The next file has a longer name."]),
];

export const react = [
  ask("fe-render", 2, "Typing in a search field is slow, because a large table below renders with every letter. What do you try first?",
    ["Move the state of the field into its own component.", "Then only the field renders. It needs no memo at all."],
    ["Wrap every component of the page in `memo`.", "It costs comparisons everywhere, and hides where the problem is."],
    ["Replace the table with a faster library.", "It would still render with every letter."]),
  ask("fe-state", 2, "You delete the first row of a list, and the text typed into it appears in the next one. What is wrong?",
    ["The index is used as key.", "The second row gets the key of the first, and with it its state. Use the id."],
    ["The input should be controlled by the parent.", "Possible as well. The wrong identity of the rows would stay."],
    ["React needs a moment to clean up old rows.", "It's immediate, and it kept the state on purpose."]),
  ask("fe-fetch", 2, "Someone types \"par\", then \"paris\". The results of \"par\" appear at the end. Why?",
    ["The older answer arrived later.", "Cancel the old request, or ignore its answer."],
    ["The server mixes them up.", "It answered both correctly. The page showed the wrong one."],
    ["The effect ran only once.", "Then \"paris\" would never have been asked."]),
  ask("fe-where", 3, "A page with articles is the same for everybody and changes twice a day. Where do you render it?",
    ["At build time, or cached on the server.", "It arrives as finished HTML and costs nearly nothing."],
    ["In the browser, after loading the data.", "Everybody waits for JavaScript and data to see the same text."],
    ["On the server, new for each request.", "Correct, and the same work is done for every reader."]),
];

export const quality = [
  ask("fe-vitals", 2, "The page is fast on your laptop, and real users leave. What do you measure?",
    ["The values of real users, at the 75th percentile.", "Their phones and networks are slower than yours."],
    ["Your own page, ten times, and the average.", "You get a precise number for the wrong device."],
    ["The size of the images.", "Perhaps the reason. First find out what is slow for whom."]),
  ask("fe-access", 1, "A `<div onClick>` looks like a button. Who can't use it?",
    ["People who use the keyboard or a screen reader.", "It can't be reached with Tab, and isn't announced as a button. Use `<button>`."],
    ["Nobody, if the colours have enough contrast.", "Contrast helps to see it, and not to press it."],
    ["People with old browsers.", "A click on a div works in all of them."]),
  ask("fe-security", 2, "Comments are shown with `dangerouslySetInnerHTML`, so that bold text works. What can happen?",
    ["A comment runs code for every reader.", "It acts with the rights of whoever is looking. Show text, or clean it with a list of allowed tags."],
    ["Bold text may break the layout of the page.", "Annoying, and the smaller problem."],
    ["Nothing, because `<script>` tags aren't run.", "Other ways are, for example `<img onerror>`."]),
];

export const interfaces = [
  ask("fe-search", 3, "A search field with suggestions sends a request with every letter. What do you build in?",
    ["Wait, cancel and cache.", "Wait a moment after the last letter, cancel the old request, and keep results already seen."],
    ["A button, so that people search on purpose.", "It avoids the requests, and also the suggestions."],
    ["A larger server for the suggestions.", "The wrong order of the answers would still be there."]),
  ask("fe-chat", 3, "An AI answer breaks off in the middle. What should the user see?",
    ["The text so far, and a way to try again.", "What arrived may be useful, and the question isn't lost."],
    ["An error message.", "They've already read half of it, and now it disappears."],
    ["The text so far, as if it were complete.", "They'd rely on an answer that has no end."]),
  ask("fe-chat", 3, "The assistant wants to send an email. What belongs on the card with the \"Send\" button?",
    ["The recipient and the full text.", "The user approves exactly this, and can change it."],
    ["A summary: \"Send an email to a customer\".", "Nobody can see what is wrong with it."],
    ["How sure the model is, in percent.", "This number says little, and hides what will be sent."], "card"),
];
