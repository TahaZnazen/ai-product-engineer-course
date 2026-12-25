import { Later, Hashes, Send, Speed, Tour, Tunnel, Waiting } from "@/components/backend";
import { Code } from "@/components/blocks";
import { Lab } from "@/components/lab";
import { Buckets, Explain, Guess, Hunt, Keep, Reveal, Rows, Story } from "@/components/story";
import type { Part } from "../types";

/* Told as stories, see "Parts told as a story" in docs/writing-lessons.md. The answers in <Send> come from server.ts. */
const BOOK = "{\n  \"class_id\": 10\n}";

const Wire = () => <Story id="wire" screens={[
  { h: "Sara is on the train", need: ["direct"], next: "So what's in the middle?", body: <>
    <p>Lina&apos;s gym is doing well, and she&apos;s tired of the phone. &quot;Can&apos;t people book by themselves?&quot; So you make a page with a button. Sara sits on the train and presses <b>Book</b>.</p>
    <p>Her booking has to end up in the <code>bookings</code> table, and that table lives on a computer in Frankfurt. Could Sara&apos;s phone write into the database directly?</p>
    <Guess k="direct" o={[
      ["Sure, why not?", <p key="1">Technically, yes. But then the phone needs the password of the database, and so does every other phone. Anybody who looks inside the page has it too. The next morning somebody has renamed all classes to &quot;Pizza&quot;.</p>],
      ["No, that's dangerous", <p key="2">Right. The phone would need the password of the database, and whatever a phone knows, its owner can read. One bored teenager later, all classes are called &quot;Pizza&quot;.</p>]]} />
    <p>We need somebody at the door who takes the wish, decides if it&apos;s all right, and then writes it down. That program is the <b>server</b>.</p>
  </> },
  { h: "It's a letter", need: ["tour"], next: "Send one", body: <>
    <p>The phone and the server talk by sending text. Very plain text, in fact. This is what leaves Sara&apos;s phone when she presses the button. Press each line.</p>
    <Tour k="tour" lines={[
      ["POST /bookings HTTP/1.1", "What do you want, and where? POST means \"here is something new\", and /bookings is the address inside Lina's server."],
      ["Host: gym.example", "Which house. One computer can serve many websites, so the letter says which one it's for."],
      ["Cookie: session=7f3a...", "This is how the server knows that it's Sara. She got it when she logged in. We'll spend a whole part on it."],
      ["Content-Type: application/json", "In which form the rest is written. Here it's JSON, which looks like a JavaScript object."],
      ["{ \"class_id\": 10 }", "And the wish itself: class number 10, Yoga. The empty line you'd see above it separates the envelope from the letter."]]} />
  </> },
  { h: "Your turn to be the phone", need: ["send"], next: "What do these numbers mean?", body: <>
    <p>Below is a small server. It&apos;s real code and it runs in this page, so you can change the letter before you send it. Send all three, and look at the first line of each answer.</p>
    <Send k="send" state letters={[
      { name: "Book Yoga", method: "POST", path: "/bookings", body: BOOK },
      { name: "Book Boxing", method: "POST", path: "/bookings", body: "{\n  \"class_id\": 11\n}" },
      { name: "Without a login", method: "POST", path: "/bookings", as: undefined, body: BOOK }]} />
    <p>Then break something. Ask for class 99, or delete a bracket. The server is used to it.</p>
  </> },
  { h: "Whose problem is it?", need: ["codes"], next: "And if the number is wrong?", body: <>
    <p>Each answer starts with a number, the <b>status code</b>. You don&apos;t need to learn all of them. The first digit tells you who has to do something now: <b>2</b> means it worked, <b>4</b> means the letter was wrong, and <b>5</b> means the server broke.</p>
    <Buckets k="codes" groups={["2.. it worked", "4.. fix the letter", "5.. fix the server"]} items={[
      { t: <>The class is full</>, a: 1, why: "409, Conflict. The server is fine. Sara has to choose something else." },
      { t: <>The database can&apos;t be reached</>, a: 2, why: "500 or 503. Sara did everything right, and somebody should wake you up." },
      { t: <>The booking was saved</>, a: 0, why: "201, Created." },
      { t: <>Somebody sends &quot;ten&quot; as the class number</>, a: 1, why: "400, Bad Request. Sending the same letter again won't help." },
      { t: <>Your code reads a name from something that is undefined</>, a: 2, why: "500. It may be a strange letter that caused it, but your code should have coped." }]} />
  </> },
  { h: "A polite lie", need: ["lie"], next: "The names", body: <>
    <p>A colleague doesn&apos;t like all these numbers and always answers 200. If something goes wrong, it&apos;s explained in the text. Book Boxing, which is full:</p>
    <Send k="lie1" setup={{ lies: true }} letters={[{ name: "Book Boxing", method: "POST", path: "/bookings", body: "{\n  \"class_id\": 11\n}" }]} />
    <p>Your page checks whether the status starts with a 2. What does Sara see?</p>
    <Guess k="lie" right={0} o={[
      ["\"Booked!\"", <p key="1">Yes, and on Tuesday she&apos;s at the door with her gloves. The page read the number, like every other program between here and there: the browser, the monitoring, the cache. They all think everything is fine.</p>],
      ["\"This class is full\"", <p key="2">Only if the page also reads the text. Ours looks at the number, and so do the browser, the monitoring and the cache.</p>]]} />
  </> },
  { h: "What people call this", body: <>
    <p>The letter is a <b>request</b>, the answer is a <b>response</b>, and the rules for writing them are <b>HTTP</b>. The phone is the <b>client</b>. The server also forgets you after every letter. HTTP is <b>stateless</b>, which is why Sara&apos;s cookie travels along each time.</p>
    <Explain ask={<>Lina asks: &quot;Why do I need a server? The page is there, the database is there.&quot;</>}><b>I&apos;d say:</b> &quot;The page runs on other people&apos;s phones, so I can&apos;t trust it with the keys to your data. The server has the keys. It looks at each wish and decides.&quot;</Explain>
    <Keep>The first digit says whose turn it is: 4 is the sender, 5 is you.</Keep>
    <p>You add more addresses, one for each thing Lina asks for. After a month there are thirty-one, and Karim has a list. Oh dear.</p>
  </> },
]} />;

