// Shared by the slides (host) and the phones (play.html): polls the event log
// every second and folds it into the game state. Scoring lives here, so every
// screen computes the same numbers from the same log.
(function () {
  const POLL_MS = 1000;
  const LIMIT_MS = 30000; // answer window per question; full speed bonus at 0 s, none at 30 s
  const SPEED_MS = LIMIT_MS;
  const GRACE_MS = 1500; // a tap at 29.9 s still counts after its trip to the server
  const STREAK_STEP = 100; // 2nd correct in a row +100, 3rd +200 ...
  const STREAK_MAX = 500;
  const CHAT_KEEP = 200;

  function fresh(players) {
    return {
      players: players ?? new Map(), // id -> {id, name, score, streak, last}
      opened: new Map(), // q -> open event (first one keeps its time)
      answers: new Map(), // q -> Map(id -> {c, t})
      revealed: new Map(), // q -> answer number
      cur: null, // q being shown
      chat: [],
      lastQ: null, // the last revealed main question, for "+points" on the board
    };
  }

  function score(open, a, streak) {
    const speed = Math.max(0, 1 - (a.t - open.t) / SPEED_MS);
    const base = Math.round(500 + 500 * speed);
    const bonus = Math.min(STREAK_MAX, STREAK_STEP * (streak - 1));
    return { base, bonus, pts: base + bonus };
  }

  function apply(s, e) {
    switch (e.type) {
      case "join":
        if (!s.players.has(e.id)) s.players.set(e.id, { id: e.id, name: e.name, score: 0, streak: 0, last: null, joined: e.t, color: s.players.size % 12 });
        break;
      case "open":
        if (!s.opened.has(e.q)) s.opened.set(e.q, e);
        s.cur = e.q;
        break;
      case "answer": {
        if (!s.players.has(e.id) || s.cur !== e.q || !s.opened.has(e.q) || s.revealed.has(e.q)) break;
        if (e.t - s.opened.get(e.q).t > LIMIT_MS + GRACE_MS) break;
        const m = s.answers.get(e.q) ?? new Map();
        m.set(e.id, { c: e.c, t: e.t }); // the last answer before time is up counts, speed from that answer
        s.answers.set(e.q, m);
        break;
      }
      case "reveal": {
        const open = s.opened.get(e.q);
        if (!open || s.revealed.has(e.q)) break;
        s.revealed.set(e.q, e.answer);
        const m = s.answers.get(e.q) ?? new Map();
        for (const p of s.players.values()) {
          const a = m.get(p.id);
          const correct = !!a && a.c === e.answer;
          if (open.practice) {
            p.last = { q: e.q, correct, answered: !!a, pts: 0, bonus: 0, practice: true };
            continue;
          }
          if (correct) {
            p.streak += 1;
            const r = score(open, a, p.streak);
            p.score += r.pts;
            p.last = { q: e.q, correct, answered: true, pts: r.pts, bonus: r.bonus, streak: p.streak };
          } else {
            p.streak = 0;
            p.last = { q: e.q, correct: false, answered: !!a, pts: 0, bonus: 0, streak: 0 };
          }
        }
        if (!open.practice) s.lastQ = e.q;
        break;
      }
      case "chat": {
        const p = s.players.get(e.id);
        if (!p) break;
        s.chat.push({ name: p.name, text: e.text, t: e.t, id: e.id, color: p.color });
        if (s.chat.length > CHAT_KEEP) s.chat.splice(0, s.chat.length - CHAT_KEEP);
        break;
      }
      case "reset": {
        if (e.all) {
          Object.assign(s, fresh());
          break;
        }
        const kept = new Map();
        for (const p of s.players.values()) kept.set(p.id, { ...p, score: 0, streak: 0, last: null });
        Object.assign(s, fresh(kept));
        break;
      }
    }
  }

  /** Players by score, with ranks (ties share a rank). */
  function standings(s) {
    const list = [...s.players.values()].sort((a, b) => b.score - a.score || a.joined - b.joined);
    let rank = 0;
    list.forEach((p, i) => {
      if (i === 0 || p.score !== list[i - 1].score) rank = i + 1;
      p.rank = rank;
    });
    return list;
  }

  /** Milliseconds left to answer the current question (0 when time is up or revealed), or null with no question. */
  function timeLeft(s) {
    const open = s.cur && s.opened.get(s.cur);
    if (!open) return null;
    if (s.revealed.has(s.cur)) return 0;
    return Math.max(0, LIMIT_MS - (Date.now() + (s.skew ?? 0) - open.t));
  }

  /** What the current question looks like right now. */
  function current(s) {
    if (!s.cur) return null;
    const open = s.opened.get(s.cur);
    const answers = s.answers.get(s.cur) ?? new Map();
    return { ...open, revealed: s.revealed.has(s.cur), answer: s.revealed.get(s.cur), answered: answers.size, answers };
  }

  // A "close" event from the host stops every screen that was already
  // polling, so the log is read by no one (zero Redis use). A screen opened
  // later reads the old close in its first batch, ignores it and keeps going.
  function start(onChange) {
    const state = fresh();
    state.closed = false;
    let next = 0;
    let timer = null;
    let busy = false;
    let failures = 0;
    let caughtUp = false;
    function stop() {
      clearInterval(timer);
      timer = null;
    }
    async function tick() {
      if (busy || document.hidden || state.closed) return;
      busy = true;
      try {
        const r = await fetch(`api/log?since=${next}`, { cache: "no-store" });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        // shortcut: the Date header has 1 s resolution, so screens can disagree by up to ~0.5 s; fine for a 30 s timer
        const d = Date.parse(r.headers.get("date"));
        if (d) state.skew = d + 500 - Date.now();
        const j = await r.json();
        failures = 0;
        const closing = caughtUp && j.events.some((e) => e.type === "close");
        caughtUp = true;
        if (j.events.length) {
          j.events.forEach((e) => apply(state, e));
          next = j.next;
        }
        if (closing) {
          state.closed = true;
          stop();
        }
        if (j.events.length) onChange(state, null);
      } catch (err) {
        if (++failures === 3) onChange(state, err);
      } finally {
        busy = false;
      }
    }
    async function send(body) {
      const r = await fetch("api/log", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(j.error ?? `HTTP ${r.status}`), { status: r.status });
      tick();
      return j;
    }
    function resume() {
      state.closed = false;
      if (!timer) timer = setInterval(tick, POLL_MS);
      tick();
      onChange(state, null);
    }
    tick();
    timer = setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", () => !document.hidden && tick());
    return { state, send, tick, stop, resume };
  }

  window.QuizGame = { start, standings, current, timeLeft, rules: { LIMIT_MS, SPEED_MS, STREAK_STEP, STREAK_MAX } };
})();
