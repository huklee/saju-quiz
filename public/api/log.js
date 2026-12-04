// Vercel function: GET /api/log?since=N, POST /api/log {type, ...}
import { handle, upstashStore } from "./_core.js";
import { upstashCounter } from "./_pin.js";

export default async function handler(req, res) {
  try {
    const out = await handle({ method: req.method, query: req.query ?? {}, body: req.body }, upstashStore(), process.env.HOST_PIN, upstashCounter());
    res.setHeader("cache-control", "no-store");
    res.status(out.status).json(out.json);
  } catch (err) {
    res.status(500).json({ error: String(err.message ?? err) });
  }
}
