import { Code } from "@/components/blocks";
import { Gym } from "@/components/gym";
import { SqlLab } from "@/components/lab";
import { Both, Buckets, Drawing, Explain, Guess, Halve, Hunt, Keep, Reveal, Rows, Story } from "@/components/story";
import type { Part } from "../types";
import { Play } from "./bits";

/* The stories have no `keep`: it would give the answer away on the first screen. Each story shows it at the end. */

const Leave = () => <Story id="leave" screens={[
  { h: "Goodbye, Sara", need: ["stay"], next: "Check on Monday", body: <>
    <p>Sara found a job in another city. &quot;Can you take her out of the system?&quot; Lina writes. You delete her row in <code>members</code> and it takes a second. Two of these three bookings were hers:</p>
    <Rows name="bookings" head={["member_id", "class_id"]} rows={[[1, 10], [1, 11], [2, 10]]} hit={(r) => r[0] === 1} />
    <p>What do you think happens to them?</p>
    <Guess k="stay" o={[
      ["They go with her", <p key="1">You&apos;d think so, and a database can do that. Somebody has to tell it first, though, and we never did. So they stay.</p>],
      ["They stay", <p key="2">They do. To the database, that 1 is only a number. We never told it that the number means Sara.</p>],
      ["The database stops me", <p key="3">With a good setup it would. That takes a rule, and in this version of the gym nobody wrote one. So Sara is gone and her bookings stay.</p>]]} />
  </> },
  { h: "Two people, one of them invisible", need: ["ran"], next: "How do I stop that?", body: <>
    <p>Lina asks her usual question for Monday, once as a number and once as a list of names. Run the first example and compare the two answers. After that, run the second one.</p>
    <Play id="leave" />
    <Reveal k="ran" label="I ran both. What was that?">
      <p>The count says two people, and the list has only Omar on it. The other booking belongs to nobody. A row like that is called an <b>orphan</b>.</p>
      <p>The second one is nastier. Nour joined this morning, somebody gave her the free number 1, and she inherited Sara&apos;s classes. This is why good systems never hand out an old number again.</p></Reveal>
  </> },
  { h: "Let the database say no", need: ["no"], next: "But Lina still wants her gone", body: <>
    <p>In the first gym, the bookings table had the word <code>references</code> in it: <code>member_id int not null references members</code>. Here&apos;s what that word does all day. Try all three.</p>
    <Play id="refuse" />
    <Reveal k="no" label="So what does it check?">
      <p>It checks both directions. You can&apos;t remove Sara while something points at her, and you can&apos;t book for a member 99 who doesn&apos;t exist. Mia can leave, since nothing points at her.</p></Reveal>
  </> },
  { h: "You have to choose", need: ["sort"], next: "What could go wrong?", body: <>
    <p>So the database refuses, and Lina still wants Sara out. Now it&apos;s a question for a human: what should happen to each thing that belongs to her?</p>
    <Buckets k="sort" groups={["Stop the delete", "Delete it too", "Keep it without the name"]} items={[
      { t: <>Her booking for next Monday</>, a: 1, why: "She isn't coming, and the mat is free for somebody else." },
      { t: <>Last year&apos;s invoices</>, a: 0, why: "Lina will need them for the tax office. How many years depends on the country, so ask before you build." },
      { t: <>Her comment &quot;Best yoga in town!&quot;</>, a: 2, why: "It still helps new people decide. Check what Lina promised her members about their data, though." },
      { t: <>Her profile photo</>, a: 1, why: "Nobody has a reason to keep that." }]} />
  </> },
  { h: "One class, and then?", need: ["count"], next: "Is there a softer way?", body: <>
    <p>&quot;Delete it too&quot; is comfortable, so people put it everywhere. Say Lina stops offering Yoga, and you delete that class. It has 340 bookings, and each of them has a payment. The bookings go with the class, and the payments go with the bookings.</p>
    <p>How many rows are gone?</p>
    <Guess k="count" o={[
      ["1", <p key="1">That&apos;s also what the database will tell you: one row deleted. It doesn&apos;t mention the other 680.</p>],
      ["341", <p key="2">Close. The class and 340 bookings make 341, and then the payments follow their bookings. It ends up at 681.</p>],
      ["681", <p key="3">Yes. One class, 340 bookings, 340 payments. And the message on your screen will say that one row was deleted.</p>]]} />
    <Play id="cascade" />
    <p>With that, Lina lost the proof that 340 people paid her. I&apos;d use it for things that make no sense alone, and never where money is at the end of the chain.</p>
  </> },
  { h: "Maybe don't delete at all", need: ["catch"], next: "What are these called?", body: <>
    <p>Half a year later, Sara moves back and would like her old account. Many systems never delete people. They write down the day somebody left, in a column like <code>left_on</code>, and that&apos;s it.</p>
    <p>What&apos;s the catch?</p>
    <Guess k="catch" o={[
      ["The table gets too big", <p key="1">For a gym, never. A few thousand people who left are nothing for a database.</p>],
      ["Everybody has to remember it", <p key="2">That&apos;s the one. &quot;How many members do we have?&quot; now needs <code>where left_on is null</code>, in every query, for ever. Forget it once, and Lina sends birthday mails to people who left three years ago.</p>],
      ["I see no catch", <p key="3">It bites later. &quot;How many members do we have?&quot; now needs <code>where left_on is null</code>, and so does every other query. Forget it once, and Lina sends birthday mails to people who left three years ago.</p>]]} />
    <p>And if Sara asks you to erase her data, a date in a column doesn&apos;t do that.</p>
  </> },
  { h: "The names, and the code", body: <>
    <p>The three choices are one or two words behind the link:</p>
    <Code>{`-- Stop the delete. This is what you get if you write nothing.
member_id  int not null references members

-- Delete it too.
booking_id int not null references bookings on delete cascade

-- Keep it without the name. The column must be allowed to be empty.
member_id  int references members on delete set null`}</Code>
    <p>When people talk about <b>referential integrity</b>, they mean that every link points at something that exists. Marking somebody as gone without deleting them is a <b>soft delete</b>.</p>
    <Explain ask={<>&quot;Why can&apos;t you simply delete her?&quot; Lina asks. What do you say?</>}><b>I&apos;d say:</b> &quot;I can, but her bookings and invoices point at her. First we decide what happens to each of them. You&apos;ll want to keep the invoices.&quot;</Explain>
    <Keep>Before you delete a row, ask who points at it.</Keep>
    <p>For next time: Yoga goes from 10 to 12 euros in April. In May, Sara asks for a copy of her March bill. What will it say?</p>
  </> },
]} />;

