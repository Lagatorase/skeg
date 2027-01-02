// opens every screen at five sizes with the example, checks nothing overflows, and saves pictures to notes/look
import { chromium } from "playwright-core"; import fs from "node:fs";
const site = process.argv[2] ?? "http://localhost:8799", b = await chromium.launch({ channel: "msedge" }); fs.mkdirSync("notes/look", { recursive: true }); let bad = 0;
const SIZES = [[320, 640], [390, 844], [430, 932], [820, 1180], [1440, 900]], keep = process.argv[3]?.split(",") ?? ["390", "1440"];
await Promise.all(SIZES.map(async ([w, h]) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block" }), p = await c.newPage(); p.setDefaultTimeout(9000); p.on("pageerror", (e) => { bad++; console.log(w, "error", e.message); }); p.on("console", (m) => { if (m.type() === "error") { bad++; console.log(w, "console", m.text().slice(0, 200)); } });
  const look = async (name) => { await p.waitForTimeout(150); const o = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll("button,select,.button")].filter((e) => e.offsetParent && !e.matches(".link,.plain") && e.getBoundingClientRect().height < 34).length })); if (o.wide > 0 || o.small) { bad++; console.log(w, name, o); } if (keep.includes(String(w))) await p.screenshot({ path: `notes/look/${w}-${name}.png` }); };
  await p.goto(site); await p.getByText("Look at an example").waitFor(); await look("welcome"); await p.getByText("Look at an example").click();
  for (const t of ["Overview", "Payments", "Sort", "Shared", "Categories", "Data"]) { await p.locator("aside nav button", { hasText: t }).click(); await look(t.toLowerCase()); }
  await p.locator("aside nav button", { hasText: "Overview" }).click(); await p.getByRole("button", { name: "Money in", exact: true }).click(); await look("overview-in");
  await p.locator("aside nav button", { hasText: "Sort" }).click(); while (!await p.getByLabel(/paying me back/).count()) await p.getByRole("button", { name: "Skip", exact: true }).click(); await look("sort-in");
  await p.locator("aside nav button", { hasText: "Overview" }).click(); await p.getByRole("button", { name: "Export" }).click(); await look("export"); await c.close();
}));
await b.close(); console.log(bad ? `${bad} problems` : "all sizes fine"); process.exit(bad ? 1 : 0);
