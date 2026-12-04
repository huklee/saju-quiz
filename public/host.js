"use strict";
// The presenter's side panel: join QR, live scores, chat. Press H to show it.
// With the host PIN entered, moving through the slides drives the game:
// a question slide opens the question on the phones, its answer slide scores it.
const Host = (() => {
  const SIDE_W = 380;
  const keyPin = "quiz-host-pin";
  const keyOn = "quiz-host-on";
  const ls = {
    get: (k) => {
      try {
        return localStorage.getItem(k);
      } catch {
        return null;
      }
    },
    set: (k, v) => {
      try {
        if (v == null) localStorage.removeItem(k);
        else localStorage.setItem(k, v);
      } catch {}
    },
  };
  const h = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  let pin = ls.get(keyPin);
  let on = ls.get(keyOn) === "1";
  let game = null;
  let sent = new Set();
  let lastSlide = null;
  let quietOn = null; // the slide shown at a reset: it opens nothing until the host moves on
  let listeners = [];
  let chatCount = -1;
  let boardSig = "";

  const side = () => document.getElementById("side");
  const active = () => on && !document.body.classList.contains("m");

  function width() {
    return active() ? SIDE_W : 0;
  }

  function show(next) {
    on = next;
    ls.set(keyOn, on ? "1" : null);
    document.body.classList.toggle("host", on);
    side().hidden = !on;
    if (on) {
      drawJoin();
      drawPinForm();
      ensureGame();
    }
    dispatchEvent(new Event("resize"));
  }

  function ensureGame() {
    if (game) return;
    game = QuizGame.start((state, err) => {
      document.getElementById("sideNet").hidden = !err;
      drawClosed(state);
      if (err) return;
      state.ready = true;
      drawPanel(state);
      listeners.forEach((f) => f(state));
      if (lastSlide) onSlide(lastSlide);
    });
  }

  function drawJoin() {
    const url = `${location.origin}/play`;
    document.getElementById("joinUrl").textContent = url.replace(/^https?:\/\//, "");
    const box = document.getElementById("qr");
    if (box.dataset.url === url) return;
    box.dataset.url = url;
    box.textContent = "";
    if (window.QRCode) {
      const css = getComputedStyle(document.documentElement);
      new QRCode(box, { text: url, width: 112, height: 112, colorDark: css.getPropertyValue("--color-ink").trim() || "#000", colorLight: css.getPropertyValue("--color-paper").trim() || "#fff" });
    }
  }

  function drawClosed(state) {
    const closed = !!state?.closed;
    document.getElementById("sideClosed").hidden = !closed;
    document.getElementById("closeBtn").hidden = !pin || closed;
  }

  function drawPinForm() {
    document.getElementById("closeBtn").hidden = !pin || !!game?.state.closed;
    document.getElementById("pinForm").hidden = !!pin;
    document.getElementById("resetBtn").hidden = !pin;
  }

  function drawPanel(state) {
    const list = QuizGame.standings(state);
    const cur = QuizGame.current(state);
    const q = document.getElementById("sideQ");
    if (!cur) q.textContent = `${list.length}명 참여 중`;
    else if (cur.revealed) q.textContent = `${cur.label} 정답 공개, ${cur.answered}/${list.length}명 응답`;
    else q.textContent = `${cur.label} 응답 ${cur.answered}/${list.length}명`;
    drawTally(state, cur);
    const board = document.getElementById("board");
    // chat-only polls leave the board alone, so a running slide or count-up is not cut short
    const sig = list.slice(0, 10).map((p) => `${p.id}:${p.score}:${p.rank}:${p.streak}:${p.last?.q}`).join() + `|${state.lastQ}`;
    if (sig === boardSig && board.children.length) return drawChat(state);
    boardSig = sig;
    // remember where each row was and its score, so the new board can slide and count from there (FLIP, 1 s)
    const before = new Map([...board.children].map((li) => [li.dataset.id, { top: li.getBoundingClientRect().top, score: Number(li.dataset.score) }]));
    board.innerHTML = list.length
      ? list
          .slice(0, 10)
          .map((p) => {
            const gain = p.last && p.last.q === state.lastQ && p.last.pts ? `<i>+${p.last.pts.toLocaleString("ko-KR")}</i>` : "";
            const streak = p.streak >= 2 ? `<em>${p.streak}연속</em>` : "";
            return `<li class="who-${p.color}${p.rank <= 3 && p.score > 0 ? ` top top${p.rank}` : ""}" data-id="${h(p.id)}" data-score="${p.score}"><span class="r">${p.rank}</span><b>${h(p.name)}</b>${streak}${gain}<span class="s">${p.score.toLocaleString("ko-KR")}</span></li>`;
          })
          .join("")
      : `<li class="empty">아직 아무도 들어오지 않았어요</li>`;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return drawChat(state);
    for (const li of board.children) {
      if (!li.dataset.id) continue;
      const was = before.get(li.dataset.id);
      if (!was) {
        if (before.size) li.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 1000, easing: "ease-out" });
        continue;
      }
      const dy = was.top - li.getBoundingClientRect().top;
      if (dy) li.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 1000, easing: "cubic-bezier(.2,.7,.2,1)" });
      const now = Number(li.dataset.score);
      if (now !== was.score) {
        li.classList.add("bump");
        const el = li.querySelector(".s"), t0 = performance.now();
        const step = (t) => {
          const k = Math.min(1, Math.max(0, (t - t0) / 1000)); // a frame can be stamped just before t0
          el.textContent = Math.round(was.score + (now - was.score) * (1 - (1 - k) ** 3)).toLocaleString("ko-KR");
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
    }
    drawChat(state);
  }

  // while a question is open: who has answered so far (not what, so nothing leaks);
  // after the reveal: how many picked each choice and who; replaced once the next question opens
  function drawTally(state, cur) {
    const box = document.getElementById("sideTally");
    box.hidden = !cur;
    if (!cur) return;
    if (!cur.revealed) {
      const done = [...cur.answers.keys()].map((id) => state.players.get(id)?.name ?? "?");
      if (box.dataset.q !== cur.q || !box.querySelector(".tally-who")) {
        box.dataset.q = cur.q;
        box.innerHTML = `<p class="tally-head"></p><p class="tally-who"></p>`;
      }
      box.querySelector(".tally-head").textContent = `응답한 사람 ${done.length}명`;
      const who = box.querySelector(".tally-who");
      // append only the newcomers, so just they pop in
      who.insertAdjacentHTML("beforeend", done.slice(who.children.length).map((n) => `<span>${h(n)}</span>`).join(""));
      return;
    }
    box.dataset.q = "";
    const by = cur.choices.map(() => []);
    for (const [id, a] of cur.answers) by[a.c - 1]?.push(state.players.get(id)?.name ?? "?");
    const total = cur.answers.size || 1;
    box.innerHTML = cur.choices
      .map((c, i) => `<div class="tally${i + 1 === cur.answer ? " right" : ""}" style="--share:${(by[i].length / total).toFixed(3)}">
        <span class="tn">${i + 1}</span><b>${h(c)}</b><span class="tc">${by[i].length}명</span>
        ${by[i].length ? `<span class="tw">${by[i].map(h).join(", ")}</span>` : ""}</div>`)
      .join("");
  }

  function drawChat(state) {
    if (state.chat.length !== chatCount) {
      chatCount = state.chat.length;
      const box = document.getElementById("sideChat");
      box.innerHTML = state.chat
        .slice(-40)
        .map((m) => `<li class="who-${m.color}"><b>${h(m.name)}</b><span>${h(m.text)}</span></li>`)
        .join("");
      box.scrollTop = box.scrollHeight;
    }
  }

  async function send(body) {
    if (!pin || !game) return;
    try {
      await game.send({ ...body, pin });
    } catch (err) {
      if (err.status === 403) {
        pin = null;
        ls.set(keyPin, null);
        drawPinForm();
      }
      throw err;
    }
  }

  /** Called on every slide change (and after each poll for the current slide). */
  function onSlide(s) {
    lastSlide = s;
    if (quietOn && s !== quietOn) quietOn = null;
    if (quietOn) return;
    if (!active() || !pin || !game || game.state.closed) return;
    if (s.type !== "question" && s.type !== "answer") return;
    const m = s.member;
    const st = game.state;
    if (!st.opened.has(m.id) || (s.type === "question" && st.cur !== m.id && !st.revealed.has(m.id))) {
      const key = `open:${m.id}`;
      if (sent.has(key)) return;
      sent.add(key);
      const card = { character: m.character, image: m.image ?? "", keywords: m.keywords ?? [], clue: m.clue ?? "", title: m.title ?? "", reason: m.reason ?? "", elements: ["목", "화", "토", "금", "수"].map((k) => m.elements?.[k] ?? 0) };
      send({ type: "open", q: m.id, label: s.label, practice: !!s.practice, choices: s.choices, card }).catch(() => sent.delete(key));
      return;
    }
    if (s.type === "answer" && !st.revealed.has(m.id)) {
      const key = `reveal:${m.id}`;
      if (sent.has(key)) return;
      sent.add(key);
      send({ type: "reveal", q: m.id, answer: s.choices.indexOf(m.name) + 1 }).catch(() => sent.delete(key));
    }
  }

  function init() {
    document.getElementById("pinForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const value = document.getElementById("pin").value.trim();
      const note = document.getElementById("pinNote");
      note.textContent = "확인 중…";
      try {
        const r = await fetch("api/log", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "check", pin: value }) });
        if (!r.ok) throw new Error();
        pin = value;
        ls.set(keyPin, pin);
        note.textContent = "";
        drawPinForm();
        if (lastSlide) onSlide(lastSlide);
      } catch {
        note.textContent = "PIN이 맞지 않아요.";
      }
    });
    // two presses, like the reset: stops every screen that is polling now
    const close = document.getElementById("closeBtn");
    let closeArmed = null;
    close.addEventListener("click", async () => {
      if (!closeArmed) {
        close.textContent = "한 번 더 누르면 모든 연결을 끊습니다";
        closeArmed = setTimeout(() => {
          closeArmed = null;
          close.textContent = "연결 끊기";
        }, 4000);
        return;
      }
      clearTimeout(closeArmed);
      closeArmed = null;
      close.textContent = "연결 끊기";
      await send({ type: "close" }).catch(() => {});
    });
    document.getElementById("resumeBtn").addEventListener("click", () => game?.resume());
    const reset = document.getElementById("resetBtn");
    let armed = null;
    reset.addEventListener("click", async () => {
      if (!armed) {
        reset.textContent = "한 번 더 누르면 참여자, 점수, 채팅을 모두 지웁니다";
        armed = setTimeout(() => {
          armed = null;
          reset.textContent = "점수 초기화";
        }, 4000);
        return;
      }
      clearTimeout(armed);
      armed = null;
      reset.textContent = "점수 초기화";
      sent = new Set();
      quietOn = lastSlide;
      await send({ type: "reset", all: true }).catch(() => {});
      if (lastSlide) onSlide(lastSlide);
    });
    if (on || new URLSearchParams(location.search).has("host")) show(true);
  }

  return {
    init,
    width,
    onSlide,
    toggle: () => show(!on),
    state: () => (game ? game.state : null),
    watch: ensureGame,
    subscribe: (f) => listeners.push(f),
  };
})();