const Twice = () => <Story id="twice" screens={[
  { h: "A small shortcut", need: ["call"], next: "How did that happen?", body: <>
    <p>Sometimes a class gets cancelled, and Lina calls everybody who booked. To save her a step, you put the phone number right next to each booking. She loves it.</p>
    <p>Then Sara gets a new number, 555-77. She mentions it to the boxing trainer, who opens the boxing booking and changes it there.</p>
    <Rows name="bookings" head={["member", "class", "phone"]} rows={[["Sara", "Yoga", "555-01"], ["Sara", "Boxing", "555-77"], ["Omar", "Yoga", "555-02"]]} hit={(r, j) => r[0] === "Sara" && j === 2} />
    <p>On Monday, Yoga is cancelled. Which number does Lina call?</p>
    <Guess k="call" o={[
      ["555-01", <p key="1">Yes, because that&apos;s what it says next to Yoga. Nobody picks up, and Sara drives through the rain for a class that isn&apos;t happening.</p>],
      ["555-77", <p key="2">That would be the right one, but how would Lina know? Next to Yoga it still says 555-01. If you only have this table, both numbers look equally true.</p>]]} />
  </> },
  { h: "Where should the number live?", need: ["home"], next: "Easy. So never copy anything?", body: <>
    <p>The trainer did nothing wrong. He changed the number where he saw it. The table gave him two places to change, and only showed him one.</p>
    <Guess k="home" right={0} o={[
      ["Once, in members", <p key="1">Yes. The phone number tells you something about Sara, and Sara has one row. There is one place to change it, so there is nothing left to disagree with. The booking already has her member number, so Lina&apos;s list can still show the phone.</p>],
      ["In each booking, and a script updates them all", <p key="2">That works while everybody uses the script. The trainer didn&apos;t know there was one.</p>],
      ["In both, and we compare them every night", <p key="3">Then you find out at night that they differ. You still don&apos;t know which one is right.</p>]]} />
  </> },
  { h: "Now the bill from March", need: ["bill", "ran"], next: "So when is a copy fine?", body: <>
    <p>With that lesson fresh in mind, you store the price of Yoga in one place only, in <code>classes</code>. In March, Sara went twice, for 10 euros each. In April the price goes up to 12.</p>
    <p>In May she asks for a copy of her March bill. What does it say?</p>
    <Guess k="bill" o={[
      ["20 euros", <p key="1">It should. But the only price in the database is today&apos;s, so the bill now claims she paid 24.</p>],
      ["24 euros", <p key="2">Unfortunately, yes. The bill asks the class for its price, and the class only knows today&apos;s.</p>]]} />
    <p>See for yourself. In this version the booking also has a price, so you can compare them:</p>
    <Play id="bill" />
    <Reveal k="ran" label="Wait, isn't the price stored twice now?">
      <p>It looks that way. But &quot;what does Yoga cost?&quot; and &quot;what did Sara pay on 2 March?&quot; are two questions. In March they happened to have the same answer.</p></Reveal>
  </> },
  { h: "A test you can use", need: ["test"], next: "What about counting?", body: <>
    <p>When you see the same value in two places, ask this: <b>if one of them changes, does the other have to change too?</b> If yes, it&apos;s one fact, and it wants one home. If no, you&apos;re looking at two facts, and you should keep both.</p>
    <Buckets k="test" groups={["Yes, one place", "No, keep both"]} items={[
      { t: <>The time of a class, written on each booking for it</>, a: 0, why: "If Yoga moves to 19:00, everybody has to come at 19:00. One place, in classes." },
      { t: <>Today&apos;s price, and the price somebody paid</>, a: 1, why: "What was paid stays paid." },
      { t: <>Sara&apos;s address, and the address on an invoice she got last year</>, a: 1, why: "The invoice went to the old flat. That stays true after she moves." },
      { t: <>The trainer&apos;s name, in the staff list and next to each class</>, a: 0, why: "When the trainer marries and takes a new name, you don't want to hunt for it in forty classes. Store the trainer's number there." }]} />
  </> },
  { h: "A copy on purpose", need: ["places"], next: "The names", body: <>
    <p>The website shows &quot;7 of 20 places left&quot;. You could count the bookings each time, and for a gym that&apos;s plenty fast. On a very busy site, somebody will suggest a column <code>places_left</code> in classes, so nobody has to count.</p>
    <p>That&apos;s a copy, since the bookings already know the answer. How could it go wrong?</p>
    <Guess k="places" o={[
      ["Somebody cancels", <p key="1">Yes, if the code for cancelling forgets to add the place back. Classic. The other two happen as well.</p>],
      ["Two people book at the same second", <p key="2">Yes. Both read 7, both write 6, and one booking isn&apos;t counted. The other two happen as well.</p>],
      ["Lina imports a list", <p key="3">Yes. The import adds rows to bookings and has never heard of your column. The other two happen as well.</p>]]} />
    <p>You can still do it. Large sites do it all the time. But you should be able to say who keeps the number right, and how you&apos;d notice when it isn&apos;t.</p>
  </> },
  { h: "What people call this", body: <>
    <p>Giving each fact one home is called <b>normalization</b>. Sara&apos;s two phone numbers were an <b>update anomaly</b>: you update one copy, the other one stays behind. And a copy that you keep on purpose, for speed, is <b>denormalization</b>.</p>
    <Explain ask={<>A colleague looks at your tables: &quot;You have the price in classes <i>and</i> in bookings. Isn&apos;t that a mistake?&quot;</>}><b>I&apos;d say:</b> &quot;One is what Yoga costs today, the other is what this person paid. When we raise the price, the old bill has to stay as it was.&quot;</Explain>
    <Keep>If one changes and the other has to follow, it&apos;s one fact. Give it one home.</Keep>
    <p>Next, Lina has a strange report. It says that Sara paid 70 euros. She paid 35.</p>
  </> },
]} />;

