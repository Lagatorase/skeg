// adds things up. A refund or a friend paying back lowers its category
import { sort } from "./categories.js"; import { isOwnMove } from "./match.js";
export const month = (t) => t.date.slice(0, 7);
export const sorted = (all, book) => all.map((t) => ({ ...t, ...sort(t, book, isOwnMove(t)) }));

export function totals(rows, cats) {
  const type = Object.fromEntries(cats.map((c) => [c.id, c.type])), by = new Map();
  let spent = 0, got = 0, unsorted = 0, unsortedCount = 0;
  for (const t of rows) {
    if (t.amount === null) continue;
    const k = type[t.cat];
    if (k === "skip") continue;
    if (k === "in") { got += t.amount; continue; }
    spent -= t.amount;
    if (!k) { unsorted -= t.amount; unsortedCount++; } else by.set(t.cat, (by.get(t.cat) ?? 0) - t.amount);
  }
  return { spent, got, unsorted, unsortedCount, by };
}
export const months = (rows) => [...new Set(rows.map(month))].sort();
export const dollars = (c, sign = false) => (c < 0 ? "-" : sign && c > 0 ? "+" : "") + "$" + (Math.abs(c) / 100).toLocaleString("en-SG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
