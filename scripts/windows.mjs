// packs the built site into the Windows app. Needs the .NET 10 SDK
import { zipSync } from "fflate"; import fs from "node:fs"; import path from "node:path"; import { spawnSync } from "node:child_process";
const files = {}; for (const f of fs.readdirSync("dist", { recursive: true })) { const at = path.join("dist", f); if (fs.statSync(at).isFile() && !/_headers|sw\.js$|^move\.html$/.test(f)) files[f.replace(/\\/g, "/")] = fs.readFileSync(at); }
// the website sends these limits as a header, the window needs them in the page
const rules = `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; font-src 'self' data: blob:; connect-src 'self' https://skegapp.pages.dev wss://skegapp.pages.dev; manifest-src 'self'; base-uri 'none'; form-action 'none'`;
for (const f of ["index.html", "privacy.html"]) files[f] = Buffer.from(files[f].toString().replace('<meta charset="utf-8">', `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${rules}">`));
fs.writeFileSync("windows/Skeg/site.zip", zipSync(files, { level: 6, mtime: new Date("2026-01-01") }));
process.exit(spawnSync("dotnet", ["publish", "windows/Skeg", "-c", "Release", "-o", "windows/out", "-v", "q", "--nologo"], { stdio: "inherit" }).status);
