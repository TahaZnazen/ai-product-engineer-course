import type { Design } from "../db/designs.ts";

/** The cases of the course "System design". Same rules as content/db/designs.ts: one choice works for each decision, and the tests create the tables. */
export const systemDesigns: Record<string, Design> = {
  short: {
    decisions: [
      { q: "How is the short code created?", o: [
        ["The first 7 characters of a hash of the URL", "price", "It works, but different URLs can get the same code. You have to check and try again. And two customers with the same URL share one link and its statistics."],
        ["A unique number, written with 62 characters", "works", "7 characters give 3.5 trillion codes. No collisions, and each server takes a block of numbers in advance. Mix the number first if codes must not be guessable."],
        ["7 random characters without a check", "breaks", "With 100 million links, a new one hits an existing one about every 35,000th time. Then an old link leads to a wrong page."]] },
      { q: "How do you answer when somebody opens the link?", o: [
        ["301, moved permanently", "price", "Browsers remember it, so you save requests. But you don't see later clicks, and you can't change or block the link any more."],
        ["302, with a short cache time", "works", "Each click reaches you or your CDN. The target can be changed, and a harmful link can be blocked within a minute."],
        ["A page with JavaScript that forwards", "breaks", "Slower for people, and link previews and programs see your page and not the target."]] },
      { q: "100 million new links per month and 100 times more clicks. Where are the links stored?", o: [
        ["In Postgres or a key-value store", "works", "The only query is \"code to URL\". 100 million rows with 500 bytes are 50 GB per month. A small part of the links gets most of the clicks, so a cache in front takes most reads."],
        ["Only in Redis", "breaks", "Links must live for years. Memory is expensive for data that is rarely read, and a crash can lose the last ones."],
        ["In a graph database, because links connect things", "breaks", "There's nothing to traverse. One key, one value."]] },
      { q: "Customers want to see clicks per country and day.", o: [
        ["update links set clicks = clicks + 1 with each click", "breaks", "A popular link gets 5,000 clicks per second, and all of them wait for the lock of one row. The redirect becomes slow."],
        ["Send an event to a log, and add it up every minute", "works", "The redirect doesn't wait. The numbers are a minute old. From the events, you can later answer new questions."],
        ["Count in the browser with JavaScript", "breaks", "A redirect shows no page, so there's no JavaScript."]] },
      { q: "Somebody uses your service to hide phishing pages.", o: [
        ["We react to complaints", "price", "Necessary, and not enough. By then, browsers and mail providers may have blocked your whole domain, and all customers' links are dead."],
        ["Check targets, now and later", "works", "The target can change after the first check. Also limit new accounts, and have one switch that blocks a link. Links of new customers can use a separate domain, which protects the main one."],
        ["Only allow links to known sites", "breaks", "Then the product is useless for most customers."]] },
    ],
    sketch: ["Create: API takes a number from its block, writes code and URL to the database", "Click: CDN or server looks in the cache, then in the database, answers 302", "The click goes as an event to a log. A job adds up per link, country and hour", "A second job checks targets again and sets the status to blocked"],
    tables: `create table links (
  code text primary key check (length(code) between 4 and 12),
  url text not null check (url ~ '^https?://'), account_id bigint not null,
  status text not null default 'active' check (status in ('active', 'blocked')),
  expires_at timestamptz, created_at timestamptz not null default now()
);
create index on links (account_id, created_at);
create table click_sums (                              -- filled from the log
  code text not null references links, hour timestamptz not null, country char(2) not null,
  clicks bigint not null, primary key (code, hour, country)
);`,
    why: "Reading is one lookup by key, so it's easy to cache and to divide. Writing is rare. Everything that isn't needed for the redirect, such as statistics and checks, happens beside it.",
    grows: "Divide the links by a hash of the code: every query contains it. Put the redirect into the CDN near the user. The sums per hour stay small, the raw events go to cheap storage.",
  },
  feed: {
    decisions: [
      { q: "A person follows 300 accounts and opens the app. Where does the feed come from?", o: [
        ["Collect the newest posts of 300 accounts while the user waits", "price", "Simple and always fresh, good for a small product. With 20,000 opens per second, that's 6 million lookups per second."],
        ["A prepared list per person, filled when somebody posts", "price", "Reading is one lookup. But a post by an account with 50 million followers becomes 50 million writes."],
        ["Prepared lists, except for very large accounts", "works", "The posts of the large accounts are added when reading. Cheap reads for all, and no post causes millions of writes. Twitter has described such a mixture for its timeline."]] },
      { q: "What is in the prepared list?", o: [
        ["The complete posts", "breaks", "A text with 1,000 followers is stored 1,000 times. After a correction or a deletion, you have to find all copies."],
        ["Only the ids of the newest 500 posts", "works", "Small, and the posts come from a shared cache. A deleted post simply isn't found any more. Whoever scrolls further gets older ones from the database."],
        ["All ids since the beginning", "price", "Correct, but hardly anybody reads post 5,000. You pay for memory that nobody uses."]] },
      { q: "The user scrolls. How do you ask for the next 20 posts?", o: [
        ["page=2", "breaks", "Meanwhile, five new posts have arrived at the top. Page 2 now repeats five posts from page 1."],
        ["after=<id of the last post>", "works", "This is a cursor. New posts don't move anything, and the database jumps directly to the place."],
        ["Load 500 posts at once", "price", "No second request, but a long first one, mostly for nothing."]] },
      { q: "Somebody hasn't opened the app for a year. Do they need a prepared list?", o: [
        ["Yes, all people are treated the same", "price", "Often, most accounts are inactive. You'd write most entries for nobody."],
        ["No, build it at the next visit", "works", "The list is deleted after some weeks without a visit. The first opening then takes a little longer. It saves the largest part of memory and writes."],
        ["Delete the account", "breaks", "Inactive isn't the same as gone."]] },
      { q: "A famous post gets 20,000 likes per second.", o: [
        ["One row per like, and count(*) for the display", "breaks", "Counting millions of rows for every view stops the database."],
        ["One row per like, and a delayed sum", "works", "The rows prevent double likes. The sum is for display and is updated every few seconds from collected events. Nobody notices five seconds of delay."],
        ["Only a counter in Redis", "price", "Fast. But \"did I like this already?\" can't be answered, and after a crash some are missing."]] },
    ],
    sketch: ["Post: API writes to the database, then an event", "Workers read the event and add the id to the lists of active followers, unless the account is very large", "Open: read the list, add posts of large accounts, load posts and counters from the cache", "Rank: a service sorts some hundred candidates", "Pictures and videos: object storage and CDN"],
    tables: `create table posts (
  id bigint primary key,                               -- Snowflake: sorted by time
  author_id bigint not null, body text not null, deleted_at timestamptz
);
create index on posts (author_id, id desc);
create table follows (
  follower_id bigint not null, author_id bigint not null,
  primary key (follower_id, author_id)                 -- whom do I follow?
);
create index on follows (author_id, follower_id);      -- who follows me? for the workers
create table likes (
  post_id bigint not null references posts, user_id bigint not null,
  primary key (post_id, user_id)                       -- one like per person
);
create table like_sums (post_id bigint primary key references posts, likes bigint not null);`,
    why: "People read far more often than they post, so the work is done when writing. The exception is the small number of accounts where this would be too expensive. The lists are a cache: if they are lost, they can be built again.",
    grows: "Posts are divided by author, lists by reader. More important than servers is the ranking: from \"newest first\" to a model that chooses from candidates. The structure above stays the same.",
  },
  drive: {
    decisions: [
      { q: "A user changes one page in a file of 2 GB. What is uploaded?", o: [
        ["The whole file", "breaks", "Ten changes per day are 20 GB for one person, and on a train it never finishes."],
        ["Only the blocks that have changed", "works", "The file is divided into blocks of some MB, each named by the hash of its content. The client asks which hashes are missing and sends only those."],
        ["Only the changed bytes, calculated by the server", "price", "Even less data, but the server has to read the old version for each change. Possible later for special files."]] },
      { q: "In which order do you save blocks and the file entry?", o: [
        ["First the file entry, then the blocks", "breaks", "Another device sees the new version and tries to load blocks that aren't there yet. If the upload stops, they'll never be there."],
        ["First the blocks, then the entry", "works", "The entry is written in one transaction, so a version becomes visible only when it's complete. Blocks that nobody uses are deleted by a job after some days."],
        ["Both at the same time", "breaks", "Sometimes one is faster, sometimes the other. That's the first case, only rarer and harder to find."]] },
      { q: "How do other devices learn about a change?", o: [
        ["They compare all files every minute", "breaks", "100,000 files per person, every minute, nearly always without a change."],
        ["A short signal, then they ask for changes", "works", "The signal comes over an open connection, and the client asks for all changes since number n. The signal can get lost without harm: with the next question, the client gets everything that is missing."],
        ["The server sends the complete new file to all devices", "price", "Good for small notes. The laptop that has been closed for a week misses it, and mobile data is expensive."]] },
      { q: "Two people change the same file without a connection. Then both come back.", o: [
        ["The later one wins", "breaks", "The work of the first person is gone, without a message."],
        ["Keep both versions", "works", "No work is lost: the second version becomes a \"conflicted copy\". For unknown file formats, only people can merge. The client sends the version that it started from, so the server notices the conflict."],
        ["Lock files while somebody edits", "price", "Works in the office. Without a connection, nobody can get a lock, and forgotten locks block others."]] },
      { q: "The same film is uploaded by 10,000 users.", o: [
        ["Store each block once for all customers", "price", "Saves storage. But whoever asks \"do you have this hash?\" learns whether anybody has this file. Then never tell the client, and accept the upload."],
        ["Store each block once per customer", "works", "Versions and copies within a company cost nothing, and nothing can be learned about others. Deleting a customer is also simple."],
        ["Store every upload completely", "price", "Simple. With versions of large files, the storage grows quickly."]] },
    ],
    sketch: ["Client: divides files into blocks, calculates hashes, asks what is missing", "Blocks: directly to object storage with presigned URLs", "Entry: API writes the new version and the next change number in one transaction", "Signal: open connection says \"something is new\", the client asks for changes since n", "Job: deletes blocks that no version uses"],
    tables: `create table spaces (id bigint primary key, last_change bigint not null default 0);
create table drive_files (
  id uuid primary key default gen_random_uuid(), space_id bigint not null references spaces,
  path text not null, version int not null default 1,
  change_number bigint not null, deleted boolean not null default false,
  unique (space_id, change_number)                     -- "everything since n"
);
create unique index on drive_files (space_id, path) where not deleted;
create table drive_versions (
  file_id uuid references drive_files, version int,
  blocks text[] not null,                              -- hashes in the right order
  size bigint not null, author_id bigint not null, created_at timestamptz not null default now(),
  primary key (file_id, version)
);`,
    why: "Small data with rules (names, versions, order) is in Postgres. Large data without rules is in object storage. Because blocks are named by their content, sending one twice does no harm.",
    grows: "Divide by space: every query is about one. The number of open connections needs own servers. Rarely used blocks move to cheaper storage.",
  },
  gateway: {
    decisions: [
      { q: "Twelve teams use language models. How do they get access?", o: [
        ["Each team gets the key of the provider", "breaks", "The key is in twelve repositories. Nobody knows who caused the bill, and a leak stops all teams."],
        ["One internal gateway with own keys per team", "works", "One place for costs, limits, permissions and recording. The key of the provider never leaves it, and a team's key can be blocked alone."],
        ["A common library that everybody installs", "price", "No additional service in the path. But teams use different languages and old versions, and the keys are still everywhere."]] },
      { q: "The gateway has six instances. How do you enforce 1 million tokens per minute for a team?", o: [
        ["Each instance counts for itself", "breaks", "Then a team gets up to six times its limit, depending on the distribution."],
        ["A common counter in Redis", "works", "The number of output tokens isn't known before the call. You reserve the maximum, and give back the rest afterwards. If Redis is down, a smaller local limit applies."],
        ["Each call writes to Postgres and sums up the last minute", "price", "Exact, and enough for a few requests per second. Later the sum becomes the bottleneck."]] },
      { q: "The gateway fails. What happens to the products of all teams?", o: [
        ["They fail as well", "breaks", "You have built a single point of failure in front of all products."],
        ["Another instance takes over", "works", "It runs several times in several zones and has no state, so any instance can answer. If the database with the settings is down, the last known rules apply, because each instance stores them locally."],
        ["The teams then call the provider directly", "price", "It keeps them working. But then every team needs the provider's key again, and during that time there are no limits and no records."]] },
      { q: "Can you cache answers?", o: [
        ["Yes, also similar questions, for all teams", "breaks", "\"Cancel order 17\" and \"cancel order 71\" are similar. And an answer with data of one customer could reach another one."],
        ["Only identical requests of one team", "works", "And only where the team switches it on. Useful for classification and tests with the same input. In addition, use the provider's cache for long, repeated beginnings of prompts, which is safe and often saves more."],
        ["Never", "price", "Always correct. You pay for the same classification again and again."]] },
      { q: "What do you record?", o: [
        ["All prompts and answers, for ever, for all developers", "breaks", "Contracts, health data and passwords of customers in one searchable place. The worst target in the company."],
        ["Numbers for each call, texts for some days", "works", "Model, tokens, cost, times and errors answer nearly all questions about cost and speed. Texts are needed to find quality problems, so they exist for a short time and with special access."],
        ["Only the monthly sum", "price", "Enough for accounting. If a team suddenly pays five times more, you can't say why."]] },
    ],
    sketch: ["Product: calls the gateway with the key of its team, in one common format", "Gateway: checks key, permission and budget, reserves tokens in Redis", "Chooses model and provider by rules, passes the stream on without collecting it", "After the end: corrects the reservation, sends an event with the usage", "Job: adds up cost per team and day, and warns at 80% of the budget"],
    tables: `create table teams (id int primary key, name text not null unique, monthly_budget_cents bigint not null);
create table team_keys (
  id uuid primary key default gen_random_uuid(), team_id int not null references teams,
  key_hash text not null unique,                       -- never the key itself
  revoked_at timestamptz
);
create table routes (                                  -- which model for which purpose
  team_id int references teams, purpose text, priority int,
  provider text not null, model text not null, primary key (team_id, purpose, priority)
);
create table model_calls (
  id uuid primary key default gen_random_uuid(), team_id int not null references teams,
  purpose text not null, model text not null, tokens_in int not null, tokens_cached int not null default 0,
  tokens_out int not null, micro_cents bigint not null, first_token_ms int, total_ms int not null,
  status text not null, created_at timestamptz not null default now()
);
create index on model_calls (team_id, created_at);`,
    why: "The teams ask for a purpose, such as \"summarise\", and the gateway decides on the model. So a model can be exchanged in one place. The gateway does little, so it's fast and rarely fails.",
    grows: "The gateway mostly waits, so a few instances serve thousands of parallel calls. The limits of the providers come first: contracts with fixed capacity, several regions, and a queue for everything that isn't urgent.",
  },
  runner: {
    decisions: [
      { q: "An agent works on a task for 40 minutes, with 60 model calls. Where does it run?", o: [
        ["In the web request", "breaks", "The connection ends long before, and a deployment in minute 30 destroys everything."],
        ["In a job that saves its state after each step", "works", "After a crash, another worker continues with step 31. The user can close the page and come back."],
        ["In a job that keeps everything in memory", "price", "Good for tasks of one or two minutes. With 40, a restart costs money and time, and actions are repeated."]] },
      { q: "The agent runs commands and code that the model has written. Where?", o: [
        ["On the worker, in a temporary folder", "breaks", "The code can read the worker's environment with all its keys, and the files of other customers."],
        ["In an isolated machine per task", "works", "It has no keys, and it can only reach a list of allowed addresses. Usually it's a small virtual machine, because containers share the kernel. It's deleted after the task. Limits for time, memory and disk apply."],
        ["In a container on the worker", "price", "Better than nothing. For your own code it's fine. For code from outside, a hole in the kernel is enough to get out."]] },
      { q: "The agent has to read from the customer's GitHub. How does it get access?", o: [
        ["The token is in the prompt", "breaks", "It's now in the history, in the logs and at the model provider. And a prepared text in an issue can ask for it."],
        ["The token is an environment variable in the sandbox", "price", "Not visible for the model at first. But the code in the sandbox can read it and send it away."],
        ["A proxy outside of the sandbox adds the token", "works", "Neither the model nor its code ever sees the token. The proxy also restricts the calls: only this repository, only reading."]] },
      { q: "The agent wants to send an email to 2,000 customers.", o: [
        ["The prompt says: ask before important actions", "breaks", "The model decides what is important. A prepared document can convince it that nothing needs approval."],
        ["The tool itself waits for an approval", "works", "It shows exactly what will be sent. The code decides by type and size of the action. The state is saved, so the approval can come the next morning."],
        ["Every action needs an approval", "price", "Safe in theory. After the thirtieth question, people press \"yes\" without reading."]] },
      { q: "A task runs in circles and has cost 40 dollars.", o: [
        ["Tell the model in the prompt to be economical", "breaks", "It doesn't know its costs, and it believes that the next attempt will succeed."],
        ["Limits in the code for steps, time and money", "works", "The code also stops when the same call is repeated. At the limit, the agent writes a summary of what it has done and stops. The user can increase the budget and continue."],
        ["An alert for the operator", "price", "A good addition. Until somebody reads it, it costs more."]] },
    ],
    sketch: ["API: creates the task and returns at once. The page reads events, with the last id after an interruption", "Worker: loads the state, calls the model, saves the answer, runs the tool, saves the result, and so on", "Sandbox: one small machine per task, no keys, network only through the proxy", "Proxy: adds tokens and checks each call against the permissions of the user", "Approval: the task has the status waiting and uses no worker"],
    tables: `create table agent_tasks (
  id uuid primary key default gen_random_uuid(), org_id int not null, user_id bigint not null, goal text not null,
  status text not null default 'queued' check (status in ('queued', 'running', 'waiting', 'done', 'failed', 'stopped')),
  max_steps int not null default 100, max_micro_cents bigint not null, spent_micro_cents bigint not null default 0,
  locked_until timestamptz                             -- a worker that dies loses the task
);
create table agent_steps (                             -- insert only: this is the state
  task_id uuid references agent_tasks, number int,
  kind text not null check (kind in ('model', 'tool_call', 'tool_result', 'user')),
  content jsonb not null, created_at timestamptz not null default now(),
  primary key (task_id, number)                        -- two workers can't write the same step
);
create table agent_approvals (
  id uuid primary key default gen_random_uuid(), task_id uuid not null references agent_tasks,
  action jsonb not null, decision text check (decision in ('approved', 'refused')),
  decided_by bigint, decided_at timestamptz
);
create index on agent_tasks (status, locked_until);`,
    why: "The list of steps is the only truth. From it, any worker can continue, the page can show the progress, and you can explain later what happened. Everything dangerous is outside of the model's reach and is decided by code.",
    grows: "The sandboxes cost most: start them quickly, pause them while waiting, and delete them early. The workers mostly wait for models. For many customers, add a limit of parallel tasks for each.",
  },
};
