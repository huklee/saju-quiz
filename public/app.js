"use strict";

const THEME_ORDER = ["breakthrough", "strategy", "chemistry", "intuition"];

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

let data;
let slides = [];
let index = 0;

/* ---------- deck: each question is a question slide then its answer slide ---------- */
function buildSlides() {
  const byId = Object.fromEntries(data.members.map((m) => [m.id, m]));
  const list = [{ type: "title" }, { type: "rules" }];
  const pair = (member, label, practice = false) => {
    const choices = choicesOf(member);
    list.push({ type: "question", member, label, choices, practice }, { type: "answer", member, label, choices, practice });
  };
  pair(byId[data.quiz.practice], "연습 문제", true);
  const main = data.quiz.main.map((id) => byId[id]);
  let n = 0;
  for (const theme of THEME_ORDER) {
    const group = main.filter((m) => m.theme === theme);
    if (!group.length) continue;
    list.push({ type: "divider", theme, count: group.length });
    for (const m of group) pair(m, `Q${++n} / ${main.length}`);
  }
  const after = ["team", "elements", "year", "fortune", ...(data.combos?.length ? ["combos"] : [])];
  list.push({ type: "break", next: after });
  list.push(...after.map((type) => ({ type })));
  list.push({ type: "scores" }, { type: "ending" });
  return list;
}

const ELEMENT_ORDER = ["목", "화", "토", "금", "수"];
const memberNo = (m) => data.members.indexOf(m) + 1;
const strongest = (m) => ELEMENT_ORDER.reduce((a, k) => ((m.elements[k] ?? 0) > (m.elements[a] ?? 0) ? k : a), "목");
// every element tied for the top count; two or three means a blended chart
const topsOf = (m) => {
  const max = Math.max(...ELEMENT_ORDER.map((k) => m.elements[k] ?? 0));
  return ELEMENT_ORDER.filter((k) => (m.elements[k] ?? 0) === max);
};
// text with line breaks: a newline (from <br> in the JSON) or a "• " bullet starting mid-text begins a new line
const escLines = (t) => String(t ?? "").split(/\n|\s+(?=•\s)/).map((l) => l.trim()).filter(Boolean).map(esc).join("<br>");
const elName = (k) => `${k}(${data.elementInfo[k].hanja})`;

// Slide 28 groups: everyone with a single strongest element goes to it first. Someone whose top
// count is shared by several elements then joins whichever of those has the fewest people so far,
// a random one if several are equally small. The random order is seeded by the team list, so the
// grouping stays the same on every reload and every screen.
let grouping = null;
function groupOf(m) {
  if (grouping?.members !== data.members) {
    let seed = 0;
    for (const ch of data.members.map((x) => x.id + x.name).join("|")) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0;
    const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pickOne = (a) => a[Math.floor(rand() * a.length)];
    const count = Object.fromEntries(ELEMENT_ORDER.map((k) => [k, 0]));
    const map = {}, order = [];
    for (const x of data.members) {
      const t = topsOf(x);
      if (t.length === 1) { map[x.id] = t[0]; count[t[0]]++; order.push(x.id); }
    }
    const tied = data.members.filter((x) => topsOf(x).length > 1);
    for (let i = tied.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [tied[i], tied[j]] = [tied[j], tied[i]]; }
    for (const x of tied) {
      const t = topsOf(x), least = Math.min(...t.map((k) => count[k]));
      const k = pickOne(t.filter((e) => count[e] === least));
      map[x.id] = k; count[k]++; order.push(x.id);
    }
    grouping = { members: data.members, map, rank: Object.fromEntries(order.map((id, i) => [id, i])) };
  }
  return grouping.map[m.id];
}
const topLabel = (m) => topsOf(m).map(elName).join("·");
const charCount = (m) => ELEMENT_ORDER.reduce((a, k) => a + (m.elements[k] ?? 0), 0);
const COUNT_WORD = { 6: "여섯", 8: "여덟" };

function strip(theme, text, small) {
  return `<div class="strip" data-t="${theme}" aria-hidden="true">${small ? `<small>${esc(small)}</small>` : ""}${esc(text)}</div>`;
}

/* five-element radar: 목 화 토 금 수 round the circle, 0 to 4 of the eight characters */
function radar(m, { labels = true, max = 4 } = {}) {
  const R = 120;
  const top = strongest(m);
  const tied = topsOf(m);
  const pt = (i, r) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  const poly = (r) => ELEMENT_ORDER.map((_, i) => pt(i, r).map((v) => v.toFixed(1)).join(",")).join(" ");
  const rings = [1, 2, 3, 4].map((n) => `<polygon class="ring${n === 4 ? " outer" : ""}" points="${poly((R * n) / 4)}"/>`).join("");
  const axes = ELEMENT_ORDER.map((_, i) => {
    const [x, y] = pt(i, R);
    return `<line class="axis" x1="0" y1="0" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`;
  }).join("");
  const vals = ELEMENT_ORDER.map((k) => Math.min(max, m.elements[k] ?? 0) * (4 / max));
  const shape = vals.map((v, i) => pt(i, (R * Math.max(v, 0.15)) / 4).map((n) => n.toFixed(1)).join(",")).join(" ");
  const dots = vals
    .map((v, i) => {
      const [x, y] = pt(i, (R * Math.max(v, 0.15)) / 4);
      const k = ELEMENT_ORDER[i];
      return `<circle class="dot${tied.includes(k) ? " top" : ""}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${tied.includes(k) ? 6 : 3.5}"/>`;
    })
    .join("");
  const text = labels
    ? ELEMENT_ORDER.map((k, i) => {
        const [x, y] = pt(i, R + 34);
        const anchor = Math.abs(x) < 10 ? "middle" : x > 0 ? "start" : "end";
        return `<text class="${tied.includes(k) ? "top" : ""}" x="${x.toFixed(1)}" y="${(y + 7).toFixed(1)}" text-anchor="${anchor}">${k}${data.elementInfo[k].hanja} <tspan class="n">${m.elements[k] ?? 0}</tspan></text>`;
      }).join("")
    : "";
  const summary = ELEMENT_ORDER.map((k) => `${k} ${m.elements[k] ?? 0}`).join(", ");
  return `<svg class="radar" data-el="${top}" viewBox="-190 -180 380 360" role="img" aria-label="오행 분포: ${summary}">
    ${rings}${axes}<polygon class="shape" points="${shape}"/>${dots}${text}</svg>`;
}

/* ---------- renderers ---------- */
function renderTitle() {
  const e = data.event;
  const n = data.members.length;
  // quiz preview: every character's picture and name, sorted by character name so the order gives nothing away.
  // No member names, themes or elements here.
  const cast = [...data.members].sort((a, b) => a.character.localeCompare(b.character, "ko"));
  const W = 760, H = 740, gap = 14;
  const cols = [3, 4, 5, 6].find((c) => { const w = (W - gap * (c - 1)) / c; return Math.ceil(n / c) * (w * 0.8 + 70) + gap * (Math.ceil(n / c) - 1) <= H; }) ?? 6;
  const fan = cast
    .map((m, i) => {
      // each icon drifts on its own slow loop; ring colours cycle by position, not by anything about the person
      const d = ((7 + ((i * 37) % 50) / 10) / 2).toFixed(2), delay = (-((i * 0.85) % 3)).toFixed(2), tilt = ((i % 2 ? 1 : -1) * (2 + (i % 3))).toFixed(0);
      return `<li class="pv-card" data-say="${esc(m.title)}" style="--d:${d}s;--delay:${delay}s;--tilt:${tilt}deg;--ring:var(--stain-${(i % 4) + 1})"><span class="pv-pic">${m.image ? `<img src="${esc(m.image)}" alt="" loading="lazy" />` : `<i>${esc([...m.character][0])}</i>`}</span><b>${esc(m.character)}</b></li>`;
    })
    .join("");
  return `<section class="slide title-slide">
    <div class="title-copy">
      <h1>${esc(e.title)}</h1>
      <p class="sub">${esc(e.subtitle)}</p>
      <p class="edition">${esc(e.date)}<span class="blank"></span>${n}명</p>
      <button type="button" class="btn anon-btn" id="anonBtn" aria-pressed="${!!anonSeed()}">익명 모드 ${anonSeed() ? "ON" : "OFF"}</button>
      ${e.sample ? '<p class="sample-note">지금은 예시 데이터입니다. data.json에 실제 팀원 정보를 넣으세요.</p>' : ""}
    </div>
    <div class="preview"><span class="label">이번 퀴즈에 나오는 캐릭터 ${n}</span><ul style="--cols:${cols}">${fan}</ul></div>
  </section>`;
}

