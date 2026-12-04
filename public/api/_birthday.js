// Birthday list. /birthday encrypts {birth, calendar, time} in the browser
// with the public key in birthday-key.json (RSA-OAEP 3072). The private key is
// stored here only wrapped with the host's passphrase (PBKDF2 + AES-GCM), and
// /birthday-list unwraps it in the browser when the passphrase is typed. The
// server never sees a birth date or the passphrase.
//   POST   {name, box}             store one entry, same name replaces (anyone)
//   GET    x-host-pin              {people: [{name, box, at}], key: wrappedPrivateKey}
//   POST   {pin, setKey: {...}}    store the wrapped private key once
//   DELETE x-host-pin, ?name=      remove one person
import { checkPin, memoryCounter } from "./_pin.js";

const MAX_PEOPLE = 300;
const B64 = /^[A-Za-z0-9+/]+={0,2}$/;
const clean = (s, max) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** store: { put(name, json), all() -> [json], count(), del(name), getKey(), setKey(json) -> bool } */
export async function handleBirthday({ method, body, pin, query = {} }, store, hostPin, counter = memoryCounter()) {
  if (method === "POST") {
    const b = body && typeof body === "object" ? body : {};
    if (b.setKey) {
      const denied = await checkPin(b.pin, hostPin, counter);
      if (denied) return denied;
      const k = b.setKey;
      if (![k.salt, k.iv, k.data].every((x) => typeof x === "string" && B64.test(x)) || !(k.iter >= 100000)) return { status: 400, json: { error: "key" } };
      const ok = await store.setKey(JSON.stringify({ salt: k.salt, iv: k.iv, data: k.data, iter: k.iter }));
      return ok ? { status: 200, json: { ok: true } } : { status: 409, json: { error: "exists" } };
    }
    const name = clean(b.name, 12);
    const box = String(b.box ?? "");
    if (!name) return { status: 400, json: { error: "name" } };
    if (box.length !== 512 || !B64.test(box)) return { status: 400, json: { error: "box" } };
    if ((await store.count()) >= MAX_PEOPLE) return { status: 429, json: { error: "full" } };
    await store.put(name, JSON.stringify({ name, box, at: Date.now() }));
    return { status: 200, json: { ok: true } };
  }
  if (method !== "GET" && method !== "DELETE") return { status: 405, json: { error: "method" } };
  const denied = await checkPin(pin, hostPin, counter);
  if (denied) return denied;
  if (method === "DELETE") {
    if (!query.name) return { status: 400, json: { error: "name" } };
    await store.del(String(query.name));
    return { status: 200, json: { ok: true } };
  }
  const people = (await store.all()).map((s) => JSON.parse(s)).sort((a, b) => a.name.localeCompare(b.name, "ko"));
  const key = await store.getKey();
  return { status: 200, json: { people, key: key ? JSON.parse(key) : null } };
}

export function upstashBirthdayStore() {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("Redis is not connected");
  const call = async (cmd) => {
    const r = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(cmd) });
    const j = await r.json();
    if (j.error) throw new Error(j.error);
    return j.result;
  };
  const KEY = "birthday:people";
  return {
    put: (name, json) => call(["HSET", KEY, name, json]),
    all: () => call(["HVALS", KEY]),
    count: () => call(["HLEN", KEY]),
    del: (name) => call(["HDEL", KEY, name]),
    getKey: () => call(["GET", "birthday:privkey"]),
    setKey: async (json) => (await call(["SET", "birthday:privkey", json, "NX"])) === "OK",
  };
}

export function memoryBirthdayStore() {
  const map = new Map();
  let key = null;
  return {
    put: async (name, json) => void map.set(name, json),
    all: async () => [...map.values()],
    count: async () => map.size,
    del: async (name) => void map.delete(name),
    getKey: async () => key,
    setKey: async (json) => (key ? false : ((key = json), true)),
  };
}