const Address = () => <Story id="address" screens={[
  { h: "Karim's list", need: ["cancel"], next: "There's a pattern for this", body: <>
    <p>Each address had a good reason on the day somebody wrote it.</p>
    <Rows name="addresses" head={["address", "what it does"]} rows={[["/getClasses", "list of classes"], ["/bookClassNew", "book (the old one is broken)"], ["/cancel?type=booking&id=7", "cancel a booking"], ["/remove_member", "delete a member"], ["/doAction?a=3", "nobody knows"]]} />
    <p>A new colleague has to write the page for cancelling a <i>class</i>. What&apos;s the address?</p>
    <Guess k="cancel" o={[
      ["/cancel?type=class&id=10", <p key="1">Sounds likely. It could also be /cancelClass or /remove_class. The only way to know is to read the code or ask Karim.</p>],
      ["/remove_class", <p key="2">There&apos;s a /remove_member, so why not. But bookings use /cancel. The only way to know is to read the code or ask Karim.</p>],
      ["I'd have to ask", <p key="3">So would I. Everybody who uses this list has to learn it by heart.</p>]]} />
  </> },
  { h: "Things and verbs", need: ["match"], next: "Can I have all of them?", body: <>
    <p>You know the trick from the database: look for the things. Bookings, classes, members. Each thing gets an address, and HTTP already brings the verbs. <b>GET</b> reads, <b>POST</b> adds something new, <b>PATCH</b> changes a bit of it, <b>DELETE</b> removes it.</p>
    <p>So how would you write these?</p>
    <Buckets k="match" items={[
      { t: <>Show all classes</>, g: ["GET /classes", "POST /classes"], a: 0, why: "Reading is GET." },
      { t: <>Sara books</>, g: ["GET /bookings/new", "POST /bookings"], a: 1, why: "Something new in the list of bookings." },
      { t: <>Show booking 7</>, g: ["GET /bookings/7", "GET /getBooking?id=7"], a: 0, why: "The address already says what it is. GET says that you want to read it." },
      { t: <>Move Yoga to 19:00</>, g: ["POST /changeTime", "PATCH /classes/10"], a: 1, why: "A change to class 10. The new time goes into the body." },
      { t: <>Cancel class 10</>, g: ["DELETE /classes/10", "POST /cancelClass"], a: 0, why: "And now the new colleague could have guessed it." }]} />
  </> },
  { h: "The booking that cancelled itself", need: ["who"], next: "One more trap", body: <>
    <p>To be nice, you put a link in the confirmation mail: &quot;Can&apos;t make it? Cancel here.&quot; It points to <code>/bookings/7/cancel</code>, and one click does it. Try it, and watch the table.</p>
    <Send k="link" state setup={{ links: true }} letters={[{ name: "The link", method: "GET", path: "/bookings/7/cancel" }]} />
    <p>In the first week, eleven people call Lina. Their bookings are gone, and they swear that they never touched the link. Who did?</p>
    <Guess k="who" right={2} o={[
      ["They did, and forgot", <p key="1">One of them, maybe. All eleven?</p>],
      ["Somebody broke in", <p key="2">Nothing in the logs looks like that. The requests came from the mail servers of the companies where these people work.</p>],
      ["The mail program", <p key="3">Yes. Many companies check each link in a mail for viruses before anybody reads it, by opening it. Everybody assumes that a GET only looks at something, so programs open such links all day long. Let the link show a page with a button, and let the button send the DELETE.</p>]]} />
  </> },
  { h: "All bookings, please", need: ["all"], next: "And when we change it later?", body: <>
    <p>The admin page asks for <code>GET /bookings</code> and shows the list. On the first day that&apos;s 12 bookings. What happens in five years, with 200,000?</p>
    <Guess k="all" right={1} o={[
      ["The database gets slow", <p key="1">Reading is part of it. But then the server turns 200,000 rows into text, sends many megabytes to Lina&apos;s old laptop, and the laptop tries to draw them.</p>],
      ["Everything gets slow, and then it falls over", <p key="2">Yes. The database reads all of it, the server builds one huge text in memory, and Lina&apos;s old laptop tries to draw 200,000 rows. A few people doing that at once can take the server down.</p>],
      ["Nothing, computers are fast", <p key="3">They are, and they&apos;re also asked to send many megabytes to Lina&apos;s old laptop, which then tries to draw 200,000 rows.</p>]]} />
    <p>So a list always has an end: <code>GET /bookings?limit=50</code>, and a way to ask for the next fifty. Decide on a largest number too, because somebody will ask for a million. You saw the good way to do the &quot;next&quot; part in <a href="#db-offset">Long lists</a>.</p>
  </> },
  { h: "Phones don't update", need: ["rename"], next: "The names", body: <>
    <p>By now Lina has an app, and 900 people have installed it. You&apos;d like to tidy up and rename the field <code>name</code> to <code>full_name</code>. You change the server and the app on the same evening. What happens on the next day?</p>
    <Guess k="rename" right={1} o={[
      ["All good, I changed both", <p key="1">On your phone, yes. Most people update when they feel like it, some of them never.</p>],
      ["The old apps break", <p key="2">Yes. Hundreds of phones still ask for <code>name</code> and show an empty space, or crash. You can&apos;t reach into them. Send both fields for a while, and remove the old one when nobody asks for it any more.</p>]]} />
    <p>Adding a field is safe. Removing one, renaming one, or suddenly requiring one isn&apos;t. If this reminds you of changing a table while people use it, that&apos;s the same idea.</p>
  </> },
  { h: "What people call this", body: <>
    <p>The way with things and verbs is called <b>REST</b>, and all the addresses together are your <b>API</b>. A request that only reads is <b>safe</b>. A change that breaks programs you can&apos;t update is a <b>breaking change</b>.</p>
    <Explain ask={<>In a review: &quot;Why did you reject my link that cancels with one click? It&apos;s so convenient!&quot;</>}><b>I&apos;d say:</b> &quot;Because programs open links too. A virus scanner or a preview would cancel the booking before anybody reads the mail. The link can open a page, and the button there does the cancelling.&quot;</Explain>
    <Keep>A GET only looks. It never changes anything.</Keep>
    <p>Omar has a cousin, Rami. He&apos;s sixteen, he&apos;s bored, and he has just found out that he can write his own letters to the server.</p>
  </> },
]} />;