const Totals = () => <Story id="totals" screens={[
  { h: "Count it by hand first", need: ["hand"], next: "Now ask the database", body: <>
    <p>Lina wants a list: for each member, how many bookings and how much money. Here is everything there is about two of them.</p>
    <div className="cols"><Rows name="bookings" head={["member", "class"]} rows={[["Sara", "Yoga"], ["Sara", "Boxing"], ["Omar", "Yoga"]]} /><Rows name="payments" head={["member", "euros"]} rows={[["Sara", 20], ["Sara", 15], ["Omar", 20]]} /></div>
    <p>What should the list say about Sara?</p>
    <Guess k="hand" right={1} o={[
      ["2 bookings, 20 euros", <p key="1">She has a second payment further down. Look again.</p>],
      ["2 bookings, 35 euros", <p key="2">Right, 20 plus 15. Keep that number in your head for a minute.</p>],
      ["4 bookings, 70 euros", <p key="3">Interesting guess. Count her rows once more, slowly.</p>]]} />
  </> },
  { h: "The report", need: ["why"], next: "Show me", body: <>
    <p>You write the query. It joins the members with their bookings and their payments, and adds up. Run the first example.</p>
    <Play id="fan" />
    <p>Sara has 4 bookings and paid 70. Omar&apos;s line is perfect, which is how a report like this survives testing. What happened to Sara?</p>
    <Guess k="why" right={1} o={[
      ["Somebody entered her payments twice", <p key="1">Good instinct to doubt the data. But you saw the table. She has two payments in there.</p>],
      ["The join made extra rows", <p key="2">Yes. The second example shows them: Sara appears four times. On the next screen you can watch it happen.</p>],
      ["Postgres can't add", <p key="3">It adds very well. It added everything we gave it.</p>]]} />
  </> },
  { h: "Everybody meets everybody", need: ["pairs"], next: "Whose fault is it?", body: <>
    <p>We asked for Sara&apos;s bookings and Sara&apos;s payments. Nobody told the database which payment goes with which booking, so it puts each one next to each other one. How many rows does that make?</p>
    <Guess k="pairs" right={2} o={[
      ["2", <p key="1">That would be nice. But who decides that the 20 euros belong to Yoga? The tables don&apos;t say.</p>],
      ["3", <p key="2">One more. Write them down: Yoga with 20, Yoga with 15, and then the same for Boxing.</p>],
      ["4", <><p key="3">Two times two. And then we add up the last column:</p><Rows name="what the database adds up" head={["class", "euros", "so far"]} rows={[["Yoga", 20, 20], ["Yoga", 15, 35], ["Boxing", 20, 55], ["Boxing", 15, 70]]} hit={(_, j) => j === 2} /><p>Somebody with ten bookings and ten payments would get a hundred rows, and a bill ten times too high.</p></>]]} />
  </> },
  { h: "Which payment was for Yoga?", need: ["fix"], next: "One more kind of wrong link", body: <>
    <p>Try to answer that from the tables. You can&apos;t. Both the bookings and the payments point at Sara, and they know nothing about each other.</p>
    <Drawing label="bookings, many to one, members, one to many, payments" parts={[["bookings", "member_id", "class"], { a: "many", b: "one" }, ["members", "id", "name"], { a: "one", b: "many" }, ["payments", "member_id", "euros"]]} />
    <p>What would you change?</p>
    <Guess k="fix" right={2} o={[
      ["Divide the total by two", <p key="1">That fixes Sara, today. Mia has three bookings and one payment.</p>],
      ["Count bookings and payments separately", <p key="2">That repairs the report, it&apos;s the third example from before. Sometimes it&apos;s all you can do, for instance when one payment covers a whole month. Lina still can&apos;t see whether Yoga is paid, though. There&apos;s a better answer here.</p>],
      ["Each payment says which booking it's for", <><p key="3">Yes. Give payments a <code>booking_id</code>. Now each payment sits next to its own booking, the total is right, and Lina can finally ask who hasn&apos;t paid for Yoga.</p><Drawing label="members, one to many, bookings, one to many, payments" parts={[["members", "id", "name"], { a: "one", b: "many" }, ["bookings", "id", "member_id", "class"], { a: "one", b: "many" }, ["payments", "booking_id", "euros"]]} /></>]]} />
  </> },
  { h: "Which side writes it down?", need: ["side"], next: "Practice that", body: <>
    <p>Lina rents two rooms. You add a table for them, and next to each room you write which class is in it. Room A has Yoga. A week later, Boxing moves into Room A as well.</p>
    <Rows name="rooms" head={["id", "name", "class"]} rows={[[1, "Room A", "Yoga ... and Boxing?"], [2, "Room B", ""]]} hit={(r, j) => r[0] === 1 && j === 2} />
    <p>You&apos;ve seen that full box before. Where should the link go?</p>
    <Guess k="side" right={0} o={[
      ["In classes, a column for the room", <p key="1">Yes. A class has exactly one room, so one box is enough for ever. A room can have many classes, so it would need many boxes. The side with many writes down the number of the other one.</p>],
      ["In rooms, a second column", <p key="2">And a third one when Spinning moves in. We&apos;ve been there.</p>],
      ["In a table between them", <p key="3">That would work. You need it when a class can have several rooms, though, and here it has one. A simple column says the same with less.</p>]]} />
  </> },
  { h: "Who carries the number?", need: ["who"], next: "The names", body: <>
    <p>Same question, other systems. In which table does the link go?</p>
    <Buckets k="who" items={[
      { t: <>A customer has many orders</>, g: ["customers", "orders"], a: 1, why: "Each order remembers its one customer." },
      { t: <>A chat has many messages</>, g: ["chats", "messages"], a: 1, why: "Each message knows its chat. The chat would need a list that never ends." },
      { t: <>Each person lives in one city</>, g: ["people", "cities"], a: 0, why: "A person has one city. A city that lists its people would be a very wide row." },
      { t: <>An AI assistant cuts each document into many pieces</>, g: ["documents", "pieces"], a: 1, why: "Each piece knows its document. That's how the assistant can name its source." }]} />
  </> },
  { h: "What people call this", body: <>
    <p>One room with many classes is a <b>one-to-many relationship</b>, by far the most common one. The foreign key sits on the &quot;many&quot; side. When a join multiplies your rows and your totals grow with them, that&apos;s a <b>join fan-out</b>.</p>
    <Explain ask={<>Lina: &quot;The report was right for Omar. How can it be wrong for Sara?&quot;</>}><b>I&apos;d say:</b> &quot;Omar has one booking and one payment, so there&apos;s only one way to put them together. Sara has two of each. The report counted each payment once for every booking.&quot;</Explain>
    <Keep>Before you add things up after a join, look at the rows you&apos;re adding.</Keep>
    <p>Business is good, and Lina hires Karim to help with the typing. He&apos;s very fast.</p>
  </> },
]} />;

