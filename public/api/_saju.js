// Saju generation for the deck. The birth list from /birthday-list goes in;
// out comes {members, quiz, combos}, which the deck lays over data.json.
// The four pillars and element counts are computed here (lunar-javascript);
// the model only writes the characters, readings and combos around them.
import lj from "lunar-javascript";
import { checkPin, memoryCounter } from "./_pin.js";

const { Solar, Lunar } = lj;
const EL = { 木: "목", 火: "화", 土: "토", 金: "금", 水: "수" };
const ORDER = ["목", "화", "토", "금", "수"];
const THEMES = ["breakthrough", "strategy", "chemistry", "intuition"];
const LUCK = [
  ["wealth", "재물운"],
  ["health", "건강운"],
  ["work", "회사운"],
];
export const MIN_PEOPLE = 4;

/** Four pillars and element counts for one person from /birthday. */
export function pillars(p) {
  const [y, m, d] = p.birth.split("-").map(Number);
  const [hh, mm] = p.time ? p.time.split(":").map(Number) : [12, 0];
  const lunar = p.calendar === "음력" ? Lunar.fromYmdHms(y, m, d, hh, mm, 0) : Solar.fromYmdHms(y, m, d, hh, mm, 0).getLunar();
  const ec = lunar.getEightChar();
  const cols = [
    [ec.getYear(), ec.getYearWuXing()],
    [ec.getMonth(), ec.getMonthWuXing()],
    [ec.getDay(), ec.getDayWuXing()],
  ];
  if (p.time) cols.push([ec.getTime(), ec.getTimeWuXing()]);
  const elements = Object.fromEntries(ORDER.map((k) => [k, 0]));
  for (const [, wx] of cols) for (const ch of wx) elements[EL[ch]]++;
  return { pillars: cols.map(([gz]) => gz), elements, dayMaster: `${ec.getDayGan()}(${EL[ec.getDayWuXing()[0]]})` };
}

export const SYSTEM = `당신은 송년회 퀴즈용 사주 콘텐츠 작가입니다. 팀원들의 사주 원국(이미 계산된 기둥과 오행 개수)을 받아 2027년 정미년(丁未年) 운세를 가볍고 긍정적으로 풀어 씁니다.

[사주 기본 원리 — 해석의 근거로 쓰세요]
- 사주(四柱)는 태어난 해·달·날·시의 네 기둥입니다. 기둥마다 하늘의 글자(천간) 하나와 땅의 글자(지지) 하나가 있어 모두 여덟 글자(팔자)가 됩니다. 태어난 시간을 모르면 시주가 빠져 여섯 글자로 봅니다.
- 태어난 날의 천간인 일간(日干)이 '나 자신'입니다. 나머지 글자는 나를 둘러싼 환경과 기운으로 읽습니다.
- 글자마다 오행(五行) 하나가 있습니다.
  · 목(木) 나무: 성장, 기획, 새로 뻗어 나가는 힘
  · 화(火) 불: 열정, 표현, 드러나고 빛나는 힘
  · 토(土) 흙: 신뢰, 포용, 중심을 잡고 버티는 힘
  · 금(金) 쇠: 결단, 원칙, 다듬고 마무리하는 힘
  · 수(水) 물: 지혜, 유연함, 흐르며 스며드는 힘
- 상생(서로 살림): 목→화→토→금→수→목. 나무는 불을 키우고, 불은 재가 되어 흙을, 흙은 쇠를 품고, 쇠는 물을 맺고, 물은 나무를 키웁니다.
- 상극(서로 견제): 목→토, 토→수, 수→화, 화→금, 금→목. 견제는 나쁜 것이 아니라 단련·조율·균형의 의미로 풉니다.
- 오행 개수가 많은 기운이 그 사람의 두드러진 성향이고, 0개인 오행은 '채워 가면 좋은 기운'으로 가볍게 풉니다.
- 가장 많은 오행이 하나면 '○ 기운이 가장 센 사주'로 씁니다. 가장 많은 오행이 2~3개 동률이면 하나를 골라 가장 세다고 쓰지 말고, '○과 ○이 나란히 어우러진 사주', '여러 기운이 고르게 균형 잡힌 사주'처럼 동률인 기운들이 함께 어우러진다는 표현으로 씁니다. 동률인 오행끼리 상생 관계면 '서로 살려 주는 흐름', 상극 관계면 '서로 다듬어 주는 긴장감'으로 풉니다.

[2027년 정미년(丁未年)]
- 천간 정(丁)은 화: 촛불·등불처럼 은은하고 따뜻한 불. 지지 미(未)는 토: 늦여름의 마른 흙, 붉은 양의 해.
- 한 해의 기운이 불과 흙이므로 내 오행과의 관계로 읽습니다.
  · 화·토가 센 사람: 같은 기운이 더해져 존재감과 추진력이 커짐. 과열·과로는 가볍게 조심.
  · 목이 센 사람: 목생화, 내가 키운 것이 겉으로 꽃피는 해. 에너지 배분이 관건.
  · 금이 센 사람: 화극금, 불에 쇠를 담금질하듯 단련되어 한 단계 단단해지는 해.
  · 수가 센 사람: 수극화로 주도권을 쥐고, 흙(토)이 물길을 잡아 주어 방향이 또렷해지는 해.
  · 화·토가 0개인 사람: 부족한 기운을 해가 채워 주는 보완의 해.

[쓰기 규칙]
- 전문 명리 용어는 쉽게 풀어 쓰고, 부정적이거나 불안을 주는 내용은 넣지 않습니다.
- 생년월일, 나이, 띠처럼 생일을 짐작할 수 있는 정보는 결과에 쓰지 않습니다.
- 오행 개수는 주어진 값을 기준으로 해석하고 바꾸지 않습니다. 각 팀원 줄의 '가장 센 오행' 표시를 그대로 따릅니다.
- 출력은 설명 없이 JSON 객체 하나만 씁니다.`;

