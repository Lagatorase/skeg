// sorting as quick questions: one place at a time, one tap on a category, straight on to the next. Laid out like a Kahoot question
import { useEffect, useRef, useState } from "preact/hooks"; import * as store from "../store.js"; import { isGift, shop, teach, wayOf } from "../money/categories.js"; import { Money, rowsOf, dayName, Icon } from "./bits.jsx"; import { Pick } from "./files.jsx"; import { Edit, blank } from "./settings.jsx";
const from = { paylah: "PayLah", digibank: "digibank" }, sum = (l) => l.reduce((a, t) => a + (t.amount ?? 0), 0);
export const groups = (rows) => { const m = new Map(); for (const t of rows) { if (t.cat || t.own) continue; const k = wayOf(t) + ":" + (shop(t.text) || t.id); (m.get(k) ?? m.set(k, []).get(k)).push(t); } return [...m].map(([key, list]) => ({ key, list })).sort((a, b) => b.list.length - a.list.length || Math.abs(sum(b.list)) - Math.abs(sum(a.list)) || a.key.localeCompare(b.key)); };
// how many taps are waiting: one for each place, but one for every online order
export const questions = (rows) => groups(rows).reduce((n, g) => n + (g.list[0].why === "ask" ? g.list.length : 1), 0);
// dark or light words, whichever is easier to read on the category's colour
const words = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? "#101413" : "#ffffff"; };
const title = (t) => { const s = shop(t.text); return /^\d{8}$/.test(s) ? `${s.slice(0, 4)} ${s.slice(4)}` : s || t.text || "No description"; };

// an online order is most likely a gift or ordinary shopping, so those two come first
const front = (cats, t) => { const rank = (c) => (isGift(c) ? 0 : c.id === t.likely ? 1 : 2); return t?.why === "ask" ? [...cats].sort((a, b) => rank(a) - rank(b)) : cats; };
export function Sort({ s, go }) {
  const all = rowsOf(s), g = groups(all), [skipped, setSkipped] = useState([]), [each, setEach] = useState(null), [past, setPast] = useState([]), [adding, setAdding] = useState(false), [repaid, setRepaid] = useState(null), head = useRef(), moved = useRef(false);
  const open = g.filter((x) => !skipped.includes(x.key)), now = open[0], left = g.reduce((n, x) => n + x.list.length, 0), done = past.reduce((n, p) => n + p.count, 0), t = now?.list[0], ask = t?.why === "ask", one = now && (each?.key === now.key ? each.one : ask), inward = t && wayOf(t) === "in", less = inward && repaid === now.key, cats = front(s.cats.filter((c) => t && (inward && !less ? c.type !== "spend" : less ? c.type === "spend" : c.type !== "in")), t), last = past.at(-1);
  const pick = (c) => {
    if (!t) return; const cur = store.get(), name = shop(t.text), alone = one || ask || !name, ids = new Set((one || !name ? [t] : now.list).map((r) => r.id)); moved.current = true; if (ask) setEach(null);
    setPast([...past, { learned: cur.learned, before: new Map(cur.rows.filter((r) => ids.has(r.id)).map((r) => [r.id, r.pick])), name: title(t), cat: c.name, taught: !alone, count: ids.size }]);
    store.set(alone ? { rows: cur.rows.map((r) => (ids.has(r.id) ? { ...r, pick: c.id } : r)) } : { learned: teach(cur.learned, t, c.id) });
  };
  const undo = () => { if (!last) return; moved.current = true; store.set((n) => ({ learned: last.learned, rows: n.rows.map((r) => (last.before.has(r.id) ? { ...r, pick: last.before.get(r.id) } : r)) })); setPast(past.slice(0, -1)); };
  const skip = () => { if (now) { moved.current = true; setSkipped([...skipped, now.key]); setEach(null); } };
  useEffect(() => { if (moved.current) head.current?.focus({ preventScroll: true }); }, [t?.id]);
  useEffect(() => { const f = (e) => { if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.closest?.("input:not([type=checkbox]),select,textarea,dialog") || document.querySelector("dialog[open]")) return; const c = /^[1-9]$/.test(e.key) && cats[e.key - 1]; if (c) pick(c); else if (e.key === "s") skip(); else if (e.key === "z") undo(); }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); });
  const back = last && <p class="last" role="status"><span><b>{last.name}</b> went to <b>{last.cat}</b>{last.count > 1 ? `, all ${last.count}` : ""}</span><button onClick={undo}>Undo</button></p>;
  if (!now) return <><header class="top"><h1>Sort</h1><Pick>Add files</Pick></header><div class="finish" tabindex="-1" ref={head}><h2>{skipped.length && g.length ? "That's the rest of them" : "Everything is sorted"}</h2>{done > 0 && <p>You sorted {done} {done === 1 ? "payment" : "payments"} with {past.length} {past.length === 1 ? "tap" : "taps"}.{past.some((p) => p.taught) && " Next month the same places sort themselves."}</p>}{g.length > 0 && <p>{left} skipped {left === 1 ? "payment is" : "payments are"} still waiting.</p>}<div class="row">{g.length > 0 && <button onClick={() => setSkipped([])}>Go through skipped</button>}<button class="main" onClick={() => go("overview")}>See the month</button></div></div>{back}</>;
  return <div class="quiz"><header class="top"><h1>Sort</h1><div class="row"><span class="dim">{left} left</span><button onClick={skip}>Skip</button></div></header><progress class="done" value={done} max={done + left} aria-label={`${done} sorted, ${left} left`} />
    <section class="ask"><h2 tabindex="-1" ref={head}>{title(t)}</h2><Money c={one || now.list.length === 1 ? Math.abs(t.amount ?? 0) : Math.abs(sum(now.list))} sign={inward} class={inward ? "big in" : "big"} /><p>{inward ? "Received" : "Paid"} with {from[t.source]}{one || now.list.length === 1 ? ` on ${dayName(t.date)}` : `, ${now.list.length} payments`}</p>
      {now.list.length > 1 && !one && <ul>{now.list.slice(0, 4).map((x) => <li>{dayName(x.date)} <Money c={Math.abs(x.amount ?? 0)} /></li>)}{now.list.length > 4 && <li>{now.list.length - 4} more</li>}</ul>}{title(t) !== t.text.toUpperCase() && <small>{t.text}</small>}
      {ask && <p>{cats.some(isGift) ? "Online order. Is it a gift?" : "Online order, so you're asked each time."}</p>}
      {now.list.length > 1 && <label class="check"><input type="checkbox" checked={!one} onChange={(e) => setEach({ key: now.key, one: !e.target.checked })} />Sort all {now.list.length} together</label>}
      {inward && <label class="check"><input type="checkbox" checked={less} onChange={(e) => setRepaid(e.target.checked ? now.key : null)} />Someone paying me back for something</label>}</section>
    <div class="answers" role="group" aria-label={less ? "Take it off which category?" : "Which category?"}>{cats.map((c, i) => <button style={{ "--c": c.colour, color: words(c.colour) }} onClick={() => pick(c)}><span>{c.name}</span>{i < 9 && <kbd aria-hidden="true">{i + 1}</kbd>}</button>)}<button class="new" onClick={() => setAdding(true)}><Icon n="plus" />New category</button></div>
    {back}{adding && <Edit c={blank(s.cats, inward && !less ? "in" : "spend")} s={s} close={() => setAdding(false)} />}</div>;
}
