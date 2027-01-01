// takes a PDF the person picked and gives back rows. Nothing here talks to the internet except to load our own files
import * as pdfjs from "pdfjs-dist"; import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { isPaylah, readPaylah } from "./paylah.js"; import { isDigibank, readDigibank, combine } from "./digibank.js"; import { enlarge } from "./picture.js"; import { lines, recogniser } from "./words.js";
pdfjs.GlobalWorkerOptions.workerSrc = worker;
export class Unreadable extends Error {}

export async function readFile(file, { password, progress = () => {} } = {}) {
  let doc;
  const job = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, enableXfa: false, verbosity: 0 });
  job.onPassword = (use, why) => password ? password(use, why === pdfjs.PasswordResponses.INCORRECT_PASSWORD) : job.destroy();
  try { doc = await job.promise; } catch (e) { throw new Unreadable(e?.name === "PasswordException" ? "This PDF needs its password" : "This isn't a PDF the app can open"); }
  try {
    if (doc.numPages > 80) throw new Unreadable("This PDF has more than 80 pages. Export a shorter period");
    const pages = await Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1)));
    const text = await Promise.all(pages.map(async (p) => (await p.getTextContent()).items.filter((i) => i.str?.trim()).map((i) => ({ t: i.str.trim(), x: i.transform[4], y: i.transform[5] }))));
    if (isPaylah(text)) return readPaylah(text);
    // pages full of text that isn't PayLah are some other document
    if (text[0].length > 40) throw new Unreadable("This looks like another kind of statement. Use a PayLah statement, or Transaction History from digibank");
    const pool = await recogniser(Math.min(4, pages.length, Math.max(1, (navigator.hardwareConcurrency || 2) - 1), /Android|iPhone|iPad/.test(navigator.userAgent) ? 2 : 4));
    try {
      let done = 0;
      const look = async (i, times) => {
        const v = pages[i].getViewport({ scale: 2 }), c = Object.assign(document.createElement("canvas"), { width: v.width, height: v.height }), g = c.getContext("2d", { willReadFrequently: true });
        await pages[i].render({ canvas: c, canvasContext: g, viewport: v }).promise;
        const big = enlarge(g.getImageData(0, 0, c.width, c.height), times);
        c.width = big.width; c.height = big.height; g.putImageData(new ImageData(big.data, big.width, big.height), 0, 0);
        const blob = await new Promise((r) => c.toBlob(r)); c.width = c.height = 0;
        return lines(await pool.read(blob), big.width / 595);
      };
      const first = []; first[0] = await look(0, 2); progress(++done / pages.length);
      if (!isDigibank(first[0])) throw new Unreadable("This doesn't look like a digibank Transaction History or a PayLah statement");
      await Promise.all(pages.slice(1).map(async (_, i) => { first[i + 1] = await look(i + 1, 2); progress(++done / pages.length); }));
      const a = readDigibank(first), again = [...new Set(a.rows.filter((r) => !r.sure).map((r) => r.page))], second = pages.map(() => []);
      // the date heading may be on an earlier page, so the second look starts from a full copy
      if (again.length) { first.forEach((l, i) => { second[i] = l; }); await Promise.all(again.map(async (i) => { second[i] = await look(i, 3); })); combine(a, readDigibank(second)); }
      if (!a.rows.length) throw new Unreadable("No payments were found in this file");
      return a;
    } finally { await pool.stop(); }
  } finally { await job.destroy(); }
}