/** The strongest element(s); more than one means a tie. */
export const tops = (el) => {
  const max = Math.max(...ORDER.map((k) => el[k]));
  return ORDER.filter((k) => el[k] === max);
};
const HANJA = { 목: "木", 화: "火", 토: "土", 금: "金", 수: "水" };
const strongLine = (el) => {
  const t = tops(el);
  return t.length === 1 ? `${t[0]}(${HANJA[t[0]]})` : `${t.map((k) => `${k}(${HANJA[k]})`).join("·")} ${t.length}개 동률 — 함께 어우러진 사주로 해석`;
};

const line = (r) => {
  const empty = ORDER.filter((k) => !r.elements[k]);
  return `- ${r.name}: 원국 ${r.pillars.join(" ")}${r.hourKnown ? "" : " (태어난 시간 모름, 시주 없음)"}, 일간 ${r.dayMaster}, 오행 ${ORDER.map((k) => `${k}${r.elements[k]}`).join(" ")}, 가장 센 오행 ${strongLine(r.elements)}${empty.length ? `, 비어 있는 오행 ${empty.join("·")}` : ""}`;
};

// ---- the team as a whole: every member's eight characters added up ----
const TEAM_FIELDS = [
  ["headline", "<팀 오행 합계를 한 줄로, 25자 안팎>", 60],
  ["summary", "<합계로 본 팀 전체 성향 2문장>", 300],
  ["strength", "<가장 많은 기운이 팀에 주는 힘 1~2문장>", 240],
  ["balance", "<가장 적은 기운과, 팀이 그것을 채우는 방법 1~2문장>", 240],
  ["year", "<2027 정미년의 화·토가 팀 합계에 더해질 때의 흐름 1~2문장>", 240],
  ["tip", "<팀이 일할 때 바로 써먹을 조언 1문장>", 160],
];
const TEAM_TEMPLATE = { team: Object.fromEntries(TEAM_FIELDS.map(([k, ph]) => [k, ph])) };
export const teamTemplate = () => JSON.stringify(TEAM_TEMPLATE, null, 2);
export function cleanTeam(t) {
  if (!t || typeof t !== "object") throw new Error("team 항목이 없어요.");
  const left = unfilled(t, "team", []);
  if (left.length) throw new Error(`아직 채우지 않은 칸이 ${left.length}개 있어요 (예: ${left.slice(0, 3).join(", ")}).`);
  const out = Object.fromEntries(TEAM_FIELDS.map(([k, , max]) => [k, str(t[k], max)]));
  if (!out.headline || !out.summary) throw new Error("headline과 summary는 꼭 채워 주세요.");
  return out;
}
/** members: [{name, elements}] — the prompt for the team-total reading only. */
export function teamPrompt(members) {
  const total = Object.fromEntries(ORDER.map((k) => [k, members.reduce((a, m) => a + (m.elements?.[k] ?? 0), 0)]));
  const sum = ORDER.reduce((a, k) => a + total[k], 0);
  const strongCount = Object.fromEntries(ORDER.map((k) => [k, members.filter((m) => tops(m.elements).includes(k)).length]));
  const emptyCount = Object.fromEntries(ORDER.map((k) => [k, members.filter((m) => !m.elements?.[k]).length]));
  return `${SYSTEM}

이번에는 팀원 한 명 한 명이 아니라, 팀 ${members.length}명의 오행을 모두 더한 '팀 오행 합계'를 해석합니다.

팀 오행 합계 (글자 ${sum}개): ${ORDER.map((k) => `${k}(${HANJA[k]}) ${total[k]}개 ${Math.round((total[k] / sum) * 100)}%`).join(", ")}
가장 센 오행으로 본 인원 (동률이면 모두 셈): ${ORDER.map((k) => `${k} ${strongCount[k]}명`).join(", ")}
그 오행이 하나도 없는 인원: ${ORDER.map((k) => `${k} ${emptyCount[k]}명`).join(", ")}
팀원별 오행:
${members.map((m) => `- ${m.name}: ${ORDER.map((k) => `${k}${m.elements?.[k] ?? 0}`).join(" ")}, 가장 센 오행 ${strongLine(m.elements)}`).join("\n")}

아래 JSON의 <...> 칸을 모두 채워서, 같은 형식의 JSON 하나만 답해 주세요.
규칙:
- 팀 전체를 한 사람처럼 읽되, 숫자(합계와 비율)에 근거해서 씁니다. 개인 이름은 쓰지 않습니다.
- 가장 많은 기운은 팀의 강점으로, 가장 적은 기운은 '함께 채워 가면 좋은 기운'으로 가볍고 긍정적으로 풉니다.
- year는 2027년 화·토가 더해지면 어떤 기운이 더 커지고 무엇을 조심하면 좋은지 씁니다.
- tip은 회의·의사결정·역할 분담처럼 회사에서 바로 해 볼 수 있는 것으로 씁니다.

${teamTemplate()}`;
}