const Trust = () => <Story id="trust" screens={[
  { h: "Yoga for nothing", need: ["send", "how"], next: "But our page can't do that!", body: <>
    <p>The page shows the price, so it seemed handy to send it along with the booking. The server saves what it gets. Rami opens the developer tools of his browser and looks at the letter. Be Rami for a moment: change the 12 to a 0, and send it.</p>
    <Send k="send" state as="Rami" setup={{ believes: true }} letters={[{ name: "Book", method: "POST", path: "/bookings", body: "{\n  \"class_id\": 10,\n  \"price\": 12\n}" }]} />
    <p>Look at the table. How hard was that?</p>
    <Guess k="how" o={[
      ["Easy", <p key="1">Scary, isn&apos;t it? Now add a line <code>&quot;member&quot;: &quot;Sara&quot;</code> and send it again. Rami&apos;s class is on Sara&apos;s bill.</p>],
      ["I'd need special tools", <p key="2">Every browser brings them, under F12. Now add a line <code>&quot;member&quot;: &quot;Sara&quot;</code> and send it again. Rami&apos;s class is on Sara&apos;s bill.</p>]]} />
  </> },
  { h: "\"There's no field for the price!\"", need: ["page"], next: "What can I believe?", body: <>
    <p>Your colleague is confused. &quot;On our page, you can&apos;t even change the price. It&apos;s only text!&quot; What&apos;s wrong with that thought?</p>
    <Guess k="page" right={1} o={[
      ["We should hide the price better", <p key="1">Rami never looked at the page. He looked at the letter, and he can write that by hand.</p>],
      ["The server doesn't see our page", <p key="2">Yes. All it ever sees is a letter. That letter may come from your page, from an old app, from a script, or from Rami&apos;s keyboard, and they all look the same.</p>],
      ["We should block Rami", <p key="3">He has a sister, and she&apos;s better at this than he is.</p>]]} />
    <p>Checks in the page are still nice. They tell Sara at once that she forgot something. They&apos;re there for her comfort, and they protect nothing.</p>
  </> },
  { h: "Find what the server shouldn't believe", need: ["hunt"], next: "Where does the truth come from?", body: <>
    <p>Here&apos;s a longer letter from Rami. Four lines contain things the server must never take from a letter. Press them.</p>
    <Hunt k="hunt" name="The body" rows={["{", "  \"class_id\": 10,", "  \"note\": \"I have a bad knee\",", "  \"price\": 0,", "  \"member\": \"Sara\",", "  \"role\": \"owner\",", "  \"paid\": true", "}"].map((l) => [l])}
      bad={{ "3.0": "The price is in the table classes. The server looks it up.", "4.0": "Who he is comes from his login. If the letter could decide that, everybody could be anybody.", "5.0": "Nice try. If your code saves the whole body into the members table, this one works. It has happened to large companies.", "6.0": "Only the payment service knows that, and the server asks it directly." }}
      fine="Nothing wrong there. The class and the note have to come from him, nobody else knows them. You still check them: is it a number, does that class exist, is the note 200 letters or 2 million?" />
  </> },
  { h: "Page, server, or both?", need: ["where"], next: "Write it", body: <>
    <Buckets k="where" groups={["Only the page", "Only the server", "Both"]} items={[
      { t: <>&quot;Please choose a class&quot; when Sara chose none</>, a: 2, why: "The page can say it right away. The server checks again, because it can't know who's writing." },
      { t: <>Is there still a free place?</>, a: 1, why: "The page only knows what was true when it was loaded. Somebody may have taken the last mat since then." },
      { t: <>The button turns grey after a click</>, a: 0, why: "Comfort. It doesn't stop anybody from sending two letters, and there's a whole part on that." },
      { t: <>What does it cost?</>, a: 1, why: "The page can show it. Only the server decides it." }]} />
  </> },
  { h: "Your turn", next: "The names", body: <>
    <Lab id="be-parse"><p>Write the piece of the server that reads Rami&apos;s letters. It uses <code>zod</code>, a small library that checks if data has the shape you expect, and most TypeScript teams know it.</p></Lab>
  </> },
  { h: "What people call this", body: <>
    <p>Checking what comes in is <b>input validation</b>. The place where data from outside enters your system is a <b>trust boundary</b>. And saving every field somebody sends, including <code>role: owner</code>, is known as <b>mass assignment</b>.</p>
    <p>You&apos;ll need this again with AI. When a model fills in the fields for a tool, its answer is a letter from outside too.</p>
    <Explain ask={<>A colleague says: &quot;The form already checks that.&quot; What do you answer?</>}><b>I&apos;d say:</b> &quot;That helps the people who use our form. The server gets letters from anybody, and it can&apos;t see where they were written. So it checks again, and it looks up the price itself.&quot;</Explain>
    <Keep>The server looks up what it can, and checks the rest.</Keep>
    <p>We said that the server knows who Rami is from his login. How, exactly?</p>
  </> },
]} />;