const Rules = () => <Story id="rules" screens={[
  { h: "A week with Karim", need: ["hunt"], next: "Whose job was it to say no?", body: <>
    <p>You were in a hurry when you made this table, so every column is plain text. It takes whatever you give it. This is what it took last week.</p>
    <p>Five boxes in here will cause trouble sooner or later. Press them.</p>
    <Hunt k="hunt" name="classes" head={["name", "price", "starts", "places"]} rows={[["Yoga", "10", "2026-08-10 18:00", "20"], ["Boxing", "12 €", "2026-08-11 19:00", "16"], ["Spinning", "twelve", "2026-08-12 18:00", "20"], ["", "15", "2026-08-13 18:00", "12"], ["Pilates", "10", "12/08", "14"], ["Kids", "8", "2026-08-15 10:00", "-3"]]}
      bad={{ "1.1": "\"12 €\" looks fine to us. Add up the prices, and the database has no idea what to do with the €.", "2.1": "A friendly \"twelve\". Try to multiply it by 20 people.", "3.0": "A class with no name. The website will show an empty button.", "4.2": "Is that 12 August or 8 December? Depends on who you ask.", "5.3": "Minus three places. Somebody wanted to say \"three are gone\", and now the page offers -3 mats." }}
      fine="That one's fine." />
  </> },
  { h: "Who should have said no?", need: ["door"], next: "Give me the rules", body: <Guess k="door" o={[
    ["Karim", <p key="1">He typed eighty classes on a Friday afternoon. You&apos;d have made one of these too, and so would I.</p>],
    ["The form on the website", <p key="2">Yes, that&apos;s a good place for a friendly message. But the import script never sees the form. Neither does the colleague who fixes &quot;just one row&quot; directly in the database.</p>],
    ["The table", <p key="3">That&apos;s where I&apos;d put it. Everything ends up in the table, whether it came from the form, a script or a tired colleague at midnight. Keep the form friendly, and make the table strict.</p>]]} /> },
  { h: "One rule for each problem", need: ["rules"], next: "Try to get past them", body: <>
    <p>A table has four simple ways to refuse something. The <b>type</b> says what kind of thing goes in. <b>not null</b> says there has to be a value. <b>check</b> asks a yes-or-no question about it. <b>unique</b> says that nobody else has the same one.</p>
    <Buckets k="rules" groups={["type", "not null", "check", "unique"]} items={[
      { t: <>&quot;twelve&quot; as a price</>, a: 0, why: "A whole number column takes 1200 and refuses \"twelve\". Store cents, and you won't need decimals either." },
      { t: <>&quot;12/08&quot; as a start</>, a: 0, why: "Use timestamptz. Then you give it a full date with a time zone, and it can sort and compare." },
      { t: <>The price is missing</>, a: 1, why: "No value means \"we don't know\". For a price, you want to know." },
      { t: <>-3 places</>, a: 2, why: "check (places > 0). It's a real number, so the type is happy with it." },
      { t: <>A name that is there, but empty</>, a: 2, why: "This one catches everybody. An empty text is still a value, so not null lets it through. You need check (name <> '')." },
      { t: <>The same email for two members</>, a: 3, why: "Otherwise one of them can't log in, and it won't be the one you expect." }]} />
  </> },
  { h: "Try to get something past it", next: "A friend has a clever idea", body: <>
    <p>Here is the strict version. The first three are attempts to sneak something in. After that, change the text and try your own.</p>
    <Play id="strict" />
    <p>Read the error messages, too. They tell you quite exactly which rule was broken and by what.</p>
  </> },
  { h: "One table for everything", need: ["eav"], next: "And lots of little yes-or-no columns?", body: <>
    <p>Lina has a new wish every week, and each time you change a table. A friend says: &quot;Make one table with three columns. Thing, key, value. You&apos;ll never change it again.&quot; Tempting! So you try it.</p>
    <Rows name="things" head={["thing_id", "key", "value"]} rows={[[1, "name", "Sara"], [1, "age", "31"], [2, "name", "Omar"], [2, "age", "9"], [3, "name", "Mia"], [3, "Age", "27"]]} />
    <p>One easy question: which members are over 18? You can see it yourself, Sara and Mia. Now let the database answer.</p>
    <Play id="things" />
    <Reveal k="eav" label="It said Omar?!">
      <p>Omar is nine. As text, &quot;9&quot; comes after &quot;18&quot;, the same way b comes after a. And Mia is missing because somebody typed <code>Age</code> with a capital A. Nothing in this table could object to either of them.</p>
      <p>You also needed three copies of the table to ask one simple question. If some fields really are different for every customer, put only those into a <code>jsonb</code> column and keep the rest as normal columns.</p></Reveal>
  </> },
  { h: "Paid, cancelled, refunded", need: ["eight"], next: "The names", body: <>
    <p>A booking can be paid, cancelled or refunded, so you add three columns: is_paid, is_cancelled, is_refunded. Each one is yes or no. How many different combinations can a booking be in?</p>
    <Guess k="eight" right={2} o={[
      ["3", <p key="1">That&apos;s how many you had in mind. The table allows more than that.</p>],
      ["6", <p key="2">A bit more. Each new column doubles it: 2, 4, and then?</p>],
      ["8", <p key="3">Eight, and some of them are nonsense. What is a booking that was refunded but never paid? One day you will find one. With a single column <code>status</code> and a check on the allowed words, it can only be in one state at a time.</p>]]} />
  </> },
  { h: "What people call this", body: <>
    <p>These rules are called <b>constraints</b>. The one table for everything has a name as well, <b>entity-attribute-value</b>, or EAV. You&apos;ll find it on most lists of database mistakes.</p>
    <Explain ask={<>A colleague says: &quot;We already check all of that in the form.&quot; What do you answer?</>}><b>I&apos;d say:</b> &quot;Keep the form, it gives nicer messages. But the import doesn&apos;t use it, and neither do we when we fix something by hand. The table sees everything.&quot;</Explain>
    <Keep>Put the rule where everything has to pass: in the table.</Keep>
    <p>Five quiet years go by. Then Lina calls. &quot;The page with my bookings takes for ever. Did you change something?&quot; You didn&apos;t touch it.</p>
  </> },
]} />;