/** The JSON to fill in: every person and field present, each blank a <...> placeholder. */
export function template(rows, comboCount) {
  const member = (r) => ({
    name: r.name,
    theme: "<breakthrough | strategy | chemistry | intuition 중 하나>",
    character: "<디즈니·픽사 캐릭터 한국어 이름, 팀원끼리 겹치지 않게>",
    title: "<캐릭터에 빗댄 한 줄 칭호, 20자 안팎>",
    keywords: ["<키워드1>", "<키워드2>", "<키워드3>"],
    reason: "<그 캐릭터를 고른 이유 1문장>",
    imageAlt: "<카드 사진 묘사 한 구절, 예: 하늘로 띄운 풍등>",
    nature: "<원국 기준 타고난 성향 2문장>",
    clue: "<이름 없이 추리할 수 있는 회사 생활 힌트 1문장>",
    y2027: {
      fortune: "<정미년과 내 오행이 만나는 한 줄 총운 1~2문장>",
      caution: "<가볍고 실천 가능한 조심할 것 1~2문장>",
      luck: LUCK.map(([key, label]) => ({ key, label, score: "<45~95 숫자>", text: `<${label} 3문장>` })),
      flow: ["<1~3월 40~98>", "<4~6월 40~98>", "<7~9월 40~98>", "<10~12월 40~98>"],
    },
  });
  const combo = (i) => ({
    title: `<조합 ${i + 1} 이름, DS·AI 프로젝트 팀 이름처럼 20자 이내>`,
    en: "<영문 부제>",
    members: ["<팀원 이름>", "<팀원 이름>"],
    synergy: "<80~99 숫자>",
    project: "<이 조합에 맞는 Data Science·AI 업무 한 구절, 예: 추천 모델 A/B 실험 설계>",
    text: "<짧게 2문장, 합쳐서 90자 안팎: 센 오행에 맞는 각자의 역할 한 문장 + 이 조합이 잘하는 일 한 문장>",
  });
  return JSON.stringify({ members: rows.map(member), combos: Array.from({ length: comboCount }, (_, i) => combo(i)), ...TEAM_TEMPLATE }, null, 2);
}

