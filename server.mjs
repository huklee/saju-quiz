// Static server for the year-end quiz slides. Loopback only; the tailnet
// front (tailscale serve) publishes it over HTTPS.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { handle, memoryStore } from "./public/api/_core.js";
import { handleBirthday, memoryBirthdayStore } from "./public/api/_birthday.js";
import { handleCharacter, memoryCharacterStore } from "./public/api/_character.js";
import { memoryCounter } from "./public/api/_pin.js";
import { handleSaju } from "./public/api/_saju.js";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "public");
const port = Number(process.env.PORT ?? 58451);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

// The chat and scores log: in memory here; Upstash Redis on Vercel.
const store = memoryStore();
const hostPin = process.env.HOST_PIN;
const birthdays = memoryBirthdayStore();
const characters = memoryCharacterStore();
const fails = memoryCounter();
let sajuData = null;
const sajuStore = { get: async () => sajuData, put: async (s) => void (sajuData = s), del: async () => void (sajuData = null) };
const presetMap = new Map();
const sajuPresets = { list: async () => [...presetMap.keys()], get: async (n) => presetMap.get(n) ?? null, put: async (n, s) => void presetMap.set(n, s), del: async (n) => void presetMap.delete(n) };

async function api(req, res, url) {
  let body = null;
  if (req.method === "POST") {
    let raw = "";
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > (url.pathname === "/api/character" || url.pathname === "/api/saju" ? 1_000_000 : 4096)) return res.writeHead(413).end();
    }
    try {
      body = JSON.parse(raw || "{}");
    } catch {
      return res.writeHead(400).end();
    }
  }
  const query = Object.fromEntries(url.searchParams);
  const out =
    url.pathname === "/api/saju"
      ? await handleSaju({ method: req.method, body }, { store: sajuStore, presets: sajuPresets, hostPin, counter: fails })
      : url.pathname === "/api/character"
      ? await handleCharacter({ method: req.method, query, body }, characters, hostPin, fails)
      : url.pathname === "/api/birthday"
      ? await handleBirthday({ method: req.method, body, pin: req.headers["x-host-pin"], query }, birthdays, hostPin, fails)
      : await handle({ method: req.method, query, body }, store, hostPin, fails);
  if (out.jpeg) {
    res.writeHead(200, { "content-type": "image/jpeg", "cache-control": "public, max-age=31536000, immutable" });
    return res.end(out.jpeg);
  }
  res.writeHead(out.status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(out.json));
}

createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const path = decodeURIComponent(url.pathname);
  if (path === "/api/log" || path === "/api/birthday" || path === "/api/character" || path === "/api/saju")
    return api(req, res, url).catch((err) => {
      if (!res.headersSent) res.writeHead(500, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "fail", message: String(err.message ?? err) }));
    });
  if (path.startsWith("/api/")) return res.writeHead(404).end("not found");
  const page = path === "/" ? "index.html" : path === "/play" ? "play.html" : path === "/birthday" ? "birthday.html" : path === "/character" ? "character.html" : path === "/birthday-list" ? "birthday-list.html" : path;
  const file = normalize(join(root, page));
  if (!file.startsWith(root)) return res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
    res.end(body);
  } catch {
    res.writeHead(404).end("not found");
  }
}).listen(port, "127.0.0.1", () => console.log(`year-end quiz on http://127.0.0.1:${port}`));
