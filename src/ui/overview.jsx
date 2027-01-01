import { totals, months, month } from "../money/totals.js"; import { missingPaylah } from "../money/match.js"; import { Money, monthName, dayName, rowsOf, Icon } from "./bits.jsx"; import { Pick } from "./files.jsx";
export const Months = ({ list, at, set }) => <nav class="pills" aria-label="Month">{list.slice(-12).reverse().map((m) => <button aria-pressed={m === at} onClick={() => set(m)}>{monthName(m)}</button>)}<button aria-pressed={at === "all"} onClick={() => set("all")}>All</button></nav>;
export function Overview({ s, at, setMonth, go, openExport }) {
  const rows = rowsOf(s), list = months(rows), here = at === "all" ? rows : rows.filter((t) => month(t) === at), t = totals(here, s.cats), lost = missingPaylah(here.concat(at === "all" ? [] : s.rows.filter((r) => r.source === "paylah" && month(r) !== at)));
  const bars = [...s.cats.filter((c) => t.by.get(c.id)).map((c) => ({ ...c, v: t.by.get(c.id) })), ...(t.unsorted ? [{ id: null, name: "Not sorted yet", colour: "#55605c", v: t.unsorted }] : [])].sort((a, b) => b.v - a.v), top = Math.max(...bars.map((b) => b.v), 1), plus = bars.reduce((a, b) => a + Math.max(b.v, 0), 0) || 1;
  const trend = list.slice(-12).map((m) => [m, totals(rows.filter((r) => month(r) === m), s.cats).spent]), high = Math.max(...trend.map(([, v]) => v), 1), before = trend[trend.findIndex(([m]) => m === at) - 1];
  return <>
    <header class="top"><h1>{at === "all" ? "All months" : monthName(at, true)}</h1><div class="row"><button onClick={openExport}><Icon n="down" />Excel</button><Pick><Icon n="plus" />Add files</Pick></div></header>
    <Months list={list} at={at} set={setMonth} />
    <section class="strip"><div><span>Spent</span><Money c={t.spent} class="big" />{before && at !== "all" && <em>{monthName(before[0])}: <Money c={before[1]} /></em>}</div><div><span>Money in</span><Money c={t.got} /></div><div><span>To sort</span><button class="link" onClick={() => go("sort")} disabled={!t.unsortedCount}>{t.unsortedCount} {t.unsortedCount === 1 ? "payment" : "payments"}</button></div></section>
    {lost.length > 0 && <p class="notice"><b>Some PayLah spending is missing.</b> <Money c={lost.reduce((a, r) => a - r.amount, 0)} /> was topped up between {dayName(lost.at(-1).date)} and {dayName(lost[0].date)}, but no PayLah statement here shows where it went. Add that statement to count it.</p>}
    <div class="two"><section><h2>Where it went</h2><div class="whole" aria-hidden="true">{bars.filter((b) => b.v > 0).map((b) => <i style={{ width: `${b.v / plus * 100}%`, background: b.colour }} />)}</div>
      <ul class="bars">{bars.map((b) => <li><button onClick={() => go(b.id ? "payments" : "sort", b.id)}><i style={{ background: b.colour }} /><span>{b.name}</span><em>{b.v > 0 ? Math.round(b.v / plus * 100) + "%" : ""}</em><Money c={b.v} /></button></li>)}</ul>{!bars.length && <p class="dim">Nothing spent here.</p>}</section>
      <section><h2>Month by month</h2><ul class="trend">{trend.map(([m, v]) => <li><button aria-pressed={m === at} onClick={() => setMonth(m)}><Money c={v} /><i style={{ height: `${Math.max(2, v / high * 150)}px` }} /><span>{monthName(m).split(" ")[0]}</span></button></li>)}</ul></section></div>
  </>;
}
