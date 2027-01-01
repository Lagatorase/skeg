// text recognition, running on the device from files this site serves itself
import { createWorker, createScheduler } from "tesseract.js";
export const lines = (data, k) => (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines))
  .map((l) => ({ y: l.bbox.y0 / k, text: l.text.trim(), words: l.words.map((w) => ({ t: w.text, x0: w.bbox.x0 / k, x1: w.bbox.x1 / k, c: w.confidence })) })).sort((a, b) => a.y - b.y);
export async function recogniser(count) {
  const pool = createScheduler(), base = new URL("/ocr/", location.href).href;
  await Promise.all(Array.from({ length: count }, async () => {
    const w = await createWorker("eng", 1, { workerPath: base + "worker.min.js", corePath: base + "core", langPath: base + "lang", workerBlobURL: false });
    await w.setParameters({ tessedit_pageseg_mode: "6", preserve_interword_spaces: "1" }); pool.addWorker(w);
  }));
  return { read: async (blob) => (await pool.addJob("recognize", blob, {}, { blocks: true, text: false })).data, stop: () => pool.terminate() };
}
