// gives every row a steady id, and finds money that only moved between the person's own accounts
const DAY = 864e5, days = (a, b) => Math.abs(new Date(a) - new Date(b)) / DAY;

// digibank words can be read slightly differently each time, so its id leaves the words out.
// Rows that look the same are numbered from the oldest, so a longer export keeps the same numbers
export function giveIds(rows) {
  const seen = new Map(), number = (k) => { const n = (seen.get(k) ?? 0) + 1; seen.set(k, n); return n; };
  const order = rows[0]?.source === "digibank" ? [...rows].reverse() : rows;
  for (const r of order) { const k = r.source === "paylah" && r.ref ? `p:${r.ref}:${r.amount}` : `${r.source[0]}:${r.date}:${r.amount}`; r.id = `${k}:${number(k)}`; r.own = isOwnMove(r); delete r.raw; delete r.page; delete r.y; }
  return rows;
}

export function addRows(old, rows) {
  const have = new Set(old.map((t) => t.id)), fresh = rows.filter((r) => !have.has(r.id));
  return { all: [...old, ...fresh].sort((a, b) => b.date.localeCompare(a.date)), added: fresh.length, repeated: rows.length - fresh.length };
}

// a top-up is never spending, even when the other file is missing
export const isOwnMove = (t) => t.own ?? (t.source === "digibank" ? /TOP-?\s?UP\s+TO\s+PAYLAH|FROM\s+PAYLAH/i.test(t.raw ?? t.text) : /^TOP\s?-?UP\s+WALLET|^SEND\s+MONEY\s+TO\s+(MY\s+)?(BANK\s+)?ACCOUNT/i.test(t.text));

// top-ups on days no PayLah statement covers. That spending is missing from the totals
export function missingPaylah(all) {
  const pay = all.filter((t) => t.source === "paylah"), used = new Set(), out = [];
  for (const t of all) {
    if (t.source !== "digibank" || t.amount >= 0 || !isOwnMove(t)) continue;
    const twin = pay.find((p) => !used.has(p.id) && p.amount === -t.amount && isOwnMove(p) && days(p.date, t.date) <= 3);
    if (twin) used.add(twin.id); else out.push(t);
  }
  return out;
}
