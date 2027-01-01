// scrambles records so the server only ever holds noise
const enc = new TextEncoder(), dec = new TextDecoder();
export const b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const un64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
export const random = (n) => b64(crypto.getRandomValues(new Uint8Array(n)));
export const newSpace = () => ({ id: random(12), secret: random(32) });
export const invite = (site, s) => `${site}/#join=${s.id}.${s.secret}`;
export function readInvite(text) { const m = /join=([\w-]{16})\.([\w-]{43})(?![\w-])/.exec(text); return m ? { id: m[1], secret: m[2] } : null; }

export async function keys({ id, secret }) {
  const base = await crypto.subtle.importKey("raw", un64(secret), "HKDF", false, ["deriveKey", "deriveBits"]);
  const how = (info) => ({ name: "HKDF", hash: "SHA-256", salt: enc.encode(id), info: enc.encode(info) });
  return {
    id, key: await crypto.subtle.deriveKey(how("records"), base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]),
    names: await crypto.subtle.deriveKey(how("names"), base, { name: "HMAC", hash: "SHA-256", length: 256 }, false, ["sign"]),
    pass: b64(await crypto.subtle.deriveBits(how("pass"), base, 256)),
  };
}
// the record's name on the server says nothing about what it is
export const hide = async (k, name) => b64((await crypto.subtle.sign("HMAC", k.names, enc.encode(name))).slice(0, 18));
// tying each record to its name stops the server from swapping two of them
export async function lock(k, name, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), plain = enc.encode(JSON.stringify(value));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(name) }, k.key, plain)), all = new Uint8Array(12 + sealed.length);
  all.set(iv); all.set(sealed, 12); return b64(all);
}
export async function unlock(k, name, text) { const all = un64(text); return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: all.slice(0, 12), additionalData: enc.encode(name) }, k.key, all.slice(12)))); }
