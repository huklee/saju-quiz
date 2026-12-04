// Vercel function: /api/character (see _character.js)
import { handleCharacter, upstashCharacterStore } from "./_character.js";
import { upstashCounter } from "./_pin.js";

export default async function handler(req, res) {
  try {
    const out = await handleCharacter({ method: req.method, query: req.query ?? {}, body: req.body }, upstashCharacterStore(), process.env.HOST_PIN, upstashCounter());
    if (out.jpeg) {
      // the URL carries ?v=<upload time>, so a cached copy is never stale
      res.setHeader("content-type", "image/jpeg");
      res.setHeader("cache-control", "public, max-age=31536000, immutable");
      return res.status(200).send(out.jpeg);
    }
    res.setHeader("cache-control", "no-store");
    res.status(out.status).json(out.json);
  } catch (err) {
    res.status(500).json({ error: String(err.message ?? err) });
  }
}
