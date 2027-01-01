// copies the recognition files out of their packages, so the site never loads them from someone else
import fs from "node:fs";
fs.mkdirSync("public/ocr/core", { recursive: true }); fs.mkdirSync("public/ocr/lang", { recursive: true });
fs.copyFileSync("node_modules/tesseract.js/dist/worker.min.js", "public/ocr/worker.min.js");
for (const f of fs.readdirSync("node_modules/tesseract.js-core")) if (/-lstm\.wasm\.js$/.test(f)) fs.copyFileSync(`node_modules/tesseract.js-core/${f}`, `public/ocr/core/${f}`);
fs.copyFileSync("node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", "public/ocr/lang/eng.traineddata.gz");