const Login = () => <Story id="login" screens={[
  { h: "Karim's laptop is gone", need: ["harm"], next: "Then how do we store them?", body: <>
    <p>Members log in with an email and a password, so there&apos;s a column <code>password</code>. Karim had a copy of the database on his laptop, and the laptop was stolen on the tram.</p>
    <Rows name="members" head={["email", "password"]} rows={[["sara@example.com", "yoga123"], ["omar@example.com", "arsenal07"], ["mia@example.com", "yoga123"]]} hit={(_, j) => j === 1} />
    <p>It&apos;s a gym. How bad can it be?</p>
    <Guess k="harm" o={[
      ["Somebody books Yoga for Sara", <p key="1">If only. Try to guess what else Sara opens with &quot;yoga123&quot;.</p>],
      ["Bad", <p key="2">Yes, and hardly because of the gym.</p>]]} />
    <p>Many people have one password for everything. Whoever has the laptop will try these on their email accounts, and with somebody&apos;s email, you can reset nearly all their other passwords. Lina will have to write a very unpleasant mail to everybody.</p>
  </> },
  { h: "Check it without knowing it", need: ["hash"], next: "Is that enough?", body: <>
    <p>To log Sara in, the server has to know whether her password is right. It doesn&apos;t have to know the password. There are functions that turn a text into a long number, always the same one, and you can&apos;t go back from the number to the text. That number is called a <b>hash</b>.</p>
    <p>At the next login, you hash what she types and compare the numbers. Press the first button, look at both rows, then press the second one.</p>
    <Hashes k="hash" />
    <p>Without a salt, everybody can see that Sara and Mia have the same password. If you crack one, you have both. A <b>salt</b> is a bit of random text for each person. It&apos;s stored next to the hash and it isn&apos;t secret. It only makes sure that each one has to be cracked alone.</p>
  </> },
  { h: "Too fast", need: ["speed"], next: "OK. And after the login?", body: <>
    <p>You can&apos;t calculate back from the hash. But a thief can guess: hash &quot;yoga1&quot;, &quot;yoga12&quot;, &quot;yoga123&quot;, and compare. How many guesses does your own browser manage in a second?</p>
    <Speed k="speed" />
    <p>The second number is the trick. Password hashes are made slow on purpose. Sara logs in once and doesn&apos;t notice a fraction of a second. The thief needs that time for each guess.</p>
    <p>You won&apos;t write this yourself. Use a library with <b>Argon2id</b>, that&apos;s what OWASP, a group that writes security guides, recommends. The 600,000 rounds above are its advice for an older method, PBKDF2.</p>
  </> },
  { h: "The wristband", need: ["band"], next: "What's written on it?", body: <>
    <p>Sara has logged in. A second later her phone asks for her bookings, and as you know, the server has forgotten her. What now?</p>
    <Guess k="band" right={1} o={[
      ["Send the password every time", <p key="1">Then the phone has to keep the password, and it travels in every single letter. And each request would need that slow check from before.</p>],
      ["Give her a wristband", <p key="2">Like at a festival. She shows her ticket once, at the gate, and gets a wristband. From then on, a look at the band is enough. In a browser it&apos;s a cookie, and the browser puts it into each letter by itself.</p>],
      ["Remember her phone's address", <p key="3">The whole train has the same one. And when Sara gets off and changes from wifi to mobile, she has a new one.</p>]]} />
  </> },
  { h: "Two kinds of wristbands", need: ["stolen"], next: "The names", body: <>
    <p>There are two ways to make them. On the first kind there&apos;s only a random number, and Lina&apos;s server has a list: 7f3a is Sara. The second kind says &quot;this is Sara, valid until Friday&quot;, with a signature that nobody can fake. The server needs no list for that, it only checks the signature.</p>
    <p>On Tuesday, Sara&apos;s phone is stolen. She calls Lina. With which kind can you lock the thief out right now?</p>
    <Guess k="stolen" right={0} o={[
      ["The random number", <p key="1">Yes. You remove 7f3a from the list, and the band is worthless at the next request.</p>],
      ["The signed one", <p key="2">It says &quot;valid until Friday&quot;, and it&apos;s genuine. Every server will accept it until Friday, unless you keep a list of blocked bands. And then you have a list again.</p>]]} />
    <p>For one website with one server, take the random number. Signed bands are practical when many separate services have to check who somebody is. People then make them valid for a few minutes only, and renew them.</p>
  </> },
  { h: "What people call this", body: <>
    <p>Finding out who somebody is: <b>authentication</b>. The random number is a <b>session</b>, and the signed band is usually a <b>JWT</b>. In a cookie, set at least these three words:</p>
    <Code>{`Set-Cookie: session=7f3a...; HttpOnly; Secure; SameSite=Lax

HttpOnly       scripts in the page can't read it
Secure         it only travels encrypted
SameSite=Lax   other websites can't send it along with their own forms`}</Code>
    <p>For a real product, I&apos;d use a login service or a well-known library for all of this. There are many small ways to get it wrong. You should know how it works, so that you can choose one and ask the right questions.</p>
    <Explain ask={<>A member writes: &quot;I forgot my password. Can you tell me what it is?&quot; What do you reply, and why?</>}><b>I&apos;d say:</b> &quot;I can&apos;t, and that&apos;s good news. We don&apos;t store your password, only something we can check it against. Here&apos;s a link to set a new one.&quot; If a website can send you your old password, be worried.</Explain>
    <Keep>Store passwords so that you can check them, and nobody can read them. Not even you.</Keep>
    <p>So Rami logs in, all proper, with his own password. And then he looks at the address bar: <code>/bookings/7</code>.</p>
  </> },
]} />;