/** One person's prompt, to redo just their reading; the reply goes into "사람별 운세 바꾸기". */
export function memberPrompt(row) {
  const one = JSON.parse(template([row], 0)).members[0];
  return `${SYSTEM}

이번에는 팀원 한 명의 결과만 다시 씁니다 (원국과 오행 개수는 계산된 값입니다):
${line(row)}

아래 JSON의 <...> 칸을 모두 채워서, 같은 형식의 JSON 하나만 답해 주세요. 숫자 칸은 따옴표 없는 숫자로 씁니다. name은 바꾸지 않습니다.
규칙:
- 가장 센 오행이 동률이면 한 기운만 가장 세다고 쓰지 말고, 동률인 기운들이 함께 어우러지는 사주로 씁니다.
- 점수는 70~90에 몰리지 않게 넓게 씁니다. 원국과 정미년의 궁합이 약한 분기·분야는 과감히 낮게, 강한 곳은 90대로.
- flow(분기별 흐름)는 분기마다 오르내림이 분명하게(최고와 최저가 20점 이상 차이).
- 낮은 점수에는 쉬어 가는 시기, 준비하는 시기처럼 가볍고 긍정적인 해석을 붙입니다.
- 실제 회사 이름, 고객사, 내부 시스템 이름은 쓰지 않습니다.

${JSON.stringify(one, null, 2)}`;
}

/** The whole prompt to paste into Claude yourself; its JSON reply goes back into /birthday-list. */
export function fullPrompt(rows, comboCount) {
  return `${SYSTEM}

팀원 ${rows.length}명 (원국과 오행 개수는 계산된 값입니다):
${rows.map(line).join("\n")}

아래 JSON의 <...> 칸을 모두 채워서, 같은 형식의 JSON 하나만 답해 주세요. 숫자 칸은 따옴표 없는 숫자로 씁니다.
규칙:
- 테마는 고르게 나누어 한 테마에 몰리지 않게.
- 가장 센 오행이 동률인 팀원은 nature, fortune, reason에서 한 기운만 가장 세다고 쓰지 말고, 동률인 기운들이 함께 어우러지는 사주로 씁니다.
- 점수는 70~90에 몰리지 않게 넓게 씁니다. 원국과 정미년의 궁합이 약한 분기·분야는 과감히 낮게, 강한 곳은 90대로.
- flow(분기별 흐름)는 한 사람 안에서도 분기마다 오르내림이 분명하게(최고와 최저가 20점 이상 차이). 팀 전체에서 한두 명은 어떤 분기가 50 안팎까지 내려가게 합니다.
- luck 점수도 사람마다 45~95 사이로 고르게 퍼지게 하고, 모두가 같은 구간에 몰리지 않게.
- 낮은 점수에는 쉬어 가는 시기, 준비하는 시기처럼 가볍고 긍정적인 해석을 붙입니다.
- combos는 Data Science·AI 팀에서 함께하면 좋은 2~3명 조합입니다. 연애·친분 궁합이 아니라 일하는 방식의 궁합입니다.
- 업무는 DS·AI 팀의 실제 일 중에서 고릅니다: 문제 정의·지표 설계, 데이터 수집·정제·파이프라인, 탐색적 분석·인사이트 리포트, 피처 엔지니어링, 모델 학습·튜닝, LLM 활용·프롬프트·RAG, 평가·벤치마크, A/B 실험 설계, MLOps·배포·모니터링, 대시보드·시각화, 현업 설득·의사결정 지원 등. 조합마다 서로 다른 업무를 맡깁니다.
- text는 짧게 씁니다. 2문장, 합쳐서 90자 안팎. 불릿, 줄바꿈, <br>은 쓰지 않습니다. 각자의 센 오행에 맞는 역할과 이 조합이 잘하는 일만 담습니다.
- combos의 members는 위 팀원 이름 그대로, 가장 센 오행이 앞사람을 살려 주는(상생: 목→화→토→금→수→목) 순서로 적습니다. 한 사람이 여러 조합에 겹치지 않게 합니다.
- 실제 회사 이름, 고객사, 내부 시스템 이름은 쓰지 않고 프로젝트 유형으로만 씁니다.

${template(rows, comboCount)}`;
}

