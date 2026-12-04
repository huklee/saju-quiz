// Character pictures uploaded from /character, keyed by the character's name
// (e.g. "주디 홉스"), so a picture stays with its character when the saju is
// generated again and comes back whenever that character is dealt.
//   GET                        {ver: {"주디 홉스": t, ...}}  which characters have one
//   GET ?id=<name>             the JPEG
//   POST {pin, id, jpeg}       store one (base64 JPEG, cropped 1200x800 in the browser)
//   POST {pin, id, remove: true}  delete it
import { checkPin, memoryCounter } from "./_pin.js";

const validId = (s) => typeof s === "string" && s.length >= 1 && s.length <= 40 && s === s.trim() && !/[\u0000-\u001f<>]/.test(s);
const MAX_B64 = 900_000; // ~650KB JPEG; the page sends ~150KB
const B64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** store: { get(id), put(id, b64, t), del(id), versions() -> {id: t} } */
export async function handleCharacter({ method, query, body }, store, hostPin, counter = memoryCounter()) {
  if (method === "GET") {
    if (!query.id) return { status: 200, json: { ver: await store.versions() } };
    if (!validId(query.id)) return { status: 400, json: { error: "id" } };
    const b64 = await store.get(query.id);
    if (!b64) return { status: 404, json: { error: "none" } };
    return { status: 200, jpeg: Buffer.from(b64, "base64") };
  }
  if (method !== "POST") return { status: 405, json: { error: "method" } };
  const b = body && typeof body === "object" ? body : {};
  const denied = await checkPin(b.pin, hostPin, counter);
  if (denied) return denied;
  if (!validId(b.id)) return { status: 400, json: { error: "id" } };
  if (b.remove === true) {
    await store.del(b.id);
    return { status: 200, json: { ok: true } };
  }
  const jpeg = String(b.jpeg ?? "");
  if (!jpeg || jpeg.length > MAX_B64 || !B64.test(jpeg) || !jpeg.startsWith("/9j/")) return { status: 400, json: { error: "jpeg" } };
  const t = Date.now();
  await store.put(b.id, jpeg, t);
  return { status: 200, json: { ok: true, t } };
}

export function upstashCharacterStore() {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("Redis is not connected");
  const call = async (cmd) => {
    const r = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(cmd) });
    const j = await r.json();
    if (j.error) throw new Error(j.error);
    return j.result;
  };
  return {
    get: (id) => call(["GET", `char:img:${id}`]),
    put: async (id, b64, t) => {
      await call(["SET", `char:img:${id}`, b64]);
      await call(["HSET", "char:ver", id, String(t)]);
    },
    del: async (id) => {
      await call(["DEL", `char:img:${id}`]);
      await call(["HDEL", "char:ver", id]);
    },
    versions: async () => {
      const flat = (await call(["HGETALL", "char:ver"])) ?? [];
      const out = {};
      for (let i = 0; i < flat.length; i += 2) out[flat[i]] = Number(flat[i + 1]);
      return out;
    },
  };
}

export function memoryCharacterStore() {
  const img = new Map();
  const ver = {};
  return {
    get: async (id) => img.get(id) ?? null,
    put: async (id, b64, t) => void (img.set(id, b64), (ver[id] = t)),
    del: async (id) => void (img.delete(id), delete ver[id]),
    versions: async () => ({ ...ver }),
  };
}
