// what goes in the workbook: a summary that recalculates, every payment, and the shared space if there is one
import { workbook, col, serial, S } from "./xlsx.js"; import { months, totals, month } from "../money/totals.js";
const NONE = "Not sorted yet", NONE_IN = "Money in, not sorted yet", kind = { spend: "Spending", in: "Money in", skip: "Not spending" };
// unsorted money in has a name of its own, so the formulas can tell it from unsorted spending
export const catName = (cats, t) => cats.find((c) => c.id === t.cat)?.name ?? (t.amount > 0 ? NONE_IN : NONE);
const from = { paylah: "PayLah", digibank: "digibank" };

export function build(rows, cats, shared) {
  const list = rows.filter((t) => t.amount !== null), ms = months(list), last = list.length + 1, T = (c) => `Transactions!$${c}$2:$${c}$${Math.max(last, 2)}`;
  const type = (t) => kind[cats.find((c) => c.id === t.cat)?.type ?? (t.amount > 0 ? "in" : "spend")], h = (v) => ({ v, s: S.head }), money = (c, f, s = S.money) => ({ v: c / 100, f, s });
  const per = ms.map((m) => totals(list.filter((t) => month(t) === m), cats)), end = col(ms.length), M = (i) => `${col(i + 1)}$3`;
  // N() gives the plain day number, as Google Sheets may join a date onto text the way it is displayed
  const when = (i) => `${T("A")},">="&N(${M(i)}),${T("A")},"<"&N(EDATE(${M(i)},1))`;
  const line = (name, vals, r, minus) => [{ v: name }, ...vals.map((v, i) => money(v, `${minus}SUMIFS(${T("E")},${T("C")},$A${r},${when(i)})`)), money(vals.reduce((a, b) => a + b, 0), `SUM(B${r}:${end}${r})`)];
  const spend = [...cats.filter((c) => c.type === "spend").map((c) => [c.name, per.map((p) => p.by.get(c.id) ?? 0)]), [NONE, per.map((p) => p.unsorted)]].filter(([, v]) => v.some(Boolean));
  const income = [...cats.filter((c) => c.type === "in").map((c) => [c.name, per.map((p) => p.by.get(c.id) ?? 0)]), [NONE_IN, per.map((p) => p.unsortedIn)]].filter(([, v]) => v.some(Boolean));
  const out = [[{ v: "Money out and in by month", s: S.title }], [{ v: "Amounts in SGD. Change a category in Transactions and these totals follow.", s: S.quiet }], [h("Money out"), ...ms.map((m) => ({ v: serial(m + "-01"), s: S.month })), { v: "Total", s: S.headRight }]];
  const block = (items, name, minus) => {
    const top = out.length + 1; items.forEach(([n, v]) => out.push(line(n, v, out.length + 1, minus)));
    const r = out.length, sums = ms.map((_, i) => items.reduce((s, [, v]) => s + v[i], 0));
    out.push([{ v: name, s: S.total }, ...[...sums, sums.reduce((a, b) => a + b, 0)].map((v, i) => money(v, items.length ? `SUM(${col(i + 1)}${top}:${col(i + 1)}${r})` : "0", S.totalMoney))], []); return r + 1;
  };
  const spentRow = block(spend, "Total spent", "-"); out.push([h("Money in"), ...ms.map((m) => ({ v: serial(m + "-01"), s: S.month })), { v: "Total", s: S.headRight }]);
  const inRow = block(income, "Total in", ""), over = per.map((p) => p.got - p.spent); out.push([{ v: "Left over", s: S.total }, ...[...over, over.reduce((a, b) => a + b, 0)].map((v, i) => money(v, `${col(i + 1)}${inRow}-${col(i + 1)}${spentRow}`, S.totalMoney))]);
  const sheets = [
    // nothing is frozen: Google Sheets draws thick grey bars for it, and Excel drew the first column twice when swiped past the edge
    { name: "Summary", rows: out, widths: [28, ...ms.map(() => 13), 14] },
    { name: "Transactions", widths: [13, 46, 26, 14, 12, 11, 34], filter: `A1:G${Math.max(last, 2)}`, rows: [["Date", "Description", "Category", "Type"].map(h).concat({ v: "Amount", s: S.headRight }, h("From"), h("Note")),
      ...list.map((t) => [{ v: serial(t.date), s: S.date }, { v: t.text }, { v: catName(cats, t) }, { v: type(t) }, { v: t.amount / 100, s: S.money }, { v: from[t.source] }, { v: [t.sure === false ? "Amount was hard to read, please check" : "", t.note].filter(Boolean).join(". ") }])] },
  ];
  if (shared) {
    const { people, items, paid, net, parts } = shared, name = (id) => people.find((p) => p.id === id)?.name ?? "Someone who left", n = people.length, first = 4, until = first + Math.max(items.length + paid.length, 1);
    const sum = [{ v: "Balance (owed to them is positive)", s: S.total }, null, null, null, ...people.map((p, i) => money(net[p.id] ?? 0, `SUM(${col(5 + n + i)}${first + 1}:${col(5 + n + i)}${until})`, S.totalMoney))];
    const row = (date, text, cat, by, amount, get, give) => [{ v: serial(date), s: S.date }, { v: text }, { v: cat }, { v: by }, { v: amount / 100, s: S.money }, ...people.map((p) => ({ v: get(p.id) / 100, s: S.money })), ...people.map((p, i) => money(give(p.id) - get(p.id), `${give(p.id) / 100}-${col(5 + i)}{r}`))];
    const body = [...items.map((t) => { const s = parts(t); return row(t.date, t.text, t.cat ?? NONE, name(t.by), t.amount, (p) => s[p] ?? 0, (p) => p === t.by ? t.amount : 0); }), ...paid.map((t) => row(t.date, `${name(t.from)} paid ${name(t.to)} back`, "Paid back", name(t.from), t.amount, (p) => p === t.to ? t.amount : 0, (p) => p === t.from ? t.amount : 0))];
    body.forEach((r, i) => r.forEach((c) => { if (c?.f) c.f = c.f.replace("{r}", first + 1 + i); }));
    sheets.push({ name: "Shared", widths: [13, 40, 24, 16, 12, ...people.flatMap(() => [14]), ...people.map(() => 16)], rows: [[{ v: "Shared money", s: S.title }], [sum[0], null, null, null, null, ...people.map(() => null), ...sum.slice(4)], [], ["Date", "Description", "Category", "Paid or received by", "Amount", ...people.map((p) => `${p.name}'s part`), ...people.map((p) => `${p.name} balance`)].map(h), ...body] });
  }
  return workbook(sheets);
}

// for pasting: Excel and Google Sheets take the table version, plain boxes take the tabs. A quote stops a description running as a formula
const calm = (s) => /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
export function paste(rows, cats, head = true) {
  const list = rows.filter((t) => t.amount !== null).map((t) => [t.date, calm(t.text).replace(/\s+/g, " "), calm(catName(cats, t)), (t.amount / 100).toFixed(2), from[t.source]]);
  const all = head ? [["Date", "Description", "Category", "Amount", "From"], ...list] : list, e = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  return { text: all.map((r) => r.join("\t")).join("\n"), html: `<table>${all.map((r) => `<tr>${r.map((c) => `<td>${e(c)}</td>`).join("")}</tr>`).join("")}</table>` };
}