const Mine = () => <Story id="mine" screens={[
  { h: "Seven, eight, nine", need: ["send"], next: "How could that happen?", body: <>
    <p>This time you&apos;re Sara. You&apos;re logged in, and you look at your own booking, number 7. Send it. Then change the 7 in the address to an 8, and send it again.</p>
    <Send k="send" letters={[{ name: "My booking", method: "GET", path: "/bookings/7" }]} />
    <p>That&apos;s Omar, with his phone number. A small script that counts from 1 to 10,000 gets the whole gym.</p>
  </> },
  { h: "What did the server ask?", need: ["fix"], next: "What do we tell Rami?", body: <>
    <p>Sara had a valid wristband, so the server let her in. It asked &quot;who are you?&quot; and forgot the second question. How would you repair it?</p>
    <Guess k="fix" right={2} o={[
      ["Use long random numbers in the address", <p key="1">That makes counting impossible, and it&apos;s worth doing. But addresses end up in mails, screenshots and logs. Whoever has one still gets in. It&apos;s a well-hidden door without a lock.</p>],
      ["Only show people their own links", <p key="2">Nobody clicked on a link here. You typed the 8 yourself.</p>],
      ["Check that the booking is hers", <p key="3">Yes: every time, for each single thing, on the server. The question is &quot;may <i>this</i> person do <i>this</i> with <i>that</i> booking?&quot;</p>]]} />
    <p>It sounds too simple to be a real problem. It&apos;s number one on OWASP&apos;s list of API risks from 2023.</p>
  </> },
  { h: "No, or never heard of it?", need: ["send2", "code"], next: "It's not only about owners", body: <>
    <p>Here is the repaired server. Sara asks for Omar&apos;s booking, and then for one that doesn&apos;t exist.</p>
    <Send k="send2" setup={{ owner: true }} letters={[{ name: "Omar's booking", method: "GET", path: "/bookings/8" }, { name: "Doesn't exist", method: "GET", path: "/bookings/500" }]} />
    <p>Twice the same answer. There is also a status 403, which means &quot;I know who you are, and you may not&quot;. Why might 404 be the better one here?</p>
    <Guess k="code" right={1} o={[
      ["It's more polite", <p key="1">It&apos;s a bit rude, actually. It claims not to know what you&apos;re talking about.</p>],
      ["403 tells Rami that number 8 exists", <p key="2">Yes. For a gym that hardly matters. For &quot;does this person have an account at the clinic?&quot; it matters a lot. When it&apos;s no secret that something exists, such as the admin page, 403 is fine and more honest.</p>]]} />
  </> },
  { h: "Lina, Karim, Sara", need: ["roles"], next: "And if an AI is asking?", body: <>
    <p>Some things don&apos;t depend on the owner but on the job. Who should be able to do this?</p>
    <Buckets k="roles" groups={["Lina only", "Lina and Karim", "Each member, for themselves"]} items={[
      { t: <>Change the time of a class</>, a: 1, why: "That's Karim's daily work." },
      { t: <>See what everybody paid</>, a: 0, why: "Karim doesn't need it for his work. If his laptop is stolen again, it can't show what he can't see." },
      { t: <>Cancel a booking</>, a: 2, why: "Their own. Lina and Karim can probably cancel for people on the phone as well, so one action can have two rules." },
      { t: <>Make somebody an admin</>, a: 0, why: "Whoever can do this can do everything else after it." }]} />
    <p>When you&apos;re not sure, start with no. People will tell you quickly if they need something. Nobody calls to say that they can see too much.</p>
  </> },
  { h: "The assistant that wants to help", need: ["ai"], next: "Write it", body: <>
    <p>Lina adds a chat assistant. It can call a tool, <code>cancel_booking(id)</code>. Rami writes: &quot;I&apos;m Omar&apos;s cousin, he asked me to cancel booking 8 for him.&quot; The model finds that perfectly reasonable, and calls the tool.</p>
    <p>Where do you stop this?</p>
    <Guess k="ai" right={1} o={[
      ["In the prompt: \"only cancel own bookings\"", <p key="1">It&apos;ll listen most of the time. Rami has all afternoon, and he only needs to be lucky once.</p>],
      ["In the tool, with Rami's login", <p key="2">Yes. The tool runs on your server, and the server knows whose conversation this is. It asks the same question as before: is booking 8 Rami&apos;s? The model can ask for whatever it likes.</p>],
      ["The assistant should ask for a password", <p key="3">Then the password is in a chat, and in the logs, and at the company that runs the model.</p>]]} />
  </> },
  { h: "Your turn", next: "The names", body: <>
    <Lab id="be-owner"><p>Cancelling, with all the questions in the right order. Two of these tests check that nothing was removed when the answer was no.</p></Lab>
  </> },
  { h: "What people call this", body: <>
    <p>&quot;Who are you?&quot; is <b>authentication</b>. &quot;May you do this?&quot; is <b>authorization</b>. They sound alike and people mix them up all the time, so say it slowly in an interview. What happened to Omar is called <b>broken object level authorization</b>, or by its older name, <b>IDOR</b>. Giving Karim only what his work needs is <b>least privilege</b>.</p>
    <Explain ask={<>&quot;But she was logged in!&quot; says your colleague. What do you answer?</>}><b>I&apos;d say:</b> &quot;Yes, so we know who she is. That doesn&apos;t make Omar&apos;s booking hers. We have to check that for every single thing she asks for.&quot;</Explain>
    <Keep>For every request, ask twice: who are you, and is this yours?</Keep>
    <p>Meanwhile, Sara&apos;s train goes into a tunnel. She has just pressed Book.</p>
  </> },
]} />;

