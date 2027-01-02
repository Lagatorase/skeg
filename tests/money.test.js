import { test } from "node:test"; import assert from "node:assert/strict";
import { ASKS, STARTERS, addAsks, addIncome, shop, sort, teach } from "../src/money/categories.js"; import { giveIds, addRows, isOwnMove, missingPaylah } from "../src/money/match.js"; import { sorted, totals } from "../src/money/totals.js";
import { parts, balances, settle } from "../src/share/balance.js"; import { newSpace, invite, readInvite, keys, lock, unlock, hide } from "../src/share/lock.js";
const book = { cats: STARTERS, learned: {} }, row = (text, amount, x = {}) => ({ source: "digibank", date: "2026-12-05", text, amount, ...x });

test("starter words sort common shops", () => {
  const c = (t) => sort(row(t, -500), book).cat;
  assert.equal(c("GRABFOOD*A-123"), "food"); assert.equal(c("GRAB* A-123 RIDE"), "transport"); assert.equal(c("BUS/MRT 830112"), "transport");
  assert.equal(c("STEAM PURCHASE"), "fun"); assert.equal(c("FAIRPRICE FINEST"), "groceries"); assert.equal(c("PAYNOW TO SOMEONE"), null);
});
test("a correction is remembered for the same shop, but not for money coming in", () => {
  const learned = teach({}, row("MING KEE 0042", -500), "food");
  assert.equal(sort(row("MING KEE 0077", -900), { ...book, learned }).cat, "food"); assert.equal(sort(row("MING KEE 0077", 900), { ...book, learned }).cat, null);
});
test("one-off choice beats the rule, and a deleted category is ignored", () => {
  assert.equal(sort(row("GRABFOOD", -5, { pick: "fun" }), book).cat, "fun"); assert.equal(sort(row("GRABFOOD", -5, { pick: "gone" }), book).cat, "food");
});
test("PayNow names are kept apart from the reference", () => assert.equal(shop("PayNow Transfer 1234567 To: LIM AH KOW OTHR lunch"), "LIM AH KOW"));
test("people with similar names stay separate", () => { assert.notEqual(shop("PAYNOW TO TAN WEI LING"), shop("PAYNOW TO TAN WEI MING")); });
test("a phone number is remembered, and never mixed with another or with references", () => {
  const learned = teach({}, row("SEND MONEY TO 00000000", -500), "food"), c = (t, a = -900) => sort(row(t, a), { ...book, learned }).cat;
  assert.equal(c("SEND MONEY TO 00000000"), "food"); assert.equal(c("SEND MONEY TO +65 0000 0000"), "food"); assert.equal(c("SEND MONEY TO 80000001"), null); assert.equal(c("RECEIVE MONEY FROM 00000000", 900), null);
  assert.equal(shop("PAYNOW TO TAN WEI LING 80000001"), "TAN WEI LING"); assert.equal(shop("KOUFU 80000001"), "KOUFU");
});
test("adding the same file twice changes nothing, and a longer export keeps its ids", () => {
  const day = () => [row("A", -500), row("B", -500), row("C", -700)], first = addRows([], giveIds(day().slice(1)));
  assert.equal(addRows(first.all, giveIds(day().slice(1))).added, 0); assert.equal(addRows(first.all, giveIds(day())).added, 1);
});
test("top-ups are never spending and missing PayLah files are noticed", () => {
  const up = row("TOP-UP TO PAYLAH! : 00000000", -2000, { raw: "UMC TOP-UP TO PAYLAH! : 00000000", id: "a" }), buy = row("KOUFU", -450, { source: "paylah", id: "b" });
  const t = totals(sorted([up, buy], book), STARTERS); assert.equal(t.spent, 450);
  assert.equal(missingPaylah([up, buy]).length, 1);
  assert.equal(missingPaylah([up, { source: "paylah", id: "c", date: "2026-12-04", amount: 2000, text: "TOP UP WALLET FROM MY ACCOUNT" }]).length, 0);
  assert.ok(isOwnMove(row("x", 5, { raw: "UMC SEND BACK FROM PAYLAH!: 123" })));
});
test("a friend paying back lowers the category", () => { const t = totals(sorted([row("KOUFU", -1000), row("FRIEND", 400, { pick: "food" })], book), STARTERS); assert.equal(t.spent, 600); assert.equal(t.by.get("food"), 600); assert.equal(t.got, 0); });
test("split parts always add up", () => {
  for (const a of [1, 100, 1001, 99999, -1001]) for (const s of [{ a: 1, b: 1, c: 1 }, { a: 70, b: 30 }, { a: 33, b: 33, c: 34 }]) assert.equal(Object.values(parts(a, s)).reduce((x, y) => x + y, 0), a);
});
test("balances sum to zero and settling clears them", () => {
  const net = balances(["a", "b", "c"], [{ by: "a", amount: 1000, split: { a: 1, b: 1, c: 1 } }, { by: "b", amount: 301, split: { a: 1, c: 1 } }], [{ from: "c", to: "a", amount: 100 }]);
  assert.equal(Object.values(net).reduce((x, y) => x + y, 0), 0);
  for (const s of settle(net)) { net[s.from] += s.amount; net[s.to] -= s.amount; } assert.ok(Object.values(net).every((v) => v === 0));
});
test("locked records open only with the right key and name", async () => {
  const s = newSpace(), k = await keys(readInvite(invite("https://x.test", s))), other = await keys(newSpace()), v = { shop: "KOUFU", amount: 450 }, l = await lock(k, "n", v);
  assert.deepEqual(await unlock(k, "n", l), v); assert.ok(!l.includes("KOUFU"));
  await assert.rejects(unlock(other, "n", l)); await assert.rejects(unlock(k, "m", l)); assert.notEqual(await hide(k, "a"), await hide(k, "b")); assert.equal(readInvite("join=short.x"), null);
});
test("money in sorts by its own words and memory, apart from money out", () => {
  const c = (t, a = 900, learned = {}) => sort(row(t, a), { ...book, learned }).cat;
  assert.equal(c("GIRO SALARY"), "salary"); assert.equal(c("INTEREST EARNED"), "interest"); assert.equal(c("SHOPEE REFUND"), "refunds"); assert.equal(c("PAYNOW FROM SOMEONE"), null);
  assert.equal(c("INTEREST CHARGE", -900), null); assert.equal(c("SHOPEE", 900), null);
  const learned = teach({}, row("RECEIVE MONEY FROM 00000000", 500), "allowance"); assert.equal(c("RECEIVE MONEY FROM 00000000", 900, learned), "allowance"); assert.equal(c("SEND MONEY TO 00000000", -900, learned), null);
});
test("money in adds up by category, and unsorted money in never lowers spending", () => {
  const t = totals(sorted([row("KOUFU", -1000), row("GIRO SALARY", 5000), row("SOMEONE", 700), row("NOBODY", -300)], book), STARTERS);
  assert.deepEqual([t.spent, t.got, t.unsorted, t.unsortedIn, t.unsortedCount, t.by.get("salary")], [1300, 5700, 300, 700, 2, 5000]);
});
test("older saved data gets the income categories once and keeps the person's own", () => {
  const cat = (id, name, type, words = []) => ({ id, name, type, words, colour: "#9aa5a0" }), old = { v: 1, rows: [], learned: { "in:X": "income" }, cats: [cat("food", "Makan", "spend", ["KOUFU"]), cat("c1", "interest", "in"), cat("income", "Money in", "in", ["SALARY", "INTEREST"]), cat("skip", "Not spending", "skip")] };
  const a = addIncome(old); assert.deepEqual(a.cats.map((c) => c.id), ["food", "salary", "allowance", "gifts", "refunds", "c1", "income", "skip"]); assert.equal(a.cats[0].name, "Makan"); assert.equal(a.cats[6].name, "Other money in"); assert.deepEqual(a.learned, old.learned);
  const less = { ...a, cats: a.cats.filter((c) => c.id !== "salary") }; assert.equal(addIncome(less), less);
  assert.equal(addIncome({ ...old, cats: [cat("income", "Pay", "in", ["BOSS"])] }).cats.at(-1).name, "Pay");
});
test("no sheet has frozen rows or columns, and month formulas use plain day numbers", async () => {
  const { build } = await import("../src/excel/book.js"), { unzipSync, strFromU8 } = await import("fflate"), shared = { people: [{ id: "a", name: "A" }, { id: "b", name: "B" }], items: [], paid: [], net: {}, parts: () => ({}) };
  const files = unzipSync(build(sorted([row("KOUFU", -1000)], book), STARTERS, shared)), sheets = Object.keys(files).filter((k) => k.includes("worksheets/")).map((k) => strFromU8(files[k])); assert.equal(sheets.length, 3);
  assert.ok(sheets.every((x) => !x.includes("<pane"))); assert.match(sheets[0], /&gt;=&quot;&amp;N\(B\$3\)/); assert.match(sheets[0], /N\(EDATE\(B\$3,1\)\)/);
});
test("online shops are asked about every time, unless a longer word fits", () => {
  const b = { ...book, asks: ASKS }, c = (t, a = -900, x = b) => sort(row(t, a), x);
  assert.deepEqual(c("SHOPEE SINGAPORE"), { cat: null, why: "ask", likely: "shopping" }); assert.equal(c("UNIQLO").cat, "shopping"); assert.equal(c("SHOPEE REFUND", 900).cat, "refunds"); assert.equal(c("CAROUSELL").why, "ask");
  assert.equal(c("SHOPEE SINGAPORE", -900, { ...b, learned: teach({}, row("SHOPEE SINGAPORE", -500), "food") }).why, "ask"); assert.equal(c("SHOPEE SINGAPORE", -900, { ...b, asks: [] }).cat, "shopping");
  assert.equal(c("AMAZON PRIME", -900, { ...b, cats: STARTERS.map((x) => (x.id === "bills" ? { ...x, words: [...x.words, "AMAZON PRIME"] } : x)) }).cat, "bills");
});
test("older data keeps choices made by hand, and only automatic online orders come back as questions", () => {
  const rows = [row("SHOPEE SINGAPORE", -500, { id: "1" }), row("SHOPEE SINGAPORE", -600, { id: "2", pick: "fun" }), row("LAZADA SG", -700, { id: "3" }), row("KOUFU", -100, { id: "4" })], cats = STARTERS.filter((c) => c.id !== "presents").map((c) => (c.id === "shopping" ? { ...c, words: ["SHOPEE", "CARPOUSELL"] } : c));
  const a = addAsks({ ways: true, rows, cats, learned: { "out:LAZADA": "food", "out:KOUFU": "fun" } }), got = sorted(a.rows, a).map((t) => t.cat); assert.deepEqual(got, [null, "fun", "food", "fun"]); assert.deepEqual(a.learned, { "out:KOUFU": "fun" }); assert.deepEqual(a.cats.find((c) => c.id === "shopping").words, ["SHOPEE", "CAROUSELL"]);
  assert.equal(a.cats.filter((c) => c.name === "Gifts").length, 1); assert.equal(addAsks(a), a); const own = [...cats, { id: "c9", name: "gifts", type: "spend", colour: "#c9b08f", words: [] }]; assert.deepEqual(addAsks({ rows, cats: own, learned: {} }).cats.map((c) => c.id), own.map((c) => c.id));
});