const clamp = (v, lo, hi, dflt) => (Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Math.round(Number(v)))) : dflt);
// <br> (any form, also escaped as &lt;br&gt;) in the AI's answer becomes a line break; the slides show it as one
const BR = /[ \t]*(?:<\s*br\s*\/?\s*>|&lt;\s*br\s*\/?\s*&gt;)[ \t]*/gi;
const str = (v, max = 400) => String(v ?? "").replace(BR, "\n").replace(/[ \t]{2,}/g, " ").replace(/\n{2,}/g, "\n").trim().slice(0, max);
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export function parseModelJson(text) {
  const a = text.indexOf("{");
  const b = text.lastIndexOf("}");
  if (a < 0 || b < a) throw new Error("모델 응답에 JSON이 없습니다.");
  return JSON.parse(text.slice(a, b + 1));
}

function unfilled(v, path, out) {
  if (typeof v === "string" && /^<[^>]*>$/.test(v.trim())) out.push(path);
  else if (Array.isArray(v)) v.forEach((x, i) => unfilled(x, `${path}[${i}]`, out));
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) unfilled(x, path ? `${path}.${k}` : k, out);
  return out;
}

/** Model output + computed pillars -> {members, quiz, combos}. */
export function assemble(rows, out) {
  const left = unfilled(out, "", []);
  if (left.length) throw new Error(`아직 채우지 않은 칸이 ${left.length}개 있어요 (예: ${left.slice(0, 3).join(", ")}).`);
  const byName = new Map((out.members ?? []).map((m) => [str(m.name, 40), m]));
  const members = rows.map((r, i) => {
    const m = byName.get(r.name);
    if (!m) throw new Error(`${r.name}의 결과가 빠졌습니다.`);
    return buildMember(m, { id: `m${String(i + 1).padStart(2, "0")}`, name: r.name, elements: r.elements, image: null }, i);
  });
  const idOf = new Map(members.map((m) => [m.name, m.id]));
  const combos = (out.combos ?? [])
    .map((c) => ({ title: str(c.title, 40), en: str(c.en, 40), members: (c.members ?? []).map((n) => idOf.get(str(n, 40))).filter(Boolean).slice(0, 3), synergy: clamp(c.synergy, 50, 99, 90), project: str(c.project, 60), text: str(c.text) }))
    .filter((c) => c.members.length >= 2 && c.title);

  let team;
  try { team = out.team ? cleanTeam(out.team) : undefined; } catch { team = undefined; }
  return { members, quiz: makeQuiz(members), combos, ...(team ? { team } : {}) };
}

