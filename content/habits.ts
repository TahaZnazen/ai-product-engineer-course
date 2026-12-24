/** The self-test of the track "Working with agents". `read` names what the link opens. A situation can point to its own part. */
export type Cost = "time" | "money" | "quality" | "safety";
export type Habit = { text: string; cost?: Cost; why: string }; // no cost = a good habit
export type Situation = { id: string; area: string; part?: string; q: string; o: Habit[] };

export const areas: { id: string; name: string; section: string; part: string; read: string }[] = [
  { id: "task", name: "Giving a task", section: "General", part: "wa-task", read: "Read this part" },
  { id: "context", name: "Context", section: "General", part: "wa-context", read: "Read this part" },
  { id: "check", name: "Checking the work", section: "General", part: "wa-check", read: "Read this part" },
  { id: "fresh", name: "Starting fresh", section: "General", part: "wa-fresh", read: "Read this part" },
  { id: "model", name: "Choosing a model", section: "General", part: "wa-model", read: "Read this part" },
  { id: "setup", name: "Instructions, skills and plans", section: "Claude Code", part: "wa-where", read: "Section Claude Code" },
  { id: "rules", name: "Hooks, permissions and tools", section: "Claude Code", part: "wa-hooks", read: "Section Claude Code, from hooks" },
  { id: "senior", name: "Several agents, measuring, running alone", section: "Senior level", part: "wa-harness", read: "Section Senior level" },
];

/** Stored as the answer when the situation never came up. */
export const NEVER = 99;

