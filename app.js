"use strict";

// Official Federal PSC 2080/10/22 Paper I weights (total = 50 MCQs = 100 marks)
const EXAM_DATE_ISO = "2027-02-20"; // Falgun 8, 2083 BS (Saturday)
const MOCK_SECONDS = 45 * 60;
const LEITNER_DAYS = { 1: 1, 2: 3, 3: 7, 4: 16 };
const NEG_PENALTY = 0.4; // 20% of 2 marks
const MARK_PER_Q = 2;

const UNITS = [
  { code: "IA",  name: "General Awareness",  target: 10, weight: 0.20, part: "I" },
  { code: "IB",  name: "Public Management",  target: 10, weight: 0.20, part: "I" },
  { code: "U03", name: "Med / Surg Nursing", target: 6,  weight: 0.12, part: "II" },
  { code: "U04", name: "Community Health",   target: 5,  weight: 0.10, part: "II" },
  { code: "U01", name: "Fundamentals",       target: 4,  weight: 0.08, part: "II" },
  { code: "U02", name: "Applied Science",    target: 4,  weight: 0.08, part: "II" },
  { code: "U05", name: "Midwifery",          target: 3,  weight: 0.06, part: "II" },
  { code: "U06", name: "Gynaecology",        target: 2,  weight: 0.04, part: "II" },
  { code: "U07", name: "Pediatrics",         target: 2,  weight: 0.04, part: "II" },
  { code: "U08", name: "Mental Health",      target: 2,  weight: 0.04, part: "II" },
  { code: "U09", name: "Nursing Mgmt",       target: 2,  weight: 0.04, part: "II" },
];
const UNIT_MAP = Object.fromEntries(UNITS.map((u) => [u.code, u]));
const KEYS = { imported: "sn_imported_questions", progress: "sn_progress", mocks: "sn_mocks", meta: "sn_meta", p2Done: "sn_p2_done" };
const VALID_ANSWERS = new Set(["A", "B", "C", "D"]);
const VALID_SCOPES = new Set(["shared", "federal", "gandaki"]);
const TRAP_RE = /\b(EXCEPT|NOT|FIRST|LEAST|MOST|IMMEDIATELY|HIGHEST)\b/g;

// ---- Safe storage helpers ----
function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    document.getElementById("storage-warning").hidden = true;
    return true;
  } catch (err) {
    const banner = document.getElementById("storage-warning");
    banner.textContent = "Browser storage is full — export a backup from Bank immediately. (" + (err?.name || "Error") + ")";
    banner.hidden = false;
    return false;
  }
}

function todayISO() {
  const d = new Date();
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 10);
}

function addDaysISO(iso, days) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function daysUntilExam() {
  const t = Date.parse(todayISO() + "T00:00:00Z");
  const e = Date.parse(EXAM_DATE_ISO + "T00:00:00Z");
  return Math.max(0, Math.round((e - t) / 86400000));
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) node.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children) {
    if (c != null) node.append(typeof c === "string" ? document.createTextNode(c) : c);
  }
  return node;
}

function appendStemWithTraps(target, stem) {
  target.textContent = "";
  let last = 0;
  for (const m of stem.matchAll(TRAP_RE)) {
    if (m.index > last) target.append(document.createTextNode(stem.slice(last, m.index)));
    target.append(el("span", { class: "trap-word", text: m[0] }));
    last = m.index + m[0].length;
  }
  if (last < stem.length) target.append(document.createTextNode(stem.slice(last)));
}

// ---- App state ----
let state = {
  scope: "federal+shared",
  p2Section: "all",
  imported: loadJSON(KEYS.imported, {}),
  progress: loadJSON(KEYS.progress, {}),
  mocks: loadJSON(KEYS.mocks, []),
  meta: loadJSON(KEYS.meta, { last_backup: null }),
  p2Done: loadJSON(KEYS.p2Done, {}),
  session: null,
  timerId: null,
  p2TimerId: null,
  p2Remaining: 0,
};

function mergedBank(includeDrafts = false) {
  const map = new Map();
  for (const q of window.BUILTIN_BANK || []) map.set(q.id, q);
  for (const [id, q] of Object.entries(state.imported)) map.set(id, q);
  return [...map.values()].filter((q) => includeDrafts || q.status === "active");
}

function scopedBank() {
  return mergedBank(false).filter((q) => {
    if (state.scope === "all") return true;
    if (state.scope === "gandaki") return q.scope === "gandaki" || q.scope === "shared";
    return q.scope === "federal" || q.scope === "shared";
  });
}

// ---- Leitner & Weak-Area Metrics ----
function recordAttempt(q, pick, conf, mode) {
  const today = todayISO();
  const prev = state.progress[q.id] || { box: 1, due: today, last_seen: null, history: [], flagged: false, flag_note: "" };
  const ok = pick === q.answer;
  let nextBox = 1;
  if (!ok) {
    nextBox = 1;
  } else if (conf === "guess") {
    nextBox = 1; // Lucky guesses never inflate mastery
  } else if (conf === "50-50") {
    nextBox = Math.min(2, prev.box + 1);
  } else {
    nextBox = Math.min(4, prev.box + 1);
  }
  const history = [...(prev.history || []), { ts: Date.now(), pick, ok, conf, mode }].slice(-5);
  state.progress[q.id] = {
    ...prev,
    box: nextBox,
    due: addDaysISO(today, LEITNER_DAYS[nextBox]),
    last_seen: today,
    history,
  };
  saveJSON(KEYS.progress, state.progress);
  return { ok, nextBox, due: state.progress[q.id].due };
}

