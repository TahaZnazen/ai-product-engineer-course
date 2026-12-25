"use client";
import { useRef, useState, useSyncExternalStore } from "react";
import { ask, models, noKeys, onKeys, providers, readKeys, saveKey, suggest, type Answer, type Ask, type Provider } from "@/lib/ai";

const all = Object.keys(providers) as Provider[];
export const useKeys = () => useSyncExternalStore(onKeys, readKeys, noKeys);

function KeyBox({ id }: { id: Provider }) {
  const p = providers[id], saved = useKeys()[id];
  const [text, write] = useState(""), [keep, setKeep] = useState(false), [busy, set] = useState(false), [error, fail] = useState("");
  const check = async () => {
    const key = text.trim();
    set(true); fail("");
    try {
      const list = await models(id, key);
      if (!list.length) throw new Error(`${p.name} accepts this key, but it can't use any text model.`);
      saveKey(id, { key, models: list, model: suggest(id, list)!, keep });
      write("");
    } catch (e) { fail(e instanceof Error ? e.message : String(e)); }
    set(false);
  };
  return <section className="panel" data-key={id}>
    <h2>{p.name}</h2>
    {saved ? <>
      <p><b className="fine">Connected.</b> Key ending in <code>{saved.key.slice(-4)}</code>, {saved.keep ? "kept in this browser until you remove it" : "forgotten when you close this tab"}.</p>
      <label>Model<select value={saved.model} onChange={(e) => saveKey(id, { ...saved, model: e.target.value })}>{saved.models.map((m) => <option key={m}>{m}</option>)}</select></label>
      <div className="row"><button onClick={() => saveKey(id, undefined)}>Remove the key</button></div>
    </> : <form style={{ display: "grid", gap: 14 }} onSubmit={(e) => { e.preventDefault(); void check(); }}>
      <label>API key<input type="password" autoComplete="off" spellCheck={false} value={text} placeholder={p.start && `${p.start}...`} onChange={(e) => write(e.target.value)} /></label>
      <label style={{ display: "flex", gap: 10, alignItems: "center", fontWeight: 400 }}><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} style={{ width: 22, height: 22, flex: "none", margin: 0 }} />Remember it in this browser. Only on your own computer</label>
      <div className="row"><button className="go" disabled={busy || text.trim().length < 10}>{busy ? "Checking" : "Check and use"}</button><a href={p.keys} target="_blank" rel="noreferrer">Create a key</a></div>
    </form>}
    <div aria-live="polite">{error && <p className="bad">{error}</p>}</div>
  </section>;
}

/** Ask the reader's own model. `fixed` hides the text field and always sends the same request. */
export function AskModel({ start = "", system, fixed, maxTokens }: { start?: string; system?: string; fixed?: string; maxTokens?: Ask["maxTokens"] }) {
  const keys = useKeys(), ready = all.filter((id) => keys[id]);
  const [text, write] = useState(start), [busy, set] = useState<Provider>(), [got, add] = useState<Partial<Record<Provider, Answer | string>>>({});
  const stop = useRef<AbortController>(null);
  const go = async (id: Provider) => {
    const { key, model } = keys[id]!, mine = (stop.current = new AbortController());
    set(id);
    try { const a = await ask(id, key, model, { prompt: fixed ?? text, system, maxTokens, signal: mine.signal }); add((g) => ({ ...g, [id]: a })); }
    catch (e) { add((g) => ({ ...g, [id]: mine.signal.aborted ? "Stopped." : e instanceof Error ? e.message : String(e) })); }
    set(undefined);
  };
  if (!ready.length) return <div className="panel" data-ask><p>With your own key, you can try this on a real model. It isn&apos;t needed for the course.</p><div className="row"><a className="button" href="#key">Add a key</a></div></div>;
  return <div className="panel" data-ask>
    {fixed === undefined && <label>Your question<textarea rows={3} value={text} onChange={(e) => write(e.target.value)} /></label>}
    <div className="row">{ready.map((id) => <button key={id} className="go" disabled={!!busy || !(fixed ?? text).trim()} onClick={() => void go(id)}>{busy === id ? "Waiting" : `Ask ${providers[id].name}`}</button>)}{busy && <button onClick={() => stop.current?.abort()}>Stop</button>}</div>
    <div aria-live="polite" style={{ display: "grid", gap: 14 }}>{ready.map((id) => { const a = got[id]; return a === undefined ? null : typeof a === "string" ? <p key={id} className="bad">{a}</p>
      : <div key={id} data-answer={id}><pre>{a.text || "(empty answer)"}</pre>{a.note && <p>{a.note}</p>}<p className="small">{a.model}: {a.tokensIn.toLocaleString("en")} tokens in, {a.tokensOut.toLocaleString("en")} out, {(a.ms / 1000).toFixed(1)} s. Each question costs a little money on your account.</p></div>; })}</div>
  </div>;
}

export const KeyPage = () => <>
  <p className="lead">Here you can ask a real model, and the next lessons will use it too. You need your own key from Claude, Gemini or both. Everything important in the course works without one.</p>
  <ul>
    <li>Your key goes from this browser directly to the provider. This course has no server and never sees it.</li>
    <li>First set a low spending limit at the provider. You pay for each request.</li>
    <li>Create a separate key for this course, so that you can delete it at any time.</li>
    <li>Never use a key of your company or of a client here. In a real product, a key belongs on the server.</li>
    <li>Ask only with invented data, never with data of clients. With a free plan, the provider may use your text to improve its products.</li></ul>
  {all.map((id) => <KeyBox key={id} id={id} />)}
  <h2>Try it</h2>
  <AskModel start="Explain in two sentences what a token is." />
</>;
