// Password gate for the host deck (/, app.js, host.js). The player page (/play), /birthday and
// /character stay open. Only hashes of the password are kept (deck-secret.js, not in git): one to check what is typed,
// one as the cookie value, so neither reveals the password.
import { CHECK, COOKIE } from "./deck-secret.js";

export const config = { matcher: ["/", "/index", "/index.html", "/app.js", "/host.js"] };

const NAME = "deck";

const sha = async (s) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const pass = () => new Response(null, { headers: { "x-middleware-next": "1" } });
const page = (wrong) =>
  new Response(
    `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>비밀번호</title><meta name="robots" content="noindex">
<style>:root{--bg:#f4f1ec;--card:#fff;--ink:#1d1b18;--muted:#6f6a62;--line:#d9d3c9;--accent:#1d1b18;--err:#b3261e;color-scheme:light}
@media (prefers-color-scheme:dark){:root{--bg:#161513;--card:#201f1c;--ink:#f2efe9;--muted:#a49e94;--line:#3a3733;--accent:#f2efe9;--err:#ff8a80;color-scheme:dark}}
html,body{margin:0;height:100%}body{background:var(--bg);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif;display:grid;place-items:center;padding:16px;box-sizing:border-box}
form{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:24px;display:grid;gap:12px;width:min(340px,100%);box-sizing:border-box}
h1{margin:0;font-size:20px}p{margin:0;color:var(--muted);font-size:14px}p.err{color:var(--err)}
input,button{font:inherit;font-size:16px;min-height:44px;border-radius:10px;box-sizing:border-box}
input{border:1px solid var(--line);background:var(--card);color:var(--ink);padding:0 12px;width:100%}
button{border:0;background:var(--accent);color:var(--bg);cursor:pointer}
:focus-visible{outline:2px solid #4c7dff;outline-offset:2px}</style></head>
<body><form method="post" action="/"><h1>비밀번호</h1><p>진행용 화면이에요. 비밀번호를 넣어 주세요.</p>
<input name="password" type="password" autocomplete="current-password" autofocus required aria-label="비밀번호">
${wrong ? '<p class="err" role="alert">비밀번호가 맞지 않아요.</p>' : ""}<button type="submit">들어가기</button></form></body></html>`,
    { status: wrong ? 401 : 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
  );

export default async function middleware(request) {
  const cookies = request.headers.get("cookie") ?? "";
  if (cookies.split(/;\s*/).includes(`${NAME}=${COOKIE}`)) return pass();
  const url = new URL(request.url);
  if (url.pathname.endsWith(".js")) return new Response("locked", { status: 401, headers: { "cache-control": "no-store" } });
  if (request.method === "POST") {
    const form = await request.formData().catch(() => null);
    const pw = String(form?.get("password") ?? "");
    if ((await sha("ye27-check:" + pw)) === CHECK)
      return new Response(null, {
        status: 303,
        headers: { location: "/", "set-cookie": `${NAME}=${COOKIE}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`, "cache-control": "no-store" },
      });
    await new Promise((r) => setTimeout(r, 800)); // slows guessing
    return page(true);
  }
  return page(false);
}