function computeUnitStats(bank) {
  const byUnit = new Map(UNITS.map((u) => [u.code, { unit: u, totalQ: 0, attempts: 0, rawOk: 0, effOk: 0, due: 0 }]));
  const today = todayISO();
  for (const q of bank) {
    const row = byUnit.get(q.unit);
    if (!row) continue;
    row.totalQ++;
    const p = state.progress[q.id];
    if (p) {
      if (p.due <= today) row.due++;
      for (const h of (p.history || []).slice(-3)) {
        row.attempts++;
        if (h.ok) {
          row.rawOk++;
          if (h.conf === "sure") row.effOk += 1;
          else if (h.conf === "50-50") row.effOk += 0.5;
        }
      }
    }
  }
  return [...byUnit.values()].map((r) => {
    const effAcc = r.attempts ? r.effOk / r.attempts : null;
    const rawAcc = r.attempts ? r.rawOk / r.attempts : null;
    const weakness = effAcc === null ? r.unit.weight * 0.5 : r.unit.weight * (1 - effAcc);
    let band = "low";
    if (r.attempts < 3) band = "nodata";
    else if (weakness > 0.04) band = "red";
    else if (weakness >= 0.02) band = "amber";
    else band = "green";
    return { ...r, effAcc, rawAcc, weakness, band };
  });
}

function computeStreak() {
  const days = new Set();
  for (const p of Object.values(state.progress)) {
    if (p.last_seen) days.add(p.last_seen);
    for (const h of p.history || []) {
      const off = new Date(h.ts).getTimezoneOffset() * 60000;
      days.add(new Date(h.ts - off).toISOString().slice(0, 10));
    }
  }
  let streak = 0;
  let cursor = todayISO();
  if (!days.has(cursor)) cursor = addDaysISO(cursor, -1);
  while (days.has(cursor)) {
    streak++;
    cursor = addDaysISO(cursor, -1);
  }
  return streak;
}

// ---- Dialog helpers ----
function showInfo(title, lines) {
  const dlg = document.getElementById("dlg-info");
  document.getElementById("dlg-info-title").textContent = title;
  const body = document.getElementById("dlg-info-body");
  body.textContent = "";
  for (const l of lines) body.append(el("p", { text: l, class: "hint" }));
  dlg.showModal();
}

function showConfirm(title, message, okLabel = "Confirm") {
  return new Promise((resolve) => {
    const dlg = document.getElementById("dlg-confirm");
    document.getElementById("dlg-confirm-title").textContent = title;
    document.getElementById("dlg-confirm-body").textContent = message;
    document.getElementById("dlg-confirm-ok").textContent = okLabel;
    dlg.returnValue = "";
    dlg.addEventListener("close", () => {
      const v = dlg.returnValue;
      dlg.returnValue = "";
      resolve(v === "ok");
    }, { once: true });
    dlg.showModal();
  });
}

// ---- Navigation ----
function switchView(name) {
  stopQuizTimer();
  for (const sec of document.querySelectorAll(".view")) sec.hidden = sec.id !== `view-${name}`;
  for (const btn of document.querySelectorAll(".nav-btn")) {
    const active = btn.dataset.view === name || (name === "quiz" && btn.dataset.view === "home");
    btn.classList.toggle("is-active", active);
  }
  if (name === "home") renderHome();
  if (name === "lab" && window.renderStudyLab) window.renderStudyLab();
  if (name === "paper2") renderPaper2();
  if (name === "dashboard") renderDashboard();
  if (name === "bank") renderBankView();
  window.scrollTo({ top: 0, behavior: "instant" });
}

// ---- Render Home ----
function renderHome() {
  const bank = scopedBank();
  const today = todayISO();
  const dueCount = bank.filter((q) => state.progress[q.id] && state.progress[q.id].due <= today).length;
  const left = daysUntilExam();

  document.getElementById("countdown-badge").textContent = `${left} days to Falgun 8, 2083 (Feb 20, 2027)`;
  document.getElementById("stat-due").textContent = dueCount;
  document.getElementById("stat-streak").textContent = computeStreak() + "d";
  document.getElementById("stat-bank").textContent = bank.length;
  document.getElementById("stat-days").textContent = left;

  const warn = document.getElementById("backup-warning");
  const hasAttempts = Object.keys(state.progress).length > 0;
  const staleBackup = !state.meta.last_backup || state.meta.last_backup < addDaysISO(today, -7);
  warn.hidden = !(hasAttempts && staleBackup);

  const stats = computeUnitStats(bank);
  const grid = document.getElementById("unit-grid");
  grid.textContent = "";
  for (const u of UNITS) {
    const st = stats.find((s) => s.unit.code === u.code);
    const badgeCls = st.band === "red" ? "pill-bad" : st.band === "amber" ? "pill-warn" : st.band === "green" ? "pill-ok" : "pill-muted";
    const pct = st.effAcc === null ? "new" : `${Math.round(st.effAcc * 100)}%`;
    const btn = el("button", {
      type: "button",
      class: "unit-card",
      onclick: () => startUnitDrill(u.code),
    },
      el("div", { class: "unit-top" },
        el("span", { class: "unit-code", text: u.code }),
        el("span", { class: `pill ${badgeCls}`, text: pct }),
      ),
      el("span", { class: "unit-name", text: u.name }),
      el("span", { class: "unit-meta", text: `${st.totalQ} Qs · Mock ${u.target} Q` }),
    );
    grid.append(btn);
  }
}

