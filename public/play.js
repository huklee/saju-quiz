// The phone screen: join with a name, answer 1-4, chat.
const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const store = {
  get: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
};

let me = store.get("quiz-me");
let picked = {}; // q -> choice sent from this phone, shown before the log echoes it
let chatCount = -1;
const game = QuizGame.start(draw);

function draw(state, err) {
  $("#netNote").hidden = !err;
  $("#closedNote").hidden = !state.closed;
  $("#chatForm").hidden = !!state.closed;
  if (err) return;
  const known = me && state.players.has(me);
  if (me && !known && state.players.size === 0 && $("#join").hidden) $("#joinNote").textContent = "진행자가 게임을 새로 시작했어요. 이름을 다시 넣어 주세요.";
  $("#join").hidden = !!known;
  $("#game").hidden = !known;
  if (!known) return;
  const list = QuizGame.standings(state);
  const p = state.players.get(me);
  $("#meName").textContent = p.name;
  $("#meRank").textContent = p.score ? `${p.rank}위 / ${list.length}명` : `${list.length}명 참여 중`;
  $("#meScore").textContent = p.score.toLocaleString("ko-KR");
  drawQuestion(state, p);
  if (state.chat.length !== chatCount) drawChat(state);
}

// small five-element pentagon (목 화 토 금 수, 0 to 4 of the eight characters), like the deck's
function miniRadar(v) {
  const K = ["목", "화", "토", "금", "수"], R = 30;
  const pt = (i, r) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; return [Math.cos(a) * r, Math.sin(a) * r]; };
  const poly = (f) => K.map((_, i) => pt(i, f(i)).map((n) => n.toFixed(1)).join(",")).join(" ");
  const rings = [2, 4].map((n) => `<polygon class="ring" points="${poly(() => (R * n) / 4)}"/>`).join("");
  const shape = `<polygon class="shape" points="${poly((i) => (R * Math.max(Math.min(v[i], 4), 0.3)) / 4)}"/>`;
  const text = K.map((k, i) => { const [x, y] = pt(i, R + 11); return `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle">${k}${v[i]}</text>`; }).join("");
  return `<svg class="q-radar" viewBox="-48 -46 96 90" role="img" aria-label="오행 분포: ${K.map((k, i) => `${k} ${v[i]}`).join(", ")}">${rings}${shape}${text}</svg>`;
}

function drawQuestion(state, p) {
  const cur = QuizGame.current(state);
  const box = $("#question");
  if (!cur) {
    box.innerHTML = `<p class="wait">다음 문제를 기다리는 중이에요. 화면을 봐 주세요.</p>`;
    return;
  }
  const mine = picked[cur.q] ?? cur.answers.get(me)?.c;
  const c = cur.card;
  // the question in short: the character, its picture, keywords and the clue
  const card = c?.character
    ? `<div class="q-card">${c.image ? `<img src="${esc(c.image)}" alt="" />` : `<span class="q-pic">${esc([...c.character][0])}</span>`}
        <div><b>${esc(c.character)}</b>${c.title ? `<p class="q-title">${esc(c.title)}</p>` : ""}${c.keywords?.length ? `<p class="q-kw">${c.keywords.map((k) => `<span>${esc(k)}</span>`).join("")}</p>` : ""}</div>
        ${c.elements ? miniRadar(c.elements) : ""}
        ${c.reason ? `<p class="q-reason">${esc(c.reason)}</p>` : ""}
        ${c.clue ? `<p class="q-clue"><b>hint:</b> ${esc(c.clue)}</p>` : ""}</div>`
    : "";
  const head = `<div class="q-label">${esc(cur.label)}${cur.practice ? " <span>점수 없음</span>" : ""}</div>${card}`;
  if (cur.revealed) {
    const last = p.last && p.last.q === cur.q ? p.last : null;
    const right = cur.choices[cur.answer - 1];
    let verdict = "이번 문제는 답하지 않았어요.";
    if (last?.correct) verdict = cur.practice ? "정답!" : `정답! +${last.pts.toLocaleString("ko-KR")}점${last.bonus ? ` (연속 ${last.streak}회 보너스 +${last.bonus})` : ""}`;
    else if (last?.answered) verdict = "아쉽게도 오답이에요.";
    // what the server counted, not what this phone last tapped
    const counted = cur.answers.get(me)?.c;
    // the four choices again: the right one and the one this player picked (as counted by the server)
    const marks = cur.choices
      .map((c, i) => {
        const n = i + 1, ok = n === cur.answer, me1 = n === counted;
        const tags = [me1 ? "내 선택" : "", ok ? "정답" : ""].filter(Boolean).map((t) => `<em class="tag">${t}</em>`).join("");
        return `<div class="choice${ok ? " right" : ""}${me1 ? " on" : ""}${me1 && !ok ? " miss" : ""}"><span class="n">${n}</span><span>${esc(c)}</span>${tags ? `<span class="tags">${tags}</span>` : ""}</div>`;
      })
      .join("");
    box.innerHTML = `${head}<p class="answer">정답 ${cur.answer}번, ${esc(right)}</p>
      <p class="mine-pick">${counted ? `내가 고른 답: ${counted}번, ${esc(cur.choices[counted - 1])}` : "이번 문제는 고른 답이 없어요."}</p>
      <div class="choices done">${marks}</div>
      <p class="verdict ${last?.correct ? "ok" : ""}">${esc(verdict)}</p>`;
    return;
  }
  const buttons = cur.choices
    .map((c, i) => {
      const n = i + 1;
      const on = mine === n;
      return `<button type="button" class="choice${on ? " on" : ""}" data-c="${n}" aria-pressed="${on}">
        <span class="n">${n}</span><span>${esc(c)}</span></button>`;
    })
    .join("");
  box.innerHTML = `${head}<p class="count" id="count" aria-live="off"></p><div class="choices">${buttons}</div>
    <p class="hint">${mine ? `${mine}번을 골랐어요. 시간이 끝나기 전까지 바꿀 수 있어요.` : "빨리 맞힐수록 점수가 높아요. 시간이 끝나기 전까지 답을 바꿀 수 있어요."}</p>`;
  paintCount();
}