const Slow = () => <Story id="slow" screens={[
  { h: "Nobody changed anything", need: ["pages"], next: "Measure it", body: <>
    <p>The page shows the bookings of one member. In the first month there were 200 bookings in total, and the page was instant. Five years later there are 200,000.</p>
    <p>A database doesn&apos;t read single rows. It reads <b>pages</b>, blocks of 8 kB with a couple of hundred of our small rows in each. In the first month, this query read 2 pages. Member 42 has 40 bookings now. How many pages does it read today?</p>
    <Guess k="pages" o={[
      ["Still 2", <p key="1">It&apos;s still one member, so that sounds reasonable. But how would the database know where her rows are?</p>],
      ["About 40", <p key="2">One page for each booking. That would be the case if the database knew where they are. Does it?</p>],
      ["More than 1,000", <p key="3">You suspect something. Let&apos;s see.</p>]]} />
  </> },
  { h: "All of it", need: ["all"], next: "How do you find one name in a big book?", body: <>
    <p>Run the first two. It&apos;s the same question both times, with different amounts of data. The big number at the top is the pages.</p>
    <Play id="grown" />
    <Reveal k="all" label="1,082 pages, for 40 rows?">
      <p>The bookings lie in the order in which they arrived. Those of member 42 are somewhere in there, and nothing says where, so the database opens every page and looks at all 200,000 rows. It did the same in the first month. With 2 pages, nobody noticed.</p></Reveal>
  </> },
  { h: "Find member 93", need: ["halve"], next: "Give the database such a list", body: <>
    <p>Imagine a second book, sorted by member number. It has 128 pages, and by a happy accident, page 1 ends with member 1, page 2 with member 2, and so on. You want member 93. How often do you have to open it?</p>
    <Halve k="halve" pages={128} page={93} />
    <p>Every time you open the book, half of it is out of the game. A thousand pages take 10 steps, and a million take 20. A real database needs even fewer, because each page in its list points to hundreds of others.</p>
  </> },
  { h: "One line of SQL", need: ["idx"], next: "Great, so index everything!", body: <>
    <p>That sorted book is called an <b>index</b>, and you can have one with a single line. This time, run the third example.</p>
    <Play id="grown" />
    <Reveal k="idx" label="What did that change?">
      <p>From 1,082 pages down to 42. It reads 2 pages of the index to find out where the bookings are, and then the 40 pages they&apos;re on. The code of your page stays exactly as it is.</p></Reveal>
  </> },
  { h: "What does it cost?", need: ["cost"], next: "Which ones are worth it?", body: <>
    <p>The table has 1,082 pages, and this one index adds 175. That&apos;s cheap. So why not one for every column? Say you have eight of them, and somebody books Yoga.</p>
    <Guess k="cost" right={2} o={[
      ["Nothing changes", <p key="1">Something has to keep those lists sorted, though. A list that&apos;s missing the new booking would give wrong answers.</p>],
      ["Reading gets slower", <p key="2">Reading barely notices. Think about what has to happen when a new booking arrives.</p>],
      ["Each booking is written nine times", <p key="3">Once in the table, and once in each of the eight lists. Every booking pays for all of them, including the ones nobody ever uses.</p>]]} />
  </> },
  { h: "Worth it, or not?", need: ["which"], next: "The names", body: <>
    <p>Lina&apos;s app asks these questions. Which of them deserve an index?</p>
    <Buckets k="which" groups={["Index", "No index"]} items={[
      { t: <>All bookings of one member, on every visit</>, a: 0, why: "Few rows out of many, asked all day long. That's what an index is made for." },
      { t: <>The list of rooms. There are five</>, a: 1, why: "Five rows fit on one page. Reading a list first would take longer." },
      { t: <>All bookings that aren&apos;t cancelled, so nine out of ten</>, a: 1, why: "If you need nearly everything, read the table. Jumping back and forth between list and table takes longer." },
      { t: <>Finding a member by email when they log in</>, a: 0, why: "Yes, and if the email is unique, you already have one. The database builds it to check the rule." },
      { t: <>Deleting a class. Do any bookings still point at it?</>, a: 0, why: "Easy to miss. For each deleted class, the database searches the bookings. Postgres doesn't create an index for a foreign key by itself, so without yours it reads all of them." }]} />
  </> },
  { h: "What people call this", body: <>
    <p>Reading everything is a <b>full table scan</b>. Postgres calls it a &quot;Seq Scan&quot;, and you saw that word in the output. For small tables it&apos;s the right thing to do.</p>
    <p>There&apos;s more to indexes than this: <a href="#db-index">what they look like inside</a>, and <a href="#db-unused">why the database sometimes ignores yours</a>. Both come later in this course.</p>
    <Explain ask={<>Lina: &quot;If you didn&apos;t change anything, why is it slow?&quot;</>}><b>I&apos;d say:</b> &quot;It was always doing it the long way, reading every booking you have. Five years ago that was two pages. Now it&apos;s a thousand, so I&apos;m giving it a sorted list to look things up in.&quot;</Explain>
    <Keep>Test with the amount of data you&apos;ll have in five years.</Keep>
    <p>Lina tells her brother about you. Sami rents out bikes, and he has a database too. &quot;Could you have a quick look?&quot;</p>
  </> },
]} />;