function renderRules() {
  const e = data.event;
  const hangs = THEME_ORDER.map((k, i) => {
    const t = data.themes[k];
    return `<div class="hang">${strip(k, t.name, `No. ${i + 1}`)}<h3>${esc(t.name)}</h3><p>${esc(t.desc)}</p></div>`;
  }).join("");
  return `<section class="slide">
    <div class="rules-grid">
      <div class="rules-col">
        <h2>게임 규칙</h2>
        <ol class="rules-list ruled">${e.rules.map((r, i) => `<li><b>${i + 1}</b><span>${esc(r)}</span></li>`).join("")}</ol>
      </div>
      <div class="rail-col">
        <h2>2027 운세 테마 넷</h2>
        <div class="rail">${hangs}</div>
      </div>
    </div>
  </section>`;
}

function renderDivider(s) {
  const t = data.themes[s.theme];
  return `<section class="slide divider">
    <div class="drop"><span class="thread"></span>${strip(s.theme, t.name, `${s.count}문항`)}</div>
    <div class="copy">
      <span class="label">지금부터 ${s.count}문항</span>
      <h2>${esc(t.name)}</h2>
      <p class="wall dropcap">${esc(t.intro)}</p>
    </div>
  </section>`;
}

// between the quiz and the analysis: the quiz is over, here is what follows
const SECTION_TITLES = { team: "우리 팀 오행 합계", elements: "오행으로 나눈 우리 팀", year: "2027 정미년, 내 오행은 맑음?", fortune: "2027 운수대통 1, 2, 3등", combos: "베스트 프로젝트 조합" };
function renderBreak(s) {
  return `<section class="slide quiz-end">
    <h1>퀴즈 끝!</h1>
    <div class="next">
      <span class="label">이어서</span>
      <h2>팀 사주 데이터 분석 내역</h2>
      <ol>${s.next.map((t, i) => `<li><b>${i + 1}</b>${esc(SECTION_TITLES[t])}</li>`).join("")}</ol>
    </div>
  </section>`;
}

function charCard(m, extra = "") {
  return `<div class="card-wrap" data-t="${m.theme}">
    ${strip(m.theme, m.character, `No. ${memberNo(m)}`)}
    <div class="char-card stock">
      <figure class="print">
        <div class="mat" data-slot="${m.id}">
          ${m.image ? `<img src="${esc(m.image)}" alt="${esc(m.imageAlt ?? m.character)}" />` : ""}
          <span class="stand-in" data-t="${m.theme}">${esc(m.character)}</span>
        </div>
        <figcaption><span>${esc(m.imageAlt ?? m.character)}</span>${m.credit ? `<span>사진 ${esc(m.credit.author)}, ${esc(m.credit.license)}</span>` : ""}</figcaption>
      </figure>
      <div class="cname">${esc(m.character)}</div>
      <div class="ctitle">${esc(m.title)}</div>
      ${extra || `<div class="kw">${m.keywords.map((k) => `<span>${esc(k)}</span>`).join("")}</div>`}
    </div>
  </div>`;
}

function qHead(s, m, kind) {
  return `<div class="q-head">
    <span class="q-no">${esc(s.label)}</span>
    <span class="flag">${esc(data.themes[m.theme].name)}</span>
    <span>${kind}</span>
  </div>`;
}

const choicesOf = (m) => data.quiz.choices?.[m.id] ?? [m.name];

function options(m, answer) {
  return `<ol class="choices${answer ? " shown" : ""}">${choicesOf(m)
    .map((name, n) => {
      const right = name === m.name;
      return `<li class="${answer ? (right ? "right" : "wrong") : ""}"><b>${n + 1}</b><span>${esc(name)}</span>${answer && right ? "<em>정답</em>" : ""}</li>`;
    })
    .join("")}</ol>`;
}

function strongBlock(m) {
  const t = topsOf(m);
  const n = charCount(m);
  const total = COUNT_WORD[n] ?? `${n}`;
  if (t.length === 1) {
    const info = data.elementInfo[t[0]];
    return `<div class="strong">${elName(t[0])} 기운이 가장 센 사람<small>사주 ${total} 글자 중 ${m.elements[t[0]]}개가 ${t[0]}, ${info.trait}의 기운</small></div>`;
  }
  const head = t.length <= 3 ? `${t.map(elName).join("·")} 기운이 어우러진 사람` : `${t.length === 4 ? "네" : "다섯"} 기운이 고르게 어우러진 사람`;
  return `<div class="strong">${head}<small>사주 ${total} 글자 중 ${t.join("·")}${/[목금]$/.test(t[t.length - 1]) ? "이" : "가"} ${m.elements[t[0]]}개씩 나란히, ${t.map((k) => data.elementInfo[k].trait).join(" + ")}이 함께 어우러진 기운</small></div>`;
}

function renderQuestion(s) {
  const m = s.member;
  const top = strongest(m);
  const info = data.elementInfo[top];
  return `<section class="slide">${qHead(s, m, "문제")}
    <div class="q-body">${charCard(m)}<div class="q-side">
      <h2>2027년, 이 캐릭터의 기운을 가진 팀원은?</h2>
      <div class="saju">
        ${radar(m)}
        <div class="saju-text">
          ${strongBlock(m)}
          <p class="nature">${esc(m.nature)}</p>
          <div class="clue"><span class="label">힌트</span><p>${esc(m.clue)}</p></div>
        </div>
      </div>
      ${options(m, false)}
    </div></div>
    <div class="countdown" data-q="${m.id}" data-start="${Date.now()}" aria-hidden="true"><b>${QuizGame.rules.LIMIT_MS / 1000}</b></div>
  </section>`;
}

// question countdown on the slide: from when the phones got the question, or from the slide itself without a game
function paintCountdown() {
  const el = $("#stage .countdown");
  if (!el) return;
  const st = Host.state(), q = el.dataset.q, open = st?.opened.get(q);
  const start = open ? open.t - (st.skew ?? 0) : Number(el.dataset.start);
  const ms = st?.revealed.has(q) ? 0 : Math.max(0, QuizGame.rules.LIMIT_MS - (Date.now() - start));
  el.querySelector("b").textContent = ms ? Math.ceil(ms / 1000) : "끝";
  el.style.setProperty("--p", (ms / QuizGame.rules.LIMIT_MS).toFixed(3));
  el.classList.toggle("low", ms > 0 && ms <= 5000);
  el.classList.toggle("done", !ms);
  $("#stage .choices")?.classList.toggle("timeup", !ms);
}

/* a reading split into one line per sentence, without the closing full stop */
function sentences(text) {
  return String(text ?? "").split(/(?<=[.!?。])\s+/).map((t) => t.trim().replace(/[.。]$/, "")).filter(Boolean);
}

/* semicircle gauge for one luck score, 0 to 100 */
function gauge(score) {
  const r = 46;
  const len = Math.PI * r;
  return `<svg class="half" viewBox="-56 -54 112 62" aria-hidden="true">
    <path class="base" d="M -${r} 0 A ${r} ${r} 0 0 1 ${r} 0"/>
    <path class="arc" d="M -${r} 0 A ${r} ${r} 0 0 1 ${r} 0" style="--len:${len.toFixed(1)}" stroke-dasharray="${len.toFixed(1)}" stroke-dashoffset="${(len * (1 - score / 100)).toFixed(1)}"/>
  </svg>`;
}

/* the year in four quarters, as a line */
function flowChart(m) {
  const v = m.y2027.flow;
  const W = 300, H = 92, pad = 16, lo = 40, hi = 100;
  const x = (i) => pad + (i * (W - 2 * pad)) / (v.length - 1);
  const y = (n) => H - pad - ((n - lo) / (hi - lo)) * (H - 2 * pad);
  const pts = v.map((n, i) => `${x(i).toFixed(1)},${y(n).toFixed(1)}`).join(" ");
  const best = v.indexOf(Math.max(...v));
  return `<figure class="flow">
    <figcaption>2027 분기별 운세 흐름</figcaption>
    <svg viewBox="0 0 ${W} ${H + 22}" role="img" aria-label="분기별 운세: ${v.map((n, i) => `${data.year.flowLabels[i]} ${n}`).join(", ")}">
      ${[50, 70, 90].map((g) => `<line class="grid" x1="${pad}" x2="${W - pad}" y1="${y(g)}" y2="${y(g)}"/>`).join("")}
      <polyline class="area" points="${x(0)},${H - pad} ${pts} ${x(v.length - 1)},${H - pad}"/>
      <polyline class="line" points="${pts}"/>
      ${v.map((n, i) => `<circle class="pt${i === best ? " best" : ""}" cx="${x(i)}" cy="${y(n)}" r="${i === best ? 6 : 4}"/><text class="val" x="${x(i)}" y="${y(n) - 12}" text-anchor="middle">${n}</text>`).join("")}
      ${data.year.flowLabels.map((l, i) => `<text class="tick" x="${x(i)}" y="${H + 14}" text-anchor="middle">${esc(l)}</text>`).join("")}
    </svg>
  </figure>`;
}

