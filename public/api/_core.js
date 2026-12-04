// The game is one append-only log of events. Writers RPUSH one event; every
// screen polls for the events after the last one it has and folds them
// itself (see game.js). One Redis command per request either way.
import { randomUUID } from "node:crypto";
import { checkPin, memoryCounter } from "./_pin.js";

const KEY = "quiz:log";
const MAX_TEXT = 140;
const MAX_NAME = 12;
const HOST_TYPES = new Set(["open", "reveal", "reset", "close", "check"]);

const clean = (s, max) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** store: { push(json) -> new length, range(from) -> [json] } */
export async function handle({ method, query, body }, store, hostPin, counter = memoryCounter()) {
  if (method === "GET") {
    const since = Math.max(0, parseInt(query.since ?? "0", 10) || 0);
    const events = (await store.range(since)).map((s) => JSON.parse(s));
    return { status: 200, json: { events, next: since + events.length } };
  }
  if (method !== "POST") return { status: 405, json: { error: "method" } };

  const b = body && typeof body === "object" ? body : {};
  const t = Date.now();
  if (HOST_TYPES.has(b.type)) {
    const denied = await checkPin(b.pin, hostPin, counter);
    if (denied) return denied;
    if (b.type === "check") return { status: 200, json: { ok: true } };
  }

  let event;
  switch (b.type) {
    case "join": {
      const name = clean(b.name, MAX_NAME);
      if (!name) return { status: 400, json: { error: "name" } };
      event = { type: "join", id: randomUUID().slice(0, 8), name };
      break;
    }
    case "answer": {
      const c = Number(b.c);
      if (!b.id || !b.q || ![1, 2, 3, 4].includes(c)) return { status: 400, json: { error: "answer" } };
      event = { type: "answer", id: clean(b.id, 16), q: clean(b.q, 16), c };
      break;
    }
    case "chat": {
      const text = clean(b.text, MAX_TEXT);
      if (!b.id || !text) return { status: 400, json: { error: "chat" } };
      event = { type: "chat", id: clean(b.id, 16), text };
      break;
    }
    case "open":
      event = {
        type: "open",
        q: clean(b.q, 16),
        label: clean(b.label, 24),
        practice: !!b.practice,
        choices: (Array.isArray(b.choices) ? b.choices : []).slice(0, 4).map((c) => clean(c, 24)),
      };
      if (b.card && typeof b.card === "object") {
        const img = clean(b.card.image, 200);
        event.card = {
          character: clean(b.card.character, 24),
          // only this site's own picture paths, never an outside URL
          image: /^(img\/[\w.-]+|api\/character\?[\w=&%.-]+)$/.test(img) ? img : "",
          keywords: (Array.isArray(b.card.keywords) ? b.card.keywords : []).slice(0, 5).map((k) => clean(k, 16)).filter(Boolean),
          clue: clean(b.card.clue, 160),
          title: clean(b.card.title, 60),
          reason: clean(b.card.reason, 200),
          // 목 화 토 금 수 counts, 0 to 8 each
          elements: Array.isArray(b.card.elements) && b.card.elements.length === 5 ? b.card.elements.map((n) => Math.max(0, Math.min(8, Math.trunc(Number(n)) || 0))) : null,
        };
      }
      break;
    case "reveal":
      event = { type: "reveal", q: clean(b.q, 16), answer: Number(b.answer) };
      break;
    case "reset":
      event = b.all ? { type: "reset", all: true } : { type: "reset" };
      break;
    case "close":
      event = { type: "close" };
      break;
    default:
      return { status: 400, json: { error: "type" } };
  }
  event.t = t;
  const length = await store.push(JSON.stringify(event));
  return { status: 200, json: { ok: true, id: event.type === "join" ? event.id : undefined, length } };
}

/** Upstash Redis over its REST API (env vars come from the Vercel integration). */
export function upstashStore() {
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
    push: (json) => call(["RPUSH", KEY, json]),
    range: (from) => call(["LRANGE", KEY, String(from), "-1"]),
  };
}

/** The local server's stand-in: the same log in memory. */
export function memoryStore() {
  const log = [];
  return {
    push: async (json) => log.push(json),
    range: async (from) => log.slice(from),
  };
}