const Review = () => <Story id="review" screens={[
  { h: "\"It mostly works\"", need: ["lines"], next: "Is anything missing?", body: <>
    <p>Sami rents out bikes. A cousin built this for him two summers ago. You&apos;ve seen nearly all of these mistakes at Lina&apos;s, so take your time and press the lines you don&apos;t like. I count six.</p>
    <Hunt k="lines" name="Sami's tables" rows={["create table customers (", "  id int primary key,", "  name text not null,", "  email text,", "  rented_bikes text,          -- like 'B12, B7'", ");", "create table bikes (", "  id int primary key,", "  name text not null,", "  price_per_day float,", ");", "create table rentals (", "  id int primary key,", "  customer_id int,", "  bike_id int not null references bikes,", "  customer_phone text,", "  starts_on text,", "  ends_on date not null", ");"].map((l) => [l])}
      bad={{ "3.0": "Email: it can be missing, and two accounts can have the same one. He logs people in with it.", "4.0": "There it is, the full box. Which customer has bike B7 right now? The rentals table knows it anyway.", "9.0": "Money as a float. 0.1 + 0.2 isn't exactly 0.3 in there. And the price may be missing, too.", "13.0": "No references. A rental can belong to customer 99, who doesn't exist, or to nobody at all.", "15.0": "The phone again, once for each rental. It belongs to the customer.", "16.0": "A date as text. \"12/08\" is waiting to happen." }}
      fine="I'd leave that line as it is." />
  </> },
  { h: "And what isn't there?", need: ["missing"], next: "Where do I start?", body: <>
    <p>Mistakes you can see are the easy ones. Something in here is missing completely, and Sami will notice when he raises his prices.</p>
    <Guess k="missing" right={0} o={[
      ["What each customer paid", <p key="1">Yes, it&apos;s Sara&apos;s March bill all over again. The price is only in <code>bikes</code>, so after a price change, every old rental gets the new price.</p>],
      ["The colour of the bikes", <p key="2">Maybe. Ask Sami if he needs it. I wouldn&apos;t add a column because it might be nice one day.</p>],
      ["An index on each id", <p key="3">Those are there already. Every primary key comes with its own.</p>]]} />
  </> },
  { h: "You have one Saturday", need: ["first"], next: "Repair it", body: <>
    <p>The shop is open, and you can&apos;t rebuild everything at once. What do you repair first?</p>
    <Guess k="first" o={[
      ["The link to the customer", <p key="1">That would be my choice too. New orphans can appear every day, and you can&apos;t repair an old one later, because the information about whose rental it was is gone.</p>],
      ["The price as float", <p key="2">Worth doing, and it&apos;s about money. For whole euros the damage is small so far, and you can repair it later without losing anything. I&apos;d first stop what loses data today.</p>],
      ["The list of bikes in one box", <p key="3">It&apos;s ugly, but the rentals table has the same information. It can wait until after the summer. I&apos;d first stop what loses data today.</p>]]} />
    <p>There&apos;s no official answer here. In a review, or in an interview, people want to hear how you decide: what loses data, what costs money, what is only ugly.</p>
  </> },
  { h: "Your turn", next: "How to read a schema", body: <>
    <SqlLab id="db-repair"><p>Write Sami&apos;s tables the way you&apos;d want to find them. The tests will try to put bad data in. The hints are there if you need them.</p></SqlLab>
  </> },
  { h: "How to read somebody's tables", body: <>
    <p>What you did there works on any schema, and in interviews as well. Go line by line and ask what somebody could write in this box that would hurt. Then look for a value that lives in two places, a list in one box, and a link without <code>references</code>. At the end, ask what is missing, starting with money and dates.</p>
    <Explain ask={<>Sami asks: &quot;What&apos;s wrong with my list of bikes? I can see at once who has what.&quot;</>}><b>I&apos;d say:</b> &quot;You can, with ten customers. But try the other direction: who has bike B7? You have to read every customer. And when somebody brings a bike back, two places have to change.&quot;</Explain>
    <Keep>For each line, ask what somebody could write in there that would hurt.</Keep>
    <p>One part left, and this time nobody gives you tables. A vet is on the phone.</p>
  </> },
]} />;

