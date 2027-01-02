// small pieces every screen uses
import { useEffect, useRef, useState } from "preact/hooks";
import * as store from "../store.js"; import * as sync from "../share/sync.js"; import { sorted, dollars } from "../money/totals.js"; import { asked, teach, shop, wayOf } from "../money/categories.js";
export const useStore = () => { const [, go] = useState(0); useEffect(() => store.listen(() => go((n) => n + 1)), []); return store.get(); };
export const useSync = () => { const [, go] = useState(0); useEffect(() => sync.listen(() => go((n) => n + 1)), []); return sync; };
let was = null, made = null;
export const rowsOf = (s) => (was && was.rows === s.rows && was.cats === s.cats && was.learned === s.learned && was.asks === s.asks ? made : (was = s, made = sorted(s.rows, s)));
export const monthName = (m, long) => new Date(m + "-01T00:00:00").toLocaleDateString("en-SG", { month: long ? "long" : "short", year: "numeric" });
export const dayName = (d) => new Date(d + "T00:00:00").toLocaleDateString("en-SG", { day: "numeric", month: "short" });
export const Money = ({ c, sign, class: k = "" }) => { const s = dollars(c, sign); return <span class={"money " + k}>{s.slice(0, -3)}<small>{s.slice(-3)}</small></span>; };
const P = { home: "M3 11l9-7 9 7v9H3z", list: "M4 6h16M4 12h16M4 18h10", sort: "M4 5h7v6H4zM13 13h7v6h-7zM16 5v5M13.5 7.5h5M7 14v5", people: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-4 2.500-6 6-6s6 2 6 6M16 4.500a3.500 3.500 0 0 1 0 6M17 14.500c2.600.6 4 2.500 4 5.500", tag: "M3 4h8l10 10-7 7L4 11zM7.500 8v.1", more: "M4 7h10M18 7h2M4 17h2M10 17h10M14 4.500v5M6 14.500v5", plus: "M12 5v14M5 12h14", down: "M12 4v11M7 11l5 5 5-5M4 20h16", copy: "M8 8h12v12H8zM16 8V4H4v12h4", x: "M6 6l12 12M18 6L6 18", lock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3" };
export const Icon = ({ n }) => <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>;

export function Dialog({ title, close, children }) {
  const ref = useRef(); useEffect(() => { const d = ref.current; d.showModal(); return () => d.close(); }, []);
  return <dialog ref={ref} onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => e.target === ref.current && close()} aria-label={title}><div class="sheet"><header><h2>{title}</h2><button class="ghost square" onClick={close} aria-label="Close"><Icon n="x" /></button></header>{children}</div></dialog>;
}
let note = null, noteHear = () => {}, noteTimer = 0;
export const say = (text, action) => { note = { text, action }; noteHear(); clearTimeout(noteTimer); noteTimer = setTimeout(() => { note = null; noteHear(); }, action ? 9000 : 4500); };
export function Toast() { const [, go] = useState(0); noteHear = () => go((n) => n + 1); return <div class="toast" role="status">{note && <div><span>{note.text}</span>{note.action && <button onClick={() => { const a = note.action; note = null; go((n) => n + 1); a.do(); }}>{a_label(note)}</button>}</div>}</div>; }
const a_label = (n) => n.action.label;

// choosing a category teaches the app that shop, with one tap to keep it to this payment only
export function choose(t, cat) {
  const s = store.get(), name = shop(t.text), before = s.learned;
  if (!name || t.own || asked(t, s)) return store.set({ rows: s.rows.map((r) => (r.id === t.id ? { ...r, pick: cat } : r)) });
  const same = s.rows.filter((r) => r.id !== t.id && !r.pick && !r.own && shop(r.text) === name && wayOf(r) === wayOf(t)).length;
  store.set({ learned: teach(before, t, cat), rows: s.rows.map((r) => (r.id === t.id ? { ...r, pick: undefined } : r)) });
  if (same) say(`Also sorted ${same} more from ${name}`, { label: "Only this one", do: () => store.set((n) => ({ learned: before, rows: n.rows.map((r) => (r.id === t.id ? { ...r, pick: cat } : r)) })) });
}
// the categories that fit this payment come first. Picking one from the other side takes it off that side, like a friend paying back a meal
export const CatOptions = ({ cats, way = "out" }) => (way === "in" ? [["in", "Money in"], ["spend", "Take it off spending"], ["skip", "Not counted"]] : [["spend", "Money out"], ["skip", "Not counted"], ["in", "Take it off money in"]]).map(([type, label]) => { const l = cats.filter((c) => c.type === type); return l.length > 0 && <optgroup label={label}>{l.map((c) => <option value={c.id}>{c.name}</option>)}</optgroup>; });
export const CatSelect = ({ t, cats, onPick, label }) => { const c = cats.find((c) => c.id === t.cat);
  return <span class={"cat" + (c ? "" : " none")} style={{ "--c": c?.colour ?? "transparent" }}><select value={t.cat ?? ""} aria-label={label ?? `Category for ${t.text}`} onChange={(e) => onPick(e.target.value)}>{!c && <option value="">Choose</option>}<CatOptions cats={cats} way={wayOf(t)} /></select></span>; };
export const download = (data, name, type) => { const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([data], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); };
export const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