function mine0() {
  const cur = QuizGame.current(game.state);
  return cur && (picked[cur.q] ?? cur.answers.get(me)?.c);
}

// the 30 s countdown; at 0 the choices grey out and lock
function paintCount() {
  const el = $("#count");
  const ms = QuizGame.timeLeft(game.state);
  if (!el || ms == null) return;
  el.textContent = ms ? `${Math.ceil(ms / 1000)}` : "시간 종료";
  el.classList.toggle("low", ms > 0 && ms <= 5000);
  const box = $("#question .choices");
  if (ms || box.classList.contains("timeup")) return;
  box.classList.add("timeup");
  box.querySelectorAll("button").forEach((b) => (b.disabled = true));
  const hint = $("#question .hint");
  hint.textContent = mine0() ? `${mine0()}번으로 확정됐어요. 정답 공개를 기다리는 중.` : "시간이 끝났어요. 정답 공개를 기다리는 중.";
}
setInterval(paintCount, 250);

function drawChat(state) {
  chatCount = state.chat.length;
  const list = $("#chatList");
  const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
  list.innerHTML = state.chat
    .slice(-80)
    .map((m) => `<li class="who-${m.color}${m.id === me ? " mine" : ""}"><b>${esc(m.name)}</b><span>${esc(m.text)}</span></li>`)
    .join("");
  if (atBottom || chatCount <= 1) list.scrollTop = list.scrollHeight;
}

$("#question").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-c]");
  if (!b || b.disabled || b.classList.contains("on")) return;
  const cur = QuizGame.current(game.state);
  if (!cur || cur.revealed || QuizGame.timeLeft(game.state) === 0) return;
  const c = Number(b.dataset.c);
  picked[cur.q] = c;
  drawQuestion(game.state, game.state.players.get(me));
  // one answer request at a time, so a quick 1 then 4 can't reach the server as 4 then 1
  sending = sending.then(async () => {
    if (picked[cur.q] !== c) return; // a newer tap is queued behind this one
    try {
      await game.send({ type: "answer", id: me, q: cur.q, c });
    } catch {
      if (picked[cur.q] === c) delete picked[cur.q];
      drawQuestion(game.state, game.state.players.get(me));
    }
  });
});
let sending = Promise.resolve();

$("#joinForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = $("#name").value.trim();
  if (!name) return;
  $("#joinNote").textContent = "들어가는 중…";
  try {
    const j = await game.send({ type: "join", name });
    me = j.id;
    store.set("quiz-me", me);
    $("#joinNote").textContent = "";
  } catch {
    $("#joinNote").textContent = "들어가지 못했어요. 잠시 뒤 다시 눌러 주세요.";
  }
});

// an emoji goes in at the cursor, so it can sit inside a sentence
$("#emojiBar").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const input = $("#chatText");
  input.setRangeText(b.textContent, input.selectionStart ?? input.value.length, input.selectionEnd ?? input.value.length, "end");
  input.value = input.value.slice(0, Number(input.maxLength) || 140);
  input.focus();
});

$("#chatForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = $("#chatText");
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  try {
    await game.send({ type: "chat", id: me, text });
    const list = $("#chatList");
    list.scrollTop = list.scrollHeight;
  } catch {
    input.value = text;
  }
});

// before the first poll answers, show the join form if this phone has no id
if (!me) $("#join").hidden = false;

// A phone that loaded this page before a new deploy keeps the old code forever, so check
// play.js now and then and reload between questions (the player id is kept in localStorage).
(async () => {
  const tag = async () => (await fetch("play.js", { method: "HEAD", cache: "no-store" })).headers.get("etag");
  let first;
  try { first = await tag(); } catch {}
  setInterval(async () => {
    try {
      const cur = game && QuizGame.current(game.state);
      if (cur && !cur.revealed) return;
      if ($("#chatText").value || $("#name").value) return;
      const now = await tag();
      if (first && now && now !== first) location.reload();
    } catch {}
  }, 30000);
})();