/* wealth, health and work: gauge and score, with the reading in a bubble on hover or focus */
function luckCols(m, prefix = "luck-tip") {
  return m.y2027.luck
    .map(
      (l, i) => `<section class="luck-col" data-luck="${l.key}" tabindex="0" aria-describedby="${prefix}-${i}">
        <div class="luck-top">${gauge(l.score)}<h3>${esc(l.label)}</h3><b class="num">${l.score}<small>점</small></b></div>
        <div class="luck-tip" id="${prefix}-${i}" role="tooltip"><ul>${sentences(l.text).map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
      </section>`,
    )
    .join("");
}

function renderAnswer(s) {
  const m = s.member;
  const y = m.y2027;
  const no = choicesOf(m).indexOf(m.name) + 1;
  const luck = luckCols(m);
  return `<section class="slide">${qHead(s, m, "정답")}
    <div class="q-body">${charCard(m, flowChart(m))}<div class="q-side reveal">
      <div class="answer-line"><span>정답 ${no}번</span><span class="line"><span class="name">${esc(m.name)}</span></span><span>${esc(m.character)}</span></div>
      <div class="year"><span class="label">${esc(data.year.name)} 한 줄 총운</span><p>${esc(y.fortune)}</p></div>
      <div class="luck">${luck}</div>
      <div class="caution"><b>조심할 것</b><p>${esc(y.caution)}</p></div>
    </div></div>
  </section>`;
}

// Slide 28: the whole team's eight characters added up, as a dashboard. The reading comes from the
// team prompt (data.team) when one has been applied; otherwise a plain one is worked out here.
function renderTeam() {
  const hz = (k) => data.elementInfo[k].hanja;
  const total = Object.fromEntries(ELEMENT_ORDER.map((k) => [k, data.members.reduce((a, m) => a + (m.elements[k] ?? 0), 0)]));
  const sum = ELEMENT_ORDER.reduce((a, k) => a + total[k], 0) || 1;
  const max = Math.max(...Object.values(total));
  const hotN = max, hot = ELEMENT_ORDER.filter((k) => total[k] === hotN);
  const lowN = Math.min(...Object.values(total)), low = ELEMENT_ORDER.filter((k) => total[k] === lowN);
  const strongN = (k) => data.members.filter((m) => topsOf(m).includes(k)).length;
  const emptyN = (k) => data.members.filter((m) => !(m.elements[k] ?? 0)).length;
  const names = (ks) => ks.map((k) => `${k}(${hz(k)})`).join("·");
  const t = data.team ?? {
    headline: `${names(hot)} 기운이 이끌고 ${names(low)} 기운이 받쳐 줄 팀`,
    summary: `${data.members.length}명의 글자 ${sum}개 가운데 ${names(hot)} 기운이 ${hotN}개로 가장 많습니다. ${hot.map((k) => data.elementInfo[k].trait).join("·")}의 색이 팀 전체에 진하게 묻어납니다.`,
    strength: `${hot.map((k) => data.elementInfo[k].trait).join("·")}이 팀의 기본 체력입니다. 일이 몰릴 때 이 기운이 앞에서 끌어 줍니다.`,
    balance: `${names(low)} 기운이 ${lowN}개로 가장 적습니다. ${low.map((k) => data.elementInfo[k].trait).join("·")}을 맡을 사람을 의식적으로 정해 두면 균형이 맞습니다.`,
    year: `2027년은 화(火)·토(土)의 해라 ${["화", "토"].filter((k) => !hot.includes(k)).length ? "화·토 기운이 더해져 팀의 열기와 무게감이 함께 커집니다." : "이미 센 기운이 더 세지니 속도 조절이 관건입니다."}`,
    tip: `결정은 ${names(hot)} 기운이 빠르게, 마무리 점검은 ${names(low)} 기운의 시선으로.`,
  };
  const row = (k) => `<li data-el="${k}">
      <span class="han">${hz(k)}</span>
      <span class="nm">${k}<small>${esc(data.elementInfo[k].trait)}</small></span>
      <span class="track"><span class="fill" style="--v:${total[k] / max}"></span></span>
      <b>${total[k]}</b><span class="pct">${Math.round((total[k] / sum) * 100)}%</span>
      <span class="meta">가장 센 사람 ${strongN(k)}명 · 없는 사람 ${emptyN(k)}명</span>
    </li>`;
  const cell = (label, text) => (text ? `<div class="team-cell"><h4>${label}</h4><p>${escLines(text)}</p></div>` : "");
  return `<section class="slide">
    <div class="gallery-head"><h2>우리 팀 오행 합계</h2><span class="label">${data.members.length}명의 사주 글자 ${sum}개를 모두 더했습니다</span></div>
    <div class="team-board">
      <figure class="team-radar team-dash-radar">${radar({ elements: total }, { max })}
        <figcaption><b>${esc(t.headline)}</b><span>${esc(t.summary)}</span></figcaption></figure>
      <div class="team-bars">
        <h3>오행별 합계</h3>
        <ul>${ELEMENT_ORDER.map(row).join("")}</ul>
      </div>
      <div class="team-read">
        <h3>팀 해석${data.team ? "" : " <small>기본 해석</small>"}</h3>
        ${cell("강점", t.strength)}${cell("채우면 좋은 기운", t.balance)}${cell("2027년의 팀", t.year)}
      </div>
    </div>
    ${t.tip ? `<p class="year-team"><b>팀 조언</b> ${esc(t.tip)}</p>` : ""}
  </section>`;
}

// ---- slide 27: 2027 丁未 for each strongest element, explained the easy way ----
// Scores follow how the year's fire and earth meet each element (output, wealth, support, pressure…),
// kept upbeat for a year-end party. Quarter scores follow how each season's element meets yours.
const Y27 = {
  목: { total: 82, line: "내가 키운 불이 빵 터지는 해", 재물: [88, "성과가 통장으로 직행"], 가족: [70, "바빠도 안부 톡은 필수"], 건강: [62, "불태우다 방전 주의"], 성취: [85, "아이디어가 결과물로"] },
  화: { total: 74, line: "불끼리 모여 판이 커지는 해", 재물: [60, "나눠 쓰는 구조, 계획 소비"], 가족: [80, "사람 복 터지는 해"], 건강: [58, "과열 주의, 쿨다운 필수"], 성취: [86, "무대 체질 각성"] },
  토: { total: 78, line: "불이 흙을 데워 든든한 해", 재물: [66, "모으는 재미 쏠쏠"], 가족: [88, "응원군 풀충전"], 건강: [80, "컨디션 안정권"], 성취: [74, "기반 다지는 존버"] },
  금: { total: 80, line: "불에 담금질, 레벨업하는 해", 재물: [70, "보상은 하반기에"], 가족: [74, "든든한 뒷배 있음"], 건강: [64, "압박감 관리가 핵심"], 성취: [90, "직급·평가 레벨업"] },
  수: { total: 77, line: "불을 다루는 주도권의 해", 재물: [90, "기회가 돈이 되는 해"], 가족: [68, "내 시간 지키기"], 건강: [60, "체력이 곧 재력"], 성취: [80, "규칙 안에서 승부"] },
};
const AREAS = ["재물", "가족", "건강", "성취"];
const grade = (v) => (v >= 85 ? ["대박", "g4"] : v >= 78 ? ["떡상", "g3"] : v >= 68 ? ["순항", "g2"] : ["충전", "g1"]);
// season element vs mine: same, I feed it, I control it, it controls me, it feeds me
const SEASON_SCORE = [74, 82, 78, 60, 88];
const QUARTERS = [
  { q: "1~3월", br: "寅卯辰", el: "목", heat: 58, word: "시동", mz: "새 판 짜기 좋은 때" },
  { q: "4~6월", br: "巳午未", el: "화", heat: 96, word: "풀악셀", mz: "성과 피크, 과열 조심" },
  { q: "7~9월", br: "申酉戌", el: "금", heat: 74, word: "각 잡기", mz: "결실 다듬는 시즌" },
  { q: "10~12월", br: "亥子丑", el: "수", heat: 42, word: "칠링", mz: "회고하고 재충전" },
];
const quarterScore = (me, season) => SEASON_SCORE[(ELEMENT_ORDER.indexOf(season) - ELEMENT_ORDER.indexOf(me) + 5) % 5];

