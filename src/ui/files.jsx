// adding statements: pick or drop, read one after another, say what happened to each
import { useState } from "preact/hooks"; import * as store from "../store.js"; import { giveIds, addRows } from "../money/match.js"; import { Dialog, Icon, dayName } from "./bits.jsx"; import { dollars } from "../money/totals.js";
let jobs = [], hear = () => {}, busy = false, askPass = null;
const tell = () => hear();
export async function addFiles(list) {
  const files = [...list].filter((f) => f.size); if (!files.length) return;
  if (store.get().example) await store.leaveExample();
  jobs = [...(busy ? jobs : []), ...files.map((file) => ({ file, name: file.name, at: 0, state: "wait" }))]; tell(); if (busy) return; busy = true;
  try {
    const { readFile, Unreadable } = await import("../read/index.js");
    for (let j; (j = jobs.find((j) => j.state === "wait"));) {
      j.state = "read"; tell();
      try {
        if (j.file.size > 60e6) throw new Unreadable("This file is over 60 MB");
        const r = await readFile(j.file, { progress: (p) => { j.at = p; tell(); }, password: (use, wrong) => { askPass = { name: j.name, wrong, use: (p) => { askPass = null; tell(); use(p); }, stop: () => { askPass = null; tell(); use(new Error("stopped")); } }; tell(); } });
        const dates = r.rows.map((t) => t.date).sort(), put = addRows(store.get().rows, giveIds(r.rows));
        store.set((s) => ({ rows: put.all, files: [...s.files, { source: r.source, from: dates[0], to: dates.at(-1), added: put.added }].slice(-200) })); await store.save();
        Object.assign(j, { state: "done", file: null, source: r.source, added: put.added, repeated: put.repeated, from: dates[0], to: dates.at(-1), check: r.check, gap: r.gap, look: r.rows.filter((t) => t.sure === false).length + (r.unread ?? 0) });
      } catch (e) { Object.assign(j, { state: "bad", file: null, why: e instanceof Unreadable ? e.message : "Something went wrong while reading this file" }); if (!(e instanceof Unreadable)) console.error(e?.name); }
      tell();
    }
  } catch { jobs.forEach((j) => { if (j.state === "wait" || j.state === "read") Object.assign(j, { state: "bad", file: null, why: "The reader didn't load. Check your connection and try again" }); }); }
  busy = false; tell();
}
export const Pick = ({ children, class: k = "main" }) => <label class={"button " + k}>{children}<input type="file" accept="application/pdf,.pdf" multiple onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} /></label>;
const names = { paylah: "PayLah", digibank: "digibank" };
export function Reading({ go }) {
  const [, again] = useState(0), [p, setP] = useState(""); hear = () => again((n) => n + 1);
  if (!jobs.length) return null; const close = () => { if (!busy) { jobs = []; tell(); } };
  return <Dialog title={busy ? "Reading your files" : "Files read"} close={close}>
    <ul class="jobs">{jobs.map((j) => <li class={j.state}><b>{j.name}</b>
      {j.state === "read" && <><progress value={j.at || undefined} max="1" /><span>Reading on this device</span></>}{j.state === "wait" && <span>Waiting</span>}{j.state === "bad" && <span class="warn">{j.why}</span>}
      {j.state === "done" && <><span>{names[j.source]}, {dayName(j.from)} to {dayName(j.to)}. {j.added} added{j.repeated ? `, ${j.repeated} already here` : ""}.</span>
        {j.check === "ok" && <span class="good">Adds up to the closing balance exactly.</span>}{j.check === "off" && <span class="warn">This doesn't add up to the closing balance. It's off by {dollars(Math.abs(j.gap))}, so some payments may be missing.</span>}{j.check === "missing" && <span class="warn">No closing balance was found, so the total couldn't be checked.</span>}
        {j.look > 0 && <span class="warn">{j.look} {j.look === 1 ? "amount was" : "amounts were"} hard to read. {j.look === 1 ? "It's" : "They're"} marked in Payments.</span>}</>}</li>)}</ul>
    {askPass && <form class="stack" onSubmit={(e) => { e.preventDefault(); askPass.use(p); setP(""); }}><label>{askPass.wrong ? "That password didn't work. Try again" : `Password for ${askPass.name}`}<input type="password" autocomplete="off" value={p} onInput={(e) => setP(e.target.value)} autofocus /></label><p class="dim">Used on this device to open the file, then forgotten.</p><div class="row"><button class="main">Open</button><button type="button" onClick={askPass.stop}>Skip this file</button></div></form>}
    {!busy && <div class="row end"><button class="main" onClick={() => { close(); if (jobs.length === 0) go("sort"); }}>Sort payments</button></div>}
  </Dialog>;
}
