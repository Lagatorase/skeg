// runs the real readers over private statements. Prints counts only, never names, dates or amounts
import fs from "node:fs"; import path from "node:path"; import { PNG } from "pngjs";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs"; import { createWorker, createScheduler } from "tesseract.js";
import { isPaylah, readPaylah } from "../../src/read/paylah.js"; import { isDigibank, readDigibank } from "../../src/read/digibank.js"; import { enlarge } from "../../src/read/picture.js";
const dir = process.argv[2], t0 = Date.now(), langPath = path.resolve("node_modules/@tesseract.js-data/eng/4.0.0_best_int");
// recognised text stays in the private folder, so a rerun is quick
const cache = path.join(dir, ".recognised.json"), old = fs.existsSync(cache) ? JSON.parse(fs.readFileSync(cache, "utf8")) : {};
const pool = createScheduler(); if (!Object.keys(old).length) await Promise.all([1, 2, 3, 4].map(async () => { const w = await createWorker("eng", 1, { langPath, cacheMethod: "none" }); await w.setParameters({ tessedit_pageseg_mode: "6", preserve_interword_spaces: "1" }); pool.addWorker(w); }));
const see = async (im, times) => { const big = enlarge(im, times), png = new PNG({ width: big.width, height: big.height }); png.data = Buffer.from(big.data.buffer);
  const { data } = await pool.addJob("recognize", PNG.sync.write(png, { deflateLevel: 1 }), {}, { blocks: true, text: false }); const k = im.width * times / 595;
  return (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines)).map((l) => ({ y: l.bbox.y0 / k, text: l.text.trim(), words: l.words.map((w) => ({ t: w.text, x0: w.bbox.x0 / k, x1: w.bbox.x1 / k, c: w.confidence })) })).sort((a, b) => a.y - b.y); };
const got = [];
const files = fs.readdirSync(dir).filter((f) => /\.pdf$/i.test(f));
await Promise.all(files.map(async (f, n) => { try {
  const doc = await getDocument({ data: new Uint8Array(fs.readFileSync(path.join(dir, f))), verbosity: 0 }).promise, pages = await Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1)));
  const text = await Promise.all(pages.map(async (p) => (await p.getTextContent()).items.filter((i) => i.str?.trim()).map((i) => ({ t: i.str.trim(), x: i.transform[4], y: i.transform[5] }))));
  if (isPaylah(text)) { got[n] = readPaylah(text); return; }
  const ims = old[n] ? [] : await Promise.all(pages.map(async (p) => { const o = await p.getOperatorList(), k = o.fnArray.indexOf(OPS.paintImageXObject); return new Promise((r) => p.objs.get(o.argsArray[k][0], r)); }));
  const [a, b] = old[n] ??= await Promise.all([2, 3].map((s) => Promise.all(ims.map((im) => see(im, s)))));
  const A = readDigibank(a), B = readDigibank(b); got[n] = { ...A, known: isDigibank(a[0]), second: B };
} catch (e) { console.log(n, "failed", e?.name); } }));
await pool.terminate(); fs.writeFileSync(cache, JSON.stringify(old));
got.forEach((g, n) => {
  const o = { source: g.source, rows: g.rows.length, unread: g.unread };
  if (g.source === "paylah") o.check = g.check; else {
    const B = g.second.rows, twin = (r) => B.find((q) => q.page === r.page && Math.abs(q.y - r.y) < 5);
    Object.assign(o, { known: g.known, secondRows: B.length, secondUnread: g.second.unread, amountsAgree: g.rows.filter((r) => twin(r)?.amount === r.amount && r.amount !== null).length, datesAgree: g.rows.filter((r) => twin(r)?.date === r.date).length, textAgree: g.rows.filter((r) => twin(r)?.text === r.text).length,
      datesInOrder: g.rows.every((r, i) => !i || r.date <= g.rows[i - 1].date), noKind: g.rows.filter((r) => !r.kind).length, cardNumberLeft: g.rows.filter((r) => /\d{4}-\d{4}-/.test(r.text)).length, emptyText: g.rows.filter((r) => !r.text).length, rowsPerPage: g.rows.reduce((c, r) => (c[r.page] = (c[r.page] || 0) + 1, c), []).join(",") });
  }
  console.log(n, JSON.stringify(o));
});
// every top-up that leaves digibank should arrive in PayLah on about the same day
const pl = got.filter((g) => g.source === "paylah").flatMap((g) => g.rows), lo = pl.map((r) => r.date).sort()[0], hi = pl.map((r) => r.date).sort().at(-1), used = new Set(), seen = new Set();
const ups = got.filter((g) => g.source === "digibank").flatMap((g) => g.rows).filter((r) => /TOP-?UP/i.test(r.raw)), inside = ups.filter((r) => r.date >= lo && r.date <= hi);
let hit = 0; for (const u of inside) { const k = pl.findIndex((r, i) => !used.has(i) && r.amount === -u.amount && Math.abs(new Date(r.date) - new Date(u.date)) <= 3 * 864e5); if (k >= 0) { used.add(k); hit++; } }
console.log("top-ups", ups.length, "within PayLah dates", inside.length, "matched", hit, "PayLah top-up rows", pl.filter((r) => /TOP UP/i.test(r.text)).length);
const keys = got.filter((g) => g.source === "digibank").map((g) => new Set(g.rows.map((r) => r.date + r.amount + r.text))); if (keys.length > 1) console.log("rows in both digibank files", [...keys[0]].filter((k) => keys[1].has(k)).length);
console.log("seconds", Math.round((Date.now() - t0) / 1000));
