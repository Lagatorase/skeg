// who owes whom. items: [{ by, amount, split: { id: percent } }], amount is what was paid, in cents
export function parts(amount, split) {
  const ids = Object.keys(split).sort(), total = ids.reduce((s, i) => s + split[i], 0);
  if (!total) return {};
  const exact = ids.map((i) => ({ i, v: Math.abs(amount) * split[i] / total })), out = Object.fromEntries(exact.map(({ i, v }) => [i, Math.floor(v)]));
  // the odd cents go to the largest remainders, so the parts always add up
  let left = Math.abs(amount) - Object.values(out).reduce((a, b) => a + b, 0);
  for (const { i } of exact.sort((a, b) => (b.v % 1) - (a.v % 1) || a.i.localeCompare(b.i))) { if (!left) break; out[i]++; left--; }
  if (amount < 0) for (const i of ids) out[i] = -out[i];
  return out;
}
export function balances(people, items, paid = []) {
  const net = Object.fromEntries(people.map((p) => [p, 0])), add = (p, v) => { net[p] = (net[p] ?? 0) + v; };
  for (const t of items) { const p = parts(t.amount, t.split); if (!Object.keys(p).length) continue; add(t.by, t.amount); for (const i in p) add(i, -p[i]); }
  for (const s of paid) { add(s.from, s.amount); add(s.to, -s.amount); }
  return net;
}
// the fewest simple payments that clear it: biggest debt to biggest credit
export function settle(net) {
  const owe = Object.entries(net).filter(([, v]) => v < 0).map(([p, v]) => ({ p, v: -v })), due = Object.entries(net).filter(([, v]) => v > 0).map(([p, v]) => ({ p, v })), out = [];
  const top = (l) => l.sort((a, b) => b.v - a.v || a.p.localeCompare(b.p))[0];
  while (owe.length && due.length) { const a = top(owe), b = top(due), v = Math.min(a.v, b.v); out.push({ from: a.p, to: b.p, amount: v }); a.v -= v; b.v -= v; if (!a.v) owe.shift(); if (!b.v) due.shift(); }
  return out;
}