/** One person's model output on top of what is fixed (id, name, elements, image). */
function buildMember(m, base, i) {
  const y = m.y2027 ?? {};
  const luck = LUCK.map(([key, label]) => {
    const l = (y.luck ?? []).find((x) => x?.key === key) ?? {};
    return { key, label, score: clamp(l.score, 40, 99, 75), text: str(l.text, 600) };
  });
  const flow = [0, 1, 2, 3].map((k) => clamp(y.flow?.[k], 40, 99, 75));
  return {
    id: base.id,
    name: base.name,
    theme: THEMES.includes(m.theme) ? m.theme : THEMES[i % 4],
    character: str(m.character, 30),
    title: str(m.title, 60),
    keywords: (Array.isArray(m.keywords) ? m.keywords : []).slice(0, 3).map((k) => str(k, 12)),
    reason: str(m.reason),
    elements: base.elements,
    nature: str(m.nature),
    clue: str(m.clue),
    y2027: { fortune: str(y.fortune), caution: str(y.caution), luck, flow },
    image: base.image ?? null,
    imageAlt: str(m.imageAlt, 60) || null,
  };
}

/** Replace one applied person's reading. JSON: that person's object, or {members:[...]} holding them. */
export function replaceMember(data, name, raw) {
  const o = typeof raw === "string" ? parseModelJson(raw) : raw;
  const list = Array.isArray(o?.members) ? o.members : [o];
  const want = str(name ?? list[0]?.name, 40);
  const m = list.find((x) => str(x?.name, 40) === want);
  if (!m) throw new Error(want ? `JSON에 ${want}의 결과가 없어요.` : "JSON에 name이 없어요.");
  const left = unfilled(m, want, []);
  if (left.length) throw new Error(`아직 채우지 않은 칸이 ${left.length}개 있어요 (예: ${left.slice(0, 3).join(", ")}).`);
  const i = data.members.findIndex((x) => x.name === want);
  if (i < 0) throw new Error(`적용된 사주에 ${want}이(가) 없어요. 이름은 그대로 두어야 해요.`);
  const cur = data.members[i];
  data.members[i] = buildMember(m, cur, i);
  return want;
}

/** A random quiz: one practice question, up to 9 scored ones, four choices each. */
export function makeQuiz(members) {
  const order = shuffle(members.map((m) => m.id));
  const practice = order[0];
  // stored in play order: the deck groups the questions by theme
  const themeOf = Object.fromEntries(members.map((m) => [m.id, THEMES.indexOf(m.theme)]));
  const main = order.slice(1, 10).sort((a, b) => themeOf[a] - themeOf[b]);
  return { practice, main, choices: makeChoices(members, [practice, ...main]) };
}

/**
 * Four choices per question, in play order. Everyone is the answer at most once, so someone already
 * revealed as an answer is never offered again (that would make the later questions obvious); the
 * wrong choices come from later answers plus one or two members outside the quiz, who never get
 * ruled out. The answer's position is spread evenly over 1-4.
 */
export function makeChoices(members, ids) {
  const nameOf = Object.fromEntries(members.map((m) => [m.id, m.name]));
  const outside = members.map((m) => m.id).filter((id) => !ids.includes(id));
  const slots = [];
  while (slots.length < ids.length) slots.push(...shuffle([0, 1, 2, 3]));
  const choices = {};
  ids.forEach((id, i) => {
    const out = shuffle([...outside]);
    const picks = [...out.splice(0, 1 + Math.floor(Math.random() * 2)), ...shuffle(ids.slice(i + 1))];
    // short on later answers near the end: more outsiders, then (tiny team) anyone else
    const spare = [...out, ...shuffle(members.map((m) => m.id).filter((x) => x !== id && !outside.includes(x)))];
    while (picks.length < 3 && spare.length) {
      const x = spare.shift();
      if (!picks.includes(x)) picks.push(x);
    }
    const names = shuffle(picks.slice(0, 3)).map((x) => nameOf[x]);
    names.splice(slots[i], 0, nameOf[id]);
    choices[id] = names;
  });
  return choices;
}