// ---- Session Builders ----
function startDailySession(targetCount, reviewCap) {
  const bank = scopedBank();
  if (!bank.length) { showInfo("No questions", ["Import a question JSON file in Bank first."]); return; }
  const today = todayISO();
  const due = shuffle(bank.filter((q) => state.progress[q.id]?.due <= today)).sort((a, b) => (state.progress[a.id].box - state.progress[b.id].box)).slice(0, reviewCap);
  const chosenIds = new Set(due.map((q) => q.id));

  const stats = computeUnitStats(bank).sort((a, b) => b.weakness - a.weakness);
  const remainingPool = bank.filter((q) => !chosenIds.has(q.id));
  const unseen = shuffle(remainingPool.filter((q) => !state.progress[q.id]));
  const weakUnitCodes = new Set(stats.slice(0, 4).map((s) => s.unit.code));

  const picks = [...due];
  // Prioritize Part I / weak-unit unseen items first
  const priorityUnseen = unseen.filter((q) => weakUnitCodes.has(q.unit) || q.part === "I");
  const otherUnseen = unseen.filter((q) => !weakUnitCodes.has(q.unit) && q.part !== "I");
  for (const q of [...priorityUnseen, ...otherUnseen, ...shuffle(remainingPool.filter((q) => state.progress[q.id]))]) {
    if (picks.length >= targetCount) break;
    if (!chosenIds.has(q.id)) {
      picks.push(q);
      chosenIds.add(q.id);
    }
  }
  launchQuiz({ mode: "daily", questions: shuffle(picks), title: targetCount <= 25 ? "Shift Floor" : "Daily Target" });
}

function startUnitDrill(unitCode) {
  const pat = document.getElementById("pattern-filter").value;
  let pool = scopedBank().filter((q) => q.unit === unitCode);
  if (pat !== "all") pool = pool.filter((q) => q.pattern === pat);
  if (!pool.length) {
    showInfo("No matching questions", [`No ${unitCode} questions match pattern "${pat}". Switch pattern to "All patterns" or import more questions.`]);
    return;
  }
  launchQuiz({ mode: "unit", questions: shuffle(pool).slice(0, 20), title: `${unitCode} Drill` });
}

function startMockExam() {
  const bank = scopedBank();
  const picked = [];
  const used = new Set();
  for (const u of UNITS) {
    // Prefer unseen questions first so 4–5 consecutive mock sets give fresh items!
    const allUnit = bank.filter((q) => q.unit === u.code);
    const unseen = shuffle(allUnit.filter((q) => !state.progress[q.id]));
    const seen = shuffle(allUnit.filter((q) => state.progress[q.id]));
    for (const q of [...unseen, ...seen].slice(0, u.target)) {
      picked.push(q);
      used.add(q.id);
    }
  }
  if (!picked.length) { showInfo("No questions", ["Bank is empty."]); return; }
  // Top up only if bank is short in some unit
  if (picked.length < 50) {
    for (const q of shuffle(bank.filter((x) => !used.has(x.id)))) {
      if (picked.length >= 50) break;
      picked.push(q);
    }
  }
  const note = picked.length < 50 ? ` (Only ${picked.length} Qs available in bank)` : "";
  launchQuiz({ mode: "mock", questions: picked, title: "50-Q Timed Mock" + note });
}

// ---- Quiz Runner ----
function stopQuizTimer() {
  if (state.timerId) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
}

