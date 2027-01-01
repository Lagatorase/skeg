// takes in payments saved at the app's first address, sent by the tab that opened this page
import "./page.js"; import * as store from "./store.js"; import { OLD_SITE } from "./name.js"; import { readInvite } from "./share/lock.js";
const $ = (id) => document.getElementById(id), say = (t) => { $("say").textContent = t; }, invited = readInvite(location.hash) ? location.hash : "", from = window.opener;
if (location.hash) history.replaceState(null, "", "/move");
const open = () => location.replace("/" + (invited || "#overview"));
const help = "Go back to the old tab and save a backup file there, then open it on the Data page here.";
async function take(data) {
  try { await store.restore(JSON.stringify(data)); } catch { return say("That didn't look right, so nothing was changed. " + help); }
  if (store.saveFailed) return say("This browser couldn't save them. " + help);
  from.postMessage("moved", OLD_SITE); open();
}
await store.load(); const here = store.get(); let got = false;
if (!from) say("This page only works from the old address. Your payments there are safe.");
else if (store.saveFailed) say("This browser isn't saving data, maybe because of a private window. Your payments are still at the old address.");
else {
  addEventListener("message", (e) => {
    if (e.origin !== OLD_SITE || e.source !== from || got) return; got = true;
    if (!here.rows.length && !here.space) return take(e.data);
    // never write over newer payments without asking
    say(`SKEG already has ${here.rows.length} payments here. Replace them with the ${e.data?.rows?.length ?? 0} from the old address?`); $("choose").hidden = false;
    $("keep").onclick = open; $("swap").onclick = () => { $("choose").hidden = true; take(e.data); };
  });
  from.postMessage("ready", OLD_SITE); setTimeout(() => { if (!got) say("The old tab didn't answer. " + help); }, 8000);
}
