// Host PIN check with a lockout. The PIN is short, so wrong guesses are
// counted across every endpoint: after LIMIT misses in WINDOW seconds every
// PIN check answers 429 until the window runs out.
const LIMIT = 10;
const WINDOW = 15 * 60;
const KEY = "pin:fails";

/** counter: { get() -> n, bump() } */
export async function checkPin(given, hostPin, counter) {
  if ((await counter.get()) >= LIMIT) return { status: 429, json: { error: "locked", minutes: WINDOW / 60 } };
  if (hostPin && String(given ?? "") === hostPin) return null;
  await counter.bump();
  return { status: 403, json: { error: "pin" } };
}

export function upstashCounter() {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  const call = async (cmd) => {
    const r = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(cmd) });
    const j = await r.json();
    if (j.error) throw new Error(j.error);
    return j.result;
  };
  return {
    get: async () => Number((await call(["GET", KEY])) ?? 0),
    bump: async () => {
      const n = await call(["INCR", KEY]);
      if (n === 1) await call(["EXPIRE", KEY, String(WINDOW)]);
    },
  };
}

export function memoryCounter() {
  let n = 0;
  let until = 0;
  return {
    get: async () => (Date.now() > until ? (n = 0) : n),
    bump: async () => {
      if (Date.now() > until) (n = 0), (until = Date.now() + WINDOW * 1000);
      n++;
    },
  };
}