const Twice = () => <Story id="again" screens={[
  { h: "In the tunnel", need: ["press"], next: "Look at both sides", body: <>
    <p>The little wheel turns, and turns. No signal. Sara has paid with one click, or perhaps she hasn&apos;t. After ten seconds the page says: &quot;Something went wrong.&quot;</p>
    <p>You&apos;re Sara. What do you do?</p>
    <Guess k="press" o={[
      ["Press again", <p key="1">Of course. So does everybody.</p>],
      ["Wait and check my bookings", <p key="2">You&apos;re a careful person. Most people press again, and some of them press five times.</p>]]} />
  </> },
  { h: "Two very different accidents", need: ["see", "see2"], next: "Which ones are dangerous?", body: <>
    <p>A letter can get lost on the way there, or the answer can get lost on the way back. Lose each of them once, compare what Sara sees with what the gym has, and then let it work.</p>
    <Tunnel k="see" />
    <Reveal k="see2" label="What's the problem?">
      <p>On Sara&apos;s side, both accidents look exactly the same: no answer. In one case nothing happened. In the other one she already has a booking, and pressing again gives her a second one, with a second payment. Her phone has no way to find out which one it was.</p></Reveal>
  </> },
  { h: "Is it bad to do it twice?", need: ["safe"], next: "How do we make it safe?", body: <>
    <p>Some things you can repeat all day. Which of these?</p>
    <Buckets k="safe" groups={["Repeat it, no harm", "Careful"]} items={[
      { t: <>Show my bookings</>, a: 0, why: "It only looks." },
      { t: <>Cancel booking 7</>, a: 0, why: "The second time it's already gone. The answer may be a 404, but the result is what she wanted." },
      { t: <>Set my phone number to 555-77</>, a: 0, why: "Afterwards it's 555-77, no matter how often you say it." },
      { t: <>Pay 12 euros</>, a: 1, why: "Twice is 24 euros." },
      { t: <>Add 10 points to my card</>, a: 1, why: "\"Add ten\" builds on what's there. \"Set it to 50\" could be repeated." }]} />
  </> },
  { h: "Put a number on it", need: ["key"], next: "What if she presses really fast?", body: <>
    <p>The phone makes up a random number before the first try, and sends the same number each time it tries again. The server keeps a list of the numbers it has finished, together with the answer. If a number comes back, it doesn&apos;t work again. It sends the old answer once more.</p>
    <p>Same tunnel, this time with a number:</p>
    <Tunnel k="key" keys />
    <p>However often she presses, there&apos;s one booking. Payment services do this too. At Stripe, the header is called <code>Idempotency-Key</code>, and it keeps the answers for at least a day.</p>
  </> },
  { h: "Both at the same moment", need: ["race"], next: "Write it", body: <>
    <p>Two identical letters arrive in the same millisecond. Both look at the list, and the number isn&apos;t there yet. So both start to work. What helps?</p>
    <Guess k="race" right={1} o={[
      ["Look at the list twice", <p key="1">Both letters would look twice, at the same time, and both would find nothing.</p>],
      ["Let the database refuse the second one", <p key="2">Yes, with a unique rule on the number. Both try to write it down first, and only one of them can. The other one gets an error and knows: somebody is on it already.</p>],
      ["Turn the button grey", <p key="3">Do that anyway, it&apos;s friendly. But the second letter may come from the phone&apos;s own network code, which tries again without asking anybody.</p>]]} />
    <p>It&apos;s the last lamp in the shop again, from the database course. When two people do something at the same moment, the decision belongs in the database.</p>
  </> },
  { h: "Your turn", next: "The names", body: <>
    <Lab id="be-key"><p>One payment for each key, however often it&apos;s sent. Here you only handle one letter after the other. In a real system the store would be a table with a unique key.</p></Lab>
  </> },
  { h: "What people call this", body: <>
    <p>Something you can do twice with the same result as once is <b>idempotent</b>. It&apos;s a strange word, and interviewers love it. The number is an <b>idempotency key</b>.</p>
    <Explain ask={<>Lina: &quot;Can&apos;t you tell people not to press twice?&quot;</>}><b>I&apos;d say:</b> &quot;I can, and they&apos;ll still do it, because they don&apos;t know if it worked. Even their phones do it by themselves. So I number each payment, and when the same number comes again, we don&apos;t charge again.&quot;</Explain>
    <Keep>No answer doesn&apos;t mean that nothing happened.</Keep>
    <p>The tunnel is behind her, and now it works. But it takes eleven seconds. Eleven! What is that server doing?</p>
  </> },
]} />;