export const situations: Situation[] = [
  { id: "waself.1", area: "task", q: "You ask an agent to fix a bug. What was in your last first message?", o: [
    { text: "What users see, where I would look, and how we will know it is fixed.", why: "It gets what only you know, and it can test the result itself." },
    { text: "One line, such as \"fix the login bug\". I correct it as we go.", cost: "time", why: "Each correction is a round trip that one more sentence would have saved." },
    { text: "Every step in order, file by file, so that it cannot go wrong.", cost: "time", why: "You did the search yourself. And if one step is mistaken, the agent may follow it anyway." }] },
  { id: "waself.2", area: "task", q: "You want a feature, but half of the details are still open. How do you start?", o: [
    { text: "I ask the agent to question me until the open decisions are clear.", why: "You decide the things that are yours to decide, before they are in the code." },
    { text: "I let it build a version, and then I see what it chose.", cost: "time", why: "Fine for a sketch that you throw away. In real code you now have to find and undo guesses." },
    { text: "I write the full specification alone, and then hand it over.", cost: "time", why: "Good result, slow road. The agent can read the code and find the open questions for you." }] },
  { id: "waself.3", area: "context", q: "A build fails and the log has 8,000 lines. How does it reach the agent?", o: [
    { text: "The agent runs a command that prints only the failures.", why: "The useful lines come in and the other 7,900 stay out. It can still open the full log." },
    { text: "I paste the whole log, so that nothing is missing.", cost: "money", why: "All 8,000 lines are read again at every later step of this conversation." },
    { text: "I read it first and paste the lines that look important.", cost: "time", why: "You do the reading, and the real cause may be in a line that you left out." }] },
  { id: "waself.4", area: "context", q: "Two hours ago you agreed on an important rule in the chat. The work continues. Where is that rule now?", o: [
    { text: "In a file in the project, which the agent can read again.", why: "Conversations get summarised, and they end. A file survives both." },
    { text: "In the conversation. It was there when we discussed it.", cost: "quality", why: "Long conversations are summarised, and a small rule can get lost there." },
    { text: "I repeat it in my messages when I remember to.", cost: "time", why: "It works on the days when you remember." }] },
  { id: "waself.5", area: "check", q: "The agent writes: \"Done. All tests pass.\" What do you do next?", o: [
    { text: "I look at the command it ran and at the output.", why: "The output is evidence. The sentence is only a claim." },
    { text: "I ask: \"Are you sure?\"", cost: "quality", why: "The question brings no new information. It can defend a mistake, or give up a right answer to please you." },
    { text: "I skim the changes. If they look tidy and make sense, I accept them.", cost: "quality", why: "Tidy code is what these tools produce even when the logic is wrong." }] },
  { id: "waself.6", area: "check", part: "wa-review", q: "A larger change is ready. Who looks at it before your team does?", o: [
    { text: "A new conversation that gets the requirements and the changes, and then me.", why: "A reader who did not write it does not share its assumptions. Your own reading then goes to the parts that matter." },
    { text: "The same conversation. I ask it to review its own work.", cost: "quality", why: "Its reasons for the mistake are still in front of it, and they still sound good." },
    { text: "Only me. I read every line with the same attention.", cost: "time", why: "Careful, but attention runs out. Let a first reader catch the ordinary mistakes." }] },
  { id: "waself.7", area: "fresh", q: "You have corrected the same mistake twice, and it is still there. And now?", o: [
    { text: "I open a new conversation, with a better first message.", why: "You keep what you learned and leave the two failed attempts behind." },
    { text: "I explain it a third time, more clearly.", cost: "time", why: "The agent now reads two wrong attempts and three explanations." },
    { text: "I switch to a stronger model and let it continue.", cost: "money", why: "The stronger model reads the same failed attempts, and reads all of them at the full price." }] },
  { id: "waself.8", area: "fresh", q: "One task is finished. The next has nothing to do with it. Where do you write it?", o: [
    { text: "In a new conversation.", why: "The next task starts with only its own material." },
    { text: "In the same one, because it already knows the project.", cost: "money", why: "What it knows is mostly the old task. You pay for that at every step of the new one." },
    { text: "In the same one, until the tool shortens it by itself.", cost: "quality", why: "Then an automatic summary decides what the new task remembers of the old one." }] },
  { id: "waself.9", area: "model", q: "How do you choose the model for a piece of work?", o: [
    { text: "One good default. I go up or down when I can name the reason.", why: "You save thinking about it, and you still react when a task is unusual." },
    { text: "The strongest one, always. Quality comes first, and my time is expensive.", cost: "money", why: "On many ordinary tasks you cannot see the difference. You can see it on the bill." },
    { text: "The cheapest one. I repair by hand what it gets wrong.", cost: "time", why: "Your hour costs more than the tokens. Cheap works when a check can catch the failures." }] },
  { id: "waself.10", area: "model", q: "A new model is out, and everybody says it is better. What do you do?", o: [
    { text: "I run it on a few of my own finished tasks and compare.", why: "Half an hour, and you know it for your work." },
    { text: "I switch the same day.", cost: "quality", why: "Often fine. But your instructions were tuned for the old one, and you would not notice what got worse." },
    { text: "I stay with the one that I know well until I am forced to move to another.", cost: "money", why: "Safe, but newer models often do the same work for less." }] },
  { id: "waself.11", area: "setup", part: "wa-claudemd", q: "Your project has a file with instructions for agents, such as CLAUDE.md or AGENTS.md. What is in it?", o: [
    { text: "Commands, traps and decisions that the code does not show. I also delete lines.", why: "Every line is read in every task, so every line has to earn its place." },
    { text: "Everything: structure, folders, style, history. More context helps.", cost: "money", why: "A 2026 study found that such files did not generally raise success, and raised cost by over 20% on average." },
    { text: "What the tool generated on the first day. I have not touched it since.", cost: "quality", why: "The project changed and the file did not. Old instructions are followed too." }] },
  { id: "waself.12", area: "setup", part: "wa-skill", q: "Every week you do the same release procedure with an agent. How does it know the steps?", o: [
    { text: "From a skill or command file, which I improved after real runs.", why: "It loads when it is needed, and each run can make it better." },
    { text: "I paste my prompt from my notes.", cost: "time", why: "It works, but only for you, and the copy in your notes gets old." },
    { text: "The steps are in the main instruction file.", cost: "money", why: "Then the release steps are also read while you fix a button." }] },
  { id: "waself.13", area: "setup", part: "wa-plan", q: "A change will touch about ten files. How do you begin?", o: [
    { text: "I ask for a plan, correct it, and then let it build.", why: "A wrong direction costs one minute in a plan and an hour in code." },
    { text: "I let it start, and I correct what I do not like.", cost: "time", why: "For one file, yes. With ten, you find the wrong direction when most of it is built." },
    { text: "I ask for a plan, as I do for every change, also for one line.", cost: "time", why: "Right for this change. For one line, the plan takes longer than the work." }] },
  { id: "waself.14", area: "rules", part: "wa-hooks", q: "One rule must never be broken: nobody edits the old database migrations. Where is the rule?", o: [
    { text: "In a hook or a permission rule that blocks the edit.", why: "A program enforces it. It does not depend on what the model decides." },
    { text: "In the instruction file, in capital letters.", cost: "safety", why: "The model follows it nearly every time. You said never." },
    { text: "In my head. I look for it carefully every time when I read the changes.", cost: "safety", why: "It depends on your attention on the worst Friday of the year." }] },
  { id: "waself.15", area: "rules", part: "wa-allow", q: "The agent asks for permission thirty times an hour. What have you done about it?", o: [
    { text: "Safe commands are allowed by a rule, dangerous ones are blocked.", why: "The few questions that are left deserve to be read." },
    { text: "I press yes. They are nearly always harmless.", cost: "safety", why: "A question that you answer without reading protects nobody." },
    { text: "I turned all the checks off on my normal computer.", cost: "safety", why: "Fast, until it reads a web page or a file with hostile instructions. Only do this in a throwaway machine." }] },
  { id: "waself.16", area: "rules", part: "wa-mcp", q: "The agent needs information from your issue tracker and your error reports. How does it get it?", o: [
    { text: "I connect the systems that the work needs, and switch off the rest.", why: "It can look by itself, and its list of tools stays short." },
    { text: "I connected everything I found, so that it is ready.", cost: "money", why: "Each one adds text to the context, and more ways to choose the wrong tool." },
    { text: "I copy the text into the chat.", cost: "time", why: "Fine once. Every day, you have become the connection." }] },
  { id: "waself.17", area: "senior", part: "wa-sub", q: "You need to know how a large, unknown codebase handles payments. How do you ask?", o: [
    { text: "A separate agent reads the files and brings back a short summary.", why: "The reading stays in its context. Your main conversation gets the answer." },
    { text: "The main conversation reads all of it, so that it really knows the code.", cost: "money", why: "Forty files then travel with every later step, although you needed one page." },
    { text: "Five agents get the same question, and I take the most common answer.", cost: "money", why: "You pay five times. And copies of one model can share the same mistake, so the majority does not protect you." }] },
  { id: "waself.18", area: "senior", part: "wa-several", q: "Two features are waiting, and they do not depend on each other. What do you do?", o: [
    { text: "Two agents, each with its own copy of the code.", why: "They cannot overwrite each other, and you review two separate changes." },
    { text: "Two agents in the same folder. They usually find their way.", cost: "quality", why: "Each sees the half-finished work of the other, and may \"repair\" it." },
    { text: "One after the other, always.", cost: "time", why: "Right when they touch the same files. These do not." }] },
  { id: "waself.19", area: "senior", part: "wa-measure", q: "You improved your instructions or a skill. How do you know that it helped?", o: [
    { text: "I ran the same few tasks before and after, and compared.", why: "It is a small eval. It is also the only one of these that can say no." },
    { text: "It feels better since then.", cost: "quality", why: "In a study of 16 developers, the feeling was wrong even about the direction. The first part has the numbers." },
    { text: "I asked the agent, and it said that the new version is clearer.", cost: "quality", why: "It judged the text, not the results. And it tends to agree with you." }] },
  { id: "waself.20", area: "senior", part: "wa-alone", q: "You leave an agent alone for an hour. What did you set up before?", o: [
    { text: "A clear finish, a check it can run, and limits on access and spending.", why: "It knows when to stop, and a mistake stays small." },
    { text: "I told it to continue until everything is done, and not to stop for questions.", cost: "money", why: "Without a check, \"done\" is a feeling. It can stop too early, or circle for an hour." },
    { text: "I never leave it alone. I watch.", cost: "time", why: "Right for risky work. For the rest, a check could do the watching." }] },
];
