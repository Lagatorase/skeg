// reads a PayLah statement. The PDF has real text, so this only has to join up the columns
import { cents, MONTHS, iso } from "./common.js";

export const isPaylah = (pages) => pages[0]?.some((i) => /^PayLah!/i.test(i.t)) && pages[0].some((i) => /Statement of Account/i.test(i.t));

// pages: [[{ t, x, y }]] with y counted from the bottom, the way PDFs do it
export function readPaylah(pages) {
  const all = pages.flat(), made = all.map((i) => /^(\d{1,2}) ([A-Z][a-z]{2}) (\d{4})$/i.exec(i.t)).find((m) => m && MONTHS[m[2].toLowerCase()]);
  if (!made) throw new Error("No statement date found in this PayLah file");
  const end = { m: MONTHS[made[2].toLowerCase()], y: +made[3] }, rows = [];
  let open = null, close = null, unread = 0;
  for (const items of pages) {
    const near = (a, test, gap = 4) => items.filter((i) => Math.abs(i.y - a.y) <= gap && test(i)).sort((p, q) => p.x - q.x);
    for (const a of items) {
      const v = a.x > 420 ? cents(a.t) : null;
      if (v === null) continue;
      const side = near(a, (i) => i.x > 525 && /^(CR|DB|DR)$/.test(i.t))[0]?.t, amount = side === "CR" ? v : -v;
      const label = near(a, (i) => i.x < 480).map((i) => i.t).join(" ");
      if (/PREVIOUS BALANCE/i.test(label)) { open = amount; continue; }
      if (/Carried Forward/i.test(label)) { close = amount; continue; }
      const day = near(a, (i) => i.x < 100).map((i) => /^(\d{1,2}) ([A-Z][a-z]{2})$/i.exec(i.t)).find(Boolean);
      if (!day) continue;
      const m = MONTHS[day[2].toLowerCase()];
      if (!side || !m) { unread++; continue; }
      const ref = items.find((i) => /^REF NO/i.test(i.t) && a.y - i.y > 3 && a.y - i.y < 14);
      rows.push({
        source: "paylah", amount, text: near(a, (i) => i.x > 105 && i.x < 480).map((i) => i.t).join(" ").replace(/\s+/g, " "),
        // rows carry no year. A December row on a January statement belongs to the year before
        date: iso(m > end.m ? end.y - 1 : end.y, m, +day[1]), ref: ref ? ref.t.replace(/^REF NO\W*/i, "") : "",
      });
    }
  }
  const sum = rows.reduce((s, r) => s + r.amount, 0);
  return { source: "paylah", rows, unread, check: open === null || close === null ? "missing" : open + sum === close && !unread ? "ok" : "off", gap: open === null || close === null ? null : close - open - sum };
}