/**
 * POST {pin, people, action: "prompt"}   the prompt with computed pillars, to copy
 * POST {pin, people, result}             apply the JSON Claude gave back
 * POST {pin, name, member}               replace one person's reading (the rest stays)
 * POST {pin, reshuffle: true}            draw the quiz again from the applied members (the rest stays)
 * POST {pin, rechoice: true}             draw only the choices again (questions and answers stay)
 * POST {pin, reset: true}                drop it, back to data.json
 * POST {pin, preset: "list"|"save"|"show"|"load"|"delete", name}   named snapshots of the applied data
 * GET                                    the applied data, or 404
 * people = [{name, birth, calendar, time}], opened in the browser; used once, never stored.
 * store: { get(), put(json), del() }
 */
export async function handleSaju({ method, body }, { store, presets, hostPin, counter = memoryCounter() }) {
  if (method === "GET") {
    const s = await store.get();
    return s ? { status: 200, json: JSON.parse(s) } : { status: 404, json: { error: "none" } };
  }
  if (method !== "POST") return { status: 405, json: { error: "method" } };
  const b = body && typeof body === "object" ? body : {};
  const denied = await checkPin(b.pin, hostPin, counter);
  if (denied) return denied;
  // presets: named snapshots of the whole applied saju data (members, quiz, combos, team)
  if (b.preset !== undefined) {
    const name = String(b.name ?? "").trim().slice(0, 30);
    if (b.preset === "list") return { status: 200, json: { names: (await presets.list()).sort() } };
    if (!name) return { status: 400, json: { error: "name", message: "프리셋 이름을 넣어 주세요." } };
    if (b.preset === "save") {
      const cur = await store.get();
      if (!cur) return { status: 400, json: { error: "none", message: "저장할 사주 결과가 없어요. 먼저 슬라이드에 적용해 주세요." } };
      const names = await presets.list();
      if (!names.includes(name) && names.length >= 20) return { status: 400, json: { error: "full", message: "프리셋은 20개까지예요. 하나 지우고 저장해 주세요." } };
      await presets.put(name, JSON.stringify({ ...JSON.parse(cur), presetAt: Date.now() }));
      return { status: 200, json: { ok: true, name } };
    }
    const s = b.preset === "delete" ? null : await presets.get(name);
    if (b.preset === "show" || b.preset === "load") {
      if (!s) return { status: 404, json: { error: "none", message: "그 프리셋을 찾지 못했어요." } };
      if (b.preset === "show") return { status: 200, json: JSON.parse(s) };
      await store.put(s);
      return { status: 200, json: { ok: true, name, count: JSON.parse(s).members.length } };
    }
    if (b.preset === "delete") {
      await presets.del(name);
      return { status: 200, json: { ok: true, name } };
    }
    return { status: 400, json: { error: "preset" } };
  }
  if (b.reset === true) {
    await store.del();
    return { status: 200, json: { ok: true } };
  }
  if (b.reshuffle === true) {
    const cur = await store.get();
    if (!cur) return { status: 400, json: { error: "none", message: "먼저 사주 결과를 슬라이드에 적용해 주세요. 퀴즈는 적용된 팀원으로 다시 뽑아요." } };
    const data = JSON.parse(cur);
    data.quiz = makeQuiz(data.members);
    data.quizAt = Date.now();
    await store.put(JSON.stringify(data));
    return { status: 200, json: { ok: true, at: data.quizAt, count: 1 + data.quiz.main.length } };
  }
  if (b.rechoice === true) {
    const cur = await store.get();
    if (!cur) return { status: 400, json: { error: "none" } };
    const data = JSON.parse(cur);
    const { practice, main } = data.quiz;
    const themeOf = Object.fromEntries(data.members.map((m) => [m.id, THEMES.indexOf(m.theme)]));
    main.sort((a, b) => themeOf[a] - themeOf[b]);
    data.quiz.choices = makeChoices(data.members, [practice, ...main]);
    data.quizAt = Date.now();
    await store.put(JSON.stringify(data));
    return { status: 200, json: { ok: true, at: data.quizAt } };
  }
  if (b.member !== undefined) {
    const cur = await store.get();
    if (!cur) return { status: 400, json: { error: "none", message: "먼저 사주 결과를 슬라이드에 적용해 주세요." } };
    const data = JSON.parse(cur);
    let name;
    try {
      name = replaceMember(data, b.name, b.member);
    } catch (e) {
      return { status: 400, json: { error: "member", message: e instanceof SyntaxError ? "JSON을 읽지 못했어요. { 부터 } 까지 붙여 넣어 주세요." : e.message } };
    }
    data.memberAt = Date.now();
    await store.put(JSON.stringify(data));
    return { status: 200, json: { ok: true, name, at: data.memberAt } };
  }
  if (b.team !== undefined) {
    let t;
    try {
      const o = typeof b.team === "string" ? parseModelJson(b.team) : b.team;
      t = cleanTeam(o?.team ?? o);
    } catch (e) {
      return { status: 400, json: { error: "team", message: e instanceof SyntaxError ? "JSON을 읽지 못했어요. AI 답에서 { 부터 } 까지 붙여 넣어 주세요." : e.message } };
    }
    const cur = await store.get();
    if (!cur) return { status: 400, json: { error: "none", message: "먼저 사주 결과를 슬라이드에 적용해 주세요. 팀 해석은 그 위에 더해집니다." } };
    const data = { ...JSON.parse(cur), team: t, teamAt: Date.now() };
    await store.put(JSON.stringify(data));
    return { status: 200, json: { ok: true, at: data.teamAt } };
  }
  const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  const list = (Array.isArray(b.people) ? b.people : [])
    .slice(0, 60)
    .map((p) => ({ name: String(p?.name ?? "").trim().slice(0, 12), birth: String(p?.birth ?? ""), calendar: p?.calendar === "음력" ? "음력" : "양력", time: /^([01]\d|2[0-3]):[0-5]\d$/.test(p?.time ?? "") ? p.time : null }))
    .filter((p) => p.name && DATE.test(p.birth));
  if (list.length < MIN_PEOPLE) return { status: 400, json: { error: "few", message: `최소 ${MIN_PEOPLE}명이 있어야 퀴즈를 만들 수 있어요.` } };
  const rows = [];
  for (const p of list) {
    try {
      rows.push({ name: p.name, hourKnown: !!p.time, ...pillars(p) });
    } catch {
      return { status: 400, json: { error: "date", message: `${p.name}: ${p.calendar} ${p.birth}은 없는 날짜예요. /birthday에서 다시 넣어 주세요.` } };
    }
  }
  const comboCount = Math.min(4, Math.floor(rows.length / 2));
  if (b.action === "team-prompt") return { status: 200, json: { prompt: teamPrompt(rows), template: teamTemplate() } };
  if (b.action === "member-prompt") {
    const row = rows.find((r) => r.name === String(b.name ?? ""));
    if (!row) return { status: 400, json: { error: "name", message: "명단에서 그 사람을 찾지 못했어요." } };
    return { status: 200, json: { prompt: memberPrompt(row) } };
  }
  if (b.action === "prompt") return { status: 200, json: { prompt: fullPrompt(rows, comboCount), template: template(rows, comboCount) } };
  let out;
  try {
    out = typeof b.result === "string" ? parseModelJson(b.result) : b.result;
  } catch {
    return { status: 400, json: { error: "json", message: "JSON을 읽지 못했어요. AI 답에서 { 부터 } 까지 붙여 넣어 주세요." } };
  }
  let data;
  try {
    data = { ...assemble(rows, out ?? {}), at: Date.now() };
  } catch (e) {
    return { status: 400, json: { error: "shape", message: e.message } };
  }
  await store.put(JSON.stringify(data));
  return { status: 200, json: { ok: true, count: data.members.length, at: data.at } };
}
