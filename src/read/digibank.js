// reads the digibank transaction history export. Its pages are pictures, so the words come from text recognition
import { cents, MONTHS, iso, realDate } from "./common.js";

const DAY = /(\d{1,2})\s*([A-Z][a-z]{2})\s*((?:20)?\d{2})$/i;
export const isDigibank = (lines) => lines.slice(0, 14).some((l) => /Transaction\s+Hist/i.test(l.text) || /Transactions\s+as\s+of/i.test(l.text));

// "- 12.50", "-12.50" and "12.50" all appear. A lost dot is put back only when the shape leaves no doubt
function money(words) {
  const s = words.map((w) => w.t).join("").replace(/[—–~_]/g, "-").replace(/\s/g, "");
  const m = /^(?:S?GD|SG0|S6D)?(-?)([\d,]+\.\d{2})$/.exec(s), v = m && cents(m[2]);
  if (v !== null && m) return { v: m[1] ? -v : v, sure: !/\d,?\d{4,}\./.test(m[2]) };
  // the dot is the easiest mark to lose. The bank always prints two decimals, so it can go back in, but the person should look
  const lost = /^(?:S?GD|SG0|S6D)?(-?)(\d{3,7})$/.exec(s);
  return lost ? { v: (lost[1] ? -1 : 1) * +lost[2], sure: false } : { v: null, sure: false };
}

export function tidy(text) {
  return text.replace(/^[A-Z]{2,4}(?:-S)?\s+(?=\S)/, "")
    .replace(/\s+(?:S[I|l1]\s+)?[A-Z]{2,3}\s+\d{1,2}\s?[A-Z]{3}\s+\d{4}-\d{4}-.*$/, "") // country, day, card number and reference
    .replace(/\s+\d{4}-\d{4}-\d{4}-\d{4}.*$/, "").replace(/\s+/g, " ").trim();
}

// pages: [[{ text, y, words: [{ t, x0, x1 }] }]] from top to bottom, x in PDF points (595 wide)
export function readDigibank(pages) {
  const rows = []; let date = null, unread = 0;
  pages.forEach((lines, page) => {
    let last = null;
    for (const l of lines) {
      const words = l.words, left = words[0]?.x0 ?? 999, right = words.at(-1)?.x1 ?? 0;
      if (left > 400) { if (right > 555 && /\.\d{2}$/.test(l.text) && l.y > 60) unread++; continue; }
      const d = l.text.length < 24 && left < 40 ? DAY.exec(l.text.trim()) : null, m = d && MONTHS[d[2].toLowerCase()];
      if (m && realDate(iso(2000 + (+d[3] % 100), m, +d[1]))) { date = iso(2000 + (+d[3] % 100), m, +d[1]); last = null; continue; }
      if (right > 555 && date) {
        const at = words.findIndex((w) => w.x0 > 485 && /^S?GD|^SG|^S6D/i.test(w.t)), tail = at < 0 ? words.filter((w) => w.x0 > 500) : words.slice(at), got = money(tail), amount = got.v;
        const text = (at < 0 ? words.filter((w) => w.x0 <= 500) : words.slice(0, at)).map((w) => w.t).join(" ");
        last = { source: "digibank", date, amount, text: tidy(text), raw: text, kind: "", page, y: l.y, sure: got.sure && Math.min(...tail.map((w) => w.c ?? 100)) >= 80 };
        if (amount === null) unread++;
        rows.push(last);
      } else if (last && l.y - last.y < 20) { last.kind = l.text.trim(); last = null; }
    }
  });
  return { source: "digibank", rows, unread };
}

// a second, larger look settles the rows the first one was unsure about
export function combine(a, b) {
  for (const r of a.rows) {
    if (r.sure) continue;
    const q = b.rows.find((q) => q.page === r.page && Math.abs(q.y - r.y) < 5);
    if (q && q.amount !== null && (q.amount === r.amount || q.sure)) { r.sure = q.amount === r.amount || r.amount === null; r.amount = q.amount; }
  }
  return a;
}