const Vet = () => <Story id="vet" screens={[
  { h: "The phone call", need: ["things"], next: "How do they belong together?", body: <>
    <p>&quot;Hi, Lina gave me your number. We&apos;re a small vet practice. People come in with their animals, some have three cats, and sometimes a couple shares a dog. For every visit we write down what we did, like a vaccination and cutting the claws. We have a price list for that, and it changes every January. Can you build us something?&quot;</p>
    <p>Read it again and pick out the words. Which ones are things with a life of their own, and which ones only tell you something about a thing?</p>
    <Buckets k="things" groups={["Its own table", "A column somewhere"]} items={[
      { t: <>The owner</>, a: 0, why: "Has a name, a phone number, and comes back next year." },
      { t: <>The phone number</>, a: 1, why: "It tells you something about the owner. One home, in owners." },
      { t: <>The animal</>, a: 0, why: "It has a name, it has visits, and it can have more than one owner." },
      { t: <>The visit</>, a: 0, why: "Easy to miss, like the booking at the gym. It happens on a day, and other things hang on it." },
      { t: <>The day of the visit</>, a: 1, why: "A visit has exactly one day." },
      { t: <>&quot;Vaccination&quot;, with its price</>, a: 0, why: "It's an entry in their price list. Call the table treatments." }]} />
  </> },
  { h: "Both directions, please", need: ["both"], next: "Count the tables", body: <>
    <p>You know this one. The vet&apos;s words have all the answers in them.</p>
    <Both k="both" pairs={[
      { a: "an owner", b: "an animal", ab: "Can one owner have many animals?", ba: "Can one animal have many owners?", want: [true, true], why: "Three cats, and the couple with the dog. Without that second sentence, you'd have put owner_id into animals and been wrong." },
      { a: "an animal", b: "a visit", ab: "Can one animal have many visits?", ba: "Is one visit for many animals?", want: [true, false], why: "I'd say one animal for each visit, but I'd ask the vet. Somebody with three cats may bring them all at once." },
      { a: "a visit", b: "a treatment", ab: "Can one visit have many treatments?", ba: "Is one treatment used in many visits?", want: [true, true], why: "Vaccination and claws on the same day, and the vaccination happens a hundred times a month." }]} />
  </> },
  { h: "How many tables is that?", need: ["six"], next: "Attack it", body: <>
    <p>Four things, and three links. Two of the links have many on both sides. So, how many tables?</p>
    <Guess k="six" right={1} o={[
      ["4", <p key="1">That&apos;s the four things. Where do you write that Anna and Ben share the dog?</p>],
      ["6", <><p key="2">Four things and two link tables. The visit only needs a column for its animal. Here is one half of it:</p><Drawing label="visits, one to many, visit_treatments, many to one, treatments" parts={[["visits", "id", "animal_id", "visited_on"], { a: "one", b: "many" }, ["visit_treatments", "visit_id", "treatment_id", "?"], { a: "many", b: "one" }, ["treatments", "id", "name", "price_cents"]]} /></>],
      ["7", <p key="3">One too many. An animal has many visits, but a visit has one animal, so a column is enough there.</p>]]} />
  </> },
  { h: "What if ...", need: ["jan", "old"], next: "Build it", body: <>
    <p>Before I build anything, I try to break it on paper. It&apos;s much cheaper there. What happens in January, when the prices change?</p>
    <Guess k="jan" right={2} o={[
      ["Nothing, the price is in one place", <p key="1">For new visits, that&apos;s right. Think of a bill from last November, though.</p>],
      ["We make a new price list each year", <p key="2">That can work, and some places do it. Then each visit has to know which list it used. There&apos;s something simpler.</p>],
      ["The visit needs its own price", <p key="3">Yes. That&apos;s the question mark in the drawing. What this owner paid on that day goes into <code>visit_treatments</code>.</p>]]} />
    <p>And a sad one. A dog dies, and somebody wants to delete it. It has eleven visits.</p>
    <Guess k="old" right={0} o={[
      ["Stop the delete", <p key="1">I&apos;d do that. Visits with treatments and prices are records, and the practice probably has to keep them. Mark the dog as deceased, so nobody sends a reminder for its vaccination.</p>],
      ["Delete the visits too", <p key="2">Then eleven bills lose what they were for. Remember Lina&apos;s 340 payments.</p>]]} />
  </> },
  { h: "Build it", next: "And that's it", body: <>
    <SqlLab id="db-vet"><p>Six tables, all yours. I wrote the first one so you have something to look at. Don&apos;t try to get everything right in the first run. Let the tests complain, and fix one thing after the other.</p></SqlLab>
  </> },
  { h: "Look what you just did", body: <>
    <p>You turned a phone call into six tables, and you know why each one is there. At the start, you wrote &quot;Yoga&quot; into Sara&apos;s row, like everybody does.</p>
    <p>Next time somebody describes a system to you, at work or in an interview, go the same way:</p>
    <ol><li>Say what happens in short sentences, and find the things in them.</li><li>For each pair, ask in both directions if one can have many.</li><li>Write three rows by hand, and see if something gets squeezed into a box.</li><li>Attack it: a price changes, somebody leaves, somebody types nonsense, five years go by.</li></ol>
    <Explain ask={<>In an interview: &quot;How do you start when you design a database?&quot; Say it in your own words, with an example.</>}><b>I&apos;d say:</b> &quot;I write down what happens in plain sentences and look for the things in them. Then I ask for each pair whether one can have many. At a vet, a couple can share a dog, so that link needs its own table. Before I create anything, I try a few changes on it, like new prices in January.&quot;</Explain>
    <Keep>Listen to the sentences first. The tables are already in them.</Keep>
  </> },
]} />;

