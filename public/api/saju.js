// Vercel function: /api/saju (see _saju.js)
import { handleSaju } from "./_saju.js";
import { upstashCounter } from "./_pin.js";
import { redis } from "./_redis.js";

export default async function handler(req, res) {
  try {
    const call = redis();
    const out = await handleSaju(
      { method: req.method, body: req.body },
      {
        store: { get: () => call(["GET", "saju:data"]), put: (s) => call(["SET", "saju:data", s]), del: () => call(["DEL", "saju:data"]) },
        presets: {
          list: () => call(["HKEYS", "saju:presets"]),
          get: (n) => call(["HGET", "saju:presets", n]),
          put: (n, s) => call(["HSET", "saju:presets", n, s]),
          del: (n) => call(["HDEL", "saju:presets", n]),
        },
        hostPin: process.env.HOST_PIN,
        counter: upstashCounter(),
      },
    );
    res.setHeader("cache-control", "no-store");
    res.status(out.status).json(out.json);
  } catch (err) {
    res.status(500).json({ error: "fail", message: String(err.message ?? err) });
  }
}
