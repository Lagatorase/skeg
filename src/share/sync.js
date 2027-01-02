// keeps the shared space up to date. Each person sends only their own records, and everyone reads all of them
import { keys, hide, lock, unlock, random } from "./lock.js"; import { SITE, WINDOW } from "../name.js"; import * as store from "../store.js"; import { sorted } from "../money/totals.js";
const inApp = location.hostname === WINDOW, base = inApp ? SITE : location.origin;
let k = null, ws = null, known = new Map(), seen = {}, beat = 0, retry = 0, wait = 0, queue = Promise.resolve(), waitingPong = false;
export let status = "off"; export const view = { people: [], items: [], paid: [], split: null }; const hear = new Set();
export const listen = (f) => { hear.add(f); return () => hear.delete(f); };
const tell = (s) => { if (s) status = s; hear.forEach((f) => f()); };
const call = async (path, body) => {
  const r = await fetch(`${base}/api/s/${k.id}${path}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${k.pass}`, ...(body && { "Content-Type": "application/json" }) }, body: body && JSON.stringify(body) }), x = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(x.error ?? "Could not reach the shared space"), { status: r.status }); return x;
};

// what this person should be showing right now
export function wanted(s) {
  if (!s.space) return new Map(); const { me, cats: open = [] } = s.space, out = new Map([[`m:${me.id}`, { t: "m", id: me.id, name: me.name }]]);
  for (const t of sorted(s.rows, s)) {
    if (t.own || t.amount === null || !(t.share ?? open.includes(t.cat))) continue; const c = s.cats.find((c) => c.id === t.cat), inward = c ? c.type === "in" : t.amount > 0;
    out.set(`x:${me.id}:${t.id}`, { t: "x", by: me.id, date: t.date, text: t.text.slice(0, 200), amount: -t.amount, // what was paid, so spending is positive
       cat: c?.name ?? null, colour: c?.colour ?? null, 
       // money in belongs to whoever got it unless they split it, so showing a salary never makes anyone owe half of it
       ...(inward ? { in: true, split: t.split ?? { [me.id]: 100 } } : { split: t.split ?? null }) });
  }
  return out;
}
const fine = (x) => x && (x.t === "m" ? typeof x.id === "string" && typeof x.name === "string" : x.t === "x" ? Number.isSafeInteger(x.amount) && typeof x.text === "string" && typeof x.by === "string" && /^\d{4}-\d\d-\d\d$/.test(x.date) && (x.colour === null || /^#[0-9a-f]{6}$/i.test(x.colour)) : x.t === "p" ? Number.isSafeInteger(x.amount) && x.amount > 0 && /^\d{4}-\d\d-\d\d$/.test(x.date) : x.t === "s");
function rebuild() {
  const all = [...known].map(([n, { x }]) => ({ ...x, n })).filter(fine);
  view.people = all.filter((x) => x.t === "m").map((x) => ({ id: x.id, name: x.name.slice(0, 30) })).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  view.items = all.filter((x) => x.t === "x").sort((a, b) => b.date.localeCompare(a.date) || a.n.localeCompare(b.n)); view.paid = all.filter((x) => x.t === "p").sort((a, b) => b.date.localeCompare(a.date)); view.split = all.find((x) => x.t === "s")?.split ?? null;
  tell();
}
async function take(put, del = [], all = false) {
  const now = k, next = all ? new Map() : known;
  await Promise.all(Object.entries(put).map(async ([n, v]) => { if (known.get(n)?.v === v) return next.set(n, known.get(n)); try { next.set(n, { v, x: await unlock(now, n, v) }); } catch { /* not made with this key, so leave it out */ } }));
  if (k !== now) return; for (const n of del) next.delete(n); known = next; rebuild();
}
const later = (f) => (queue = queue.then(f).catch((e) => { if (e.status === 404) gone(); else if (e.status) tell("problem"); else tell("offline"); }));

// sends the difference between what should be there and what is
async function push() {
  const s = store.get(); if (!k || !s.space || s.example) return; const want = wanted(s), put = {}, names = new Map();
  for (const [name, x] of want) { const n = seen[name] ??= await hide(k, name); names.set(n, name); if (JSON.stringify(known.get(n)?.x) !== JSON.stringify(x)) put[n] = await lock(k, n, x); }
  const del = s.sent.filter((n) => !names.has(n)), list = Object.entries(put);
  if (!list.length && !del.length) return;
  // remembered before sending, so a lost reply can't leave something shared that can't be taken back
  store.set((s) => ({ sent: [...new Set([...s.sent, ...names.keys()])] }));
  for (let i = 0; i < Math.max(list.length, 1); i += 80) { const part = Object.fromEntries(list.slice(i, i + 80)), gone = i ? [] : del.slice(0, 1000); await call("", { put: part, del: gone }); await take(part, gone); }
  store.set({ sent: [...names.keys()] });
}
let soon = 0; export const changed = () => { clearTimeout(soon); soon = setTimeout(() => later(push), 400); };

function connect() {
  clearTimeout(wait); clearInterval(beat); const line = ws = new WebSocket(`${base.replace(/^http/, "ws")}/api/s/${k.id}/live`, ["tallion", k.pass]); tell(status === "on" ? "on" : "joining");
  line.onmessage = (e) => { if (e.data === "pong") { waitingPong = false; return; } const d = JSON.parse(e.data); if (d.gone) return gone(); retry = 0;
    later(async () => { if (d.all) { await take(d.all, [], true); tell("on"); await push(); } else await take(d.put, d.del); }); };
  line.onclose = () => { if (ws !== line) return; clearInterval(beat); tell("offline"); wait = setTimeout(connect, Math.min(30000, 1000 * 2 ** retry++)); };
  // dead only if the last ping is still unanswered, as hidden tabs run timers slowly
  waitingPong = false; beat = setInterval(() => { if (line.readyState !== 1) return; if (waitingPong) return line.close(); waitingPong = true; line.send("ping"); }, 25000);
}
function reset() { clearTimeout(wait); clearInterval(beat); const old = ws; ws = null; old?.close(); k = null; known = new Map(); seen = {}; rebuild(); }
function gone() { reset(); store.set({ space: null, sent: [] }); tell("gone"); }

export async function start() { const { space: s, example } = store.get(); if (!s || example || k?.id === s.id) return; reset(); k = await keys(s); connect(); }
export async function create(space, name) { k = await keys(space); try { await call("/new", {}); } catch (e) { k = null; throw e; } reset(); store.set({ space: { ...space, me: { id: random(6), name }, cats: [] }, sent: [] }); await start(); }
export async function join(space, name) { k = await keys(space); try { await call(""); } catch (e) { k = null; throw e; } reset(); store.set((s) => ({ space: { ...space, me: { id: random(6), name }, cats: [] }, sent: [], rows: s.rows.map(({ share, split, ...t }) => t) })); await start(); }
export async function leave() { await queue; const s = store.get(); if (s.sent.length) await call("", { put: {}, del: s.sent }); reset(); store.set((s) => ({ space: null, sent: [], rows: s.rows.map(({ share, split, ...t }) => t) })); tell("off"); }
export async function wipe() { await call("", { wipe: true }); reset(); store.set({ space: null, sent: [] }); tell("off"); }
export async function addPaid(x) { const n = await hide(k, "p:" + random(9)), v = await lock(k, n, { t: "p", ...x }); await call("", { put: { [n]: v }, del: [] }); await take({ [n]: v }); }
export async function removePaid(n) { await call("", { put: {}, del: [n] }); await take({}, [n]); }
export async function setSplit(split) { const n = await hide(k, "s"), v = await lock(k, n, { t: "s", split }); await call("", { put: { [n]: v }, del: [] }); await take({ [n]: v }); }
// no split of its own means the group's split, and no group split means equal between everyone here now
export function splitOf(t) { const ids = view.people.map((p) => p.id), use = t.split ?? view.split; const own = use && Object.fromEntries(Object.entries(use).filter(([i, v]) => ids.includes(i) && v > 0)); return own && Object.keys(own).length ? own : Object.fromEntries(ids.map((i) => [i, 1])); }
export function pretend(v) { Object.assign(view, v); tell("on"); }
export const stopPretending = () => { Object.assign(view, { people: [], items: [], paid: [], split: null }); tell("off"); };
addEventListener("online", () => { if (k && ws?.readyState !== 1) { retry = 0; connect(); } });
store.listen(() => { if (k && !store.get().example) changed(); });