const story = (id: string, nav: string, title: string, lead: string, body: React.ReactNode): Part => ({ id, nav, title, body: <><p className="lead">{lead}</p>{body}</> });
export const tables: Part[] = [
  story("db-gym", "Where to write it", "Where do you write it down?", "You're going to build a database for a small gym. You don't need to know anything yet. Try things, and see what happens.", <Gym />),
  story("db-leave", "Deleting", "Sara leaves the gym", "Deleting a row is one short line. What it leaves behind can keep you busy for a week.", <Leave />),
  story("db-twice", "One fact, one home", "Two phone numbers for one Sara", "Copying a value is quick and makes everybody happy, until one of the copies changes.", <Twice />),
  story("db-totals", "Totals that lie", "Sara paid 35. The report says 70.", "This bug has been in more company reports than anybody likes to admit. Let's catch it with three rows.", <Totals />),
  story("db-strict", "Rules", "What Karim typed on a Friday", "A table that accepts everything is very pleasant to work with, for about a week.", <Rules />),
  story("db-years", "No index", "Five years later, it's slow", "Some mistakes are invisible at first. This one waits until you have customers.", <Slow />),
  story("db-review", "Find the mistakes", "\"Could you have a quick look?\"", "Now you get to be the person who finds the problems. No new ideas in this one, only practice.", <Review />),
  story("db-vet", "Build one yourself", "A phone call from a vet", "This time you start with nothing but what somebody tells you, the way it goes at work.", <Vet />),
];
