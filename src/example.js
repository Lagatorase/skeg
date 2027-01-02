// a made-up person, so anyone can look around before adding their own files
import { giveIds } from "./money/match.js";
const often = [["BUS/MRT 830112", 109, 199, 20, "d"], ["KOUFU PTE LTD", 380, 720, 7, "p"], ["KOPITIAM", 180, 650, 6, "p"], ["AH HUAT CHICKEN RICE", 450, 600, 4, "p"], ["FAIRPRICE FINEST", 1240, 4680, 4, "d"], ["GRAB* A-7XK2", 820, 1990, 3, "d"], ["SHOPEE SINGAPORE", 690, 4590, 2, "d"], ["LIHO TEA", 390, 620, 3, "p"], ["GUARDIAN HEALTH", 590, 2380, 1, "d"], ["GOLDEN VILLAGE", 1100, 1550, 1, "d"], ["MEI XIANG BAKERY", 210, 560, 2, "p"]];
const fixed = [["SPOTIFY P3A1", 1098, 3, "d"], ["SINGTEL MOBILE", 2500, 12, "d"], ["NETFLIX.COM", 1598, 18, "d"]];
export function example() {
  let n = 7; const any = () => (n = n * 16807 % 2147483647) / 2147483647, rows = [], add = (src, m, d, text, amount, raw, pick) => rows.push({ pick, source: src === "p" ? "paylah" : "digibank", date: `2026-${m}-${String(d).padStart(2, "0")}`, amount, text, raw, ref: src === "p" ? "EX" + rows.length : "", sure: true });
  for (const m of ["10", "11", "12"]) {
    for (const [t, lo, hi, times, src] of often) for (let i = 0; i < times; i++) add(src, m, 1 + Math.floor(any() * 29), t, -Math.round(lo + any() * (hi - lo)), undefined, !t.startsWith("SHOPEE") || (m === "12" && !i) ? undefined : i ? "presents" : "shopping");
    for (const [t, a, d, src] of fixed) add(src, m, d, t, -a);
    add("d", m, 24, "GIRO SALARY", 168000); add("d", m, 1, "INCOMING PAYNOW REF 1234567 FROM: LIM SIEW ENG", 20000); add("d", m, 28, "INTEREST EARNED", 112); if (m === "12") add("d", m, 17, "SHOPEE REFUND", 1290); add("p", m, 15, "PAYNOW TO TAN WEI", -2400); add("p", m, 8, "HENG HENG STALL 04", -350); add("p", m, 19, "HENG HENG STALL 04", -420); add("p", m, 22, "SEND MONEY TO 00000000", -1200); add("p", m, 16, "RECEIVE PAYNOW FROM RACHEL", 1250);
    for (const d of [2, 11, 20]) { add("d", m, d, "TOP-UP TO PAYLAH! : 00000000", -5000); add("p", m, d, "TOP UP WALLET FROM MY ACCOUNT", 5000); }
  }
  const split = (s) => giveIds(rows.filter((r) => r.source === s).sort((a, b) => b.date.localeCompare(a.date)));
  const all = [...split("digibank"), ...split("paylah")].sort((a, b) => b.date.localeCompare(a.date));
  const people = [{ id: "a", name: "Jia Hui" }, { id: "b", name: "Marcus" }], item = (by, date, text, amount, cat, colour) => ({ n: date + text, t: "x", by, date, text, amount, cat, colour, split: null });
  return {
    state: { rows: all, learned: { "out:AH HUAT CHICKEN": "food", "in:LIM SIEW ENG": "allowance" }, space: { id: "example", me: people[0], cats: ["groceries"] } },
    view: { people, paid: [], split: null, items: [...all.filter((t) => t.text === "FAIRPRICE FINEST").map((t) => item("a", t.date, t.text, -t.amount, "Groceries", "#8fcf7f")), item("b", "2026-12-21", "SP DIGITAL", 9432, "Bills", "#f07f7f"), item("b", "2026-12-13", "IKEA TAMPINES", 7480, "Home", "#6fb7f2"), item("b", "2026-11-22", "SP DIGITAL", 8815, "Bills", "#f07f7f"), item("b", "2026-11-09", "PASAR BELLA", 5260, "Groceries", "#8fcf7f")].sort((a, b) => b.date.localeCompare(a.date)) },
  };
}
