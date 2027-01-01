// keeps each space's scrambled records and passes changes on. It has no key, so it can't read any of them
import { DurableObject } from "cloudflare:workers";
const YEAR = 365 * 864e5, MAX = 6000, ROOM_FOR = 8000;
// the pass travels in a header, never a cookie, so any page may call this and still needs the invite
const open = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Max-Age": "86400", "Cache-Control": "no-store" };
const json = (x, status = 200) => Response.json(x, { status, headers: open });
const hash = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const NAME = /^[\w-]{24}$/, VALUE = /^[\w-]+$/;

export default {
  async fetch(request, env) {
    try {
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: open });
      const m = new URL(request.url).pathname.match(/^\/api\/s\/([\w-]{16})(\/new|\/live)?$/), ip = request.headers.get("CF-Connecting-IP") ?? "local";
      if (!m) return json({ error: "Not found" }, 404);
      const pass = m[2] === "/live" ? request.headers.get("Sec-WebSocket-Protocol")?.split(",")[1]?.trim() : request.headers.get("Authorization")?.replace(/^Bearer /, "");
      if (!/^[\w-]{43}$/.test(pass ?? "")) return json({ error: "This invite isn't complete" }, 401);
      const limit = m[2] === "/new" ? env.NEW_LIMIT : env.ACT_LIMIT;
      if (!(await limit.limit({ key: ip })).success) return json({ error: "Too many changes at once. Wait a minute" }, 429);
      const space = env.SPACE.getByName(m[1]), h = await hash(pass);
      if (m[2] === "/live") { const r = new Request(request); r.headers.set("X-Pass", h); return await space.fetch(r); }
      if (request.method === "GET" && !m[2]) { const r = await space.read(h); return json(r, r.status ?? 200); }
      if (request.method !== "POST") return json({ error: "Not found" }, 404);
      if (m[2] === "/new") { const r = await space.start(h); return json(r, r.status ?? 201); }
      const s = await request.text(); if (s.length > 600000) return json({ error: "Too much at once" }, 413);
      let d; try { d = JSON.parse(s); } catch { return json({ error: "That didn't work" }, 400); }
      const put = Object.entries(d?.put ?? {}), del = Array.isArray(d?.del) ? d.del : [];
      if (put.length > 200 || del.length > 1000 || put.some(([n, v]) => !NAME.test(n) || typeof v !== "string" || v.length > MAX || !VALUE.test(v)) || del.some((n) => typeof n !== "string" || !NAME.test(n))) return json({ error: "That didn't work" }, 400);
      const r = d.wipe === true ? await space.end(h) : await space.change(h, put, del); return json(r, r.status ?? 200);
    } catch (e) { console.error(e?.name); return json({ error: "Something broke on our side. Try again" }, 500); }
  },
};
const GONE = { error: "This shared space doesn't exist any more", status: 404 }, NO = { error: "This invite doesn't match", status: 403 };

export class Space extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql; this.tables();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }
  tables() { this.sql.exec("CREATE TABLE IF NOT EXISTS r (n TEXT PRIMARY KEY, v TEXT NOT NULL); CREATE TABLE IF NOT EXISTS about (k TEXT PRIMARY KEY, v TEXT NOT NULL)"); }
  wrong(h) { const [a] = this.sql.exec("SELECT v FROM about WHERE k='pass'"); return !a ? GONE : a.v !== h ? NO : null; }
  async start(h) { if (this.wrong(h) === GONE) { this.sql.exec("INSERT INTO about VALUES ('pass', ?)", h); await this.stay(); return { ok: true }; } return this.wrong(h) ?? { ok: true, status: 200 }; }
  stay() { return this.ctx.storage.setAlarm(Date.now() + YEAR); }
  all() { return Object.fromEntries([...this.sql.exec("SELECT n, v FROM r")].map((r) => [r.n, r.v])); }
  async read(h) { const w = this.wrong(h); if (w) return w; await this.stay(); return { all: this.all() }; }
  async change(h, put, del) {
    const w = this.wrong(h); if (w) return w;
    const { c } = this.sql.exec("SELECT COUNT(*) c FROM r").one(); if (c + put.length > ROOM_FOR) return { error: "This space is full", status: 409 };
    this.ctx.storage.transactionSync(() => { for (const [n, v] of put) this.sql.exec("INSERT OR REPLACE INTO r VALUES (?, ?)", n, v); for (const n of del) this.sql.exec("DELETE FROM r WHERE n = ?", n); });
    await this.stay(); this.tell({ put: Object.fromEntries(put), del }); return { ok: true };
  }
  tell(x) { const s = JSON.stringify(x); for (const ws of this.ctx.getWebSockets()) { try { ws.send(s); } catch { /* already gone */ } } }
  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") return json({ error: "Not found" }, 404);
    const w = this.wrong(request.headers.get("X-Pass")); if (w) return json({ error: w.error }, w.status);
    if (this.ctx.getWebSockets().length >= 40) return json({ error: "Too many people here" }, 429);
    const [mine, theirs] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(theirs); await this.stay(); theirs.send(JSON.stringify({ all: this.all() }));
    return new Response(null, { status: 101, webSocket: mine, headers: { "Sec-WebSocket-Protocol": "tallion" } });
  }
  webSocketMessage() { /* changes come as normal requests */ }
  webSocketClose(ws) { try { ws.close(); } catch { /* already closed */ } }
  async end(h) { const w = this.wrong(h); if (w) return w; await this.wipe(); return { ok: true }; }
  async wipe() { this.tell({ gone: true }); for (const ws of this.ctx.getWebSockets()) { try { ws.close(1000, "gone"); } catch { /* already closed */ } } await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); this.tables(); }
  async alarm() { await this.wipe(); }
}
