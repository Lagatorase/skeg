// hands what was saved at this address to the new one, from tab to tab. Nothing goes through a server
const NEW = "https://skegapp.pages.dev", $ = (id) => document.getElementById(id), hash = location.hash;
const ask = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const say = (text) => { $("say").textContent = text; };
let db = null, state = null, tab = null;
const shelf = (mode) => db.transaction("kv", mode).objectStore("kv");
const read = async () => { state = (await ask(shelf("readonly").get("state"))) ?? null; return state; };
const many = (n) => `${n} ${n === 1 ? "payment" : "payments"}`;
addEventListener("message", async (e) => {
  if (e.origin !== NEW || !tab || e.source !== tab) return;
  if (e.data === "ready") tab.postMessage({ ...(await read()), app: "tallion" }, NEW);
  if (e.data === "moved") { say("Done. Your payments are in SKEG now. Check them there first, then you can remove the copy kept here."); $("choose").hidden = true; $("after").hidden = false; }
});
$("move").onclick = () => { tab = window.open(NEW + "/move" + hash); if (!tab) say("The browser blocked the new tab. Allow it and try again, or save a backup file."); };
$("file").onclick = async () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...(await read()), app: "tallion" })], { type: "application/json" })); a.download = "SKEG backup.json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
$("erase").onclick = async () => { if (!confirm("Remove the payments saved at this old address? The ones in SKEG stay.")) return; await ask(shelf("readwrite").delete("state")); $("after").hidden = true; say("Removed from here. SKEG still has your payments."); };
(async () => {
  navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {});
  $("skip").href = NEW + "/" + hash;
  try { const r = indexedDB.open("tallion", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); db = await ask(r); await read(); }
  catch { say("This browser won't open what was saved here. Try reloading the page."); $("choose").hidden = false; return; }
  if (!state || !(state.rows?.length || state.space || Object.keys(state.learned ?? {}).length)) return location.replace(NEW + "/" + hash);
  say(`There's a new name and a new address, skegapp.pages.dev. ${state.rows.length ? many(state.rows.length) + " saved here can come along" : "Your settings saved here can come along"}, with your categories${state.space ? " and your shared space" : ""}.`); $("choose").hidden = false;
})();