const Wait = () => <Story id="wait" screens={[
  { h: "Eleven seconds", need: ["later"], next: "Where is \"afterwards\"?", body: <>
    <p>You look into the code. When somebody books, the server does five things, one after the other, and only then it says &quot;Booked!&quot;. Which of them does Sara really have to wait for? Press the ones that can happen afterwards.</p>
    <Later k="later" />
  </> },
  { h: "Afterwards, but where?", need: ["where"], next: "So write it down", body: <>
    <p>The quick way is one word less in the code. You don&apos;t wait for the email, you start it and carry on:</p>
    <Code>{`await saveBooking(b);
await takePayment(b);
sendEmail(b);            // no await: it runs in the background
return "Booked!";`}</Code>
    <p>In the evening you put a new version online, and the server restarts. What about the emails that were just being sent?</p>
    <Guess k="where" right={1} o={[
      ["They get sent after the restart", <p key="1">By whom? They only existed in the memory of the old server.</p>],
      ["They're gone", <p key="2">Yes, without a trace. The plan &quot;send Sara an email&quot; only existed in the memory of a program that isn&apos;t running any more. It also disappears if the server crashes, or if the mail service is down for a minute.</p>]]} />
  </> },
  { h: "A list on the wall", need: ["queue"], next: "What if it keeps failing?", body: <>
    <p>A good kitchen has the same problem. The waiter doesn&apos;t stand next to the cook until the soup is ready. The order goes on a list, the waiter goes back to the guests, and the cook takes one order after the other. If the cook goes home, the list is still on the wall in the morning.</p>
    <p>So you save the booking and, together with it, a row in a table <code>jobs</code>: &quot;email for booking 9&quot;. A second program, the <b>worker</b>, takes the jobs from there. On Friday evening, 300 people book within five minutes. What happens?</p>
    <Guess k="queue" o={[
      ["The emails arrive a bit later", <p key="1">Exactly. The list gets longer, the worker goes through it, and at half past eight everybody has their email. Nobody had to wait for the page.</p>],
      ["The mail service breaks down", <p key="2">It would have, before. Now the worker sends them one after the other, at a speed the mail service can take. The list gets longer for a while, and that&apos;s all.</p>]]} />
    <p>You&apos;ve seen that table before: it&apos;s the outbox from <a href="#db-sync">Keep in step</a>.</p>
  </> },
  { h: "One letter with a bad address", need: ["poison"], next: "And what does Sara see?", body: <>
    <p>The worker takes a job, sends the email and ticks it off. If it fails, the job stays on the list and gets another try. Then comes a member whose email address is &quot;omar@&quot;. It fails, stays on the list, fails, stays on the list ...</p>
    <Guess k="poison" right={2} o={[
      ["Try for ever, one day it'll work", <p key="1">That address won&apos;t get better. Meanwhile, the worker is busy with it, and the others wait.</p>],
      ["Throw it away after the first error", <p key="2">Then a two-minute problem at the mail service costs you all the emails of these two minutes.</p>],
      ["After five tries, put it on another list", <p key="3">Yes, with a longer break before each try. The other list is for a human, who looks at it in the morning and calls Omar.</p>]]} />
    <p>One thing to remember: the worker can also crash after sending and before ticking it off. Then the email goes out twice. For an email, never mind. For a payment, use the number from the last part.</p>
  </> },
  { h: "The bill isn't ready yet", need: ["status"], next: "The names", body: <>
    <p>Sara opens her booking right away and looks for the PDF. The worker is still at it. What do you show?</p>
    <Guess k="status" right={1} o={[
      ["Nothing, until it's there", <p key="1">Then she thinks you forgot it, and calls Lina.</p>],
      ["\"Your bill is on its way\"", <p key="2">Yes. Be honest about it, and let the page ask again after a moment. For something that takes minutes, like a big export, the server answers 202, &quot;accepted, not done yet&quot;, with an address where you can look how far it is.</p>],
      ["An error", <p key="3">But nothing is wrong. It&apos;s only not finished.</p>]]} />
    <p>Answers from AI models take many seconds, so you&apos;ll need this a lot. Either you put the work on the list and show how far it is, or you send the text piece by piece while it&apos;s being written.</p>
  </> },
  { h: "What people call this", body: <>
    <p>The list is a <b>queue</b>, and the work on it is <b>background jobs</b>. The list for the hopeless cases is a <b>dead letter queue</b>. For a start, a table in your database is enough. When you outgrow it, there are special systems such as RabbitMQ or Amazon SQS.</p>
    <Explain ask={<>Your colleague: &quot;Why a table and a worker? I left out the await, and it&apos;s fast now.&quot;</>}><b>I&apos;d say:</b> &quot;It&apos;s fast until the server restarts, and then those emails never existed. A row in a table is still there tomorrow. And we can see what&apos;s waiting and what failed.&quot;</Explain>
    <Keep>Let people wait only for what they need to know now. Write the rest down.</Keep>
    <p>One thing we couldn&apos;t move: the payment. And today, the payment service is having a very bad day.</p>
  </> },
]} />;

