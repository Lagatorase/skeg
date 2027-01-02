// adds things up, money out and money in the same way. A refund put in a spending category lowers it
import { sort } from "./categories.js"; import { isOwnMove } from "./match.js";
export const month = (t) => t.date.slice(0, 7);
export const sorted = (all, book) => all.map((t) => ({ ...t, ...sort(t, book, isOwnMove(t)) }));

export function totals(rows, cats) {
  const type = Object.fromEntries(cats.map((c) => [c.id, c.type])), by = new Map();
  let spent = 0, got = 0, unsorted = 0, unsortedIn = 0, unsortedCount = 0;
  for (const t of rows) {
    if (t.amount === null) continue;
    const k = type[t.cat], way = k ?? (t.amount > 0 ? "in" : "spend"), v = way === "in" ? t.amount : -t.amount;
    if (k === "skip") continue;
    if (way === "in") got += v; else spent += v;
    if (k) by.set(t.cat, (by.get(t.cat) ?? 0) + v); else { unsortedCount++; if (way === "in") unsortedIn += v; else unsorted += v; }
  }
  return { spent, got, unsorted, unsortedIn, unsortedCount, by };
}
export const months = (rows) => [...new Set(rows.map(month))].sort();
export const dollars = (c, sign = false) => (c < 0 ? "-" : sign && c > 0 ? "+" : "") + "$" + (Math.abs(c) / 100).toLocaleString("en-SG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
