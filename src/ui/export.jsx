// out to Excel, as a file or by pasting
import { useState } from "preact/hooks"; import { Dialog, Icon, download, rowsOf, say, today } from "./bits.jsx"; import * as store from "../store.js"; import * as sync from "../share/sync.js"; import { balances, parts } from "../share/balance.js";
const load = () => import("../excel/book.js");
export const sharedNow = () => { const v = sync.view; if (!v.people.length) return null; const items = v.items.map((t) => ({ ...t, split: sync.splitOf(t) })); return { people: v.people, items, paid: v.paid, net: balances(v.people.map((p) => p.id), items, v.paid), parts: (t) => parts(t.amount, t.split) }; };
export async function copyRows(rows, cats, head) {
  const { paste } = await load(), { text, html } = paste(rows, cats, head);
  try { if (window.ClipboardItem && navigator.clipboard?.write) await navigator.clipboard.write([new ClipboardItem({ "text/plain": new Blob([text], { type: "text/plain" }), "text/html": new Blob([html], { type: "text/html" }) })]); else await navigator.clipboard.writeText(text); say(`${rows.length} payments copied. Paste them into your sheet`); } catch { say("Copying was blocked. Use the Excel file instead"); }
}
export function Export({ close, rows, label }) {
  const s = store.get(), all = rowsOf(s), [head, setHead] = useState(true), spend = (l) => l.filter((t) => !t.own);
  return <Dialog title="Take it to Excel" close={close}><div class="stack">
    <section><h3>One workbook, every month</h3><p class="dim">A summary with live totals, all {all.length} payments{s.space ? ", and your shared space" : ""}.</p><button class="main" onClick={async () => { const { build } = await load(); download(build(all, s.cats, s.space ? sharedNow() : null), `Tallion ${today()}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"); close(); }}><Icon n="down" />Download workbook</button></section>
    <section><h3>Paste into your own sheet</h3><p class="dim">Date, description, category, amount and source for {label}. Top-ups between your own accounts are left out.</p><label class="check"><input type="checkbox" checked={head} onChange={(e) => setHead(e.target.checked)} />Include the heading row</label><button onClick={async () => { await copyRows(spend(rows), s.cats, head); close(); }}><Icon n="copy" />Copy {spend(rows).length} payments</button></section>
  </div></Dialog>;
}