// a cute red sheep (drawn here, so no outside picture is needed)
const RED_SHEEP = `<svg class="sheep" viewBox="0 0 200 170" role="img" aria-label="붉은 양">
  <g fill="#d9534f">
    <circle cx="62" cy="78" r="30"/><circle cx="96" cy="62" r="34"/><circle cx="134" cy="74" r="30"/>
    <circle cx="150" cy="104" r="26"/><circle cx="118" cy="118" r="30"/><circle cx="78" cy="116" r="30"/><circle cx="52" cy="104" r="24"/>
  </g>
  <g fill="#e9746f"><circle cx="90" cy="56" r="14"/><circle cx="126" cy="68" r="11"/><circle cx="66" cy="74" r="10"/></g>
  <rect x="70" y="132" width="13" height="28" rx="6" fill="#5b3a34"/><rect x="118" y="132" width="13" height="28" rx="6" fill="#5b3a34"/>
  <ellipse cx="44" cy="92" rx="30" ry="27" fill="#f6dcc8"/>
  <path d="M22 72c-10-4-16 4-12 12 4 6 12 4 14-2" fill="#c7433f"/><path d="M64 70c10-4 16 4 12 12-4 6-12 4-14-2" fill="#c7433f"/>
  <circle cx="34" cy="90" r="4.2" fill="#3a2522"/><circle cx="54" cy="90" r="4.2" fill="#3a2522"/>
  <circle cx="35.4" cy="88.6" r="1.4" fill="#fff"/><circle cx="55.4" cy="88.6" r="1.4" fill="#fff"/>
  <ellipse cx="28" cy="100" rx="5" ry="3" fill="#f2a5a0"/><ellipse cx="60" cy="100" rx="5" ry="3" fill="#f2a5a0"/>
  <path d="M39 103q5 5 10 0" stroke="#3a2522" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  <g fill="#d9534f"><circle cx="36" cy="66" r="9"/><circle cx="48" cy="62" r="10"/><circle cx="58" cy="67" r="8"/></g>
</svg>`;

function yearFlow() {
  const W = 620, H = 178, L = 30, R = 20, T = 28, B = 46;
  const x = (i) => L + (i * (W - L - R)) / 3, y = (v) => T + (1 - v / 100) * (H - T - B);
  const pts = QUARTERS.map((q, i) => [x(i), y(q.heat)]);
  const path = pts.map(([px, py], i) => (i ? `L${px},${py}` : `M${px},${py}`)).join(" ");
  return `<svg class="flow" viewBox="0 0 ${W} ${H}" role="img" aria-label="2027년 분기별 기운: ${QUARTERS.map((q) => `${q.q} ${q.word}`).join(", ")}">
    <defs><linearGradient id="heat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--stain-1)" stop-opacity=".55"/><stop offset="1" stop-color="var(--stain-1)" stop-opacity=".05"/></linearGradient></defs>
    <path d="${path} L${x(3)},${H - B} L${x(0)},${H - B} Z" fill="url(#heat)"/>
    <path d="${path}" fill="none" stroke="var(--stain-1)" stroke-width="3" stroke-linejoin="round"/>
    ${QUARTERS.map((q, i) => `<g data-el="${q.el}">
      <circle cx="${x(i)}" cy="${y(q.heat)}" r="7" fill="var(--el)" stroke="var(--color-card)" stroke-width="2"/>
      <text x="${x(i)}" y="${y(q.heat) - 14}" text-anchor="${i === 0 ? "start" : i === 3 ? "end" : "middle"}" class="fw">${q.word}</text>
      <text x="${x(i)}" y="${H - B + 19}" text-anchor="${i === 0 ? "start" : i === 3 ? "end" : "middle"}" class="fq">${q.q} · ${q.br}</text>
      <text x="${x(i)}" y="${H - B + 37}" text-anchor="${i === 0 ? "start" : i === 3 ? "end" : "middle"}" class="fm">${q.mz}</text></g>`).join("")}
  </svg>`;
}