function fmtClock(sec) {
  const s = Math.max(0, sec);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function launchQuiz({ mode, questions, title, reviewMode = false }) {
  stopQuizTimer();
  state.session = {
    mode, title, reviewMode,
    questions,
    index: 0,
    conf: "sure",
    answers: {},      // { [q.id]: { pick, conf, ok, nextBox, due } }
    startedAt: Date.now(),
    remaining: MOCK_SECONDS,
    finished: false,
  };
  for (const sec of document.querySelectorAll(".view")) sec.hidden = sec.id !== "view-quiz";
  for (const btn of document.querySelectorAll(".nav-btn")) btn.classList.toggle("is-active", btn.dataset.view === "home");
  document.getElementById("quiz-summary").hidden = true;
  document.getElementById("quiz-card").hidden = false;
  document.getElementById("btn-quiz-finish").hidden = mode !== "mock";
  document.getElementById("quiz-timer").hidden = mode !== "mock";
  document.getElementById("mock-palette").hidden = mode !== "mock";

  if (mode === "mock") {
    const tEl = document.getElementById("quiz-timer");
    tEl.textContent = fmtClock(state.session.remaining);
    tEl.classList.remove("is-urgent");
    state.timerId = setInterval(() => {
      state.session.remaining--;
      tEl.textContent = fmtClock(state.session.remaining);
      if (state.session.remaining <= 300) tEl.classList.add("is-urgent");
      if (state.session.remaining <= 0) {
        stopQuizTimer();
        finalizeMock();
      }
    }, 1000);
  }
  renderCurrentQuestion();
}

function renderCurrentQuestion() {
  const s = state.session;
  if (!s) return;
  const q = s.questions[s.index];
  const isMock = s.mode === "mock";
  const ans = s.answers[q.id];

  document.getElementById("quiz-progress").textContent = `${s.index + 1} / ${s.questions.length} · ${s.title}`;
  document.getElementById("quiz-bar").style.width = `${((s.index + 1) / s.questions.length) * 100}%`;
  document.getElementById("q-unit").textContent = q.unit;
  document.getElementById("q-subtopic").textContent = q.subtopic;
  document.getElementById("q-pattern").textContent = q.pattern.replace("_", " ");
  const prog = state.progress[q.id];
  const boxEl = document.getElementById("q-box");
  if (prog && !isMock) {
    boxEl.textContent = `Box ${prog.box}`;
    boxEl.hidden = false;
  } else {
    boxEl.hidden = true;
  }

  appendStemWithTraps(document.getElementById("q-stem"), q.stem);

  const activeConf = ans?.conf || s.conf;
  for (const b of document.querySelectorAll(".conf-btn")) {
    b.classList.toggle("is-active", b.dataset.conf === activeConf);
    b.disabled = !isMock && Boolean(ans);
  }

  const optsDiv = document.getElementById("q-options");
  optsDiv.textContent = "";
  for (const key of ["A", "B", "C", "D"]) {
    let cls = "opt-btn";
    if (isMock && ans?.pick === key) cls += " is-selected";
    if (!isMock && ans) {
      if (key === q.answer) cls += " is-correct";
      else if (key === ans.pick && !ans.ok) cls += " is-wrong";
    }
    const btn = el("button", {
      type: "button",
      class: cls,
      disabled: !isMock && Boolean(ans),
      onclick: () => handlePick(key),
    },
      el("span", { class: "opt-key", text: key }),
      el("span", { text: q.options[key] }),
    );
    optsDiv.append(btn);
  }

  const fb = document.getElementById("q-feedback");
  if (!isMock && ans) {
    fb.hidden = false;
    fb.className = "feedback " + (ans.ok ? "fb-ok" : "fb-bad");
    const verdict = ans.ok
      ? `Correct (${q.answer}) · +2.0 marks` + (ans.conf === "guess" ? " · Lucky Guess → Box 1" : ` · Box ${ans.nextBox} (due ${ans.due})`)
      : `Wrong (you picked ${ans.pick}, answer is ${q.answer}) · −0.40 marks · Box 1 (due tomorrow)`;
    document.getElementById("fb-verdict").textContent = verdict;
    document.getElementById("fb-explanation").textContent = q.explanation;
    document.getElementById("fb-meta").textContent = `Source: ${q.source} · Verified: ${q.verified_by || "untagged"}`;
  } else {
    fb.hidden = true;
  }

  document.getElementById("btn-prev").hidden = !(isMock && s.index > 0);
  document.getElementById("btn-clear").hidden = !(isMock && Boolean(ans));
  const nextBtn = document.getElementById("btn-next");
  if (isMock) {
    nextBtn.hidden = false;
    nextBtn.textContent = s.index === s.questions.length - 1 ? "Submit Mock" : "Next →";
  } else {
    nextBtn.hidden = !ans;
    nextBtn.textContent = s.index === s.questions.length - 1 ? "Finish Session" : "Next →";
  }
  document.getElementById("btn-flag").textContent = state.progress[q.id]?.flagged ? "Flagged" : "Flag error";

  if (isMock) renderMockPalette();
}

function renderMockPalette() {
  const s = state.session;
  const pal = document.getElementById("mock-palette");
  pal.textContent = "";
  s.questions.forEach((q, idx) => {
    const cls = "pal-btn" + (s.answers[q.id] ? " is-answered" : "") + (idx === s.index ? " is-current" : "");
    pal.append(el("button", {
      type: "button",
      class: cls,
      text: String(idx + 1),
      "aria-label": `Question ${idx + 1}${s.answers[q.id] ? " answered" : " blank"}`,
      onclick: () => { s.index = idx; renderCurrentQuestion(); },
    }));
  });
}

function handlePick(key) {
  const s = state.session;
  if (!s || s.finished) return;
  const q = s.questions[s.index];
  if (s.mode === "mock") {
    s.answers[q.id] = { pick: key, conf: s.conf };
    renderCurrentQuestion();
    return;
  }
  if (s.answers[q.id]) return;
  const res = recordAttempt(q, key, s.conf, s.mode);
  s.answers[q.id] = { pick: key, conf: s.conf, ...res };
  renderCurrentQuestion();
}

async function advanceQuiz() {
  const s = state.session;
  if (!s) return;
  if (s.index < s.questions.length - 1) {
    s.index++;
    s.conf = "sure";
    renderCurrentQuestion();
    return;
  }
  if (s.mode === "mock") {
    const blank = s.questions.length - Object.keys(s.answers).length;
    const ok = await showConfirm("Submit Mock Exam?", `${Object.keys(s.answers).length} answered, ${blank} left blank. Negative marking (−0.40 per wrong) applies.`, "Submit Mock");
    if (ok) finalizeMock();
  } else {
    showPracticeSummary();
  }
}

function showPracticeSummary() {
  const s = state.session;
  s.finished = true;
  let correct = 0, wrong = 0, guessRight = 0;
  const missed = [];
  for (const q of s.questions) {
    const a = s.answers[q.id];
    if (!a) continue;
    if (a.ok) { correct++; if (a.conf === "guess") guessRight++; }
    else { wrong++; missed.push(q); }
  }
  const score = (correct * MARK_PER_Q - wrong * NEG_PENALTY).toFixed(1);
  const sum = document.getElementById("quiz-summary");
  sum.textContent = "";
  sum.append(
    el("h2", { text: `${s.title} Complete` }),
    el("div", { class: "summary-grid" },
      el("div", { class: "sum-box" }, el("strong", { text: `${score}` }), el("span", { text: "Net Marks" })),
      el("div", { class: "sum-box" }, el("strong", { text: `${correct}` }), el("span", { text: "Correct" })),
      el("div", { class: "sum-box" }, el("strong", { text: `${wrong}` }), el("span", { text: "Wrong" })),
      el("div", { class: "sum-box" }, el("strong", { text: `${guessRight}` }), el("span", { text: "Lucky Guesses" })),
    ),
    el("div", { class: "btn-row" },
      missed.length ? el("button", {
        type: "button", class: "btn-primary", text: `Retry ${missed.length} Missed`,
        onclick: () => launchQuiz({ mode: "unit", questions: shuffle(missed), title: "Missed Review" }),
      }) : null,
      el("button", { type: "button", class: "btn-ghost", text: "Back to Practice", onclick: () => switchView("home") }),
      el("button", { type: "button", class: "btn-secondary", text: "Open Dashboard", onclick: () => switchView("dashboard") }),
    ),
  );
  document.getElementById("quiz-card").hidden = true;
  sum.hidden = false;
}

function finalizeMock() {
  stopQuizTimer();
  const s = state.session;
  s.finished = true;
  let correct = 0, wrong = 0, blank = 0;
  const confStats = { sure: [0, 0], "50-50": [0, 0], guess: [0, 0] };
  const byUnit = {};
  const missed = [];

  for (const q of s.questions) {
    byUnit[q.unit] = byUnit[q.unit] || [0, 0];
    byUnit[q.unit][1]++;
    const a = s.answers[q.id];
    if (!a) { blank++; continue; }
    const res = recordAttempt(q, a.pick, a.conf, "mock");
    confStats[a.conf][1]++;
    if (res.ok) { correct++; byUnit[q.unit][0]++; confStats[a.conf][0]++; }
    else { wrong++; missed.push(q); }
  }
  const negativeLost = +(wrong * NEG_PENALTY).toFixed(2);
  const score = +(correct * MARK_PER_Q - negativeLost).toFixed(2);
  const elapsed = Math.round((Date.now() - s.startedAt) / 1000);

  state.mocks.unshift({
    id: `mock-${todayISO()}-${Date.now()}`,
    date: todayISO(),
    scope: state.scope,
    duration_sec: Math.min(MOCK_SECONDS, elapsed),
    total_q: s.questions.length,
    correct, wrong, blank, score, negative_lost: negativeLost, by_unit: byUnit,
  });
  state.mocks = state.mocks.slice(0, 30);
  saveJSON(KEYS.mocks, state.mocks);

  const sum = document.getElementById("quiz-summary");
  sum.textContent = "";
  const pct = (arr) => arr[1] ? `${Math.round((arr[0] / arr[1]) * 100)}% (${arr[0]}/${arr[1]})` : "—";
  sum.append(
    el("h2", { text: `Mock Result: ${score} / ${s.questions.length * 2}` }),
    el("p", { class: "hint", text: `Pass mark: 40/100 · Target: 75–85+ · Time used: ${fmtClock(elapsed)}` }),
    el("div", { class: "summary-grid" },
      el("div", { class: "sum-box" }, el("strong", { text: String(correct) }), el("span", { text: "Correct (+2)" })),
      el("div", { class: "sum-box" }, el("strong", { text: String(wrong) }), el("span", { text: "Wrong (−0.4)" })),
      el("div", { class: "sum-box" }, el("strong", { text: String(blank) }), el("span", { text: "Blank (0)" })),
      el("div", { class: "sum-box" }, el("strong", { text: `−${negativeLost}` }), el("span", { text: "Neg. Lost" })),
    ),
    el("p", { class: "hint", text: `Accuracy by confidence — Sure: ${pct(confStats.sure)} · 50-50: ${pct(confStats["50-50"])} · Guess: ${pct(confStats.guess)}` }),
    el("div", { class: "btn-row", style: "margin-top:0.75rem" },
      missed.length ? el("button", {
        type: "button", class: "btn-primary", text: `Review ${missed.length} Missed`,
        onclick: () => launchQuiz({ mode: "unit", questions: missed, title: "Mock Missed Review" }),
      }) : null,
      el("button", { type: "button", class: "btn-secondary", text: "Open Dashboard", onclick: () => switchView("dashboard") }),
      el("button", { type: "button", class: "btn-ghost", text: "Done", onclick: () => switchView("home") }),
    ),
  );
  document.getElementById("quiz-card").hidden = true;
  document.getElementById("mock-palette").hidden = true;
  document.getElementById("btn-quiz-finish").hidden = true;
  document.getElementById("quiz-timer").hidden = true;
  sum.hidden = false;
}

// ---- Paper II ----
function stopP2Timer() {
  if (state.p2TimerId) {
    clearInterval(state.p2TimerId);
    state.p2TimerId = null;
  }
  document.getElementById("p2-timer-bar").hidden = true;
}

function startP2Timer(label, mins) {
  stopP2Timer();
  state.p2Remaining = mins * 60;
  document.getElementById("p2-timer-label").textContent = label;
  const val = document.getElementById("p2-timer-val");
  val.textContent = fmtClock(state.p2Remaining);
  val.classList.remove("is-urgent");
  document.getElementById("p2-timer-bar").hidden = false;
  state.p2TimerId = setInterval(() => {
    state.p2Remaining--;
    val.textContent = fmtClock(state.p2Remaining);
    if (state.p2Remaining <= 60) val.classList.add("is-urgent");
    if (state.p2Remaining <= 0) stopP2Timer();
  }, 1000);
}

function renderPaper2Blueprint() {
  const box = document.getElementById("p2-blueprint");
  if (!box) return;
  const all = window.PAPER2_PROMPTS || [];
  const doneCount = all.filter((p) => state.p2Done[p.id]).length;
  box.textContent = "";
  box.append(
    el("div", { class: "section-head", style: "margin:0" },
      el("h3", { style: "margin:0", text: "Exam-Day Blueprint & Answer Skeleton" }),
      el("span", { class: "pill pill-ok", text: `Practiced: ${doneCount} / ${all.length}` }),
    ),
    el("p", { class: "hint", text: "Falgun 8, 2083: Paper I (1:00–1:45 PM) → 30m break → Paper II (2:15–4:30 PM, 135 min, pass 40/100). NEVER mix Section A & B answers — use separate booklets!" }),
    el("div", { class: "table-wrapper", tabindex: "0", role: "region", "aria-label": "Paper II structure" },
      el("table", { class: "weak-table" },
        el("thead", {}, el("tr", {}, el("th", { text: "Booklet" }), el("th", { text: "Units" }), el("th", { text: "Format" }), el("th", { text: "Time Budget" }))),
        el("tbody", {},
          el("tr", {}, el("th", { scope: "row", text: "Booklet A (Sec A)" }), el("td", { text: "U01–U04" }), el("td", { text: "6×5 + 2×10 = 50 marks" }), el("td", { text: "67 min (36m + 26m + 5m check)" })),
          el("tr", {}, el("th", { scope: "row", text: "Booklet B (Sec B)" }), el("td", { text: "U05–U09" }), el("td", { text: "6×5 + 2×10 = 50 marks" }), el("td", { text: "67 min (36m + 26m + 5m check)" })),
        ),
      ),
    ),
    el("div", { class: "two-col" },
      el("div", { class: "lab-detail" },
        el("strong", { text: "5-Mark Skeleton (6 min)" }),
        el("p", { class: "hint", style: "margin:0.2rem 0 0", text: "1) Crisp 1–2 line definition (1m) → 2) 5–6 headed bullets or mini table (3m) → 3) 1 Nepal protocol/safety pearl (1m)." }),
      ),
      el("div", { class: "lab-detail" },
        el("strong", { text: "10-Mark Skeleton (13 min)" }),
        el("p", { class: "hint", style: "margin:0.2rem 0 0", text: "1) Def & causes (2m) → 2) Features/Dx or table/diagram (2m) → 3) Priority nursing mgmt / ADPIE (4m) → 4) Health edu & Nepal context (2m)." }),
      ),
    ),
  );
}

function renderPaper2() {
  renderPaper2Blueprint();
  const list = document.getElementById("p2-list");
  list.textContent = "";
  const items = (window.PAPER2_PROMPTS || []).filter((p) => state.p2Section === "all" || p.section === state.p2Section);
  for (const p of items) {
    const isDone = !!state.p2Done[p.id];
    const outline = el("div", { hidden: true });
    outline.append(
      el("ul", { class: "p2-points" }, ...p.key_points.map((pt) => el("li", { text: pt }))),
      p.nepal_context_tip ? el("p", { class: "hint", text: `Nepal Tip: ${p.nepal_context_tip}` }) : null,
    );
    const toggleBtn = el("button", {
      type: "button", class: "btn-secondary btn-sm", text: "Show Model Outline",
      onclick: () => {
        const show = outline.hidden;
        outline.hidden = !show;
        toggleBtn.textContent = show ? "Hide Outline" : "Show Model Outline";
      },
    });
    const doneBtn = el("button", {
      type: "button", class: isDone ? "btn-secondary btn-sm" : "btn-ghost btn-sm",
      text: isDone ? "✓ Practiced" : "Mark Practiced",
      onclick: () => {
        if (state.p2Done[p.id]) delete state.p2Done[p.id];
        else state.p2Done[p.id] = todayISO();
        saveJSON(KEYS.p2Done, state.p2Done);
        renderPaper2();
      },
    });
    list.append(el("article", { class: isDone ? "card stack-sm p2-done" : "card stack-sm" },
      el("div", { class: "pill-row" },
        el("span", { class: "pill", text: `Section ${p.section}` }),
        el("span", { class: "pill pill-muted", text: p.unit }),
        el("span", { class: "pill pill-warn", text: `${p.marks} marks · ${p.time_min || (p.marks === 5 ? 6 : 13)} min` }),
        isDone ? el("span", { class: "pill pill-ok", text: "Practiced" }) : null,
      ),
      el("p", { class: "stem", style: "margin:0.15rem 0 0.4rem", text: p.prompt }),
      el("div", { class: "btn-row" },
        el("button", { type: "button", class: "btn-primary btn-sm", text: `Start ${p.time_min || 6}m Timer`, onclick: () => startP2Timer(`${p.unit} (${p.marks}m)`, p.time_min || 6) }),
        toggleBtn,
        doneBtn,
      ),
      outline,
    ));
  }
}

// ---- Dashboard ----
function renderDashboard() {
  const bank = scopedBank();
  const stats = computeUnitStats(bank).sort((a, b) => b.weakness - a.weakness);
  const tbody = document.getElementById("weakness-tbody");
  tbody.textContent = "";
  for (const s of stats) {
    const labelMap = { red: ["Red — Priority", "pill-bad"], amber: ["Amber — Rotate", "pill-warn"], green: ["Green — Maintain", "pill-ok"], nodata: ["Low data", "pill-muted"] };
    const [lbl, cls] = labelMap[s.band];
    tbody.append(el("tr", {},
      el("th", { scope: "row", text: `${s.unit.code} · ${s.unit.name}` }),
      el("td", { text: `${Math.round(s.unit.weight * 100)}%` }),
      el("td", { text: String(s.attempts) }),
      el("td", { text: s.effAcc === null ? "—" : `${Math.round(s.effAcc * 100)}%` }),
      el("td", { text: s.rawAcc === null ? "—" : `${Math.round(s.rawAcc * 100)}%` }),
      el("td", {}, el("span", { class: `pill ${cls}`, text: lbl })),
      el("td", {}, el("button", { type: "button", class: "btn-ghost btn-sm", text: "Drill", onclick: () => startUnitDrill(s.unit.code) })),
    ));
  }

  const mh = document.getElementById("mock-history");
  mh.textContent = "";
  if (!state.mocks.length) {
    mh.append(el("p", { class: "hint", text: "No timed mocks yet. Run a 50-Q Mock from Practice!" }));
  } else {
    for (const m of state.mocks.slice(0, 8)) {
      const maxM = m.total_q * 2;
      const pct = Math.max(0, Math.min(100, Math.round((m.score / maxM) * 100)));
      mh.append(el("div", { class: "hist-row" },
        el("div", { class: "hist-top" },
          el("span", { text: `${m.date} (${m.correct}✓ ${m.wrong}✗ ${m.blank}—)` }),
          el("strong", { text: `${m.score} / ${maxM}` }),
        ),
        el("div", { class: "bar-bg" }, el("div", { class: "bar-fg", style: `width:${pct}%` })),
      ));
    }
  }

  const fl = document.getElementById("flagged-list");
  fl.textContent = "";
  const flaggedIds = Object.entries(state.progress).filter(([, p]) => p.flagged);
  if (!flaggedIds.length) {
    fl.append(el("p", { class: "hint", text: "No flagged questions." }));
  } else {
    for (const [id, p] of flaggedIds) {
      fl.append(el("div", { class: "hist-row" },
        el("div", { class: "hist-top" },
          el("strong", { text: id }),
          el("button", {
            type: "button", class: "btn-ghost btn-sm", text: "Clear",
            onclick: () => { state.progress[id].flagged = false; saveJSON(KEYS.progress, state.progress); renderDashboard(); },
          }),
        ),
        el("span", { class: "hint", text: p.flag_note || "(no note)" }),
      ));
    }
  }
}

// ---- Bank & Backup ----
function renderBankView() {
  document.getElementById("imported-count").textContent = `Imported local questions: ${Object.keys(state.imported).length}`;
  document.getElementById("backup-meta").textContent = `Last backup: ${state.meta.last_backup || "never"}`;
}

function validateImportedQuestion(q, includeDrafts) {
  if (!q || typeof q !== "object") return "Not an object";
  for (const k of ["id", "unit", "stem", "options", "answer", "explanation"]) {
    if (!q[k]) return `Missing '${k}'`;
  }
  if (!UNIT_MAP[q.unit]) return `Invalid unit '${q.unit}'`;
  if (!VALID_ANSWERS.has(q.answer)) return `Answer must be uppercase A–D`;
  if (typeof q.options !== "object" || ![..."ABCD"].every((k) => String(q.options[k] || "").trim())) {
    return "Options must contain non-empty uppercase A, B, C, D";
  }
  if (q.scope && !VALID_SCOPES.has(q.scope)) return `Invalid scope '${q.scope}'`;
  if (q.source_type === "ai_draft_unverified" && q.status === "active") return "Unverified AI draft cannot be active";
  if (q.status === "draft" && !includeDrafts) return "SKIP_DRAFT";
  return null;
}

async function handleImportBank(file) {
  if (!file) return;
  const includeDrafts = document.getElementById("chk-include-drafts").checked;
  try {
    const raw = JSON.parse(await file.text());
    const arr = Array.isArray(raw) ? raw : [raw];
    let added = 0, updated = 0, skippedDraft = 0;
    const errors = [];
    for (const [i, q] of arr.entries()) {
      const err = validateImportedQuestion(q, includeDrafts);
      if (err === "SKIP_DRAFT") { skippedDraft++; continue; }
      if (err) { errors.push(`#${i + 1} (${q?.id || "?"}): ${err}`); continue; }
      const normalized = {
        scope: "shared", paper: "P1", part: q.unit.startsWith("I") ? "I" : "II",
        subject: UNIT_MAP[q.unit].name, subtopic: "general", source: "local-import",
        source_type: "paid_personal_import", difficulty: "medium", pattern: "recall",
        status: "active", ...q,
      };
      if (state.imported[normalized.id]) updated++; else added++;
      state.imported[normalized.id] = normalized;
    }
    saveJSON(KEYS.imported, state.imported);
    renderBankView();
    showInfo("Import Summary", [
      `Added: ${added} · Updated: ${updated} · Drafts skipped: ${skippedDraft} · Rejected: ${errors.length}`,
      ...errors.slice(0, 6),
    ]);
  } catch (e) {
    showInfo("Import Failed", ["File is not valid JSON: " + (e?.message || e)]);
  }
}

function exportBackup() {
  const payload = {
    version: 2,
    exported_at: todayISO(),
    imported: state.imported,
    progress: state.progress,
    mocks: state.mocks,
    p2Done: state.p2Done,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `sanghiya-nurse-backup-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  state.meta.last_backup = todayISO();
  saveJSON(KEYS.meta, state.meta);
  renderBankView();
}

async function handleRestoreBackup(file) {
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (typeof data.progress !== "object" || !data.progress) throw new Error("Missing progress object");
    state.progress = { ...state.progress, ...data.progress };
    if (data.imported && typeof data.imported === "object") state.imported = { ...state.imported, ...data.imported };
    if (data.p2Done && typeof data.p2Done === "object") state.p2Done = { ...state.p2Done, ...data.p2Done };
    if (Array.isArray(data.mocks)) {
      const seen = new Set(state.mocks.map((m) => m.id));
      state.mocks = [...state.mocks, ...data.mocks.filter((m) => m.id && !seen.has(m.id))].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
    }
    saveJSON(KEYS.progress, state.progress);
    saveJSON(KEYS.imported, state.imported);
    saveJSON(KEYS.mocks, state.mocks);
    saveJSON(KEYS.p2Done, state.p2Done);
    renderBankView();
    showInfo("Backup Restored", [`Merged ${Object.keys(data.progress).length} question records.`]);
  } catch (e) {
    showInfo("Restore Failed", [String(e?.message || e)]);
  }
}

// ---- Wire Events ----
document.querySelectorAll(".nav-btn").forEach((btn) => btn.addEventListener("click", () => switchView(btn.dataset.view)));
document.querySelectorAll("[data-scope]").forEach((btn) => btn.addEventListener("click", () => {
  state.scope = btn.dataset.scope;
  document.querySelectorAll("[data-scope]").forEach((b) => b.classList.toggle("is-active", b === btn));
  renderHome();
}));
document.querySelectorAll("[data-p2]").forEach((btn) => btn.addEventListener("click", () => {
  state.p2Section = btn.dataset.p2;
  document.querySelectorAll("[data-p2]").forEach((b) => b.classList.toggle("is-active", b === btn));
  renderPaper2();
}));
document.querySelectorAll(".conf-btn").forEach((btn) => btn.addEventListener("click", () => {
  if (!state.session) return;
  state.session.conf = btn.dataset.conf;
  const q = state.session.questions[state.session.index];
  if (state.session.mode === "mock" && state.session.answers[q.id]) {
    state.session.answers[q.id].conf = btn.dataset.conf;
  }
  document.querySelectorAll(".conf-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
}));

document.getElementById("btn-mode-floor").addEventListener("click", () => startDailySession(25, 15));
document.getElementById("btn-mode-target").addEventListener("click", () => startDailySession(45, 20));
document.getElementById("btn-mode-mock").addEventListener("click", startMockExam);
document.getElementById("btn-quiz-exit").addEventListener("click", async () => {
  if (state.session?.mode === "mock" && !state.session.finished) {
    const ok = await showConfirm("Exit Mock?", "Leaving before submitting discards this mock attempt.", "Exit");
    if (!ok) return;
  }
  switchView("home");
});
document.getElementById("btn-quiz-finish").addEventListener("click", async () => {
  if (!state.session) return;
  const blank = state.session.questions.length - Object.keys(state.session.answers).length;
  if (await showConfirm("Submit Mock Exam?", `${Object.keys(state.session.answers).length} answered, ${blank} blank.`, "Submit Mock")) finalizeMock();
});
document.getElementById("btn-prev").addEventListener("click", () => {
  if (state.session && state.session.index > 0) { state.session.index--; renderCurrentQuestion(); }
});
document.getElementById("btn-clear").addEventListener("click", () => {
  if (!state.session) return;
  delete state.session.answers[state.session.questions[state.session.index].id];
  renderCurrentQuestion();
});
document.getElementById("btn-next").addEventListener("click", advanceQuiz);

document.getElementById("btn-flag").addEventListener("click", () => {
  const s = state.session;
  if (!s) return;
  const q = s.questions[s.index];
  const dlg = document.getElementById("dlg-flag");
  const note = document.getElementById("flag-note");
  note.value = state.progress[q.id]?.flag_note || "";
  dlg.returnValue = "";
  dlg.addEventListener("close", () => {
    if (dlg.returnValue === "save") {
      const prev = state.progress[q.id] || { box: 1, due: todayISO(), last_seen: null, history: [], flagged: false, flag_note: "" };
      state.progress[q.id] = { ...prev, flagged: true, flag_note: note.value.trim() };
      saveJSON(KEYS.progress, state.progress);
      document.getElementById("btn-flag").textContent = "Flagged";
    }
    dlg.returnValue = "";
  }, { once: true });
  dlg.showModal();
});

document.getElementById("p2-timer-stop").addEventListener("click", stopP2Timer);
document.getElementById("btn-drill-weak").addEventListener("click", () => {
  const top = computeUnitStats(scopedBank()).sort((a, b) => b.weakness - a.weakness)[0];
  if (top) startUnitDrill(top.unit.code);
});
document.getElementById("input-import-bank").addEventListener("change", (e) => { handleImportBank(e.target.files[0]); e.target.value = ""; });
document.getElementById("btn-export-backup").addEventListener("click", exportBackup);
document.getElementById("input-import-backup").addEventListener("change", (e) => { handleRestoreBackup(e.target.files[0]); e.target.value = ""; });
document.getElementById("btn-clear-imports").addEventListener("click", async () => {
  if (!Object.keys(state.imported).length) return;
  if (await showConfirm("Remove Imported Packs?", "This removes browser-imported questions only. Built-in bank and progress stay intact.", "Remove")) {
    state.imported = {};
    saveJSON(KEYS.imported, state.imported);
    renderBankView();
  }
});
document.getElementById("btn-reset-progress").addEventListener("click", async () => {
  if (await showConfirm("Reset ALL Progress?", "Export a backup first if you want to keep your Leitner boxes and mock scores.", "Reset Everything")) {
    state.progress = {};
    state.mocks = [];
    state.p2Done = {};
    saveJSON(KEYS.progress, state.progress);
    saveJSON(KEYS.mocks, state.mocks);
    saveJSON(KEYS.p2Done, state.p2Done);
    renderBankView();
  }
});

// Keyboard shortcuts on laptop during active quiz
document.addEventListener("keydown", (e) => {
  if (document.getElementById("view-quiz").hidden || !state.session || state.session.finished) return;
  if (document.querySelector("dialog[open]") || ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
  const keyMap = { a: "A", b: "B", c: "C", d: "D", "1": "A", "2": "B", "3": "C", "4": "D" };
  const mapped = keyMap[e.key.toLowerCase()];
  if (mapped) { e.preventDefault(); handlePick(mapped); }
  else if (e.key === "Enter" || e.key === "ArrowRight") {
    if (!document.getElementById("btn-next").hidden) { e.preventDefault(); advanceQuiz(); }
  }
});

// Initial render
renderHome();
