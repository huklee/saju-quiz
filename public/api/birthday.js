// Vercel function: /api/birthday (see _birthday.js)
import { handleBirthday, upstashBirthdayStore } from "./_birthday.js";
import { upstashCounter } from "./_pin.js";

export default async function handler(req, res) {
  try {
    const out = await handleBirthday(
      { method: req.method, body: req.body, pin: req.headers["x-host-pin"], query: req.query ?? {} },
      upstashBirthdayStore(),
      process.env.HOST_PIN,
      upstashCounter(),
    );
    res.setHeader("cache-control", "no-store");
    res.status(out.status).json(out.json);
  } catch (err) {
    res.status(500).json({ error: String(err.message ?? err) });
  }
}