function renderYear() {
  const hz = (k) => data.elementInfo[k].hanja;
  const who = (k) => data.members.filter((m) => groupOf(m) === k).map((m) => m.name);
  const spark = (k) => {
    const v = QUARTERS.map((q) => quarterScore(k, q.el)), w = 120, h = 34, x = (i) => 6 + (i * (w - 12)) / 3, y = (s) => 4 + (1 - (s - 50) / 45) * (h - 8);
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" role="img" aria-label="분기별 ${v.join(", ")}점">
      <path d="${v.map((s, i) => `${i ? "L" : "M"}${x(i)},${y(s)}`).join(" ")}" fill="none" stroke="var(--el)" stroke-width="2.5" stroke-linejoin="round"/>
      ${v.map((s, i) => `<circle cx="${x(i)}" cy="${y(s)}" r="${s === Math.max(...v) ? 4.5 : 3}" fill="${s === Math.max(...v) ? "var(--el)" : "var(--color-card)"}" stroke="var(--el)" stroke-width="2"/>`).join("")}
    </svg>`;
  };
  // one coloured tile per area: the grade word big, the score small, the tip on hover
  const cell = ([v, text]) => {
    const [g, c] = grade(v);
    return `<td class="hc ${c}" title="${esc(text)}"><b>${g}</b><span>${v}</span></td>`;
  };
  // the best and the weakest area, as one short line
  const pickLine = (y) => {
    const sorted = [...AREAS].sort((a, b) => y[b][0] - y[a][0]);
    return `<em class="up">최고 ${sorted[0]}</em><em class="down">쉬어 갈 ${sorted.at(-1)}</em>`;
  };
  const row = (k) => {
    const y = Y27[k], [g, c] = grade(y.total), names = who(k);
    return `<tr data-el="${k}">
      <th scope="row" title="${esc(Y27[k].line)}"><span class="han">${hz(k)}</span><span class="nm"><b>${k} 기운</b><small>${names.length ? esc(names.join(" · ")) : "해당 없음"}</small></span></th>
      <td class="tot"><div class="badge ${c}">${g}<b>${y.total}</b></div><span class="pick2">${pickLine(y)}</span></td>
      ${AREAS.map((a) => cell(y[a])).join("")}
      <td class="qf">${spark(k)}</td>
    </tr>`;
  };
  return `<section class="slide y27">
    <div class="gallery-head"><h2>2027 정미년, 내 오행은 맑음?</h2><span class="label">붉은 양의 해 · 천간 丁火(촛불) 위에 지지 未土(한여름 흙)</span></div>
    <div class="y27-top">
      <div class="y27-hero">${RED_SHEEP}
        <div class="y27-say"><span class="pill">丁未 · 붉은 양</span><p><b>한 줄 요약:</b> 올해는 <em>불이 흙을 데워 결실 내는 해</em>. 열정은 풀악셀, 마무리는 차분하게. 애쓴 만큼 거두는 '천하수(단비)' 바이브예요.</p></div>
      </div>
      <div class="y27-flow"><h3>한 해의 온도 <small>불 기운이 얼마나 뜨거운지</small></h3>${yearFlow()}</div>
    </div>
    <table class="y27-table">
      <thead><tr><th scope="col">내 오행 <small>가장 센 오행 기준</small></th><th scope="col">종합</th>${AREAS.map((a) => `<th scope="col">${a}운</th>`).join("")}<th scope="col">분기 흐름 <small>1→4분기</small></th></tr></thead>
      <tbody>${ELEMENT_ORDER.map(row).join("")}</tbody>
    </table>
    <p class="y27-legend"><span class="hc g4"><b>대박</b></span>85+ <span class="hc g3"><b>떡상</b></span>78+ <span class="hc g2"><b>순항</b></span>68+ <span class="hc g1"><b>충전</b></span>쉬어 가는 운 · 칸이 진할수록 올해의 불·흙 기운이 내 편이에요.</p>
  </section>`;
}

// Characters grouped by strongest element (the same grouping as the element slide). A card whose
// owner has several tied top elements gets a top bar split into all of their colours.
function renderGallery() {
  groupOf(data.members[0] ?? {});
  const bar = (m, first) => {
    const ks = [first, ...topsOf(m).filter((k) => k !== first)], step = 100 / ks.length;
    return ks.length === 1 ? EL_COLOR[first] : `linear-gradient(to right, ${ks.map((k, i) => `${EL_COLOR[k]} ${(i * step).toFixed(1)}% ${((i + 1) * step).toFixed(1)}%`).join(", ")})`;
  };
  const card = (m, k) => `<article class="cast-card" style="--bar: ${bar(m, k)}">
      <div class="cast-photo" data-slot="${m.id}">${m.image ? `<img src="${esc(m.image)}" alt="${esc(m.imageAlt ?? m.character)}" loading="lazy" />` : ""}<span class="cast-fallback" aria-hidden="true">${esc(m.character)}</span></div>
      <div class="cast-body">
        <h3>${esc(m.character)}</h3>
        <p class="cast-title">${esc(m.title ?? "")}</p>
        <p class="cast-who"><b>${esc(m.name)}</b><span>${topLabel(m)}</span></p>
      </div>
    </article>`;
  const col = (k) => {
    const list = data.members.filter((m) => groupOf(m) === k).sort((a, b) => grouping.rank[a.id] - grouping.rank[b.id]);
    return `<div class="cast-col" data-el="${k}">
      <div class="cast-head"><span class="han">${data.elementInfo[k].hanja}</span><h3>${k} 기운</h3><b>${list.length}명</b></div>
      ${list.length ? list.map((m) => card(m, k)).join("") : `<p class="none">없음</p>`}
    </div>`;
  };
  return `<section class="slide">
    <div class="gallery-head"><h2>우리 팀 ${data.members.length}명의 캐릭터</h2><span class="label">가장 센 오행별로 · 공동 1위는 카드 위 색을 나눠 표시</span></div>
    <div class="cast">${ELEMENT_ORDER.map(col).join("")}</div>
  </section>`;
}

// Slide 28's left figure: the team total, or one member after a click.
function teamFigure() {
  const elements = Object.fromEntries(ELEMENT_ORDER.map((k) => [k, data.members.reduce((a, m) => a + (m.elements[k] ?? 0), 0)]));
  const max = Math.max(...Object.values(elements));
  const counts = ELEMENT_ORDER.map((k) => ({ k, n: data.members.filter((m) => groupOf(m) === k).length }));
  const most = counts.sort((a, b) => b.n - a.n)[0];
  return `${radar({ elements }, { max })}
    <figcaption><b>팀 오행 합계</b><span>${data.members.length}명의 사주 여덟 글자를 모두 더하면 ${ELEMENT_ORDER.map((k) => `${k}${data.elementInfo[k].hanja} ${elements[k]}`).join(", ")}.</span>
      <span>${most.k}(${data.elementInfo[most.k].hanja}) 기운이 센 사람이 ${most.n}명으로 가장 많아요. 오른쪽에서 팀원을 누르면 그 사람의 오행이 보입니다.</span></figcaption>`;
}
function memberFigure(m) {
  const top = strongest(m);
  const list = ELEMENT_ORDER.map((k) => `${k}${data.elementInfo[k].hanja} ${m.elements[k] ?? 0}`).join(", ");
  return `${radar(m)}
    <figcaption><span class="who-head"><span class="face">${m.image ? `<img src="${esc(m.image)}" alt="" />` : ""}</span><b>${esc(m.name)}, ${esc(m.character)}</b></span>
      <span>${list}. ${topsOf(m).length === 1 ? `가장 센 기운은 ${elName(top)}, ${esc(data.elementInfo[top].trait)}.` : `${topLabel(m)} 기운이 나란히 어우러진 사주예요.`}</span>
      <span>${esc(m.nature)}</span></figcaption>`;
}
// first view of slide 28: everyone on the element wheel; a face or a name opens that person
function wheelFigure() {
  return `${renderWheel(WHEEL_SMALL, true)}
    <figcaption><span>센 기운 쪽으로 갈수록 그 오행이 강하고, 여러 기운이 고르게 섞이면 가운데에 놓여요. 얼굴이나 이름을 누르면 그 사람 카드가 크게 열려요.</span></figcaption>`;
}
// a member pressed on slide 28 opens their card over a scrim, laid out like a quiz answer
let modalFrom = null;
function memberModal(m) {
  const y = m.y2027;
  const top = strongest(m);
  const list = ELEMENT_ORDER.map((k) => `${k}${data.elementInfo[k].hanja} ${m.elements[k] ?? 0}`).join(", ");
  return `<div class="el-modal" id="elModal" data-t="${m.theme}">
    <div class="scrim" data-close></div>
    <div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="elModalName">
      <button type="button" class="btn modal-x" data-close aria-label="닫기">닫기</button>
      <div class="q-body">${charCard(m, flowChart(m))}<div class="q-side reveal">
        <div class="answer-line"><span>${esc(data.themes[m.theme].name)}</span><span class="line"><span class="name" id="elModalName">${esc(m.name)}</span></span><span>${esc(m.character)}</span></div>
        <div class="modal-mid">
          <figure class="modal-radar">${radar(m)}
            <figcaption>${list}.<br>${topsOf(m).length === 1 ? `가장 센 기운은 ${elName(top)}.` : `${topLabel(m)} 공동 1위.`}</figcaption></figure>
          <div class="year"><span class="label">${esc(data.year.name)} 한 줄 총운</span><p>${esc(y.fortune)}</p></div>
        </div>
        <div class="luck">${luckCols(m, "modal-tip")}</div>
        <div class="caution"><b>조심할 것</b><p>${esc(y.caution)}</p></div>
      </div></div>
    </div>
  </div>`;
}
function closeModal() {
  const el = $("#elModal");
  if (!el) return false;
  el.remove();
  modalFrom?.focus?.();
  modalFrom = null;
  return true;
}
function pick(id, from) {
  const m = data.members.find((x) => x.id === id);
  if (!m) return;
  closeModal();
  modalFrom = from ?? null;
  $("#stage").insertAdjacentHTML("beforeend", memberModal(m));
  $("#elModal .modal-x").focus({ preventScroll: true });
}

// left stripe of a member button: one colour per top element, the column's own first
const EL_COLOR = { 목: "var(--stain-2)", 화: "var(--stain-1)", 토: "var(--stain-3)", 금: "var(--color-pencil)", 수: "var(--stain-4)" };
function elBar(m, first) {
  const ks = [first, ...topsOf(m).filter((k) => k !== first)], step = 100 / ks.length;
  return ks.length === 1 ? EL_COLOR[first] : `linear-gradient(to bottom, ${ks.map((k, i) => `${EL_COLOR[k]} ${(i * step).toFixed(1)}% ${((i + 1) * step).toFixed(1)}%`).join(", ")})`;
}
function renderElements() {
  groupOf(data.members[0] ?? {});
  const groups = ELEMENT_ORDER.map((k) => ({ k, list: data.members.filter((m) => groupOf(m) === k).sort((a, b) => grouping.rank[a.id] - grouping.rank[b.id]) }));
  const col = (g) => {
    const info = data.elementInfo[g.k];
    const people = g.list.length
      ? g.list
          .map((m) => `<li data-t="${m.theme}"><button type="button" class="pick" data-pick="${m.id}" aria-haspopup="dialog" style="--bar: ${elBar(m, g.k)}"${topsOf(m).length > 1 ? ` title="${topsOf(m).join("·")} 공동 1위"` : ""}><span class="face">${m.image ? `<img src="${esc(m.image)}" alt="" loading="lazy" />` : ""}</span><b>${esc(m.name)}</b><span>${esc(m.character)}</span></button></li>`)
          .join("")
      : `<li class="none">없음</li>`;
    return `<div class="el-col" data-el="${g.k}">
      <div class="el-top"><span class="han">${info.hanja}</span><h3>${g.k} 기운</h3><span class="trait">${esc(info.trait)}</span><b>${g.list.length}명</b></div>
      <ul>${people}</ul>
    </div>`;
  };
  return `<section class="slide">
    <div class="gallery-head"><h2>오행으로 나눈 우리 팀</h2><span class="label">팀원을 누르면 카드가 열려요. 공동 1위면 사람이 적은 쪽으로</span></div>
    <div class="el-board">
      <div class="el-left">
        <figure class="team-radar" id="elFig" aria-live="polite">${wheelFigure()}</figure>
      </div>
      <div class="el-cols">${groups.map(col).join("")}</div>
    </div>
  </section>`;
}

function renderFortuneTop() {
  const scores = (m) => m.y2027.luck.map((l) => l.score);
  const avg = (m) => scores(m).reduce((a, v) => a + v, 0) / scores(m).length;
  const top = data.members
    .map((m) => ({ m, v: avg(m) }))
    .sort((a, b) => b.v - a.v || Math.max(...scores(b.m)) - Math.max(...scores(a.m)))
    .slice(0, 3);
  const card = (x, rank) => `<div class="podium-card stock p${rank}" data-t="${x.m.theme}">
      <span class="rank">${rank}등</span>
      <div class="pphoto" data-slot="${x.m.id}">${x.m.image ? `<img src="${esc(x.m.image)}" alt="${esc(x.m.imageAlt ?? "")}" />` : ""}</div>
      <span class="pname">${esc(x.m.name)}</span>
      <span class="pchar">${esc(x.m.character)}</span>
      <span class="avg">${x.v.toFixed(1)}<small>점 평균</small></span>
      <ul class="pbars">${x.m.y2027.luck
        .map((l) => `<li><span>${esc(l.label)}</span><span class="track"><span class="fill" style="--v:${l.score / 100}"></span></span><b>${l.score}</b></li>`)
        .join("")}</ul>
    </div>`;
  return `<section class="slide">
    <div class="gallery-head"><h2>2027 운수대통 1, 2, 3등</h2><span class="label">재물운, 건강운, 회사운의 평균</span></div>
    <div class="podium">${card(top[1], 2)}${card(top[0], 1)}${card(top[2], 3)}</div>
  </section>`;
}

// Best teams of two or three: each member's strongest element feeds the
// next one's (木→火→土→金→水→木), the order the people are listed in.
const FEEDS = { 목: "화", 화: "토", 토: "금", 금: "수", 수: "목" };
function renderCombos() {
  const byId = Object.fromEntries(data.members.map((m) => [m.id, m]));
  const person = (m) => {
    const el = groupOf(m);
    return `<li data-t="${m.theme}" data-el="${el}">
      <span class="thumb">${m.image ? `<img src="${esc(m.image)}" alt="${esc(m.imageAlt ?? "")}" loading="lazy" />` : `<i class="ini" aria-hidden="true">${esc([...m.character][0] ?? "")}</i>`}</span>
      <b>${esc(m.name)}</b><span>${esc(m.character)}</span>
      <em>${esc(data.elementInfo[el].hanja)} ${esc(el)} 기운</em></li>`;
  };
  const link = (x, y) => {
    const a = groupOf(x), b = groupOf(y);
    const word = FEEDS[a] === b ? "생" : FEEDS[b] === a ? "생" : "합";
    return `<li class="feed" aria-hidden="true">${esc(data.elementInfo[a].hanja)}${word}${esc(data.elementInfo[b].hanja)}</li>`;
  };
  // "• 라벨: 내용" lines become a label column and a text column; anything else stays a paragraph
  const comboText = (t) => {
    const lines = String(t ?? "").split(/\n|\s+(?=•\s)/).map((l) => l.replace(/^•\s*/, "").trim()).filter(Boolean);
    const pts = lines.map((l) => l.match(/^([^:：]{2,8})[:：]\s*(.+)$/));
    if (lines.length > 1 && pts.every(Boolean)) return `<dl class="combo-pts">${pts.map(([, k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`;
    return `<p class="combo-text">${lines.map(esc).join("<br>")}</p>`;
  };
  const card = (c, i) => {
    const ms = c.members.map((id) => byId[id]).filter(Boolean);
    return `<article class="combo stock">
      <div class="combo-head"><span class="num">${i + 1}</span><div><h3>${esc(c.title)}</h3><span class="label">${esc(c.en)}</span></div>
        <div class="syn"><strong>${c.synergy}</strong><span>% 시너지</span></div></div>
      <ul class="combo-people">${ms.map((m, k) => (k ? link(ms[k - 1], m) : "") + person(m)).join("")}</ul>
      ${c.project ? `<p class="proj"><b>추천 프로젝트</b> ${esc(c.project)}</p>` : ""}
      ${comboText(c.text)}
    </article>`;
  };
  return `<section class="slide">
    <div class="gallery-head"><h2>베스트 프로젝트 조합</h2><span class="label">가장 센 오행이 서로를 살려 주는(상생) 순서로 묶은 팀</span></div>
    <div class="combos">${data.combos.map(card).join("")}</div>
  </section>`;
}

// Final standings, live from the game log while the host panel is on.
function renderScores() {
  Host.watch(); // read the log even when the panel is off or the page was just reloaded here
  const state = Host.state();
  const list = state ? QuizGame.standings(state) : [];
  if (!list.length)
    return `<section class="slide final"><div class="gallery-head"><h2>최종 순위</h2></div>
      <p class="final-empty">${state?.ready ? "참여한 사람이 없어요." : "점수를 불러오는 중이에요…"}</p></section>`;
  // the same name twice gets a small number, in the order they joined
  const seen = {}, dup = {};
  [...list].sort((a, b) => a.joined - b.joined).forEach((p) => { seen[p.name] = (seen[p.name] ?? 0) + 1; dup[p.id] = seen[p.name]; });
  const nm = (p) => `${esc(p.name)}${list.filter((x) => x.name === p.name).length > 1 ? `<sup class="dup">${dup[p.id]}</sup>` : ""}`;
  const top = list.slice(0, 3);
  const rest = list.slice(3);
  const card = (p, n) => `<div class="final-card stock p${n}">
      <span class="place">${p.rank}등</span><b>${nm(p)}</b>
      <strong>${p.score.toLocaleString("ko-KR")}<small>점</small></strong></div>`;
  return `<section class="slide final">
    <div class="gallery-head"><h2>최종 순위</h2><span class="label">본 게임 ${data.quiz.main.length}문제 누계, 빠를수록, 연속일수록 높은 점수. ${list.length}명 참여</span></div>
    <div class="final-board">
      <div class="final-top">${top.map((p, i) => card(p, i + 1)).join("")}</div>
      ${rest.length ? `<ol class="final-rest${rest.length > 12 ? " two" : ""}" style="--rows:${Math.ceil(rest.length / 2)}">${rest.map((p) => `<li><span>${p.rank}</span><b>${nm(p)}</b><span>${p.score.toLocaleString("ko-KR")}</span></li>`).join("")}</ol>` : ""}
    </div>
  </section>`;
}

// Ending wheel: the five elements on a pentagon in the 상생 order (목→화→토→금→수, clockwise from the
// top). Each person starts at the average of the five corners weighted by the square of their
// element counts, so one clearly strong element pulls them out toward its corner, two tied ones put
// them between those two, and an even chart keeps them near the middle. People who land too close
// are then pushed apart a little at a time, while a spring pulls each back toward their own spot
// and the circle's edge holds everyone in. No randomness: same team, same picture.
const WHEEL = { size: 700, r: 285, face: 64, w: 92, h: 92 }; // h = face + name label
const WHEEL_SMALL = { size: 470, r: 182, face: 44, w: 66, h: 66 };
function wheelLayout(members, W = WHEEL) {
  const { size, r, w, h } = W, c = size / 2, inner = r - h / 2;
  const corner = Object.fromEntries(ELEMENT_ORDER.map((k, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return [k, [Math.cos(a), Math.sin(a)]];
  }));
  const home = members.map((m) => {
    const wt = ELEMENT_ORDER.map((k) => (m.elements[k] ?? 0) ** 3), sum = wt.reduce((a, b) => a + b, 0) || 1;
    const x = ELEMENT_ORDER.reduce((a, k, i) => a + wt[i] * corner[k][0], 0) / sum;
    const y = ELEMENT_ORDER.reduce((a, k, i) => a + wt[i] * corner[k][1], 0) / sum;
    const d = Math.hypot(x, y) || 1, out = Math.min(1, d * 1.6); // weighted averages sit inside; stretch them toward the rim
    return [(x / d) * out * inner, (y / d) * out * inner];
  });
  const pos = home.map(([x, y], i) => [x + Math.cos(i * 2.4) * 0.5, y + Math.sin(i * 2.4) * 0.5]); // tiny fixed nudge so twins can separate
  for (let step = 0; step < 300; step++) {
    for (let i = 0; i < pos.length; i++)
      for (let j = i + 1; j < pos.length; j++) {
        // each person is a w×h box (face plus name), so distance is measured with y scaled by w/h
        const dx = pos[j][0] - pos[i][0], dy = (pos[j][1] - pos[i][1]) * (w / h), d = Math.hypot(dx, dy) || 0.01;
        if (d >= w) continue;
        const push = (w - d) / 2 / d;
        pos[i][0] -= dx * push; pos[i][1] -= dy * push * (h / w);
        pos[j][0] += dx * push; pos[j][1] += dy * push * (h / w);
      }
    pos.forEach((p, i) => {
      p[0] += (home[i][0] - p[0]) * 0.03; p[1] += (home[i][1] - p[1]) * 0.03;
      const d = Math.hypot(p[0], p[1]);
      if (d > inner) { p[0] *= inner / d; p[1] *= inner / d; }
    });
  }
  return { corner, pos: pos.map(([x, y]) => [c + x, c + y]) };
}
function renderWheel(W = WHEEL, pickable = false) {
  const ms = data.members;
  if (!ms.length) return "";
  const { size, r, face } = W, c = size / 2;
  const { corner, pos } = wheelLayout(ms, W);
  const pt = (k, f) => [c + corner[k][0] * r * f, c + corner[k][1] * r * f];
  const ring = (m) => {
    const ks = topsOf(m), step = 360 / ks.length;
    return ks.length === 1 ? EL_COLOR[ks[0]] : `conic-gradient(${ks.map((k, i) => `${EL_COLOR[k]} ${i * step}deg ${(i + 1) * step}deg`).join(", ")})`;
  };
  const poly = ELEMENT_ORDER.map((k) => pt(k, 1).map((v) => v.toFixed(1)).join(",")).join(" ");
  const corners = ELEMENT_ORDER.map((k) => {
    const [x, y] = pt(k, 1.14);
    const n = ms.filter((m) => topsOf(m).includes(k)).length;
    return `<div class="wh-el" data-el="${k}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--el:${EL_COLOR[k]}"><span class="han">${esc(data.elementInfo[k].hanja)}</span><b>${k}</b><small>${n}명</small></div>`;
  }).join("");
  const people = ms.map((m, i) => {
    const [x, y] = pos[i];
    const tops = topsOf(m).join("·");
    const inner = `<span class="wh-face">${m.image ? `<img src="${esc(m.image)}" alt="" loading="lazy" />` : `<i aria-hidden="true">${esc([...m.name].at(-1) ?? "")}</i>`}</span><b>${esc(m.name)}</b>`;
    return `<li style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--ring:${ring(m)}" title="${esc(m.name)}, 가장 센 기운 ${esc(tops)}">${pickable ? `<button type="button" data-pick="${m.id}">${inner}</button>` : inner}</li>`;
  }).join("");
  return `<figure class="wheel${W === WHEEL ? "" : " small"}" style="--size:${size}px;--face:${face}px" aria-label="오행에 따라 놓은 팀원 ${ms.length}명">
    <svg viewBox="0 0 ${size} ${size}" aria-hidden="true"><polygon points="${poly}" /><circle cx="${c}" cy="${c}" r="${(r * 0.5).toFixed(1)}" /></svg>
    ${corners}<ul>${people}</ul>
  </figure>`;
}

function renderEnding() {
  const e = data.ending;
  return `<section class="slide ending">
    <div class="end-text">
      <h1>${esc(e.title)}</h1>
      <ol>${e.lines
        .map((line, n) => {
          const k = THEME_ORDER[n] ?? THEME_ORDER[0];
          const who = data.members.filter((m) => m.theme === k);
          const cards = who.length
            ? who.map((m) => `<li class="end-card" data-t="${k}"><span class="face">${m.image ? `<img src="${esc(m.image)}" alt="" loading="lazy" />` : `<i aria-hidden="true">${esc([...m.name].at(-1) ?? "")}</i>`}</span><b>${esc(m.name)}</b><span>${esc(m.character)}</span></li>`).join("")
            : `<li class="end-none">아직 없어요</li>`;
          return `<li data-t="${k}"><div class="end-head">${strip(k, data.themes[k].name)}<p>${esc(line)}</p></div><ul class="end-cards">${cards}</ul></li>`;
        })
        .join("")}</ol>
      <p class="closing">${esc(e.closing)}</p>
    </div>
  </section>`;
}

// Long combo texts: shrink the whole combo grid a step at a time until it fits the slide.
function fitCombos() {
  const grid = $("#stage .combos");
  if (!grid) return;
  const slide = grid.closest(".slide");
  if (document.body.classList.contains("m")) return; // phones scroll instead
  grid.style.zoom = "";
  // a card is too full when its content runs past the padding (where the inner frame is drawn)
  const full = (c) => {
    const cs = getComputedStyle(c), kids = [...c.children];
    if (!kids.length) return false;
    const used = kids.at(-1).offsetTop + kids.at(-1).offsetHeight - kids[0].offsetTop;
    return used > c.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) + 1;
  };
  const over = () => slide.scrollHeight > slide.clientHeight + 1 || [...grid.children].some(full);
  for (let z = 0.96; z >= 0.7 && over(); z -= 0.03) grid.style.zoom = z.toFixed(2);
}
// Ending: if one type has many people, shrink the card columns until the slide fits.
function fitEnding() {
  const ol = $("#stage .ending ol");
  if (!ol || document.body.classList.contains("m")) return;
  const slide = ol.closest(".slide");
  ol.style.zoom = "";
  for (let z = 0.95; z >= 0.6 && slide.scrollHeight > slide.clientHeight + 1; z -= 0.05) ol.style.zoom = z.toFixed(2);
}
function fitFinal() {
  const board = $("#stage .final-board");
  if (!board || document.body.classList.contains("m")) return;
  const rest = board.querySelector(".final-rest");
  if (!rest) return;
  rest.style.zoom = "";
  const fits = () => rest.getBoundingClientRect().bottom <= board.getBoundingClientRect().bottom + 1;
  for (let z = 0.95; z >= 0.5 && !fits(); z -= 0.05) rest.style.zoom = z.toFixed(2);
}
// slide 1: one character at a time says its one-liner in a speech bubble for about two seconds
let chatterTimer = null;
function chatter() {
  clearTimeout(chatterTimer);
  const cards = [...document.querySelectorAll("#stage .pv-card[data-say]")];
  if (!cards.length) return;
  const cols = Number(getComputedStyle(cards[0].parentElement).getPropertyValue("--cols")) || 4;
  // a shuffled round: everyone speaks once before anyone repeats, then a fresh shuffle
  let bag = [], last = -1;
  const refill = () => {
    bag = cards.map((_, k) => k);
    for (let k = bag.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [bag[k], bag[j]] = [bag[j], bag[k]]; }
    if (bag.length > 1 && bag[bag.length - 1] === last) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
  };
  const step = () => {
    if (!cards[0].isConnected) return;
    if (!bag.length) refill();
    const i = bag.pop();
    last = i;
    const card = cards[i];
    const b = document.createElement("span");
    b.className = `pv-say${i % cols === 0 ? " l" : i % cols === cols - 1 ? " r" : ""}`;
    b.setAttribute("aria-hidden", "true");
    b.textContent = card.dataset.say;
    card.append(b);
    setTimeout(() => b.classList.add("out"), 2000);
    setTimeout(() => b.remove(), 2400);
    chatterTimer = setTimeout(step, 2800);
  };
  chatterTimer = setTimeout(step, 900);
}

function render() {
  const s = slides[index];
  const html = {
    title: renderTitle,
    rules: renderRules,
    divider: () => renderDivider(s),
    break: () => renderBreak(s),
    question: () => renderQuestion(s),
    answer: () => renderAnswer(s),
    year: renderYear,
    gallery: renderGallery,
    team: renderTeam,
    elements: renderElements,
    fortune: renderFortuneTop,
    combos: () => renderCombos(),
    scores: renderScores,
    ending: renderEnding,
  }[s.type]();
  $("#stage").innerHTML = html;
  // a picture the user has not added yet leaves the stand-in showing
  $("#stage").querySelectorAll("[data-slot] img").forEach((img) => {
    if (img.complete && !img.naturalWidth) img.remove();
    else img.addEventListener("error", () => img.remove(), { once: true });
  });
  fitCombos();
  fitEnding();
  fitFinal();
  chatter();
  paintCountdown();
  $("#counter").textContent = `${index + 1} / ${slides.length}`;
  Host.onSlide(s);
  $("#progress i").style.setProperty("--p", String((index + 1) / slides.length));
  try {
    history.replaceState(null, "", `#${index + 1}`);
  } catch {}
}

/* ---------- navigation ---------- */
/* page list behind the counter: every slide by name, without giving away quiz answers */
const BASIC_TITLES = { title: "표지", rules: "진행 방법", scores: "최종 점수", ending: "마무리" };
function slideTitle(s) {
  const q = s.label?.replace(/\s*\/.*$/, "");
  if (s.type === "question") return s.practice ? q : `${q} 문제`;
  if (s.type === "answer") return `${q} 정답`;
  if (s.type === "divider") return `${data.themes[s.theme].name} 문제 ${s.count}개`;
  if (s.type === "break") return "퀴즈 끝!";
  return SECTION_TITLES[s.type] ?? BASIC_TITLES[s.type] ?? s.type;
}
function togglePages(open) {
  const list = $("#pageList"), btn = $("#counter");
  open ??= list.hidden;
  if (open) {
    list.innerHTML = slides.map((s, i) => `<li><button type="button" data-go="${i}"${i === index ? ' aria-current="page"' : ""}${s.type === "divider" || s.type === "break" ? ' class="sec"' : ""}><span class="num">${i + 1}</span>${esc(slideTitle(s))}</button></li>`).join("");
    list.hidden = false;
    const cur = list.querySelector("[aria-current]");
    cur?.scrollIntoView({ block: "center" });
    cur?.focus({ preventScroll: true });
  } else list.hidden = true;
  btn.setAttribute("aria-expanded", String(open));
}

function go(to) {
  modalFrom = null;
  index = Math.max(0, Math.min(slides.length - 1, to));
  render();
  if (document.body.classList.contains("m")) scrollTo(0, 0);
}

/* ---------- fit 1600×900 to the window ---------- */
// Phones (where the whole stage would shrink below half size) get a
// scrolling one-column layout instead, zoomed to a 640px-wide page.
const NARROW_MIN = 1160; // narrowest the stage gets beside the score panel before it starts to shrink
function fit() {
  const stage = $("#stage");
  const mobile = Math.min(innerWidth / 1600, innerHeight / 900) < 0.5;
  document.body.classList.toggle("m", mobile);
  // With the score panel open the stage keeps its full height and gets narrower instead of
  // shrinking: it fills the room left of the panel, and the slides reflow into it.
  const side = Host.width();
  let scale = Math.min(innerWidth / 1600, innerHeight / 900), stageW = 1600;
  if (side) {
    const room = innerWidth - side;
    scale = innerHeight / 900;
    stageW = Math.min(1600, room / scale);
    if (stageW < NARROW_MIN) { stageW = NARROW_MIN; scale = room / NARROW_MIN; }
  }
  document.body.classList.toggle("narrow", !mobile && stageW < 1600);
  if (mobile) {
    const wide = innerWidth >= 700; // a phone on its side
    document.body.classList.toggle("m-wide", wide);
    const zoom = Math.min(1, innerWidth / (wide ? 1100 : 640));
    stage.style.transform = "";
    stage.style.zoom = zoom;
    stage.style.width = `${innerWidth / zoom}px`;
  } else {
    stage.style.zoom = "";
    stage.style.width = stageW < 1600 ? `${stageW}px` : "";
    stage.style.transform = `scale(${scale})`;
  }
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

// anonymous mode (button on slide 1): every member name becomes a random animal, everywhere in the data,
// so quiz choices, answers and the phones' choices all stay consistent. The seed keeps the same animals across reloads.
const ANIMALS = "호랑이 판다 수달 고슴도치 너구리 펭귄 코알라 알파카 다람쥐 부엉이 미어캣 카피바라 해달 여우 사슴 고래 돌고래 북극곰 기린 하마 코뿔소 얼룩말 캥거루 나무늘보 레서판다 햄스터 토끼 거북이 오리 백조 홍학 공작 앵무새 두더지 비버 늑대 치타 표범 낙타 라마 물개 바다표범 문어 해파리 불가사리 고양이 강아지 다람쥐원숭이 오랑우탄 침팬지".split(" ");
const anonSeed = () => { try { return localStorage.getItem("quiz-anon"); } catch { return null; } };
function anonymize() {
  const seed = anonSeed();
  if (!seed) return;
  let r = Number(seed) || 1;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const pool = [...ANIMALS];
  for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
  const names = data.members.map((m) => m.name).filter(Boolean).sort((a, b) => b.length - a.length); // longest first, so "김민" never eats "김민지"
  const alias = new Map(names.map((n, i) => [n, pool[i % pool.length] + (i >= pool.length ? ` ${Math.floor(i / pool.length) + 1}` : "")]));
  const swap = (v) => (typeof v === "string" ? names.reduce((t, n) => t.split(n).join(alias.get(n)), v) : v);
  data = JSON.parse(JSON.stringify(data), (k, v) => swap(v));
}
function toggleAnon() {
  try {
    if (anonSeed()) localStorage.removeItem("quiz-anon");
    else localStorage.setItem("quiz-anon", String(1 + Math.floor(Math.random() * 2147483645)));
  } catch {}
  location.reload();
}

async function main() {
  data = await (await fetch("data.json", { cache: "no-store" })).json();
  // saju generated from /birthday-list replaces the sample members, quiz and combos
  try {
    const r = await fetch("api/saju", { cache: "no-store" });
    if (r.ok) {
      const g = await r.json();
      // a character the sample data already has a picture for keeps that picture
      const bundled = new Map(data.members.filter((m) => m.image).map((m) => [m.character, m]));
      for (const m of g.members) {
        const b = bundled.get(m.character);
        if (!m.image && b) Object.assign(m, { image: b.image, credit: b.credit ?? null });
      }
      Object.assign(data, { members: g.members, quiz: g.quiz, combos: g.combos, team: g.team ?? null });
      data.event = { ...data.event, sample: false, subtitle: data.event.subtitle.replace(/\d+명/, `${g.members.length}명`) };
    }
  } catch {}
  // pictures uploaded from /character replace the bundled ones
  try {
    const { ver } = await (await fetch("api/character", { cache: "no-store" })).json();
    // pictures are kept per character, so they survive a new saju
    for (const m of data.members) if (ver?.[m.character]) Object.assign(m, { image: `api/character?id=${encodeURIComponent(m.character)}&v=${ver[m.character]}`, credit: null });
  } catch {}
  anonymize();
  slides = buildSlides();
  const fromHash = parseInt(location.hash.slice(1), 10);
  if (fromHash >= 1 && fromHash <= slides.length) index = fromHash - 1;
  Host.init();
  let shown = "";
  Host.subscribe((state) => {
    if (slides[index].type !== "scores") return;
    const sig = `${!!state.ready}|` + QuizGame.standings(state).map((p) => `${p.id}:${p.name}:${p.score}`).join();
    if (sig !== shown) {
      shown = sig;
      render();
    }
  });
  fit();
  render();
  setInterval(paintCountdown, 250);
  addEventListener("resize", () => { fit(); fitCombos(); fitEnding(); fitFinal(); });

  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (!$("#pageList").hidden) {
      if (e.key === "Escape") { e.preventDefault(); togglePages(false); $("#counter").focus(); }
      return;
    }
    if ($("#elModal")) {
      if (e.key === "Escape") { e.preventDefault(); closeModal(); }
      else if (e.key === "Tab") {
        const f = [...document.querySelectorAll("#elModal button, #elModal [tabindex='0']")];
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
      }
      return;
    }
    if ((e.key === " " || e.key === "Enter") && e.target.closest?.("button")) return;
    if (e.target.closest?.("input, textarea")) return;
    if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) {
      e.preventDefault();
      go(index + 1);
    } else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) {
      e.preventDefault();
      go(index - 1);
    } else if (e.key === "Home") go(0);
    else if (e.key === "End") go(slides.length - 1);
    else if (e.key === "f" || e.key === "F") toggleFullscreen();
    else if (e.key === "h" || e.key === "H") Host.toggle();
  });

  $("#stage").addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) return closeModal();
    if (e.target.closest("#anonBtn")) return toggleAnon();
    const b = e.target.closest("[data-pick]");
    if (b) pick(b.dataset.pick, b);
  });
  $("#counter").onclick = () => togglePages();
  $("#pageList").addEventListener("click", (e) => {
    const b = e.target.closest("[data-go]");
    if (!b) return;
    togglePages(false);
    go(Number(b.dataset.go));
    $("#counter").focus();
  });
  document.addEventListener("pointerdown", (e) => {
    if (!$("#pageList").hidden && !e.target.closest(".pages")) togglePages(false);
  });
  $("#prev").onclick = () => go(index - 1);
  $("#next").onclick = () => go(index + 1);
  $("#fsBtn").onclick = toggleFullscreen;

  let touchX = null;
  addEventListener("touchstart", (e) => (touchX = e.touches[0].clientX), { passive: true });
  addEventListener("touchend", (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 60) go(index + (dx < 0 ? 1 : -1));
    touchX = null;
  });
}

main().catch((err) => {
  $("#stage").innerHTML = `<section class="slide"><h2>data.json을 불러오지 못했습니다</h2><p class="sub">${esc(err.message)}</p></section>`;
});
