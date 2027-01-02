// everything the person has lives here, and is saved only in this browser
import { ASKS, STARTERS, upgrade } from "./money/categories.js"; import { STORE } from "./name.js";
const fresh = () => ({ v: 1, ways: true, asks: ASKS, rows: [], cats: STARTERS, learned: {}, space: null, sent: [], files: [] });
let state = fresh(), db = null, timer = 0; const hear = new Set(), others = "BroadcastChannel" in window ? new BroadcastChannel(STORE) : null;
const ask = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const shelf = (mode) => db.transaction("kv", mode).objectStore("kv");
export const get = () => state;
export const listen = (f) => { hear.add(f); return () => hear.delete(f); };
const tell = () => hear.forEach((f) => f());
export let saveFailed = false;
export async function save() {
  clearTimeout(timer); timer = 0; if (!db || state.example) return;
  try { const s = shelf("readwrite"); await ask(s.put(state, "state")); saveFailed = false; others?.postMessage(1); } catch { saveFailed = true; tell(); }
}
export function set(change) { state = { ...state, ...(typeof change === "function" ? change(state) : change) }; if (!timer) timer = setTimeout(save, 150); tell(); }
export async function load() {
  try {
    const r = indexedDB.open(STORE, 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); db = await ask(r);
    state = upgrade((await ask(shelf("readonly").get("state"))) ?? state);
    others && (others.onmessage = async () => { if (!state.example) { state = upgrade((await ask(shelf("readonly").get("state"))) ?? fresh()); tell(); } });
  } catch { saveFailed = true; }
  addEventListener("pagehide", () => { if (timer) save(); });
}
// the example never touches what is saved
export const showExample = (x) => { state = { ...fresh(), ...x, example: true }; tell(); };
export async function leaveExample() { state = upgrade((db && await ask(shelf("readonly").get("state"))) || fresh()); tell(); }
export async function erase() { state = fresh(); await save(); tell(); }
export const backup = () => JSON.stringify({ app: "skeg", ...state });
export function restore(text) {
  let x; try { x = JSON.parse(text); } catch { x = null; }
  const good = ["skeg", "tallion"].includes(x?.app) && x.v === 1 && Array.isArray(x.rows) && Array.isArray(x.cats) && x.rows.every((t) => typeof t.id === "string" && /^\d{4}-\d\d-\d\d$/.test(t.date) && (t.amount === null || Number.isInteger(t.amount)) && typeof t.text === "string") && x.cats.every((c) => typeof c.id === "string" && typeof c.name === "string" && /^#[0-9a-f]{6}$/i.test(c.colour) && Array.isArray(c.words)) && (x.asks === undefined || (Array.isArray(x.asks) && x.asks.every((w) => typeof w === "string")));
  if (!good) throw new Error("This isn't a SKEG backup");
  const { v, ways, asks, rows, cats, learned = {}, space = null, sent = [], files = [] } = x; state = upgrade({ v, ways, asks, rows, cats, learned, space, sent, files }); const saved = save(); tell(); return saved;
}