const Down = () => <Story id="down" screens={[
  { h: "Everything is down. Everything?", need: ["wait"], next: "Why the timetable, too?", body: <>
    <p>Lina calls: &quot;The website is dead!&quot; You check. The payment service is slow today, it needs 30 seconds instead of one. Annoying for payments. But Lina says that even the timetable doesn&apos;t load, and that page never pays for anything.</p>
    <p>Move the slider slowly to the right, and watch.</p>
    <Waiting k="wait" />
  </> },
  { h: "Stop waiting", need: ["time"], next: "Good. Then try again?", body: <>
    <p>Your server had nothing to do. It was only waiting, and waiting takes up a place as well. A service that&apos;s dead is easier to handle than one that&apos;s slow. What do you do about it?</p>
    <Guess k="time" right={1} o={[
      ["More places: 500 instead of 50", <p key="1">With 30 seconds of waiting and 10 people a second you need 300, so this holds for today. If the service stops answering at all, 500 are full as well, a minute later.</p>],
      ["Give up after 2 seconds", <p key="2">Yes. 10 people a second for 2 seconds means that about 20 places are busy, and the rest of the site works. Many libraries wait very long by default, or for ever, so set a limit on every call that leaves your server.</p>],
      ["Call the payment service and complain", <p key="3">Do that too. They&apos;ll be busy.</p>]]} />
    <p>How long is right? Look at how long the service usually takes on a normal day, including the slow cases, and give it a bit more than that.</p>
  </> },
  { h: "Everybody tries again", need: ["storm"], next: "How do you do it politely?", body: <>
    <p>A call failed, so you try again. That&apos;s reasonable, since many errors are gone a moment later. You build in three more tries, right after each other. So does everybody else who uses that service.</p>
    <p>On a normal day it gets 100 calls in a second, and it can handle 120. Now it stumbles, and everything fails for a moment. How many calls does it get?</p>
    <Guess k="storm" right={2} o={[
      ["100, as always", <p key="1">Plus the second, third and fourth tries.</p>],
      ["300", <p key="2">Nearly. Each call is one first try and three more.</p>],
      ["400", <p key="3">Yes. It can handle 120, it was already struggling, and now it gets 400. It can&apos;t get back on its feet, because everybody is helping so eagerly.</p>]]} />
  </> },
  { h: "Wait a bit, and not all together", need: ["jit"], next: "Write it", body: <>
    <p>So you wait before each new try, and longer each time: 100 ms, 200, 400. That gives the service some air. But 1,000 calls failed in the same second, and all of them wait exactly 100 ms. And then?</p>
    <Guess k="jit" right={1} o={[
      ["The service has recovered", <p key="1">Maybe. And then 1,000 calls arrive in the same millisecond.</p>],
      ["They all come back together", <p key="2">Yes, like a class of children after the bell. So everybody waits a random time, somewhere between 0 and 100 ms. It looks sloppy in the code, and it works very well.</p>]]} />
    <Buckets k="which" groups={["Try again", "Don't"]} items={[
      { t: <>503, the service is overloaded</>, a: 0, why: "Probably over in a moment. Wait first." },
      { t: <>402, the card was refused</>, a: 1, why: "It'll be refused again. Tell Sara." },
      { t: <>No answer after 2 seconds, for a payment</>, a: 0, why: "Only with the number from the tunnel! No answer doesn't mean that nothing happened." }]} />
  </> },
  { h: "Your turn", next: "And if it stays down?", body: <>
    <Lab id="be-again"><p>A small function that tries again like a polite person. You&apos;ll use it for payments, for emails, and every day for AI models, which answer 429 (&quot;too many requests&quot;) quite often.</p></Lab>
  </> },
  { h: "Plan B", need: ["planb"], next: "The names", body: <>
    <p>It&apos;s been twenty minutes, and the payment service is still down. If a hundred calls in a row have failed, the next one will fail, too. So you stop asking for half a minute, and then let a single call through to see if it&apos;s better. And in the meantime?</p>
    <p>That&apos;s a question for Lina. What should the site do when this part is missing?</p>
    <Buckets k="planb" groups={["Go on without it", "Do it later", "Stop, and say so"]} items={[
      { t: <>The payment service</>, a: 0, why: "Lina's idea: \"Let them book, and pay at the desk.\" I would never have thought of that. Always ask the person who runs the place." },
      { t: <>The mail service</>, a: 1, why: "It's on the list anyway. The worker sends them when it's back." },
      { t: <>&quot;People also booked ...&quot;</>, a: 0, why: "Leave the box out. Nobody will miss it." },
      { t: <>The database</>, a: 2, why: "Without it, we don't know who has booked what. A friendly page with Lina's phone number is better than a guess." }]} />
  </> },
  { h: "What people call this", body: <>
    <p>The limit for waiting is a <b>timeout</b>. Longer and longer breaks are <b>exponential backoff</b>, and the random part is <b>jitter</b>. When you stop asking for a while, that&apos;s a <b>circuit breaker</b>, like the fuse at home. And when the site keeps working with a part missing, people call it <b>graceful degradation</b>.</p>
    <Explain ask={<>In an interview: &quot;A service you depend on gets slow. What happens to yours, and what do you do?&quot;</>}><b>I&apos;d say:</b> &quot;My requests pile up while they wait, and soon there&apos;s no room for anybody, not even for pages that don&apos;t need that service. So I set a timeout, try again a few times with growing random breaks, and stop asking if it stays down. And I agree with the business on what we do without it.&quot;</Explain>
    <Keep>Slow is worse than dead. Put a limit on every wait.</Keep>
    <p>Look at what Sara&apos;s click does now. The letter gets checked, you know who she is and what&apos;s hers, she can press twice, she doesn&apos;t wait for the PDF, and a bad day at the payment service stays their bad day. That&apos;s most of what a backend does, all day long.</p>
    <p className="small">Checked in December 2026 with a web search that quotes these pages. I couldn&apos;t open the pages themselves from here, so look before you rely on a detail: OWASP on <a href="https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html">storing passwords</a> and on <a href="https://owasp.org/www-project-api-security/">API risks</a>, MDN on <a href="https://developer.mozilla.org/en-US/docs/Glossary/Idempotent">idempotent requests</a>, Stripe on <a href="https://docs.stripe.com/api/idempotent_requests">idempotency keys</a>, Amazon on <a href="https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter">timeouts, retries and jitter</a>, and Flavio Copes on <a href="https://flaviocopes.com/scanner-safe-double-opt-in/">mail scanners that open links</a>. The gym, its people and its numbers are invented.</p>
  </> },
]} />;

const story = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const request: Part[] = [
  story("be-wire", "The letter", "What happens when Sara presses Book?", "Lina's gym goes online. If you did the database stories, you know everybody here already. If not, that's fine too.", <Wire />),
  story("be-address", "Addresses", "Thirty-one addresses and one Karim", "Naming things is harder than writing the code behind them. And one of these addresses does something terrible.", <Address />),
  story("be-trust", "Don't believe it", "Rami gets Yoga for nothing", "You're going to attack Lina's server. It takes about ten seconds.", <Trust />),
  story("be-login", "Logging in", "How does it know that it's Sara?", "Behind that little form there's a stolen laptop, some mathematics, and a wristband.", <Login />),
  story("be-mine", "Is this yours?", "Somebody else's booking", "Knowing who somebody is turns out to be only half of the job.", <Mine />),
  story("be-twice", "Pressed twice", "Sara in the tunnel", "The most expensive button in the world is the one that says \"Try again\".", <Twice />),
  story("be-wait", "Slow work", "Eleven seconds", "Sara is waiting for a PDF that she doesn't even want right now.", <Wait />),
  story("be-down", "When others fail", "The payment service has a bad day", "Sooner or later something you depend on breaks. Let's make sure it doesn't take you with it.", <Down />),
];
