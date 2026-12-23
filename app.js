// dLang — учим слова каждый день: путь из уроков, квизы, карточки, повторения.
// Состояние — localStorage (dlang:v1), словари — data/<lang>.json,
// озвучка — audio/<lang>/<id>.mp3 (слово) и <id>x.mp3 (пример).

const FLAG_EN = '<svg class="flag" viewBox="0 0 60 42"><clipPath id="fuk"><rect width="60" height="42" rx="8"/></clipPath><g clip-path="url(#fuk)"><rect width="60" height="42" fill="#012169"/><path d="M0 0l60 42M60 0 0 42" stroke="#fff" stroke-width="9"/><path d="M0 0l60 42M60 0 0 42" stroke="#C8102E" stroke-width="3"/><path d="M30 0v42M0 21h60" stroke="#fff" stroke-width="13"/><path d="M30 0v42M0 21h60" stroke="#C8102E" stroke-width="7"/></g></svg>';
const FLAG_ES = '<svg class="flag" viewBox="0 0 60 42"><clipPath id="fes"><rect width="60" height="42" rx="8"/></clipPath><g clip-path="url(#fes)"><rect width="60" height="42" fill="#AA151B"/><rect y="10.5" width="60" height="21" fill="#F1BF00"/></g></svg>';
const FLAG_RU = '<svg class="flag" viewBox="0 0 60 42"><clipPath id="fru"><rect width="60" height="42" rx="8"/></clipPath><g clip-path="url(#fru)"><rect width="60" height="14" fill="#fff"/><rect y="14" width="60" height="14" fill="#0039A6"/><rect y="28" width="60" height="14" fill="#D52B1E"/></g><rect width="59" height="41" x=".5" y=".5" rx="7.5" fill="none" stroke="#e5e5e5"/></svg>';
const LANGS = {
  en: { name: 'Английский', in: 'на английском', flag: FLAG_EN, speech: 'en-US', levels: ['A1', 'A2', 'B1', 'B2'], total: '2351 слово', tip: 'decide — «дай сайд»: выбери сторону' },
  es: { name: 'Испанский', in: 'на испанском', flag: FLAG_ES, speech: 'es-ES', levels: ['A1', 'A2', 'B1'], total: '1070 слов', tip: 'la playa — «плайя»: пляж, где плавают' },
  // русский: редкие и старинные слова из книг; «перевод» здесь — толкование
  ru: {
    name: 'Русский', in: 'по-русски', flag: FLAG_RU, speech: 'ru-RU', levels: ['A2', 'B1', 'B2'], total: 'редкие слова из книг', tip: 'обшлаг — «об шлаг»: обшитый край рукава',
    levelNames: { A2: 'Знакомые', B1: 'Редкие', B2: 'Очень редкие' },
    levelInfo: { A2: ['Знакомые', 'Встречал, но не уверен в значении'], B1: ['Редкие', 'Книжные и старинные слова'], B2: ['Очень редкие', 'Узкие термины и архаизмы'] },
    ask: { choice: 'Что значит это слово?', reverse: 'Какое это слово?', type: 'Напиши слово' }, tLabel: 'Значение', noMatch: true,
  },
};
const LEVELS = ['A1', 'A2', 'B1', 'B2'];
const LEVEL_INFO = {
  A1: ['Новичок', 'Я только начинаю'],
  A2: ['Базовый', 'Знаю простые слова и фразы'],
  B1: ['Средний', 'Могу поговорить на бытовые темы'],
  B2: ['Продвинутый', 'Хочу добрать сложную лексику'],
};
const GOALS = [[5, 'Легко'], [10, 'Нормально'], [15, 'Серьёзно'], [20, 'Интенсивно'], [30, 'Марафон']];
const INTERVALS = [0, 1, 2, 4, 8, 16, 35, 90]; // дни до повторения на каждой ступени
const LEARNED = 4;                              // с этой ступени слово «изучено»
const LESSON_SIZE = 6;                          // новых слов в одном уроке
const UNIT_COLORS = ['green', 'purple', 'blue', 'orange', 'pink', 'teal'];
const MINE = { id: 'mine', name: 'Мои слова' };
const OLD = { id: 'old', name: 'Со старого сайта' };
const OLD_SITE = 'https://den-english-10000.tivishka.chatgpt.site/';

// ---------- утилиты ----------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); };
const dayKey = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a) => a[(Math.random() * a.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const jitter = (d) => (d <= 2 ? d : d + Math.round((Math.random() - 0.5) * d * 0.2));
function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
const words = (n) => `${n} ${plural(n, 'слово', 'слова', 'слов')}`;
const days = (n) => `${n} ${plural(n, 'день', 'дня', 'дней')}`;
const NOUN = { word: ['слово', 'слова', 'слов'], phrase: ['фраза', 'фразы', 'фраз'], verb: ['глагол', 'глагола', 'глаголов'] };
const count = (n, kind = 'word') => `${n} ${plural(n, ...NOUN[kind])}`;

// ---------- состояние ----------
const KEY = 'dlang:v1';
let S = load();

function blank() {
  return { v: 1, lang: null, langs: {}, streak: { count: 0, last: -1, best: 0 }, xp: {}, day: {}, settings: { autoplay: true, sound: true, slow: false } };
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.v === 1) return { ...blank(), ...s, settings: { ...blank().settings, ...s.settings } };
  } catch {}
  return blank();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
function LP(lang = S.lang) {
  return (S.langs[lang] ||= { level: null, daily: 10, words: {}, custom: [] });
}
function rec(id, create) {
  const all = LP().words;
  if (!all[id] && create) all[id] = { s: 0, due: 0 };
  return all[id];
}
function dayStat(t = today()) { return (S.day[dayKey(t)] ||= { n: 0, r: 0 }); }

// ---------- словари ----------
const DB = {};
const D = () => DB[S.lang];

async function loadLang(lang) {
  if (DB[lang]) return DB[lang];
  const res = await fetch(`data/${lang}.json?v=5`);
  if (!res.ok) throw new Error(`data/${lang}.json: ${res.status}`);
  const data = await res.json();
  DB[lang] = {
    cats: data.cats.map(([id, name]) => ({ id, name })),
    base: data.words.map(([id, w, ipa, pos, t, lvl, cat, ex, exr, col, note]) => ({ id, w, ipa, pos, t, lvl, cat, ex, exr, col, note, audio: true })),
  };
  indexLang(lang);
  if (lang === 'en') {
    try {
      const v = await (await fetch('data/verbs-en.json?v=2')).json();
      DB[lang].verbs = v.verbs.map(([id, v1, v2, v3, t, tier]) => ({ id, v1, v2, v3, t, tier, w: `${v1} – ${v2} – ${v3}`, src: `audio/en/verbs/${id}.mp3`, audio: true, verb: true }));
      DB[lang].vbById = new Map(DB[lang].verbs.map((v) => [v.id, v]));
    } catch {}
  }
  try {
    const ph = await (await fetch(`data/phrases-${lang}.json?v=2`)).json();
    DB[lang].phCats = ph.cats.map(([id, name]) => ({ id, name }));
    DB[lang].phrases = ph.items.map(([id, p, t, note, cat, lvl]) => ({ id, w: p, t, note, cat, lvl, src: `audio/${lang}/phrases/${id}.mp3`, audio: true, phrase: true }));
    DB[lang].phById = new Map(DB[lang].phrases.map((x) => [x.id, x]));
  } catch {}
  try { DB[lang].theory = await (await fetch(`data/theory-${lang}.json?v=2`)).json(); } catch { DB[lang].theory = []; }
  try { DB[lang].course = (await (await fetch(`data/course-${lang}.json?v=1`)).json()).levels; } catch { DB[lang].course = []; }
  await applyBundledImport(lang);
  return DB[lang];
}
function indexLang(lang = S.lang) {
  const db = DB[lang];
  if (!db) return;
  const custom = (LP(lang).custom || []).map((c) => ({ ...c, custom: true, audio: false, cat: c.cat || 'mine', lvl: c.lvl || '' }));
  db.words = [...custom, ...db.base];
  db.byId = new Map(db.words.map((w) => [w.id, w]));
  db.catMap = new Map([...db.cats, MINE, OLD].map((c) => [c.id, c]));
  db.path = null;
}
const W = (id) => D()?.byId.get(id);
const VB = (id) => D()?.vbById?.get(id);
const PH = (id) => D()?.phById?.get(id);
const anyWord = (id) => W(id) || VB(id) || PH(id);
const hasPhrases = () => !!D()?.phrases?.length;
const hasVerbs = () => !!D()?.verbs?.length;
const catName = (w) => (D().catMap.get(w.cat) || MINE).name;

function status(id) {
  const r = LP().words[id];
  if (!r || !r.s) return 'new';
  return r.s >= LEARNED ? 'learned' : 'learning';
}
const STATUS_NAME = { new: 'Новое', learning: 'Закрепляю', learned: 'Выучено' };
function counts(list = D().words) {
  const c = { new: 0, learning: 0, learned: 0, total: list.length };
  for (const w of list) c[status(w.id)]++;
  return c;
}

// ---------- уровни сложности ----------
const LEVEL_NAME = { A1: 'Лёгкие', A2: 'Средние', B1: 'Сложные', B2: 'Очень сложные' };
const levelName = (lv) => LANGS[S.lang].levelNames?.[lv] || LEVEL_NAME[lv];
const levelInfo = (lv, lang = S.lang) => LANGS[lang].levelInfo?.[lv] || LEVEL_INFO[lv];
const ask = (k) => LANGS[S.lang].ask?.[k];
const LEVEL_COLOR = { A1: 'green', A2: 'blue', B1: 'purple', B2: 'orange' };
const levelWords = (lv) => (lv === 'mine' ? D().words.filter((w) => w.custom && w.cat !== 'old') : D().base.filter((w) => w.lvl === lv));
const freshOf = (list) => list.filter((w) => status(w.id) === 'new').map((w) => w.id);
// уровень для главной кнопки: свой, а если в нём всё выучено — следующие по кругу
function mainLevel() {
  const lv = LANGS[S.lang].levels, start = Math.max(0, lv.indexOf(LP().level));
  return [...lv.slice(start), ...lv.slice(0, start)].find((l) => freshOf(levelWords(l)).length) || null;
}
// урок из случайных новых слов списка; если новых нет — прогон уже выученных
function learnFrom(list) {
  const fresh = shuffle(freshOf(list)).slice(0, LESSON_SIZE);
  if (fresh.length) return startLesson({ newIds: fresh, reviewIds: shuffle(dueIds()).slice(0, 4) });
  if (!list.length) return toast('Здесь пока нет слов');
  toast('Новых слов здесь не осталось — повторим выученные');
  startLesson({ reviewIds: shuffle(list.map((w) => w.id)).slice(0, 15), practice: true });
}
function learnMain() {
  const mine = levelWords('mine');
  if (freshOf(mine).length) return learnFrom(mine); // свои слова — в первую очередь
  const lv = mainLevel();
  if (lv) learnFrom(levelWords(lv));
  else toast('Все слова выучены!');
}
function dueIds() {
  const t = today(), all = LP().words, out = [];
  for (const id in all) if (all[id].s >= 1 && all[id].due <= t && W(id)) out.push(id);
  return out.sort((a, b) => all[a].due - all[b].due);
}

// ---------- интервальные повторения ----------
function introduce(id) {
  const r = rec(id, true);
  if (!r.s) { r.s = 1; r.due = today() + 1; r.first = today(); dayStat().n++; }
}
// force — режим «Закрепить»: верный ответ сразу поднимает ступень, ошибка откатывает на одну
function grade(id, ok, force = false) {
  const r = rec(id, true), t = today();
  r.n = (r.n || 0) + 1;
  if (!r.s) { if (ok) introduce(id); return; }
  dayStat().r++;
  if (ok) {
    r.ok = (r.ok || 0) + 1;
    if (r.due <= t || force) { r.s = Math.min(INTERVALS.length - 1, r.s + 1); r.due = t + jitter(INTERVALS[r.s]); }
  } else {
    r.bad = (r.bad || 0) + 1;
    r.s = Math.max(1, r.s - (force ? 1 : 2));
    r.due = t + 1;
  }
  if (r.s >= LEARNED && !r.la) r.la = t;
}
function markKnown(id) {
  const r = rec(id, true);
  r.s = 6; r.due = today() + jitter(INTERVALS[6]); r.k = 1; r.la ||= today();
}
function resetWord(id) {
  const r = rec(id);
  if (r) { r.s = 0; r.due = 0; delete r.la; delete r.k; }
}

// ---------- очки и серия ----------
function addXP(n) { const k = dayKey(today()); S.xp[k] = (S.xp[k] || 0) + n; }
const xpToday = () => S.xp[dayKey(today())] || 0;
function bumpStreak() {
  const t = today(), st = S.streak;
  if (st.last === t) return;
  st.count = st.last === t - 1 ? st.count + 1 : 1;
  st.last = t;
  st.best = Math.max(st.best || 0, st.count);
}
const streakNow = () => (S.streak.last >= today() - 1 ? S.streak.count : 0);
const streakToday = () => S.streak.last === today();

// ---------- звук ----------
let player = null;
function speak(w, example = false) {
  if (!w) return;
  const text = example ? w.ex : w.w;
  if (!text) return;
  if (player) { player.pause(); player = null; }
  window.speechSynthesis?.cancel();
  if (!w.audio) return tts(text);
  const a = new Audio(w.src && !example ? w.src : `audio/${S.lang}/${w.id}${example ? 'x' : ''}.mp3`);
  a.playbackRate = S.settings.slow ? 0.8 : 1;
  a.onerror = () => tts(text);
  a.play().catch((e) => { if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') tts(text); });
  player = a;
}
function tts(text) {
  if (!window.speechSynthesis) return;
  const lang = LANGS[S.lang].speech;
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').startsWith(lang.slice(0, 2)));
  const rank = (v) => (/natural|neural|online/i.test(v.name) ? 3 : 0) + (/google|microsoft/i.test(v.name) ? 1 : 0) + (v.lang.replace('_', '-') === lang ? 1 : 0);
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.voice = voices.sort((a, b) => rank(b) - rank(a))[0] || null;
  u.rate = S.settings.slow ? 0.75 : 0.95;
  speechSynthesis.speak(u);
}
let actx = null;
function sfx(kind) {
  if (!S.settings.sound) return;
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    const notes = { ok: [[587, 0], [880, 0.08]], bad: [[247, 0], [196, 0.1]], done: [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.3]] }[kind];
    for (const [f, dt] of notes) {
      const o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + dt;
      o.type = kind === 'bad' ? 'triangle' : 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.13, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      o.connect(g).connect(actx.destination);
      o.start(t0); o.stop(t0 + 0.25);
    }
  } catch {}
}

// ---------- проверка ввода ----------
const stripAcc = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const norm = (s) => s.toLowerCase().replace(/[.,!?¡¿;:"«»()]/g, '').replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();
function answers(w) {
  const out = new Set();
  for (const part of w.w.split(/[\/,;]/)) {
    const a = norm(part);
    if (!a) continue;
    out.add(a);
    out.add(a.replace(/^(to|el|la|los|las|un|una|lo) /, ''));
    if (w.pos === 'v' && S.lang === 'en') out.add('to ' + a);
  }
  return [...out];
}
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const dp = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0]; dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}
function checkTyped(input, w) {
  const v = norm(input);
  if (!v) return 'empty';
  const list = answers(w);
  if (list.includes(v)) return 'exact';
  if (list.some((a) => stripAcc(a) === stripAcc(v))) return 'accent';
  if (v.length >= 4 && list.some((a) => lev(stripAcc(a), stripAcc(v)) <= 1)) return 'typo';
  return 'wrong';
}
// ---------- значения: главное, остальные, близкие слова ----------
// «говорить (кому-то), рассказывать» → ['говорить (кому-то)', 'рассказывать']; запятые внутри скобок не делят
const senses = (t) => String(t || '').split(/[,;](?![^(]*\))/).map((x) => x.trim()).filter(Boolean);
const senseKeys = (w) => (S.lang === 'ru' ? [norm(w.t)] : senses(w.t).map((x) => norm(x.replace(/\([^)]*\)/g, ' '))).filter(Boolean));
function sameMeaning(a, b) {
  const keys = new Set(senseKeys(a));
  return senseKeys(b).some((k) => keys.has(k));
}
// слова с тем же переводом: их нельзя давать в неверные варианты и нельзя считать грубой ошибкой
function nearWords(w, n = 4) {
  if (S.lang === 'ru' || !w.t) return [];
  return D().words.filter((x) => x.id !== w.id && x.t && norm(x.w) !== norm(w.w) && (!w.pos || !x.pos || x.pos === w.pos) && sameMeaning(w, x))
    .sort((a, b) => (senseKeys(b)[0] === senseKeys(w)[0]) - (senseKeys(a)[0] === senseKeys(w)[0]) || String(a.lvl).localeCompare(String(b.lvl))).slice(0, n);
}
// главное значение крупно, остальные строкой ниже
function meaning(t) {
  const [main, ...rest] = S.lang === 'ru' ? [t] : senses(t);
  return `${esc(main)}${rest.length ? `<small class="also">${esc(rest.join(', '))}</small>` : ''}`;
}
const pairs = (col) => String(col || '').split(';').map((x) => x.split(' — ')).filter((x) => x.length === 2 && x[0].trim()).map((x) => x.map((y) => y.trim()));
function usage(w) {
  const list = pairs(w.col);
  return (list.length ? `<dl class="col">${list.map(([a, b]) => `<div><dt lang="${S.lang}">${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : '') +
    (w.note && !w.phrase ? `<p class="w-note">${esc(w.note)}</p>` : '');
}
// слово внутри своего примера: { before, form, after }
function gapOf(w) {
  if (S.lang === 'ru' || !w?.ex || !w.exr || w.verb || w.phrase) return null;
  const base = norm(w.w).replace(/^(el|la|los|las|un|una) /, '');
  if (/[\/,]/.test(w.w) || !base) return null;
  const forms = [base];
  if (S.lang === 'en' && !base.includes(' ')) {
    const stem = base.replace(/e$/, ''), y = base.replace(/y$/, 'i'), twice = base + base.slice(-1);
    forms.push(`${base}s`, `${base}es`, `${y}es`, `${base}d`, `${base}ed`, `${stem}ed`, `${y}ed`, `${twice}ed`, `${base}ing`, `${stem}ing`, `${twice}ing`);
    if (w.pos === 'adj') forms.push(`${base}er`, `${base}est`, `${stem}er`, `${stem}est`, `${y}er`, `${y}est`, `${twice}er`, `${twice}est`);
    const v = w.pos === 'v' && (D().verbs || []).find((x) => x.v1 === base);
    if (v) forms.push(...`${v.v2}/${v.v3}`.split('/'));
  } else if (S.lang === 'es') forms.push(`${base}s`, `${base}es`, base.replace(/o$/, 'a'), base.replace(/o$/, 'os'), base.replace(/o$/, 'as'));
  const text = w.ex.replace(/[’`]/g, "'");
  for (const f of forms) {
    const m = new RegExp(`(^|[^\\p{L}'])(${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?![\\p{L}'])`, 'iu').exec(text);
    if (m) { const at = m.index + m[1].length; return { before: w.ex.slice(0, at), form: w.ex.slice(at, at + m[2].length), after: w.ex.slice(at + m[2].length), base }; }
  }
  return null;
}
const canBuild = (w) => { if (S.lang === 'ru' || !w?.ex || !w.exr) return false; const n = phraseTokens(w.ex).length; return n >= 3 && n <= 9; };
// упражнение подходит слову? если нет — запасное
function fit(type, id, spare = 'reverse') {
  const w = W(id);
  if (type === 'gap') return gapOf(w) ? type : spare;
  if (type === 'sbuild') return canBuild(w) ? type : spare;
  return type;
}

// варианты ответа: та же часть речи, по возможности та же тема, без одинаковых и без слов с тем же значением
function distractors(w, field, n = 3) {
  const all = D().words.filter((x) => x.id !== w.id && x[field] && norm(x[field]) !== norm(w[field]) && norm(x.w) !== norm(w.w) && !sameMeaning(w, x));
  const seen = new Set([norm(w[field])]);
  const take = (list) => {
    const out = [];
    for (const x of shuffle(list.slice())) {
      const k = norm(x[field]);
      if (seen.has(k)) continue;
      seen.add(k); out.push(x);
      if (out.length >= n) break;
    }
    return out;
  };
  let res = take(all.filter((x) => x.pos === w.pos && x.cat === w.cat));
  if (res.length < n) res = res.concat(take(all.filter((x) => x.pos === w.pos)).slice(0, n - res.length));
  if (res.length < n) res = res.concat(take(all).slice(0, n - res.length));
  return res;
}

// ---------- графика ----------
const IC = {
  close: '<svg class="ic" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  back: '<svg class="ic" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  search: '<svg class="ic" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>',
  plus: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  chevron: '<svg class="ic" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>',
  speaker: '<svg class="spk" viewBox="0 0 24 24"><path d="M4 9.5v5h3.6l4.9 4.3V5.2L7.6 9.5z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z" fill="currentColor"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  dumbbell: '<svg viewBox="0 0 24 24"><path d="M3 10v4M6 7.5v9M18 7.5v9M21 10v4M6 12h12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
  pencil: '<svg viewBox="0 0 24 24"><path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5z" fill="currentColor"/></svg>',
  cards: '<svg viewBox="0 0 24 24"><rect x="8" y="3" width="12" height="15" rx="2.5" fill="currentColor" opacity=".55"/><rect x="4" y="6" width="12" height="15" rx="2.5" fill="currentColor"/></svg>',
};
// цветные иконки меню и статистики
const ICON = {
  get review() { return ICON.repeat; },
  theory: '<svg viewBox="0 0 32 32"><path d="M16 5 3 11l13 6 13-6z" fill="#1cb0f6"/><path d="M8 14v6c0 2 3.6 4 8 4s8-2 8-4v-6l-8 3.7z" fill="#1899d6"/><path d="M27 12v8" stroke="#ffc800" stroke-width="2.4" stroke-linecap="round"/><circle cx="27" cy="21" r="2" fill="#ffc800"/></svg>',
  phrases: '<svg viewBox="0 0 32 32"><path d="M5 7a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H13l-6 5v-5H8a3 3 0 0 1-3-3z" fill="#ff86d0"/><path d="M10 10.5h12M10 15h8" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>',
  verbs: '<svg viewBox="0 0 32 32"><rect x="4" y="5" width="24" height="6" rx="3" fill="#ce82ff"/><rect x="4" y="13" width="18" height="6" rx="3" fill="#1cb0f6"/><rect x="4" y="21" width="12" height="6" rx="3" fill="#58cc02"/></svg>',
  learn: '<svg viewBox="0 0 32 32"><path d="M5 14.5 16 5l11 9.5V27a1.5 1.5 0 0 1-1.5 1.5h-19A1.5 1.5 0 0 1 5 27z" fill="#ffc800"/><path d="M3 15.5 16 4l13 11.5" fill="none" stroke="#ff4b4b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><rect x="12.5" y="18" width="7" height="10.5" rx="1.5" fill="#e5a000"/></svg>',
  words: '<svg viewBox="0 0 32 32"><path d="M5 6.5A2.5 2.5 0 0 1 7.5 4H26v21H7.5A2.5 2.5 0 0 0 5 27.5z" fill="#1cb0f6"/><path d="M5 27.5A2.5 2.5 0 0 1 7.5 25H26v3.5H7.5A2.5 2.5 0 0 1 5 27.5z" fill="#ddf4ff"/><path d="M11 10h10M11 14.5h7" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>',
  cards: '<svg viewBox="0 0 32 32"><rect x="11" y="3.5" width="16" height="21" rx="3.5" fill="#ce82ff" transform="rotate(8 19 14)"/><rect x="5" y="7" width="16" height="21" rx="3.5" fill="#58cc02"/><path d="M10 15.5l2.5 2.5 5-5.5" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  skills: '<svg viewBox="0 0 32 32"><rect x="4" y="18" width="5" height="10" rx="2" fill="#58cc02"/><rect x="13.5" y="11" width="5" height="17" rx="2" fill="#1cb0f6"/><rect x="23" y="4" width="5" height="24" rx="2" fill="#ce82ff"/></svg>',
  profile: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#ff9600"/><path d="M8 7 9 15l5-4zM24 7l-1 8-5-4z" fill="#ff9600"/><circle cx="12" cy="16" r="2.2" fill="#4b4b4b"/><circle cx="20" cy="16" r="2.2" fill="#4b4b4b"/><path d="M14.5 20.5q1.5 1.5 3 0" fill="none" stroke="#4b4b4b" stroke-width="1.8" stroke-linecap="round"/></svg>',
  fire: '<svg viewBox="0 0 32 32"><path d="M16 2.5c1.5 5 7.5 7.5 8.5 14 .9 6.3-3.6 12.5-8.5 12.5S6.6 25 7.5 18.5C8.1 14 11 12.5 11.5 8c2 1.5 3 3.5 3 5.5 1.5-3 2-7 1.5-11z" fill="#ff9600"/><path d="M16 15c1 3 4 4.5 4 8a4 4 0 0 1-8 0c0-2.5 1.5-3.5 2-5.5.8.8 1.3 1.6 1.4 2.6.6-1.4.9-3.2.6-5.1z" fill="#ffc800"/></svg>',
  fireOff: '<svg viewBox="0 0 32 32"><path d="M16 2.5c1.5 5 7.5 7.5 8.5 14 .9 6.3-3.6 12.5-8.5 12.5S6.6 25 7.5 18.5C8.1 14 11 12.5 11.5 8c2 1.5 3 3.5 3 5.5 1.5-3 2-7 1.5-11z" fill="#e5e5e5"/></svg>',
  bolt: '<svg viewBox="0 0 32 32"><path d="M18.5 2.5 6 18h8.5l-2 11.5L26 13h-8.7z" fill="#ffc800" stroke="#e5a000" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  book: '<svg viewBox="0 0 32 32"><path d="M4 7c4-2 8-2 12 1 4-3 8-3 12-1v19c-4-2-8-2-12 1-4-3-8-3-12-1z" fill="#58cc02"/><path d="M16 8v19" stroke="#58a700" stroke-width="2"/></svg>',
  target: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#ff4b4b"/><circle cx="16" cy="16" r="8.5" fill="#fff"/><circle cx="16" cy="16" r="4.5" fill="#ff4b4b"/></svg>',
  repeat: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#1cb0f6"/><path d="M10 14.5a6.5 6.5 0 0 1 11.5-3.5M22 17.5a6.5 6.5 0 0 1-11.5 3.5" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/><path d="m21.5 7.5.3 4-4 .2M10.5 24.5l-.3-4 4-.2" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  cats: '<svg viewBox="0 0 32 32"><rect x="4" y="4" width="11" height="11" rx="3" fill="#ff4b4b"/><rect x="17" y="4" width="11" height="11" rx="3" fill="#ffc800"/><rect x="4" y="17" width="11" height="11" rx="3" fill="#1cb0f6"/><rect x="17" y="17" width="11" height="11" rx="3" fill="#58cc02"/></svg>',
  chest: '<svg viewBox="0 0 32 32"><rect x="4" y="12" width="24" height="15" rx="3" fill="#ff9600"/><path d="M4 15a10 7 0 0 1 24 0v-1a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3z" fill="#ffc800"/><path d="M4 14a3 3 0 0 1 3-3h18a3 3 0 0 1 3 3v3H4z" fill="#ffc800"/><rect x="13" y="15" width="6" height="7" rx="1.5" fill="#fff"/></svg>',
};

// Маскот — рыжий кот. mood: idle | happy | sad | think
function cat(mood = 'idle', size = 96) {
  const eyes = mood === 'happy'
    ? '<path d="M34 68q10-12 20 0M66 68q10-12 20 0" fill="none" stroke="#4b4b4b" stroke-width="5" stroke-linecap="round"/>'
    : mood === 'sad'
      ? '<ellipse cx="44" cy="68" rx="12" ry="13" fill="#fff"/><ellipse cx="76" cy="68" rx="12" ry="13" fill="#fff"/><circle cx="44" cy="72" r="6.5" fill="#4b4b4b"/><circle cx="76" cy="72" r="6.5" fill="#4b4b4b"/><path d="M31 53l17 7M89 53l-17 7" stroke="#b35c00" stroke-width="4" stroke-linecap="round"/>'
      : `<ellipse cx="44" cy="66" rx="13" ry="15" fill="#fff"/><ellipse cx="76" cy="66" rx="13" ry="15" fill="#fff"/><circle cx="${mood === 'think' ? 41 : 47}" cy="${mood === 'think' ? 62 : 68}" r="7.5" fill="#4b4b4b"/><circle cx="${mood === 'think' ? 73 : 79}" cy="${mood === 'think' ? 62 : 68}" r="7.5" fill="#4b4b4b"/><circle cx="${mood === 'think' ? 44 : 50}" cy="${mood === 'think' ? 59 : 64.5}" r="2.6" fill="#fff"/><circle cx="${mood === 'think' ? 76 : 82}" cy="${mood === 'think' ? 59 : 64.5}" r="2.6" fill="#fff"/>`;
  const mouth = mood === 'happy'
    ? '<path d="M50 87q10 15 20 0z" fill="#a8323e"/><path d="M54.5 93q5.5 4.5 11 0" fill="#ff8fab"/>'
    : mood === 'sad'
      ? '<path d="M52 93q8-6 16 0" fill="none" stroke="#4b4b4b" stroke-width="3" stroke-linecap="round"/>'
      : '<path d="M60 85q-4 6-9 3M60 85q4 6 9 3" fill="none" stroke="#4b4b4b" stroke-width="2.6" stroke-linecap="round"/>';
  return `<svg class="cat cat-${mood}" width="${size}" height="${Math.round(size * 1.08)}" viewBox="0 0 120 130" aria-hidden="true">
    <path class="cat-tail" d="M98 110c18-2 20-28 7-38" fill="none" stroke="#e08600" stroke-width="11" stroke-linecap="round"/>
    <path d="M26 54 21 12l32 22zM94 54l5-42-32 22z" fill="#ff9600"/>
    <path d="M30 46 28 22l17 13zM90 46l2-24-17 13z" fill="#ff8fab"/>
    <path d="M60 28c34 0 46 26 46 54 0 30-19 44-46 44S14 112 14 82c0-28 12-54 46-54z" fill="#ff9600"/>
    <path d="M60 28c34 0 46 26 46 54 0 30-19 44-46 44 20-8 30-24 30-46 0-26-10-44-30-52z" fill="#e88a00" opacity=".45"/>
    <ellipse cx="60" cy="103" rx="27" ry="19" fill="#ffd59e"/>
    <path d="M52 36l2 9M60 34v10M68 36l-2 9" stroke="#e07800" stroke-width="4" stroke-linecap="round"/>
    ${eyes}
    <circle cx="31" cy="83" r="5.5" fill="#ff8fab" opacity=".7"/><circle cx="89" cy="83" r="5.5" fill="#ff8fab" opacity=".7"/>
    <path d="M55.5 79h9l-4.5 5.5z" fill="#ff6f91"/>
    ${mouth}
    <path d="M20 78h-12M21 84l-11 3M100 78h12M99 84l11 3" stroke="#c96f00" stroke-width="1.8" stroke-linecap="round"/>
    <ellipse cx="44" cy="124" rx="11" ry="6" fill="#ffb04a"/><ellipse cx="76" cy="124" rx="11" ry="6" fill="#ffb04a"/>
  </svg>`;
}
const say = (id, cls = '', ex = false) => `<button class="say ${cls}" data-act="${ex ? 'say-ex' : 'say'}" data-id="${esc(id)}" aria-label="Послушать">${IC.speaker}</button>`;
const POS_RU = { n: 'сущ.', v: 'глаг.', adj: 'прил.', adv: 'нареч.', prep: 'предлог', pron: 'местоим.', conj: 'союз', det: 'опред.', num: 'числ.', int: 'межд.', phr: 'фраза' };

// ---------- роутинг и каркас ----------
const route = () => (location.hash.replace(/^#\/?/, '') || 'learn').split('/');
const go = (hash) => { if (location.hash === hash) render(); else location.hash = hash; };
window.addEventListener('hashchange', () => { closeSheet(); render(); window.scrollTo(0, 0); });

const app = $('#app');
let busy = false;

async function render() {
  if (!S.lang || !LP().level) return renderOnboarding();
  if (!D()) {
    if (busy) return;
    busy = true;
    app.innerHTML = `<div class="boot">${cat('idle', 110)}<div class="boot-word">dLang</div></div>`;
    try { await loadLang(S.lang); } catch (e) {
      app.innerHTML = `<div class="boot">${cat('sad', 110)}<p>Не удалось загрузить слова<br><small>${esc(e.message)}</small></p><button class="btn btn-green" onclick="location.reload()">Обновить</button></div>`;
      busy = false;
      return;
    }
    busy = false;
  }
  const [page, arg] = route();
  if (page === 'lesson') return lesson ? renderLesson() : go('#/learn');
  if (page === 'cards') return cards ? renderCardSession() : go('#/cats');
  if (page === 'words') return go('#/cats');
  if (page === 'review') return go('#/learn');
  if (page === 'verbs' && !hasVerbs()) return go('#/learn');
  const views = { learn: renderLearn, cats: () => renderCats(arg), phrases: () => renderPhrases(arg), verbs: renderVerbs, theory: () => (arg === 'quiz' && quiz?.kind === 'flow' ? renderQuiz() : renderTheory(arg)), profile: renderProfile, skills: () => renderSkills(arg) };
  const name = views[page] ? page : 'learn';
  app.innerHTML = `
    <div class="shell">
      ${sidebar(name)}
      <main class="main main-${name}">${views[name]()}</main>
      <aside class="rail">${railView()}</aside>
    </div>
    ${tabbar(name)}`;
  afterRender[name]?.();
}
const afterRender = {};
const NAV_GROUPS = [[['cats', 'Слова'], ['verbs', 'Глаголы'], ['phrases', 'Фразы']], [['theory', 'Теория'], ['skills', 'Навыки'], ['learn', 'Учить']]];
const navGroups = () => NAV_GROUPS.map((g) => g.filter(([id]) => (id !== 'verbs' || hasVerbs()) && (id !== 'phrases' || hasPhrases())));
function sidebar(page) {
  return `<nav class="sidebar">
    <a class="logo" href="#/learn">dLang</a>
    ${navGroups().map((g) => `<div class="side-group">${g.map(([id, label]) => `<a href="#/${id}" class="side-item ${page === id ? 'on' : ''}">${ICON[id]}<span>${label}</span></a>`).join('')}</div>`).join('')}
  </nav>`;
}
function tabbar(page) {
  const groups = navGroups();
  return `<nav class="tabbar" style="--n:${groups.flat().length}">${groups.map((g, n) => g.map(([id, label], i) => `<a href="#/${id}" class="tab ${page === id ? 'on' : ''} ${n && !i ? 'tab-sep' : ''}">${ICON[id]}<span>${label}</span></a>`).join('')).join('')}</nav>`;
}
// «Выучено» — закреплённые слова, «осталось» — ещё не тронутые, «сегодня» — начатые сегодня.
function statsBar() {
  const c = counts(), learned = c.learned, todayN = dayStat().n;
  return `<div class="statsbar">
    <button class="lang-btn" data-act="lang-sheet" aria-label="Язык">${LANGS[S.lang].flag}</button>
    <a class="profile-btn" href="#/profile" aria-label="Профиль">${ICON.profile}</a>
    <div class="top-nums">
      <div class="top-num"><b class="c-green">${learned}</b><small>выучено</small></div>
      <div class="top-num"><b>${c.new}</b><small>осталось</small></div>
      <div class="top-num"><b class="c-blue">+${todayN}</b><small>сегодня</small></div>
    </div>
  </div>
  <div class="top-bar" title="${learned} из ${c.total}"><i style="width:${(learned / c.total) * 100}%"></i></div>`;
}
function railView() {
  return `${statsBar()}${dailyCard()}${questsCard()}`;
}

// ---------- онбординг ----------
const ob = { step: 0, sel: null, lang: null, level: null };
function renderOnboarding() {
  const lang = ob.lang || S.lang;
  let bubble, options;
  if (ob.step === 0 || !lang) {
    bubble = 'Привет! Я Рыжик. Какой язык будем учить?';
    options = Object.entries(LANGS).map(([id, l]) => `
      <button class="pick-card ${ob.sel === id ? 'sel' : ''}" data-act="ob-pick" data-v="${id}">
        ${l.flag}<span><b>${l.name}</b><small>${l.total}</small></span></button>`).join('');
  } else if (ob.step === 1) {
    bubble = 'Как хорошо ты знаешь язык?';
    options = LANGS[lang].levels.map((lv) => `
      <button class="pick-row ${ob.sel === lv ? 'sel' : ''}" data-act="ob-pick" data-v="${lv}">
        <span class="lvl-bars l${LEVELS.indexOf(lv) + 1}"><i></i><i></i><i></i><i></i></span>
        <span><b>${levelInfo(lv, lang)[1]}</b><small>${lv} · ${levelInfo(lv, lang)[0]}</small></span></button>`).join('');
  } else {
    bubble = 'Сколько новых слов в день будем учить?';
    options = GOALS.map(([n, label]) => `
      <button class="pick-row ${String(ob.sel) === String(n) ? 'sel' : ''}" data-act="ob-pick" data-v="${n}">
        <span><b>${label}</b></span><small class="right">${words(n)} в день</small></button>`).join('');
  }
  app.innerHTML = `
    <main class="onboarding">
      <header class="ob-top">
        ${ob.step ? `<button class="icon-btn" data-act="ob-back">${IC.back}</button>` : '<span></span>'}
        <div class="progress"><i style="width:${(ob.step / 3) * 100}%"></i></div>
      </header>
      <section class="ob-body">
        <div class="speaker-row">${cat(ob.step === 0 ? 'happy' : 'idle', 104)}<div class="bubble">${bubble}</div></div>
        <div class="ob-options ${ob.step === 0 ? 'grid' : ''}">${options}</div>
      </section>
      <footer class="ob-foot"><button class="btn btn-green btn-wide" data-act="ob-next" ${ob.sel == null ? 'disabled' : ''}>Продолжить</button></footer>
    </main>`;
}

// ---------- учить: карточки сложности ----------
function dailyCard() {
  const lp = LP(), done = dayStat().n, goal = lp.daily, due = dueIds().length, lv = mainLevel();
  const pct = clamp(done / goal, 0, 1) * 100;
  return `<section class="panel daily">
    <div class="daily-head">${cat(done >= goal ? 'happy' : 'idle', 58)}
      <div><h3>${done >= goal ? 'Цель дня выполнена!' : 'Цель дня'}</h3>
        <div class="pbar ${done >= goal ? 'gold' : ''}"><i style="width:${pct}%"></i><span>${done} / ${goal}</span></div></div>
    </div>
    <div class="daily-actions">
      ${lv || freshOf(levelWords('mine')).length ? `<button class="btn btn-green btn-wide" data-act="learn-main">${done ? 'Ещё новые слова' : 'Учить новые слова'}</button>` : ''}
      ${due ? `<button class="btn btn-blue-ghost btn-wide" data-act="review-due">Повторить · ${due}</button>` : ''}
    </div>
    ${lv ? `<p class="daily-note">Случайные слова: ${levelName(lv).toLowerCase()} · ${lv}</p>` : ''}
  </section>`;
}
function questsCard() {
  const lp = LP(), d = dayStat(), due = dueIds().length;
  const q = [
    [ICON.book, `Выучи ${words(lp.daily)}`, d.n, lp.daily],
    d.r + due ? [ICON.repeat, 'Повтори слова на сегодня', d.r, d.r + due] : [ICON.repeat, 'Пройди 2 урока', d.l || 0, 2],
  ];
  return `<section class="panel quests"><h3>Задания дня</h3>
    ${q.map(([icon, title, v, max]) => { const ok = v >= max; return `<div class="quest">${icon}<div><b>${title}</b>
      <div class="pbar sm ${ok ? 'gold' : ''}"><i style="width:${clamp(v / max, 0, 1) * 100}%"></i><span>${Math.min(v, max)} / ${max}</span></div></div>${ok ? ICON.chest : ''}</div>`; }).join('')}
  </section>`;
}
function levelCard(key, title, tag, list, color) {
  const c = counts(list), done = c.learned + c.learning;
  return `<button class="level-card u-${color}" data-act="learn-level" data-lv="${key}">
    <div class="lc-head"><span class="lc-tag">${tag}</span>${key === LP().level ? '<span class="lc-mine">мой уровень</span>' : ''}</div>
    <h3>${title}</h3>
    <div class="lc-bar"><i style="width:${c.total ? (done / c.total) * 100 : 0}%"></i></div>
    <div class="lc-foot"><span>${done} из ${c.total}</span><span class="lc-go">${c.new ? 'Учить' : 'Повторить'}${IC.chevron}</span></div>
  </button>`;
}
// ---------- закрепление ----------
// изучаю = ступени 1–3; три верных ответа в «Закрепить» → ступень 4 = изучено
const learningWords = () => D().words.filter((w) => status(w.id) === 'learning');
const strength = (id) => clamp((rec(id)?.s || 1) - 1, 0, 3);
const statusMark = (id) => { const st = status(id); return st === 'learning' ? `<span class="st-mark">${dots(id)}</span>` : `<span class="st-pill st-${st}">${st === 'learned' ? '✓ ' : ''}${STATUS_NAME[st]}</span>`; };
const dots = (id) => { const n = strength(id); return `<span class="dots">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`; };
function consolidateType(id) {
  const n = strength(id);
  if (n >= 2) return fit(pick(['type', 'gap']), id, 'type');   // последний шаг — вспомнить и написать самому
  return fit(pick(n === 1 ? ['reverse', 'listen', 'gap', 'sbuild'] : ['choice', 'reverse', 'listen', 'sbuild']), id);
}
function startConsolidate(pool) {
  const list = (pool || learningWords().map((w) => w.id)).filter((id) => status(id) === 'learning');
  if (!list.length) return toast('Нечего закреплять — все слова уже изучены');
  const t = today(), all = LP().words;
  // сначала те, что пора повторить, потом самые близкие к закреплению
  const ids = shuffle(list.slice()).sort((a, b) => (all[a].due <= t ? 0 : 1) - (all[b].due <= t ? 0 : 1) || strength(b) - strength(a)).slice(0, 12);
  lesson = { back: location.hash && location.hash !== '#/lesson' ? location.hash : '#/learn', consolidate: true, steps: shuffle(ids.map((id) => ({ t: consolidateType(id), id }))), i: 0, newIds: [], graded: new Set(), retries: {}, correct: 0, total: 0, xp: 0, combo: 0, best: 0, answered: null, sel: null, start: Date.now() };
  go('#/lesson');
}
function consolidateCard(list = learningWords(), act = 'consolidate', kind = 'word') {
  if (!list.length) return '';
  const steps = list.reduce((a, w) => a + strength(w.id), 0), almost = list.filter((w) => strength(w.id) === 2).length;
  const preview = list.slice().sort((a, b) => strength(b.id) - strength(a.id)).slice(0, 8);
  return `<section class="panel consolidate">
    <div class="cs-head"><div><h3>Закрепить</h3><small>${count(list.length, kind)} в процессе${almost ? ` · ${almost} почти готовы` : ''}</small></div><b class="cs-num">${list.length}</b></div>
    <div class="pbar"><i style="width:${(steps / (list.length * 3)) * 100}%"></i><span>${steps} / ${list.length * 3} шагов</span></div>
    <div class="cs-words">${preview.map((w) => `<span class="cs-word">${esc(w.w)}${dots(w.id)}</span>`).join('')}${list.length > preview.length ? `<span class="cs-more">+${list.length - preview.length}</span>` : ''}</div>
    <p class="cs-hint">${kind === 'phrase' ? 'Каждую фразу нужно правильно вспомнить 3 раза — в последний раз собрать самому.' : kind === 'verb' ? 'Каждый глагол нужно 3 раза правильно написать во всех формах.' : 'Каждое слово нужно правильно вспомнить 3 раза — в последний раз написать самому.'} Потом — в «Выучено».</p>
    <button class="btn btn-orange btn-wide" data-act="${act}">Закрепить</button>
  </section>`;
}

function renderLearn() {
  const custom = levelWords('mine');
  return `<div class="mobile-only">${statsBar()}${dailyCard()}</div>
    ${flowCard()}
    ${consolidateCard()}
    <h2 class="h2 first">Сложность</h2>
    <p class="lead">Выбери уровень — я наберу случайные новые слова.</p>
    <div class="level-grid">
      ${LANGS[S.lang].levels.map((lv) => levelCard(lv, levelName(lv), lv, levelWords(lv), LEVEL_COLOR[lv])).join('')}
      ${custom.length ? levelCard('mine', 'Мои слова', 'свои', custom, 'pink') : ''}
    </div>`;
}

// ---------- категории ----------
function catList() {
  const db = D();
  return [...db.cats, MINE, OLD].map((c) => [c, db.words.filter((w) => w.cat === c.id)]).filter(([, ws]) => ws.length);
}
const catColor = (id) => UNIT_COLORS[Math.max(0, catList().findIndex(([c]) => c.id === id)) % UNIT_COLORS.length];
function renderCats(arg) {
  if (arg && D().catMap.has(arg)) return renderCat(arg);
  const c = counts();
  return `<header class="page-head"><h1>Слова</h1><button class="btn btn-blue btn-sm" data-act="add-word">${IC.plus}<span>Своё слово</span></button></header>
    <div class="dict-stats">
      <div><b class="c-green">${c.learned}</b><small>выучено</small></div>
      <div><b class="c-orange">${c.learning}</b><small>закрепляю</small></div>
      <div><b>${c.new}</b><small>впереди</small></div>
    </div>
    <div class="search">${IC.search}<input id="wsearch" type="search" placeholder="Найти слово или перевод" value="${esc(wv.q)}"></div>
    <div id="wlist" class="word-list">${wv.q ? listHTML() : ''}</div>
    <div class="cat-grid ${wv.q ? 'hidden' : ''}" id="cat-tiles">${catList().map(([c, ws], i) => {
      const cn = counts(ws), done = cn.learned + cn.learning, pct = Math.round((done / cn.total) * 100);
      return `<a class="cat-tile u-${UNIT_COLORS[i % UNIT_COLORS.length]}" href="#/cats/${c.id}">
        <span class="ct-ring" style="--p:${pct}"><b>${pct}%</b></span>
        <span class="ct-txt"><b>${esc(c.name)}</b><small>${done} из ${cn.total}</small></span>
      </a>`;
    }).join('')}</div>`;
}
function renderCat(id) {
  const c = D().catMap.get(id), list = D().words.filter((w) => w.cat === id), cn = counts(list), done = cn.learned + cn.learning;
  const sorted = list.slice().sort((a, b) => LEVELS.indexOf(a.lvl) - LEVELS.indexOf(b.lvl));
  return `<header class="page-head"><a class="icon-btn" href="#/cats" aria-label="Назад">${IC.back}</a><h1 class="grow">${esc(c.name)}</h1></header>
    <section class="cat-hero u-${catColor(id)}">
      <div class="ch-nums"><b>${cn.learned}</b><span>из ${words(cn.total)} выучено${cn.learning ? ` · ${cn.learning} закрепляю` : ''}</span></div>
      <div class="lc-bar"><i style="width:${(done / cn.total) * 100}%"></i></div>
      <div class="ch-actions">
        <button class="btn btn-white" data-act="cat-learn" data-cat="${esc(id)}" ${cn.new ? '' : 'disabled'}>Учить новые</button>
        <button class="btn btn-white" data-act="cat-quiz" data-cat="${esc(id)}" ${done ? '' : 'disabled'}>Квиз по выученным</button>
        <button class="btn btn-white" data-act="cat-cards" data-cat="${esc(id)}">Карточки</button>
      </div>
    </section>
    <p class="list-count">${words(cn.total)}</p>
    <div class="word-list">${sorted.map(wordRow).join('')}</div>`;
}

// ---------- занятие ----------
let lesson = null;

function startLesson({ newIds = [], reviewIds = [], practice = false } = {}) {
  if (!newIds.length && !reviewIds.length) return toast('Здесь пока нечего повторять');
  const steps = [], later = [];
  newIds.forEach((id, i) => {
    steps.push({ t: 'intro', id }, { t: 'choice', id });
    later.push({ t: fit(['sbuild', 'gap', 'reverse'][i % 3], id), id });
  });
  for (const id of reviewIds) later.push({ t: reviewType(id), id });
  steps.push(...shuffle(later));
  const matchIds = newIds.length >= 3 ? newIds : practice && reviewIds.length >= 3 ? shuffle(reviewIds.slice()).slice(0, 5) : [];
  if (!LANGS[S.lang].noMatch && new Set(matchIds.map((id) => norm(W(id).t))).size >= 3) steps.push({ t: 'match', ids: matchIds.slice(0, 6) });
  lesson = { back: location.hash && location.hash !== '#/lesson' ? location.hash : '#/learn', steps, i: 0, newIds: newIds.slice(), graded: new Set(), retries: {}, correct: 0, total: 0, xp: 0, combo: 0, best: 0, answered: null, sel: null, start: Date.now() };
  go('#/lesson');
}
function reviewType(id) {
  const s = rec(id)?.s || 1;
  return fit(pick(s <= 2 ? ['choice', 'reverse', 'listen', 'sbuild'] : ['type', 'gap', 'sbuild', 'listen']), id, s <= 2 ? 'reverse' : 'type');
}
const step = () => lesson.steps[lesson.i];

function renderLesson() {
  clearTimeout(lesson.timer);
  if (lesson.i >= lesson.steps.length) return renderLessonEnd();
  const st = step(), w = st.id && (st.verb ? VB(st.id) : st.phrase ? PH(st.id) : W(st.id));
  if (S.lang === 'ru' && st.t === 'listen') st.t = 'reverse';
  if (st.id && !w) { lesson.i++; return renderLesson(); }
  let body = '';
  if (st.t === 'pintro') body = phraseIntroView(w);
  else if (st.t === 'pchoice' || st.t === 'preverse') body = phraseChoiceView(st, w);
  else if (st.t === 'pbuild') body = phraseBuildView(st, w);
  else if (st.t === 'vintro') body = verbIntroView(w);
  else if (st.t === 'vchoice') body = verbChoiceView(st, w);
  else if (st.t === 'vforms') body = verbFormsView(w);
  else if (st.t === 'intro') body = introView(w);
  else if (st.t === 'match') body = matchView(st);
  else if (st.t === 'type') body = typeView(st, w);
  else if (st.t === 'gap') body = gapView(st, w);
  else if (st.t === 'sbuild') body = phraseBuildView(st, w);
  else body = choiceView(st, w);
  app.innerHTML = `
    <main class="lesson">
      <header class="lesson-top">
        <button class="icon-btn" data-act="quit" aria-label="Выйти">${IC.close}</button>
        <div class="progress"><i style="width:${Math.max(3, (lesson.i / lesson.steps.length) * 100)}%"></i></div>
        <span class="counter">${lesson.newIds.length ? `+${lesson.newIds.filter((id) => status(id) !== 'new').length}` : ''}</span>
      </header>
      <section class="lesson-body">${body}</section>
      ${footerView(st, w)}
    </main>`;
  if (!lesson.answered) {
    if (['intro', 'vintro', 'pintro', 'pchoice'].includes(st.t) && S.settings.autoplay) speak(w);
    else if (st.t === 'listen') speak(w);
    else if (st.t === 'choice' && S.settings.autoplay) speak(w);
  }
  if (['type', 'gap'].includes(st.t) && !lesson.answered) $('#typed')?.focus();
  if (st.t === 'vforms' && !lesson.answered) $('#f2')?.focus();
}

function introView(w) {
  const r = rec(w.id);
  return `
    <h1 class="ex-title"><span class="tag-new">Новое слово</span></h1>
    <div class="speaker-row">${cat('happy', 96)}
      <div class="bubble bubble-word">
        <div class="bw-line">${say(w.id, 'say-lg')}<span class="bw-word">${esc(w.w)}</span></div>
        ${w.ipa || POS_RU[w.pos] ? `<div class="bw-meta">${esc(w.ipa || '')}${POS_RU[w.pos] ? ` <span class="pos">${POS_RU[w.pos]}</span>` : ''}</div>` : ''}
      </div>
    </div>
    <div class="intro-card">
      <div class="intro-tr">${meaning(w.t)}</div>
      ${usage(w)}
      ${w.ex ? `<div class="example">${say(w.id, 'say-sm', true)}<div><p>${esc(w.ex)}</p>${w.exr ? `<small>${esc(w.exr)}</small>` : ''}</div></div>` : ''}
      <label class="assoc"><span>Ассоциация, чтобы запомнить</span>
        <textarea data-assoc="${esc(w.id)}" rows="2" placeholder="Например: ${esc(LANGS[S.lang].tip)}">${esc(r?.as || '')}</textarea></label>
    </div>`;
}
function choiceView(st, w) {
  const reverse = st.t !== 'choice';
  if (!st.opts) st.opts = shuffle([w, ...distractors(w, reverse ? 'w' : 't')]).map((x) => x.id);
  let prompt;
  if (st.t === 'choice') prompt = `<h1 class="ex-title">${ask('choice') || 'Выбери перевод'}</h1>
    <div class="speaker-row">${cat('idle', 96)}<div class="bubble bubble-word"><div class="bw-line">${say(w.id, 'say-lg')}<span class="bw-word">${esc(w.w)}</span></div></div></div>`;
  else if (st.t === 'reverse') prompt = `<h1 class="ex-title">${ask('reverse') || `Как сказать ${LANGS[S.lang].in}?`}</h1>
    <div class="speaker-row">${cat('think', 96)}<div class="bubble bubble-word"><span class="bw-word ru">${meaning(w.t)}</span></div></div>`;
  else prompt = `<h1 class="ex-title">Что ты слышишь?</h1>
    <div class="listen-row"><button class="listen-btn" data-act="say" data-id="${esc(w.id)}">${IC.speaker}</button><button class="listen-btn slow" data-act="say-slow" data-id="${esc(w.id)}" aria-label="Медленно"><small>0.8×</small></button></div>`;
  const a = lesson.answered;
  return `${prompt}
    <div class="choices ${S.lang === 'ru' && !reverse ? 'one' : ''}">${st.opts.map((id, i) => {
      const x = W(id);
      let cls = lesson.sel === id ? 'sel' : '';
      if (a) cls = id === w.id ? 'right' : id === lesson.sel ? 'wrong' : '';
      return `<button class="choice ${cls}" data-act="pick" data-id="${esc(id)}" ${a ? 'disabled' : ''}><kbd>${i + 1}</kbd><span>${esc(reverse ? x.w : x.t)}</span></button>`;
    }).join('')}</div>`;
}
const nearView = (st) => (st.near && !lesson.answered ? `<p class="near" role="status">${esc(st.near)}</p>` : '');
function typeView(st, w) {
  const a = lesson.answered;
  return `
    <h1 class="ex-title">${ask('type') || `Напиши ${LANGS[S.lang].in}`}</h1>
    <div class="speaker-row">${cat('think', 96)}<div class="bubble bubble-word"><span class="bw-word ru">${meaning(w.t)}</span>${w.exr ? `<small class="bw-hint">${esc(w.exr)}</small>` : ''}</div></div>
    <form class="type-form" data-form="type">
      <textarea id="typed" class="type-input" rows="2" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"
        lang="${S.lang}" placeholder="Напиши ответ" ${a ? 'disabled' : ''}>${esc(a?.typed || '')}</textarea>
      ${nearView(st)}
      ${S.lang === 'es' && !a ? accentRow() : ''}
      ${!a ? '<button type="button" class="link-btn" data-act="hint">Подсказка — первая буква</button>' : ''}
    </form>`;
}
const accentRow = () => `<div class="accents">${'áéíóúñü'.split('').map((ch) => `<button type="button" data-act="accent" data-ch="${ch}">${ch}</button>`).join('')}</div>`;
// слово в живом предложении: русский перевод сверху, в английской фразе пропуск
function gapView(st, w) {
  const g = (st.gap ||= gapOf(w)), a = lesson.answered;
  const field = `<input id="typed" class="gap-input" style="width:${Math.max(5, g.form.length + 3)}ch" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" lang="${S.lang}" aria-label="Пропущенное слово">`;
  return `
    <h1 class="ex-title">Впиши слово в предложение</h1>
    <div class="speaker-row">${cat('think', 96)}<div class="bubble bubble-word"><span class="bw-word ru">${esc(w.exr)}</span></div></div>
    <form class="type-form" data-form="type">
      <p class="gap-line" lang="${S.lang}">${esc(g.before)}${a ? `<b class="gap-word ${a.ok ? 'ok' : 'bad'}">${esc(g.form)}</b>` : field}${esc(g.after)}</p>
      <p class="gap-means">${esc(w.t)}</p>
      ${nearView(st)}
      ${S.lang === 'es' && !a ? accentRow() : ''}
      ${!a ? '<button type="button" class="link-btn" data-act="hint">Подсказка — первая буква</button>' : ''}
    </form>`;
}
function matchView(st) {
  if (!st.left) {
    const seen = new Set();
    st.left = shuffle(st.ids.filter((id) => { const w = W(id); if (!w) return false; const keys = [...senseKeys(w), norm(w.w)]; if (keys.some((k) => seen.has(k))) return false; keys.forEach((k) => seen.add(k)); return true; }));
    st.right = shuffle(st.left.slice());
    st.done = [];
    st.sel = null;
  }
  const col = (ids, side) => ids.map((id, i) => {
    const w = W(id), done = st.done.includes(id);
    return `<button class="choice match-item ${done ? 'matched' : ''} ${st.sel === id && side === 'l' ? 'sel' : ''}" data-act="match" data-side="${side}" data-id="${esc(id)}" ${done ? 'disabled' : ''}><kbd>${side === 'l' ? i + 1 : i + 1 + ids.length}</kbd><span>${esc(side === 'l' ? w.w : w.t)}</span></button>`;
  }).join('');
  return `<h1 class="ex-title">Найди пары</h1>
    <div class="match"><div class="match-col">${col(st.left, 'l')}</div><div class="match-col">${col(st.right, 'r')}</div></div>`;
}
function footerView(st, w) {
  const a = lesson.answered;
  if (['intro', 'vintro', 'pintro'].includes(st.t)) return `<footer class="lesson-foot"><div class="foot-in">
    <div class="foot-left">
      <button class="btn btn-ghost" data-act="intro-known" title="Отметить выученным и убрать из урока">Уже знаю</button>
      <button class="btn btn-ghost" data-act="intro-skip" title="Убрать из урока, слово останется новым">Пропустить</button>
    </div>
    <button class="btn btn-green" data-act="intro-next">Дальше</button></div></footer>`;
  if (st.t === 'match') return `<footer class="lesson-foot"><div class="foot-in">
    <span></span><button class="btn btn-green" data-act="next" ${st.done?.length >= st.left?.length ? '' : 'disabled'}>Дальше</button></div></footer>`;
  if (!a) {
    const ready = st.t === 'type' || st.t === 'gap' || st.t === 'vforms' || (st.t === 'pbuild' || st.t === 'sbuild' ? st.picked?.length : lesson.sel);
    return `<footer class="lesson-foot"><div class="foot-in">
      <button class="btn btn-ghost" data-act="skip">Не знаю</button>
      <button class="btn btn-green" data-act="check" ${ready ? '' : 'disabled'}>Проверить</button></div></footer>`;
  }
  const title = a.ok ? (a.note || pick(['Отлично!', 'Верно!', 'Так держать!', 'Супер!', 'Великолепно!'])) : 'Правильный ответ:';
  return `<footer class="lesson-foot ${a.ok ? 'ok' : 'bad'}"><div class="foot-in">
    <div class="fb">
      <span class="fb-icon">${a.ok ? IC.check : IC.close}</span>
      <div><b>${title}</b>
        ${st.t === 'sbuild' ? `<p>${esc(w.ex)}</p>` : !a.ok || a.note ? `<p>${esc(w.w)} — ${esc(w.t)}</p>` : ''}
        ${!a.ok && st.t !== 'sbuild' && w.ex ? `<small>${esc(w.ex)}</small>` : ''}
        ${mixUp(st, w)}</div>
    </div>
    <button class="btn ${a.ok ? 'btn-green' : 'btn-red'}" data-act="next">${a.ok ? 'Дальше' : 'Понятно'}</button></div></footer>`;
}

// после ошибки: что на самом деле значит выбранное слово и чем отличается нужное
function mixUp(st, w) {
  if (lesson.answered.ok || st.verb || st.phrase) return '';
  const other = lesson.sel && lesson.sel !== w.id ? W(lesson.sel) : null;
  return (other ? `<small>${esc(other.w)} — это ${esc(other.t)}</small>` : '') + (w.note ? `<small>${esc(w.note)}</small>` : '');
}
function answer(ok, extra = {}) {
  const st = step(), id = st.id;
  lesson.answered = { ok, ...extra };
  lesson.total++;
  if (ok) {
    lesson.correct++; lesson.combo++; lesson.best = Math.max(lesson.best, lesson.combo);
    lesson.xp += 2; addXP(2);
  } else {
    lesson.combo = 0;
    if ((lesson.retries[id] || 0) < 2) {
      lesson.retries[id] = (lesson.retries[id] || 0) + 1;
      lesson.steps.splice(Math.min(lesson.i + 3, lesson.steps.length), 0, st.verb ? { t: 'vforms', id, verb: true } : st.phrase ? { t: 'preverse', id, phrase: true } : { t: 'choice', id });
    }
  }
  if (!lesson.graded.has(id)) {
    lesson.graded.add(id);
    if (!lesson.newIds.includes(id)) {
      const was = status(id);
      grade(id, ok, lesson.consolidate);
      if (lesson.consolidate && ok && was !== 'learned' && status(id) === 'learned') {
        lesson.mastered = (lesson.mastered || 0) + 1;
        lesson.answered.note = 'Закреплено! Теперь это в «Выучено» ✓';
      }
    }
  }
  save();
  sfx(ok ? 'ok' : 'bad');
  renderLesson();
  if (st.t === 'gap' || st.t === 'sbuild') speak(W(id), true);
  else if (st.t !== 'listen') speak(anyWord(id));
}
// написан настоящий синоним: не ошибка, просим нужное слово
function nearMiss(st, w, typed) {
  const v = norm(typed);
  const x = D().words.find((o) => o.id !== w.id && norm(o.w) !== norm(w.w) && answers(o).includes(v) && sameMeaning(w, o));
  if (!x || st.nearSaid === x.id) return false;
  st.nearSaid = x.id;
  const target = st.t === 'gap' ? st.gap.form : answers(w)[0];
  st.near = `«${x.w}» тоже так переводится, но здесь другое слово: на «${target[0]}», букв: ${target.replace(/[^\p{L}]/gu, '').length}`;
  renderLesson();
  return true;
}
function checkAnswer() {
  const st = step();
  if (!st || lesson.answered) return;
  if (st.t === 'vchoice') { if (lesson.sel != null) answer(lesson.sel === String(st.correct)); return; }
  if (st.t === 'pchoice' || st.t === 'preverse') { if (lesson.sel) answer(lesson.sel === st.id); return; }
  if (st.t === 'pbuild' || st.t === 'sbuild') {
    if (!st.picked.length) return;
    const got = st.picked.map((i) => st.bank[i].text.toLowerCase()).join(' ');
    return answer(got === st.target.map((x) => x.toLowerCase()).join(' '));
  }
  if (st.t === 'vforms') {
    const w = VB(st.id), f2 = $('#f2').value, f3 = $('#f3').value;
    if (!f2.trim() && !f3.trim()) return;
    const ok2 = formOk(f2, w.v2), ok3 = formOk(f3, w.v3);
    return answer(ok2 && ok3, { f2, f3, ok2, ok3 });
  }
  const w = W(st.id);
  if (st.t === 'gap') {
    const typed = $('#typed').value, v = norm(typed), form = norm(st.gap.form);
    if (!v) return;
    if (v === form) return answer(true, { typed });
    if (stripAcc(v) === stripAcc(form)) return answer(true, { typed, note: 'Почти! Обрати внимание на ударение' });
    if (v === st.gap.base) return answer(true, { typed, note: `Слово верное, но здесь нужна форма «${st.gap.form}»` });
    if (nearMiss(st, w, typed)) return;
    if (v.length >= 4 && lev(stripAcc(form), stripAcc(v)) <= 1) return answer(true, { typed, note: 'Почти! Небольшая опечатка' });
    return answer(false, { typed });
  }
  if (st.t === 'type') {
    const typed = $('#typed').value, res = checkTyped(typed, w);
    if (res === 'empty') return;
    if (res === 'wrong' && nearMiss(st, w, typed)) return;
    const note = res === 'accent' ? 'Почти! Обрати внимание на ударение' : res === 'typo' ? 'Почти! Небольшая опечатка' : '';
    return answer(res !== 'wrong', { typed, note });
  }
  if (lesson.sel) answer(lesson.sel === w.id);
}
function dropFromLesson(id) {
  lesson.steps = lesson.steps.filter((s, i) => i <= lesson.i || s.id !== id).map((s) => (s.t === 'match' ? { ...s, ids: s.ids.filter((x) => x !== id) } : s))
    .filter((s) => s.t !== 'match' || s.ids.length >= 3);
  lesson.newIds = lesson.newIds.filter((x) => x !== id);
  save();
  nextStep();
}
// ---------- теория ----------
// мини-Markdown: # ## ###, абзацы, списки - и 1., таблицы |, цитаты >, **жирный**, *курсив*, `код`
function inlineMd(t) {
  return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1<i>$2</i>').replace(/`(.+?)`/g, '<code>$1</code>');
}
function mdToHtml(md) {
  const lines = md.replace(/\r/g, '').split('\n'), out = [];
  let i = 0;
  while (i < lines.length) {
    const ln = lines[i];
    if (!ln.trim()) { i++; continue; }
    let m;
    if (/^\+\+\+\s/.test(ln)) { // раскрывающийся блок: +++ Заголовок … +++
      const inner = [];
      i++;
      while (i < lines.length && lines[i].trim() !== '+++') inner.push(lines[i++]);
      i++;
      out.push(`<details class="md-toggle"><summary>${inlineMd(ln.replace(/^\+\+\+\s*/, ''))}</summary>${mdToHtml(inner.join('\n'))}</details>`);
      continue;
    }
    if ((m = ln.match(/^(#{1,3})\s+(.*)/))) { const lv = Math.min(4, m[1].length + 1); out.push(`<h${lv}>${inlineMd(m[2])}</h${lv}>`); i++; continue; }
    if (/^\s*\|/.test(ln)) {
      const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(lines[i]); i++; }
      const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const body = rows.filter((r) => !/^[\s|:-]+$/.test(r)); // без строки-разделителя | --- |
      const [head, ...rest] = body;
      out.push(`<div class="md-table"><table><thead><tr>${cells(head).map((c) => `<th>${inlineMd(c)}</th>`).join('')}</tr></thead><tbody>${rest.map((r) => `<tr>${cells(r).map((c) => `<td>${inlineMd(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^>\s?/.test(ln)) {
      const q = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) { q.push(lines[i].replace(/^>\s?/, '')); i++; }
      out.push(`<blockquote>${q.map(inlineMd).join('<br>')}</blockquote>`);
      continue;
    }
    if (/^\s*[-*•]\s+/.test(ln)) {
      const items = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*[-*•]\s+(\[[ x]\]\s*)?/, '')); i++; }
      out.push(`<ul>${items.map((x) => `<li>${inlineMd(x)}</li>`).join('')}</ul>`);
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(ln)) {
      const items = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*\d+[.)]\s+/, '')); i++; }
      out.push(`<ol>${items.map((x) => `<li>${inlineMd(x)}</li>`).join('')}</ol>`);
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|>|\s*\||\s*[-*•]\s|\s*\d+[.)]\s|\+\+\+)/.test(lines[i])) { para.push(lines[i]); i++; }
    out.push(`<p>${para.map(inlineMd).join('<br>')}</p>`);
  }
  return out.join('');
}
const theoryRead = () => (LP().theoryRead ||= {});
function renderTheory(arg) {
  if (D().course?.length && arg !== 'notes' && !(D().theory || []).some((x) => x.id === arg)) return renderCourse(arg);
  const list = D().theory || [];
  if (arg === 'notes') arg = null;
  const topic = arg && list.find((x) => x.id === arg);
  if (topic) {
    const i = list.indexOf(topic), prev = list[i - 1], next = list[i + 1], read = theoryRead()[topic.id];
    return `<header class="page-head"><a class="icon-btn" href="${D().course?.length ? '#/theory/notes' : '#/theory'}" aria-label="Назад">${IC.back}</a><h1 class="grow">${esc(topic.title)}</h1></header>
      ${topic.sub ? `<p class="lead">${esc(topic.sub)}</p>` : ''}
      <article class="md">${mdToHtml(topic.md)}</article>
      <div class="th-foot">
        <button class="btn ${read ? 'btn-ghost' : 'btn-green'} btn-wide" data-act="th-read" data-id="${esc(topic.id)}">${read ? '✓ Прочитано' : 'Отметить прочитанным'}</button>
        <div class="th-nav">
          ${prev ? `<a class="btn btn-ghost" href="#/theory/${prev.id}">${IC.back}<span>Назад</span></a>` : '<span></span>'}
          ${next ? `<a class="btn btn-blue" href="#/theory/${next.id}"><span>Дальше</span>${IC.chevron}</a>` : ''}
        </div>
      </div>`;
  }
  const readN = list.filter((x) => theoryRead()[x.id]).length;
  return `<header class="page-head">${D().course?.length ? `<a class="icon-btn" href="#/theory" aria-label="Назад">${IC.back}</a>` : ''}<h1 class="grow">${D().course?.length ? 'Конспекты' : 'Теория'}</h1>${list.length ? `<span class="th-count">${readN} / ${list.length}</span>` : ''}</header>
    ${list.length ? `<p class="lead">${S.lang === 'ru' ? 'Откуда берутся старинные слова и как их разгадывать.' : S.lang === 'en' ? 'Твоя теория из Notion: грамматика, времена, конструкции.' : 'Грамматика и правила — коротко, с примерами.'}</p>
    <div class="th-list">${list.map((x, i) => `${x.group && x.group !== list[i - 1]?.group ? `<h2 class="th-group">${esc(x.group)}</h2>` : ''}<a class="th-item ${theoryRead()[x.id] ? 'read' : ''}" href="#/theory/${x.id}">
      <span class="th-num">${theoryRead()[x.id] ? IC.check : i + 1}</span>
      <span class="th-txt"><b>${esc(x.title)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span>${IC.chevron}</a>`).join('')}</div>`
    : `<div class="empty">${cat('think', 100)}<p>${S.lang === 'en' ? 'Сюда переедет твоя теория из Notion — как только откроешь доступ к странице.' : 'Теория скоро появится.'}</p></div>`}`;
}

// ---------- курс: уровни, темы, тесты ----------
// Тема усвоена, когда последний тест сдан на 85 % и выше; через время она возвращается на перепроверку.
const PASS = 85, QUIZ_SIZE = 12, RETEST_DAYS = [3, 7, 21, 60];
let quiz = null;
const courseRec = () => ((LP().course ||= { t: {}, placed: {} }), (LP().course.t ||= {}), (LP().course.placed ||= {}), LP().course);
const courseTopic = (id) => { for (const l of D().course) for (const t of l.topics) if (t.id === id) return { ...t, level: l.id }; return null; };
function topicState(id) {
  const r = courseRec().t[id];
  if (!r) return 'new';
  if (r.last < PASS) return 'weak';
  return r.due <= today() ? 'retest' : 'ok';
}
const levelDone = (l) => l.topics.filter((t) => ['ok', 'retest'].includes(topicState(t.id))).length;
const pctOf = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const STATE_NOTE = { new: 'Не проходил', weak: 'Нужно подтянуть', ok: 'Усвоено', retest: 'Пора перепроверить' };

function topicRow(t) {
  const st = topicState(t.id), r = courseRec().t[t.id];
  return `<a class="th-item cq-row cq-${st}" href="#/theory/${t.id}">
    <span class="th-num">${st === 'ok' ? IC.check : r ? `${r.last}` : '·'}</span>
    <span class="th-txt"><b>${esc(t.title)}</b><small>${STATE_NOTE[st]}${r && st !== 'new' ? `, последний тест ${r.last} %` : ''}</small></span>${IC.chevron}</a>`;
}

function renderCourse(arg) {
  const levels = D().course;
  if (arg === 'quiz') return quiz ? renderQuiz() : (setTimeout(() => go('#/theory')), '');
  const level = arg?.startsWith('lvl-') && levels.find((l) => l.id === arg.slice(4));
  if (level) {
    const done = levelDone(level), placed = courseRec().placed[level.id];
    const by = (st) => level.topics.filter((t) => topicState(t.id) === st);
    const block = (title, list) => (list.length ? `<h2 class="th-group">${title}</h2><div class="th-list">${list.map(topicRow).join('')}</div>` : '');
    return `<header class="page-head"><a class="icon-btn" href="#/theory" aria-label="Назад">${IC.back}</a><h1 class="grow">${level.id}. ${esc(level.name)}</h1><span class="th-count">${done} / ${level.topics.length}</span></header>
      <div class="cq-level-bar"><div class="progress"><i style="width:${pctOf(done, level.topics.length)}%"></i></div><b>${pctOf(done, level.topics.length)} %</b></div>
      ${placed ? '' : `<div class="cq-place"><p><b>Входной тест</b><br>По два вопроса на каждую тему. Что уже знаешь, отметится усвоенным, остальное попадёт в список для изучения.</p><button class="btn btn-blue" data-act="cq-place" data-level="${level.id}">Пройти входной тест</button></div>`}
      ${block('Пора перепроверить', by('retest'))}
      ${block('Нужно подтянуть', by('weak'))}
      <h2 class="th-group">Все темы</h2>
      <div class="th-list">${level.topics.map(topicRow).join('')}</div>`;
  }
  const topic = arg && courseTopic(arg);
  if (topic) {
    const list = levels.find((l) => l.id === topic.level).topics, i = list.findIndex((t) => t.id === topic.id);
    const prev = list[i - 1], next = list[i + 1], r = courseRec().t[topic.id], st = topicState(topic.id);
    return `<header class="page-head"><a class="icon-btn" href="#/theory/lvl-${topic.level}" aria-label="Назад">${IC.back}</a><h1 class="grow">${esc(topic.title)}</h1></header>
      <p class="lead">${esc(topic.sub)}</p>
      ${r ? `<div class="cq-result cq-${st}"><b>${r.last} %</b><span>${STATE_NOTE[st]}. Тестов пройдено: ${r.n}, лучший результат ${r.best} %.</span></div>` : ''}
      <article class="md">${mdToHtml(topic.md)}</article>
      <div class="th-foot">
        <button class="btn btn-green btn-wide" data-act="cq-start" data-id="${topic.id}">${r ? 'Пройти тест ещё раз' : 'Пройти тест'}</button>
        <div class="th-nav">
          ${prev ? `<a class="btn btn-ghost" href="#/theory/${prev.id}">${IC.back}<span>Назад</span></a>` : '<span></span>'}
          ${next ? `<a class="btn btn-blue" href="#/theory/${next.id}"><span>Дальше</span>${IC.chevron}</a>` : ''}
        </div>
      </div>`;
  }
  const known = new Set(levels.map((l) => l.id));
  const soon = (S.lang === 'en' ? ['A1', 'A2', 'B1', 'B2'] : ['A1', 'A2', 'B1']).filter((x) => !known.has(x));
  return `<header class="page-head"><h1>Теория</h1></header>
    <p class="lead">Темы по уровням. После каждой темы тест: видно, что усвоено, а что нужно подтянуть.</p>
    <div class="cq-levels">
      ${levels.map((l) => { const done = levelDone(l); return `<a class="cq-level" href="#/theory/lvl-${l.id}">
        <span class="cq-badge">${l.id}</span>
        <span class="cq-level-txt"><b>${esc(l.name)}</b><small>${done} из ${l.topics.length} тем усвоено</small><span class="progress"><i style="width:${pctOf(done, l.topics.length)}%"></i></span></span>${IC.chevron}</a>`; }).join('')}
      ${soon.map((id) => `<div class="cq-level is-soon"><span class="cq-badge">${id}</span><span class="cq-level-txt"><b>${LEVEL_TITLES[id]}</b><small>Темы этого уровня скоро появятся</small></span></div>`).join('')}
    </div>
    ${(D().theory || []).length ? `<a class="th-item cq-notes" href="#/theory/notes"><span class="th-num">${IC.theory || ''}</span><span class="th-txt"><b>Конспекты</b><small>${S.lang === 'en' ? 'Твоя теория из Notion' : 'Короткие справки по грамматике'}: ${D().theory.length} тем</small></span>${IC.chevron}</a>` : ''}`;
}
const LEVEL_TITLES = { A1: 'Начальный', A2: 'Элементарный', B1: 'Средний', B2: 'Выше среднего' };

function prepare(topicId, q) {
  const [kind] = q;
  if (kind === 'c') return { topicId, kind, text: q[1], right: q[2], options: shuffle([q[2], ...shuffle([...q[3]]).slice(0, 3)]) };
  if (kind === 't') return { topicId, kind, text: q[1], accept: q[2] };
  return { topicId, kind, text: q[1], right: q[2], tiles: shuffle([...q[2].split(' '), ...q[3]].map((w, i) => ({ w, i }))) };
}
function startQuiz(kind, id) {
  if (kind === 'topic') {
    const t = courseTopic(id);
    quiz = { kind, topicId: id, level: t.level, qs: shuffle([...t.q]).slice(0, QUIZ_SIZE).map((q) => prepare(id, q)) };
  } else {
    const level = D().course.find((l) => l.id === id);
    quiz = { kind, level: id, qs: level.topics.flatMap((t) => shuffle([...t.q]).slice(0, 2).map((q) => prepare(t.id, q))) };
  }
  Object.assign(quiz, { i: 0, sel: null, picked: [], answered: false, log: [] });
  go('#/theory/quiz');
}
const quizQ = () => quiz.qs[quiz.i];

function renderQuiz() {
  if (quiz.kind === 'flow' && quiz.i >= quiz.qs.length) quiz.qs.push(flowNext());
  if (quiz.i >= quiz.qs.length) return renderQuizEnd();
  const q = quizQ(), done = quiz.answered, last = quiz.log[quiz.log.length - 1], flow = quiz.kind === 'flow' ? flowRec() : null;
  let body = '';
  if (q.kind === 'c') {
    body = `<div class="choices one">${q.options.map((o, n) => `<button class="choice ${done ? (o === q.right ? 'right' : o === quiz.sel ? 'wrong' : '') : o === quiz.sel ? 'sel' : ''}" data-act="cq-pick" data-n="${n}" ${done ? 'disabled' : ''}><kbd>${n + 1}</kbd><span>${esc(o)}</span></button>`).join('')}</div>`;
  } else if (q.kind === 't') {
    body = `<input class="type-input cq-input" id="cq-typed" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Напиши ответ" value="${esc(quiz.typed || '')}" ${done ? 'disabled' : ''}>`;
  } else {
    const used = new Set(quiz.picked);
    body = `<div class="build-answer cq-answer ${done && !last.ok ? 'wrong' : ''}">${quiz.picked.map((i) => `<button class="tile" data-act="cq-untile" data-i="${i}" ${done ? 'disabled' : ''}>${esc(q.tiles.find((t) => t.i === i).w)}</button>`).join('')}</div>
      <div class="build-bank">${q.tiles.map((t) => `<button class="tile ${used.has(t.i) ? 'used' : ''}" data-act="cq-tile" data-i="${t.i}" ${used.has(t.i) || done ? 'disabled' : ''}>${esc(t.w)}</button>`).join('')}</div>`;
  }
  const ready = q.kind === 'c' ? quiz.sel !== null : q.kind === 't' ? true : quiz.picked.length > 0;
  const task = q.task || { c: 'Выбери верный вариант', t: 'Напиши ответ', b: `Собери фразу ${LANGS[S.lang].in}` }[q.kind];
  return `<div class="cq-quiz">
    <div class="cq-top"><button class="icon-btn" data-act="cq-quit" aria-label="Закончить тест">${IC.close || '✕'}</button><div class="progress"><i style="width:${flow ? Math.round((flow.lv % 1) * 100) : pctOf(quiz.i, quiz.qs.length)}%"></i></div><b>${flow ? `${flowLevel(flow.lv)}${flow.run > 1 ? `, ${flow.run} подряд` : ''}` : `${quiz.i + 1} / ${quiz.qs.length}`}</b></div>
    <p class="cq-task">${task}${S.lang === 'es' && q.kind === 'b' ? '' : ''}</p>
    <h2 class="cq-q">${esc(q.text)}</h2>
    ${body}
    ${done ? `<div class="cq-fb ${last.ok ? 'ok' : 'bad'}"><b>${last.ok ? 'Верно' : 'Неверно'}</b>${last.ok ? '' : `<span>Правильно: ${esc(last.right)}</span>`}${q.why ? `<small class="cq-why">${esc(q.why)}</small>` : ''}</div>` : ''}
    <button class="btn ${done ? (last.ok ? 'btn-green' : 'btn-red') : 'btn-green'} btn-wide" data-act="${done ? 'cq-next' : 'cq-check'}" ${!done && !ready ? 'disabled' : ''}>${done ? 'Дальше' : 'Проверить'}</button>
  </div>`;
}
function checkQuiz() {
  const q = quizQ();
  let given, right, ok;
  if (q.kind === 'c') { given = quiz.sel; right = q.right; ok = given === right; }
  else if (q.kind === 't') { given = ($('#cq-typed')?.value || '').trim(); quiz.typed = given; right = q.accept[0]; ok = q.accept.some((a) => norm(a) === norm(given)); if (!given) return; }
  else { given = quiz.picked.map((i) => q.tiles.find((t) => t.i === i).w).join(' '); right = q.right; ok = norm(given) === norm(right); }
  quiz.answered = true;
  quiz.log.push({ topicId: q.topicId, text: q.text, given, right, ok });
  if (quiz.kind === 'flow') { flowGrade(q, ok, right); quiz.log = quiz.log.slice(-3); }
  sfx(ok ? 'ok' : 'bad');
  render();
}
function finishQuiz() {
  const c = courseRec(), t = today();
  const save1 = (id, pct, placed) => {
    const old = c.t[id] || { best: 0, n: 0, pass: 0 };
    const pass = pct >= PASS ? (old.pass || 0) + 1 : 0;
    c.t[id] = { last: pct, best: Math.max(old.best || 0, pct), n: (old.n || 0) + 1, at: t, pass, due: pass ? t + RETEST_DAYS[Math.min(pass - 1, RETEST_DAYS.length - 1)] : 0, ...(placed ? { placed: 1 } : {}) };
  };
  if (quiz.kind === 'topic') save1(quiz.topicId, pctOf(quiz.log.filter((x) => x.ok).length, quiz.log.length));
  else {
    const byTopic = {};
    for (const x of quiz.log) (byTopic[x.topicId] ||= []).push(x.ok);
    for (const [id, oks] of Object.entries(byTopic)) if (!c.t[id] || c.t[id].placed) save1(id, pctOf(oks.filter(Boolean).length, oks.length), true);
    c.placed[quiz.level] = t;
  }
  quiz.saved = true;
  save();
}
function renderQuizEnd() {
  if (!quiz.saved) finishQuiz();
  const right = quiz.log.filter((x) => x.ok).length, pct = pctOf(right, quiz.log.length), wrong = quiz.log.filter((x) => !x.ok);
  const level = D().course.find((l) => l.id === quiz.level);
  const verdict = quiz.kind === 'place'
    ? `Усвоено тем: ${levelDone(level)} из ${level.topics.length}. Остальные ждут в списке «Нужно подтянуть».`
    : pct >= PASS ? 'Тема усвоена. Она вернётся на короткую перепроверку позже.' : `Для зачёта нужно ${PASS} %. Перечитай теорию и попробуй ещё раз.`;
  return `<div class="cq-quiz cq-end">
    ${cat(pct >= PASS ? 'happy' : 'think', 110)}
    <div class="cq-score ${pct >= PASS ? 'ok' : 'bad'}">${pct} %</div>
    <p class="cq-verdict">${right} из ${quiz.log.length} верно. ${verdict}</p>
    ${wrong.length ? `<h2 class="th-group">Ошибки</h2><div class="cq-mistakes">${wrong.map((x) => `<div class="cq-mistake"><b>${esc(x.text)}</b><span class="bad">Твой ответ: ${esc(x.given || 'нет ответа')}</span><span class="ok">Правильно: ${esc(x.right)}</span>${quiz.kind === 'place' ? `<a href="#/theory/${x.topicId}">${esc(courseTopic(x.topicId).title)}</a>` : ''}</div>`).join('')}</div>` : ''}
    <div class="th-foot">
      ${quiz.kind === 'topic' ? `<button class="btn btn-green btn-wide" data-act="cq-start" data-id="${quiz.topicId}">Пройти ещё раз</button><a class="btn btn-ghost btn-wide" href="#/theory/${quiz.topicId}">К теории темы</a>` : ''}
      <a class="btn btn-blue btn-wide" href="#/theory/lvl-${quiz.level}">К темам уровня ${quiz.level}</a>
    </div>
  </div>`;
}
document.addEventListener('keydown', (e) => {
  if (!quiz || route()[1] !== 'quiz' || quiz.i >= quiz.qs.length) return;
  if (e.key === 'Enter') { e.preventDefault(); return quiz.answered ? actions['cq-next']() : checkQuiz(); }
  if (!quiz.answered && quizQ().kind === 'c' && /^[1-4]$/.test(e.key)) { quiz.sel = quizQ().options[+e.key - 1] ?? quiz.sel; render(); }
});

// ---------- фразы ----------
const phraseCounts = (list) => { const c = { new: 0, learning: 0, learned: 0, total: list.length }; for (const x of list) c[status(x.id)]++; return c; };
const phraseDue = () => { const t = today(); return D().phrases.filter((x) => { const r = LP().words[x.id]; return r && r.s >= 1 && r.due <= t; }).map((x) => x.id); };
const phraseTokens = (text) => text.replace(/[¿¡]/g, '').split(/\s+/).map((x) => x.replace(/^[.,!?…;:"«»()]+|[.,!?…;:"«»()]+$/g, '')).filter(Boolean);
function startPhraseLesson(fresh, review, back = '#/phrases') {
  if (!fresh.length && !review.length) return toast('Здесь пока нечего повторять');
  const steps = [], later = [];
  for (const id of fresh) {
    steps.push({ t: 'pintro', id, phrase: true }, { t: 'pchoice', id, phrase: true });
    later.push({ t: 'pbuild', id, phrase: true });
  }
  for (const id of review) later.push({ t: strength(id) >= 2 ? 'pbuild' : pick(['pbuild', 'preverse']), id, phrase: true });
  steps.push(...shuffle(later));
  lesson = { back, kind: 'phrase', consolidate: !fresh.length, steps, i: 0, newIds: fresh.slice(), graded: new Set(), retries: {}, correct: 0, total: 0, xp: 0, combo: 0, best: 0, answered: null, sel: null, start: Date.now() };
  go('#/lesson');
}
function learnPhrases(list, back) {
  // новые — сначала из самого лёгкого уровня, где они ещё есть, в случайном порядке
  const fresh = list.filter((x) => status(x.id) === 'new');
  const lv = LEVELS.find((l) => fresh.some((x) => x.lvl === l));
  const ids = shuffle(fresh.filter((x) => x.lvl === lv).map((x) => x.id)).slice(0, 5);
  if (ids.length) return startPhraseLesson(ids, shuffle(phraseDue()).slice(0, 3), back);
  reviewPhrases(list, back);
}
function reviewPhrases(list, back) {
  const due = phraseDue().filter((id) => list.some((x) => x.id === id));
  const ids = due.length ? due : list.filter((x) => status(x.id) !== 'new').map((x) => x.id);
  startPhraseLesson([], shuffle(ids).slice(0, 10), back);
}
function phraseIntroView(w) {
  const r = rec(w.id);
  return `
    <h1 class="ex-title"><span class="tag-new">Новая фраза</span></h1>
    <div class="speaker-row">${cat('happy', 96)}
      <div class="bubble bubble-word"><div class="bw-line">${say(w.id, 'say-lg')}<span class="bw-word phrase">${esc(w.w)}</span></div></div>
    </div>
    <div class="intro-card">
      <div class="intro-tr">${esc(w.t)}</div>
      ${w.note ? `<p class="ph-note">${esc(w.note)}</p>` : ''}
      <label class="assoc"><span>Ассоциация, чтобы запомнить</span>
        <textarea data-assoc="${esc(w.id)}" rows="2" placeholder="Ситуация, где ты это скажешь">${esc(r?.as || '')}</textarea></label>
    </div>`;
}
function phraseChoiceView(st, w) {
  const reverse = st.t === 'preverse', field = reverse ? 'w' : 't';
  if (!st.opts) {
    const others = D().phrases.filter((x) => x.id !== w.id && norm(x[field]) !== norm(w[field]));
    const same = shuffle(others.filter((x) => x.cat === w.cat)), rest = shuffle(others.filter((x) => x.cat !== w.cat));
    st.opts = shuffle([w, ...[...same, ...rest].slice(0, 3)]).map((x) => x.id);
  }
  const prompt = reverse
    ? `<h1 class="ex-title">Как это сказать ${LANGS[S.lang].in}?</h1><div class="speaker-row">${cat('think', 96)}<div class="bubble bubble-word"><span class="bw-word ru">${esc(w.t)}</span></div></div>`
    : `<h1 class="ex-title">Что значит эта фраза?</h1><div class="speaker-row">${cat('idle', 96)}<div class="bubble bubble-word"><div class="bw-line">${say(w.id, 'say-lg')}<span class="bw-word phrase">${esc(w.w)}</span></div></div></div>`;
  const a = lesson.answered;
  return `${prompt}
    <div class="choices one">${st.opts.map((id, i) => {
      const x = PH(id);
      let cls = lesson.sel === id ? 'sel' : '';
      if (a) cls = id === w.id ? 'right' : id === lesson.sel ? 'wrong' : '';
      return `<button class="choice" data-act="pick" data-id="${esc(id)}" ${a ? 'disabled' : ''}><kbd>${i + 1}</kbd><span>${esc(x[field])}</span></button>`;
    }).join('')}</div>`;
}
function phraseBuildView(st, w) {
  const sentence = st.t === 'sbuild';
  if (!st.bank) {
    st.target = phraseTokens(sentence ? w.ex : w.w);
    const have = new Set(st.target.map((x) => x.toLowerCase()));
    const pool = shuffle((sentence ? distractors(w, 'w', 8).filter((x) => !x.w.includes(' ')) : D().phrases.filter((x) => x.id !== w.id)).flatMap((x) => phraseTokens(x.w))).filter((x) => !have.has(x.toLowerCase()));
    const extra = [...new Set(pool)].slice(0, st.target.length > 6 ? 2 : 3);
    st.bank = shuffle([...st.target, ...extra]).map((text, i) => ({ i, text }));
    st.picked = [];
  }
  const a = lesson.answered;
  return `<h1 class="ex-title">${sentence ? 'Переведи предложение' : 'Собери фразу'}</h1>
    <div class="speaker-row">${cat('think', 96)}<div class="bubble bubble-word"><span class="bw-word ru">${esc(sentence ? w.exr : w.t)}</span></div></div>
    <div class="build-answer ${a ? (a.ok ? 'right' : 'wrong') : ''}">${st.picked.map((i) => `<button class="tile" data-act="tile-back" data-i="${i}" ${a ? 'disabled' : ''}>${esc(st.bank[i].text)}</button>`).join('')}</div>
    <div class="build-bank">${st.bank.map((b) => { const used = st.picked.includes(b.i); return `<button class="tile ${used ? 'used' : ''}" data-act="tile" data-i="${b.i}" ${used || a ? 'disabled' : ''}>${esc(b.text)}</button>`; }).join('')}</div>`;
}
const phraseRow = (x) => `<div class="phrase-row" data-act="word" data-id="${esc(x.id)}">
  ${say(x.id, 'say-sm')}
  <div class="pr-main"><b>${esc(x.w)}</b><span>${esc(x.t)}</span>${x.note ? `<small>${esc(x.note)}</small>` : ''}</div>
  ${statusMark(x.id)}</div>`;
function renderPhrases(arg) {
  if (!hasPhrases()) return `<div class="empty">${cat('think', 90)}<p>Фразы скоро появятся</p></div>`;
  const db = D();
  if (arg && db.phCats.some((c) => c.id === arg)) {
    const c = db.phCats.find((x) => x.id === arg), list = db.phrases.filter((x) => x.cat === arg), cn = phraseCounts(list), done = cn.learned + cn.learning;
    const color = UNIT_COLORS[db.phCats.indexOf(c) % UNIT_COLORS.length];
    return `<header class="page-head"><a class="icon-btn" href="#/phrases" aria-label="Назад">${IC.back}</a><h1 class="grow">${esc(c.name)}</h1></header>
      <section class="cat-hero u-${color}">
        <div class="ch-nums"><b>${cn.learned}</b><span>из ${count(cn.total, 'phrase')} выучено${cn.learning ? ` · ${cn.learning} закрепляю` : ''}</span></div>
        <div class="lc-bar"><i style="width:${(done / cn.total) * 100}%"></i></div>
        <div class="ch-actions two">
          <button class="btn btn-white" data-act="ph-learn" data-cat="${esc(arg)}" ${cn.new ? '' : 'disabled'}>Учить новые</button>
          <button class="btn btn-white" data-act="ph-review" data-cat="${esc(arg)}" ${done ? '' : 'disabled'}>Повторить</button>
        </div>
      </section>
      <div class="phrase-list">${list.map(phraseRow).join('')}</div>`;
  }
  const cn = phraseCounts(db.phrases), due = phraseDue().length;
  return `<header class="page-head"><h1>Фразы</h1></header>
    <p class="lead">Устойчивые выражения — как на самом деле говорят ${S.lang === 'en' ? 'англичане и американцы' : 'испанцы'}.</p>
    <div class="dict-stats">
      <div><b class="c-green">${cn.learned}</b><small>выучено</small></div>
      <div><b class="c-orange">${cn.learning}</b><small>закрепляю</small></div>
      <div><b>${cn.new}</b><small>впереди</small></div>
    </div>
    ${consolidateCard(db.phrases.filter((x) => status(x.id) === 'learning'), 'ph-consolidate', 'phrase')}
    <div class="verb-actions">
      <button class="btn btn-green" data-act="ph-learn" ${cn.new ? '' : 'disabled'}>Учить новые</button>
      <button class="btn btn-blue" data-act="ph-review" ${cn.learned + cn.learning ? '' : 'disabled'}>${due ? `Повторить · ${due}` : 'Прогнать выученные'}</button>
    </div>
    <div class="cat-grid">${db.phCats.map((c, i) => {
      const list = db.phrases.filter((x) => x.cat === c.id), k = phraseCounts(list), done = k.learned + k.learning, pct = Math.round((done / k.total) * 100);
      return `<a class="cat-tile u-${UNIT_COLORS[i % UNIT_COLORS.length]}" href="#/phrases/${c.id}">
        <span class="ct-ring" style="--p:${pct}"><b>${pct}%</b></span>
        <span class="ct-txt"><b>${esc(c.name)}</b><small>${done} из ${k.total}</small></span></a>`;
    }).join('')}</div>`;
}

// ---------- глаголы: три формы ----------
const verbStatusList = (list) => { const c = { new: 0, learning: 0, learned: 0, total: list.length }; for (const v of list) c[status(v.id)]++; return c; };
const verbDue = () => { const t = today(); return D().verbs.filter((v) => { const r = LP().words[v.id]; return r && r.s >= 1 && r.due <= t; }).map((v) => v.id); };
// форма принимается, если каждый введённый вариант есть в списке (was/were, learnt/learned)
function formOk(input, spec) {
  const allowed = spec.split('/').map(norm);
  const parts = norm(input).split(/\s*(?:\/|,| or )\s*/).filter(Boolean);
  return parts.length > 0 && parts.every((x) => allowed.includes(x));
}
function startVerbLesson(fresh, review) {
  if (!fresh.length && !review.length) return toast('Здесь пока нечего повторять');
  const steps = [], later = [];
  for (const id of fresh) {
    steps.push({ t: 'vintro', id, verb: true }, { t: 'vchoice', id, verb: true });
    later.push({ t: 'vforms', id, verb: true });
  }
  for (const id of review) later.push({ t: 'vforms', id, verb: true });
  steps.push(...shuffle(later));
  lesson = { back: '#/verbs', kind: 'verb', consolidate: !fresh.length, steps, i: 0, newIds: fresh.slice(), graded: new Set(), retries: {}, correct: 0, total: 0, xp: 0, combo: 0, best: 0, answered: null, sel: null, start: Date.now() };
  go('#/lesson');
}
function verbIntroView(w) {
  const r = rec(w.id);
  return `
    <h1 class="ex-title"><span class="tag-new">Новый глагол</span></h1>
    <div class="speaker-row">${cat('happy', 96)}
      <div class="bubble bubble-word"><div class="bw-line">${say(w.id, 'say-lg')}<span class="bw-word">${esc(w.v1)}</span></div><div class="bw-meta">${esc(w.t)}</div></div>
    </div>
    <div class="triplet">
      <div class="tp"><small>1 форма</small><b>${esc(w.v1)}</b></div>
      <div class="tp"><small>2 форма</small><b>${esc(w.v2)}</b></div>
      <div class="tp"><small>3 форма</small><b>${esc(w.v3)}</b></div>
    </div>
    <p class="tp-hint">2-я форма — прошедшее время: <i>Yesterday I ${esc(w.v2.split('/')[0])}…</i><br>3-я — после have / has и в пассиве: <i>I have ${esc(w.v3.split('/')[0])}…</i></p>
    <label class="assoc"><span>Ассоциация, чтобы запомнить</span>
      <textarea data-assoc="${esc(w.id)}" rows="2" placeholder="Например: go — went — gone: «пошёл — ушёл — пропал»">${esc(r?.as || '')}</textarea></label>`;
}
function verbChoiceView(st, w) {
  if (!st.opts) {
    const reg = (x) => (x.endsWith('e') ? x + 'd' : x + 'ed');
    const v2 = w.v2.split('/')[0], v3 = w.v3.split('/')[0];
    const fakes = [`${reg(w.v1)} – ${reg(w.v1)}`, `${v2} – ${reg(w.v1)}`, `${reg(w.v1)} – ${v3}`, `${v3} – ${v2}`, `${v2} – ${v2}`, `${v3} – ${v3}`]
      .map((f) => `${w.v1} – ${f}`).filter((f, i, a) => f !== w.w && f !== `${w.v1} – ${v2} – ${v3}` && a.indexOf(f) === i);
    st.opts = shuffle([w.w, ...shuffle(fakes).slice(0, 3)]);
    st.correct = st.opts.indexOf(w.w);
  }
  const a = lesson.answered;
  return `<h1 class="ex-title">Выбери правильные формы</h1>
    <div class="speaker-row">${cat('think', 96)}<div class="bubble bubble-word"><span class="bw-word">${esc(w.v1)}</span><div class="bw-meta">${esc(w.t)}</div></div></div>
    <div class="choices one">${st.opts.map((o, i) => {
      let cls = lesson.sel === String(i) ? 'sel' : '';
      if (a) cls = i === st.correct ? 'right' : String(i) === lesson.sel ? 'wrong' : '';
      return `<button class="choice" data-act="pick" data-id="${i}" ${a ? 'disabled' : ''}><kbd>${i + 1}</kbd><span>${esc(o)}</span></button>`;
    }).join('')}</div>`;
}
function verbFormsView(w) {
  const a = lesson.answered;
  const cell = (n, label, val, id, ok) => `<label class="form-cell ${a ? (ok ? 'right' : 'wrong') : ''}"><small>${n} форма · ${label}</small>
    <input id="${id}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" lang="en" value="${esc(val || '')}" ${a ? 'disabled' : ''} placeholder="?"></label>`;
  return `<h1 class="ex-title">Напиши 2-ю и 3-ю форму</h1>
    <div class="speaker-row">${cat('think', 96)}<div class="bubble bubble-word"><span class="bw-word">${esc(w.v1)}</span><div class="bw-meta">${esc(w.t)}</div></div></div>
    <form class="forms" data-form="type">
      <div class="form-cell fixed"><small>1 форма</small><b>${esc(w.v1)}</b></div>
      ${cell(2, 'Past Simple', a?.f2, 'f2', a?.ok2)}
      ${cell(3, 'Past Participle', a?.f3, 'f3', a?.ok3)}
      <button hidden></button>
    </form>`;
}
function renderVerbs() {
  if (!hasVerbs()) return `<div class="empty">${cat('think', 90)}<p>Три формы глагола есть только в английском</p></div>`;
  const all = D().verbs, c = verbStatusList(all), due = verbDue().length;
  const tab = vv.tab, list = all.filter((v) => tab === 'all' || String(v.tier) === tab);
  return `
    <header class="page-head"><h1>Глаголы</h1></header>
    <p class="lead">Неправильные глаголы: учим сразу все три формы.</p>
    <div class="dict-stats">
      <div><b class="c-green">${c.learned}</b><small>выучено</small></div>
      <div><b class="c-orange">${c.learning}</b><small>закрепляю</small></div>
      <div><b>${c.new}</b><small>впереди</small></div>
    </div>
    ${consolidateCard(all.filter((v) => status(v.id) === 'learning'), 'verbs-consolidate', 'verb')}
    <div class="verb-actions">
      <button class="btn btn-green" data-act="verbs-learn" ${c.new ? '' : 'disabled'}>Учить новые</button>
      <button class="btn btn-blue" data-act="verbs-review" ${c.learned + c.learning ? '' : 'disabled'}>${due ? `Повторить · ${due}` : 'Прогнать выученные'}</button>
    </div>
    <div class="tabs-line">${[['1', 'Самые нужные'], ['2', 'Остальные'], ['all', 'Все']].map(([id, label]) => `<button class="tl ${tab === id ? 'on' : ''}" data-act="verbs-tab" data-tab="${id}">${label}</button>`).join('')}</div>
    <div class="verb-list">${list.map((v) => { const st = status(v.id); return `<div class="verb-row" data-act="word" data-id="${esc(v.id)}">
      ${say(v.id, 'say-sm')}
      <div class="vr-forms"><b>${esc(v.v1)}</b><span>${esc(v.v2)}</span><span>${esc(v.v3)}</span></div>
      <div class="vr-tr">${esc(v.t)}</div>
      ${statusMark(v.id)}
    </div>`; }).join('')}</div>`;
}
const vv = { tab: '1' };

function nextStep() {
  if (!lesson) return;
  lesson.answered = null;
  lesson.sel = null;
  lesson.i++;
  renderLesson();
}
function renderLessonEnd() {
  if (!lesson.finished) {
    lesson.finished = true;
    lesson.xp += 5; addXP(5);
    dayStat().l = (dayStat().l || 0) + 1;
    bumpStreak();
    save();
    sfx('done');
  }
  const acc = lesson.total ? Math.round((lesson.correct / lesson.total) * 100) : 100;
  const secs = Math.round((Date.now() - lesson.start) / 1000);
  const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const learnedNow = lesson.newIds.filter((id) => status(id) !== 'new').length;
  app.innerHTML = `
    <main class="lesson-end">
      <div class="end-hero">${cat(acc >= 70 ? 'happy' : 'idle', 150)}</div>
      <h1>${acc >= 90 ? 'Урок пройден идеально!' : acc >= 70 ? 'Урок пройден!' : 'Хорошая тренировка!'}</h1>
      <p class="end-sub">${lesson.consolidate ? `Осталось закрепить: ${count(lesson.kind === 'phrase' ? D().phrases.filter((x) => status(x.id) === 'learning').length : lesson.kind === 'verb' ? D().verbs.filter((x) => status(x.id) === 'learning').length : learningWords().length, lesson.kind || 'word')}` : lesson.kind ? `Теперь закрепи ${lesson.kind === 'phrase' ? 'их' : 'эти глаголы'} — кнопка «Закрепить» на странице ${lesson.kind === 'phrase' ? 'фраз' : 'глаголов'}` : `Начато сегодня: ${count(dayStat().n)}`}</p>
      <div class="end-stats">
        ${lesson.consolidate ? `<div class="end-stat yellow"><small>Закреплено</small><b>+${lesson.mastered || 0}</b></div>` : `<div class="end-stat yellow"><small>Новых ${NOUN[lesson.kind || 'word'][2]}</small><b>+${learnedNow}</b></div>`}
        <div class="end-stat green"><small>${acc >= 90 ? 'Отлично' : 'Точность'}</small><b>${IC.check}${acc}%</b></div>
        <div class="end-stat blue"><small>Время</small><b>${time}</b></div>
      </div>
      <footer class="end-foot">
        <button class="btn btn-green btn-wide" data-act="end-next">Дальше</button>
      </footer>
    </main>`;
}

// ---------- словарь ----------
const wv = { q: '', seg: 'all', cat: '', limit: 120 };

function filterWords() {
  const q = norm(wv.q), qa = stripAcc(q);
  return D().words.filter((w) => {
    if (wv.cat && w.cat !== wv.cat) return false;
    if (wv.seg === 'star') { if (!rec(w.id)?.st) return false; }
    else if (wv.seg !== 'all' && status(w.id) !== wv.seg) return false;
    if (q) return stripAcc(norm(w.w)).includes(qa) || norm(w.t).includes(q);
    return true;
  });
}
function wordRow(w) {
  const st = status(w.id), r = rec(w.id);
  return `<div class="word-row" data-act="word" data-id="${esc(w.id)}">
    ${say(w.id, 'say-sm')}
    <div class="wr-main"><b>${esc(w.w)}${r?.st ? ' <span class="star-on">★</span>' : ''}</b><span>${esc(w.t)}</span></div>
    ${statusMark(w.id)}
  </div>`;
}
function listHTML() {
  const list = filterWords();
  if (!list.length) return `<div class="empty">${cat('think', 90)}<p>${wv.q ? 'Ничего не нашлось' : wv.seg === 'star' ? 'Отмечай слова звёздочкой — они соберутся здесь' : 'Пока пусто'}</p></div>`;
  return `<p class="list-count">${words(list.length)}</p>` + list.slice(0, wv.limit).map(wordRow).join('') +
    (list.length > wv.limit ? `<button class="btn btn-ghost btn-wide" data-act="more-rows">Показать ещё ${list.length - wv.limit}</button>` : '');
}
afterRender.cats = () => {
  const input = $('#wsearch');
  input?.addEventListener('input', () => {
    wv.q = input.value; wv.limit = 120;
    $('#wlist').innerHTML = wv.q.trim() ? listHTML() : '';
    $('#cat-tiles')?.classList.toggle('hidden', !!wv.q.trim());
  });
};

// ---------- повторение и карточки ----------
let cards = null;
let cardDir = 'front';
function startCards(ids, kind, back = '#/cats') {
  if (!ids.length) return toast('Здесь пока нет слов');
  const list = shuffle(ids.slice()).slice(0, 30);
  cards = { ids: list, i: 0, flipped: false, know: [], again: [], kind, back };
  go('#/cards');
}
function renderCardSession() {
  const c = cards;
  if (c.i >= c.ids.length) {
    app.innerHTML = `
      <main class="lesson-end">
        <div class="end-hero">${cat('happy', 140)}</div>
        <h1>Колода пройдена!</h1>
        <div class="end-stats two">
          <div class="end-stat green"><small>Знаю</small><b>${c.know.length}</b></div>
          <div class="end-stat red"><small>Повторить</small><b>${c.again.length}</b></div>
        </div>
        <footer class="end-foot">
          ${c.again.length ? '<button class="btn btn-ghost btn-wide" data-act="cards-again">Ещё раз незнакомые</button>' : ''}
          <button class="btn btn-green btn-wide" data-act="cards-exit">Готово</button>
        </footer>
      </main>`;
    return;
  }
  const w = W(c.ids[c.i]), r = rec(w.id);
  const front = cardDir === 'front'
    ? `<div class="fc-word">${esc(w.w)}</div>${w.ipa ? `<div class="fc-meta">${esc(w.ipa)}</div>` : ''}${say(w.id, 'say-lg')}`
    : `<div class="fc-word ru">${meaning(w.t)}</div>`;
  const back = `
    <div class="fc-small">${cardDir === 'front' ? esc(w.w) : ''}</div>
    <div class="fc-word ${cardDir === 'front' ? 'ru' : ''}">${cardDir === 'front' ? meaning(w.t) : esc(w.w)}</div>
    ${cardDir === 'back' ? say(w.id, 'say-lg') : ''}
    ${usage(w)}
    ${w.ex ? `<div class="example">${say(w.id, 'say-sm', true)}<div><p>${esc(w.ex)}</p>${w.exr ? `<small>${esc(w.exr)}</small>` : ''}</div></div>` : ''}
    ${r?.as ? `<div class="assoc-view"><b>Ассоциация:</b> ${esc(r.as)}</div>` : ''}`;
  app.innerHTML = `
    <main class="lesson cards-session">
      <header class="lesson-top">
        <button class="icon-btn" data-act="cards-exit">${IC.close}</button>
        <div class="progress"><i style="width:${Math.max(3, (c.i / c.ids.length) * 100)}%"></i></div>
        <span class="counter">${c.i + 1}/${c.ids.length}</span>
        <button class="dir-btn" data-act="dir" data-dir="${cardDir === 'front' ? 'back' : 'front'}" aria-label="Сменить направление перевода">${cardDir === 'front' ? `${S.lang.toUpperCase()} → RU` : `RU → ${S.lang.toUpperCase()}`}</button>
      </header>
      <section class="deck-stage">
        <div class="swipe-tag left">Ещё раз</div><div class="swipe-tag right">Знаю</div>
        <div class="fcard ${c.flipped ? 'flipped' : ''}" id="fcard">
          <div class="fface front">${front}<p class="tap-hint">Нажми, чтобы перевернуть</p></div>
          <div class="fface back">${back}</div>
        </div>
      </section>
      <footer class="lesson-foot"><div class="foot-in">
        <button class="btn btn-red-ghost" data-act="card-grade" data-ok="0">Ещё раз</button>
        <button class="btn btn-green" data-act="card-grade" data-ok="1">Знаю</button>
      </div></footer>
    </main>`;
  if (S.settings.autoplay && cardDir === 'front') speak(w);
  bindSwipe($('#fcard'));
}
function gradeCard(ok) {
  const c = cards, id = c.ids[c.i], st = status(id);
  (ok ? c.know : c.again).push(id);
  if (st === 'new') { if (ok) markKnown(id); }
  else if (!ok || rec(id)?.due <= today()) grade(id, ok);
  if (ok) addXP(1);
  save();
  c.i++; c.flipped = false;
  renderCardSession();
}
function bindSwipe(el) {
  if (!el) return;
  let x0 = null, dx = 0, moved = false;
  el.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; x0 = e.clientX; dx = 0; moved = false; el.setPointerCapture(e.pointerId); el.style.transition = 'none'; });
  el.addEventListener('pointermove', (e) => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    if (Math.abs(dx) > 6) moved = true;
    el.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)${cards.flipped ? ' rotateY(180deg)' : ''}`;
    el.parentElement.dataset.swipe = dx > 40 ? 'right' : dx < -40 ? 'left' : '';
  });
  const end = () => {
    if (x0 === null) return;
    x0 = null;
    el.style.transition = '';
    el.parentElement.dataset.swipe = '';
    if (Math.abs(dx) > 90) {
      el.style.transform = `translateX(${dx > 0 ? 600 : -600}px) rotate(${dx > 0 ? 25 : -25}deg)`;
      setTimeout(() => gradeCard(dx > 0), 180);
    } else {
      el.style.transform = '';
      if (!moved) flipCard();
    }
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}
function flipCard() {
  const el = $('#fcard');
  if (!el) return;
  cards.flipped = !cards.flipped;
  el.classList.toggle('flipped', cards.flipped);
  if (cards.flipped && cardDir === 'back') speak(W(cards.ids[cards.i]));
}

// ---------- профиль ----------
function renderProfile() {
  const lp = LP(), c = counts(), t = today();
  const last = Array.from({ length: 7 }, (_, i) => t - 6 + i);
  const perDay = (d) => S.day[dayKey(d)]?.n || 0;
  const maxN = Math.max(5, ...last.map(perDay));
  const week = last.reduce((a, d) => a + perDay(d), 0);
  const wd = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  return `
    <header class="profile-head">
      <div class="avatar">${cat('happy', 104)}</div>
      <div><h1>Мой профиль</h1><p>${LANGS[S.lang].flag}<span>${LANGS[S.lang].name} · уровень ${lp.level}</span></p></div>
    </header>
    <h2 class="h2">Статистика</h2>
    <section class="stat-grid">
      <div class="stat-box">${ICON.book}<div><b>${c.learned}</b><small>выучено из ${c.total}</small></div></div>
      <div class="stat-box">${ICON.words}<div><b>${c.new}</b><small>осталось</small></div></div>
      <div class="stat-box">${ICON.target}<div><b>+${dayStat().n}</b><small>сегодня</small></div></div>
      <div class="stat-box">${ICON.repeat}<div><b>+${week}</b><small>за 7 дней</small></div></div>
    </section>
    <h2 class="h2">Новые слова по дням</h2>
    <section class="box week">${last.map((d) => { const v = perDay(d); return `<div class="wk"><b class="wk-n">${v || ''}</b><div class="wk-bar"><i style="height:${Math.max(6, (v / maxN) * 100)}%" class="${v ? 'on' : ''}"></i></div><small>${wd[new Date(d * 864e5).getUTCDay()]}</small></div>`; }).join('')}</section>

    <h2 class="h2">Язык</h2>
    <section class="lang-grid">${Object.entries(LANGS).map(([id, l]) => `
      <button class="pick-card ${S.lang === id ? 'sel' : ''}" data-act="switch-lang" data-lang="${id}">${l.flag}<span><b>${l.name}</b><small>${S.langs[id]?.level ? `уровень ${S.langs[id].level}` : 'начать'}</small></span></button>`).join('')}</section>

    <h2 class="h2">Настройки · ${LANGS[S.lang].name}</h2>
    <section class="box settings">
      <div class="set-col"><span>Мой уровень — для кнопки «Учить новые слова»</span>
        <div class="seg-row">${LANGS[S.lang].levels.map((lv) => `<button class="${lp.level === lv ? 'on' : ''}" data-act="set-level" data-level="${lv}">${lv}</button>`).join('')}</div></div>
      <div class="set-col"><span>Новых слов в день</span>
        <div class="seg-row">${GOALS.map(([n]) => `<button class="${lp.daily === n ? 'on' : ''}" data-act="set-daily" data-n="${n}">${n}</button>`).join('')}</div></div>
    </section>
    <h2 class="h2">Звук</h2>
    <section class="box settings">
      ${toggleRow('autoplay', 'Произносить слова автоматически')}
      ${toggleRow('slow', 'Медленное произношение')}
      ${toggleRow('sound', 'Звуки ответов')}
    </section>
    <h2 class="h2">Данные</h2>
    <section class="box settings">
      <button class="set-row" data-act="import-old"><span>Перенести слова со старого сайта</span>${IC.chevron}</button>
      <button class="set-row" data-act="export"><span>Сохранить прогресс в файл</span>${IC.chevron}</button>
      <label class="set-row"><span>Загрузить прогресс из файла</span>${IC.chevron}<input type="file" accept="application/json" id="import-file" hidden></label>
      <button class="set-row danger" data-act="reset-lang"><span>Сбросить прогресс · ${LANGS[S.lang].name}</span>${IC.chevron}</button>
    </section>
    <p class="foot-note">Прогресс хранится в этом браузере. Озвучка — нейроголоса Microsoft.</p>`;
}
const toggleRow = (key, label) => `<button class="set-row" data-act="toggle" data-key="${key}"><span>${label}</span><i class="switch ${S.settings[key] ? 'on' : ''}"></i></button>`;
afterRender.profile = () => {
  $('#import-file')?.addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (data?.v !== 1 || !data.langs) throw new Error('bad');
      if (!confirm('Заменить текущий прогресс данными из файла?')) return;
      S = { ...blank(), ...data };
      save();
      Object.keys(DB).forEach((l) => indexLang(l));
      toast('Прогресс загружен');
      render();
    } catch { toast('Это не файл прогресса dLang'); }
  });
};

// ---------- шторки ----------
const sheetRoot = $('#sheet-root');
function openSheet(html) {
  sheetRoot.innerHTML = `<div class="sheet-backdrop" data-act="close-sheet"></div><div class="sheet" role="dialog"><div class="sheet-grip"></div>${html}</div>`;
  requestAnimationFrame(() => sheetRoot.classList.add('open'));
  document.body.classList.add('noscroll');
}
function closeSheet() {
  if (!sheetRoot.innerHTML) return;
  sheetRoot.classList.remove('open');
  document.body.classList.remove('noscroll');
  setTimeout(() => { if (!sheetRoot.classList.contains('open')) sheetRoot.innerHTML = ''; }, 220);
}
function wordSheet(id) {
  const w = anyWord(id);
  if (!w) return;
  const r = rec(id), st = status(id);
  const next = r?.s ? (r.due <= today() ? 'сегодня' : `через ${days(r.due - today())}`) : '';
  const about = w.verb ? 'Неправильный глагол' : w.phrase ? D().phCats.find((c) => c.id === w.cat)?.name || 'Фраза' : catName(w);
  openSheet(`
    <div class="ws">
      <div class="ws-top"><span class="st-pill st-${st}">${STATUS_NAME[st]}</span>${w.lvl ? `<span class="lvl">${w.lvl}</span>` : ''}<span class="ws-cat">${esc(about)}</span>
        ${w.verb || w.phrase ? '' : `<button class="star-btn ${r?.st ? 'on' : ''}" data-act="star" data-id="${esc(id)}" aria-label="В избранное">${IC.star}</button>`}</div>
      <div class="ws-word">${say(w.id, 'say-lg')}<div><h2>${esc(w.w)}</h2>${w.ipa || POS_RU[w.pos] ? `<span class="ws-meta">${esc(w.ipa || '')} ${POS_RU[w.pos] ? `<span class="pos">${POS_RU[w.pos]}</span>` : ''}</span>` : ''}</div></div>
      <div class="ws-tr">${w.verb || w.phrase ? esc(w.t) : meaning(w.t)}</div>
      ${w.phrase && w.note ? `<p class="ws-note">${esc(w.note)}</p>` : usage(w)}
      ${w.ex ? `<div class="example">${say(w.id, 'say-sm', true)}<div><p>${esc(w.ex)}</p>${w.exr ? `<small>${esc(w.exr)}</small>` : ''}</div></div>` : ''}
      ${w.verb || w.phrase ? '' : nearList(w)}
      <label class="assoc"><span>Моя ассоциация</span>
        <textarea data-assoc="${esc(id)}" rows="3" placeholder="Картинка в голове, созвучие, история — всё, что поможет вспомнить">${esc(r?.as || '')}</textarea></label>
      ${r?.n ? `<p class="ws-stat">Ответов: ${r.ok || 0} верно · ${r.bad || 0} с ошибкой${next ? ` · повторение ${next}` : ''}</p>` : ''}
      <div class="ws-actions">
        ${st !== 'learned' ? `<button class="btn btn-ghost btn-wide" data-act="know" data-id="${esc(id)}">Я уже знаю ${w.verb ? 'этот глагол' : w.phrase ? 'эту фразу' : 'это слово'}</button>` : `<button class="btn btn-ghost btn-wide" data-act="reset-word" data-id="${esc(id)}">Учить заново</button>`}
        ${w.custom ? `<button class="btn btn-ghost btn-wide" data-act="edit-word" data-id="${esc(id)}">Изменить</button>` : ''}
      </div>
    </div>`);
}
function nearList(w) {
  const list = nearWords(w);
  return list.length ? `<div class="near-list"><h3>Близкие слова</h3>${list.map((x) => `<button data-act="word" data-id="${esc(x.id)}"><b>${esc(x.w)}</b><span>${esc(x.t)}</span></button>`).join('')}</div>` : '';
}
// своё слово: нейросеть внутри Дворца даёт точный перевод, пример и сочетания
async function translateWord(btn) {
  const form = btn.closest('form'), val = (k) => form.elements[k].value.trim();
  if (!val('w')) return form.elements.w.focus();
  btn.disabled = true;
  btn.textContent = 'Перевожу…';
  try {
    const r = await window.DLANG_AI({ mode: 'word', lang: S.lang, level: 'B1', word: val('w'), mine: val('t'), example: val('ex') });
    if (!form.isConnected) return;
    if (!r.t) throw new Error('empty');
    for (const k of ['w', 't', 'ex', 'exr']) if (r[k]) form.elements[k].value = r[k];
    form.extra = { ipa: r.ipa || '', pos: POS_RU[r.pos] ? r.pos : '', col: (r.col || []).join('; '), note: r.note || '' };
    form.querySelector('.ai-usage').innerHTML = usage(form.extra) + (r.check ? `<p class="w-note">${esc(r.check)}</p>` : '');
    btn.textContent = 'Перевести ещё раз';
  } catch { toast('Не получилось перевести. Попробуй ещё раз'); btn.textContent = 'Перевести и проверить'; }
  btn.disabled = false;
}
function wordForm(id) {
  const w = id ? W(id) : null;
  const r = id ? rec(id) : null;
  const cats = [MINE, ...D().cats];
  openSheet(`
    <form class="form" data-form="word" data-id="${esc(id || '')}">
      <h2>${w ? 'Изменить слово' : 'Своё слово'}</h2>
      <label><span>Слово ${LANGS[S.lang].in}</span><input name="w" required value="${esc(w?.w || '')}" autocomplete="off" lang="${S.lang}" placeholder="${{ en: 'serendipity', es: 'la sobremesa', ru: 'обшлаг' }[S.lang]}"></label>
      <label><span>${LANGS[S.lang].tLabel || 'Перевод'}</span><input name="t" required value="${esc(w?.t || '')}" autocomplete="off" placeholder="${{ en: 'счастливая случайность', es: 'беседа за столом после еды', ru: 'отворот на конце рукава' }[S.lang]}"></label>
      ${S.lang !== 'ru' && skillAi() ? '<button type="button" class="btn btn-ghost btn-wide" data-act="translate-word">Перевести и проверить</button>' : ''}
      <div class="ai-usage">${w ? usage(w) : ''}</div>
      <label><span>Пример <small>— необязательно</small></span><input name="ex" value="${esc(w?.ex || '')}" autocomplete="off" lang="${S.lang}"></label>
      <label><span>Перевод примера <small>— необязательно</small></span><input name="exr" value="${esc(w?.exr || '')}" autocomplete="off"></label>
      <label><span>Ассоциация <small>— необязательно</small></span><textarea name="as" rows="2">${esc(r?.as || '')}</textarea></label>
      <label><span>Тема</span><select name="cat">${cats.map((c) => `<option value="${c.id}" ${(w?.cat || 'mine') === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <div class="form-actions">
        ${w ? `<button type="button" class="btn btn-red-ghost" data-act="delete-word" data-id="${esc(id)}">Удалить</button>` : ''}
        <button class="btn btn-green btn-wide">${w ? 'Сохранить' : 'Добавить'}</button>
      </div>
    </form>`);
  setTimeout(() => $('.form input[name=w]')?.focus(), 250);
}
function saveWordForm(form) {
  const f = new FormData(form);
  const val = (k) => String(f.get(k) || '').trim();
  if (!val('w') || !val('t')) return;
  const lp = LP(), id = form.dataset.id || 'u' + Date.now().toString(36);
  const item = { id, w: val('w'), t: val('t'), ex: val('ex'), exr: val('exr'), cat: val('cat') || 'mine', ipa: '', pos: '', lvl: '' };
  const i = lp.custom.findIndex((c) => c.id === id), had = lp.custom[i];
  if (form.extra) Object.assign(item, form.extra);
  else if (had && had.w === item.w) for (const k of ['ipa', 'pos', 'col', 'note']) if (had[k]) item[k] = had[k];
  if (i >= 0) lp.custom[i] = item; else lp.custom.unshift(item);
  const as = val('as');
  if (as || rec(id)) rec(id, true).as = as;
  indexLang();
  save();
  closeSheet();
  toast(i >= 0 ? 'Сохранено' : 'Слово добавлено — оно в «Мои слова»');
  render();
}
function langSheet() {
  openSheet(`<h2>Язык</h2><div class="lang-grid">${Object.entries(LANGS).map(([id, l]) => {
    const lp = S.langs[id];
    const learned = lp ? Object.values(lp.words).filter((r) => r.s >= LEARNED).length : 0;
    return `<button class="pick-card ${S.lang === id ? 'sel' : ''}" data-act="switch-lang" data-lang="${id}">${l.flag}<span><b>${l.name}</b><small>${lp?.level ? `${learned} изучено` : 'начать'}</small></span></button>`;
  }).join('')}</div>`);
}

// ---------- перенос со старого сайта ----------
// Старый сайт хранит прогресс номерами слов (den-statuses: {"1":"known"…}).
// Его список слов я сопоставил с номерами и положил в data/import-<lang>.json —
// при первой загрузке слова отмечаются изученными сами.
async function applyBundledImport(lang) {
  const lp = LP(lang);
  if (lp.importedOld || lang !== 'en') return; // старый сайт был только английский
  try {
    const res = await fetch(`data/import-${lang}.json?v=4`);
    if (!res.ok) return;
    const list = await res.json();
    const db = DB[lang], index = new Map();
    for (const w of db.base) { const k = w.w.toLowerCase(); if (!index.has(k)) index.set(k, []); index.get(k).push(w.id); }
    let n = 0;
    const prev = S.lang;
    S.lang = lang;
    for (const item of list) {
      const ids = index.get(String(item.w).toLowerCase());
      if (ids) { for (const id of ids) if (status(id) !== 'learned') markKnown(id); n++; continue; }
      if (!item.t) continue;
      // слова, которых нет в словаре, — отдельной темой «Со старого сайта»
      const cid = 'o' + String(item.w).toLowerCase().replace(/[^a-z]+/g, '-');
      if (!lp.custom.some((c) => c.id === cid)) lp.custom.push({ id: cid, w: item.w, t: item.t, ex: '', exr: '', cat: 'old', ipa: '', pos: '', lvl: '' });
      markKnown(cid); n++;
    }
    S.lang = prev;
    indexLang(lang);
    lp.importedOld = { at: today(), n };
    save();
    if (n) setTimeout(() => toast(`Перенёс ${words(n)} со старого сайта`), 600);
  } catch {}
}

const SNIPPET = `(async()=>{const o={ls:{},globals:{},files:{}};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o.ls[k]=localStorage.getItem(k)}for(const k of Object.keys(window)){try{const v=window[k];if(v&&typeof v==='object'&&!(v instanceof Node)&&v!==window&&Object.keys(v).length>300)o.globals[k]=JSON.parse(JSON.stringify(v))}catch(e){}}const urls=new Set([location.href,...[...document.scripts].map(s=>s.src).filter(Boolean),...performance.getEntriesByType('resource').map(e=>e.name)]);for(const u of urls){try{if(new URL(u).origin!==location.origin)continue;const t=await(await fetch(u)).text();if(t.length<3e7)o.files[u]=t}catch(e){}}o.html=document.documentElement.outerHTML;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o)],{type:'application/json'}));a.download='old-site-dump.json';document.body.appendChild(a);a.click();console.log('Готово: файл old-site-dump.json скачан')})()`;

function importSheet() {
  const done = LP().importedOld;
  openSheet(`
    <h2>Перенос со старого сайта</h2>
    ${done ? `<p class="import-ok">${IC.check} Уже перенесено: ${words(done.n)}.</p>` : ''}
    <ol class="steps">
      <li>Открой <a href="${OLD_SITE}" target="_blank" rel="noopener">старый сайт</a> в Chrome.</li>
      <li>Нажми <kbd>F12</kbd> → вкладка <b>Console</b>, вставь команду и нажми <kbd>Enter</kbd>.</li>
      <li>Скачается файл <b>old-site-dump.json</b> — скажи об этом Claude, он перенесёт слова.</li>
    </ol>
    <button class="btn btn-blue btn-wide" data-act="copy-snippet">Скопировать команду</button>
    <p class="hint-line">Список слов в виде текста (по одному в строке) можно вставить сюда:</p>
    <textarea id="import-text" class="import-text" rows="4" placeholder="apple&#10;decide — решать&#10;house"></textarea>
    <button class="btn btn-ghost btn-wide" data-act="run-import">Отметить изученными</button>
    <div id="import-result"></div>`);
}
function runImport() {
  const text = $('#import-text').value.trim();
  if (!text) return toast('Сначала вставь слова');
  const index = new Map();
  for (const w of D().words) for (const a of answers(w)) index.set(stripAcc(a), w.id);
  let n = 0, miss = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.trim().match(/^([A-Za-zÁÉÍÓÚÑÜáéíóúñü][A-Za-zÁÉÍÓÚÑÜáéíóúñü' -]*)/);
    if (!m) continue;
    const id = index.get(stripAcc(norm(m[1]))) || index.get(stripAcc(norm(m[1])).replace(/^(to|el|la|los|las|un|una) /, ''));
    if (id) { if (status(id) !== 'learned') { markKnown(id); n++; } } else miss.push(m[1].trim());
  }
  save();
  $('#import-result').innerHTML = `<p class="import-ok">${IC.check} Отмечено: ${words(n)}${miss.length ? `. Нет в словаре: ${miss.length}` : ''}</p>`;
}
function exportProgress() {
  const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `dlang-progress-${dayKey(today())}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------- тост ----------
let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// ---------- события ----------
async function switchLang(lang) {
  closeSheet();
  if (!S.langs[lang]?.level) { ob.lang = lang; ob.step = 1; ob.sel = null; S.lang = lang; LP(lang); return renderOnboarding(); }
  S.lang = lang;
  save();
  try { await loadLang(lang); } catch {}
  go('#/learn');
}

// ---------- навыки: слушание, говорение, чтение, письмо ----------
// У каждого навыка свой уровень от A1 до C2. Тексты, темы и проверку ответов даёт нейросеть Дворца (window.DLANG_AI).
const SKILLS = { listen: ['Слушание', 'Короткий текст на слух и вопросы к нему'], speak: ['Говорение', 'Ответ вслух, разбор ошибок'], read: ['Чтение', 'Текст и вопросы на понимание'], write: ['Письмо', 'Свободный ответ, разбор ошибок'] };
const skillKinds = (lang = S.lang) => (lang === 'ru' ? ['read', 'write'] : ['listen', 'speak', 'read', 'write']);
const START_LV = { en: 2 };
function baseLv(p, lang = S.lang) {
  if (!p) return 1;
  if (!p.lvFix) {   // one-time: earlier the start was taken from the word difficulty, which is a different thing
    p.lvFix = 1;
    p.startLv = START_LV[lang] || 1;
    if (p.flow) p.flow.lv = p.startLv;
    for (const k of Object.keys(SKILLS)) if (p.skills?.[k]) p.skills[k].lv = p.startLv;
    if (p.skills) p.skills.hist = {};
    save();
  }
  return p.startLv || 1;
}
const langTried = (lang = S.lang) => { const p = S.langs[lang]; return (START_LV[lang] || 1) > 1 || !!((p?.flow?.n || 0) + Object.keys(SKILLS).reduce((n, k) => n + (p?.skills?.[k]?.n || 0), 0)); };
const skillAi = () => typeof window.DLANG_AI === 'function';
const lvClamp = (v) => clamp(v, 1, FLOW_LEVELS.length + 0.99);
const lvText = (lv) => `${flowLevel(lv)}, ${Math.round((lv % 1) * 100)} %`;
let skill = null, hearing = null;
function skillsRec() {
  const start = baseLv(LP());
  const r = (LP().skills ||= { hist: {} });
  r.hist ||= {};
  for (const k of Object.keys(SKILLS)) { r[k] ||= { lv: start, n: 0, seen: [] }; r[k].seen ||= []; }
  return r;
}
function overallOf(lang = S.lang) {
  const p = S.langs[lang];
  if (!p?.level) return null;
  const base = baseLv(p, lang), vals = [p.flow?.lv ?? base, ...skillKinds(lang).map((k) => p.skills?.[k]?.lv ?? base)];
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}
function skillStamp() {
  const r = skillsRec(), round = (v) => Math.round(v * 100) / 100;
  r.hist[dayKey(today())] = { o: round(overallOf()), f: round(flowRec().lv), ...Object.fromEntries(Object.keys(SKILLS).map((k) => [k[0], round(r[k].lv)])) };
  const keys = Object.keys(r.hist).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 400))) delete r.hist[k];
  save();
}
function historyChart() {
  const hist = skillsRec().hist, days = Object.keys(hist).sort().slice(-90);
  if (days.length < 2) return '<p class="sk-note">График появится, когда наберётся хотя бы два дня занятий.</p>';
  const W = 640, H = 170, L = 36, R = 44, T = 12, B = 24, vals = days.map((d) => hist[d].o);
  const lo = Math.floor(Math.min(...vals)), hi = Math.max(lo + 1, Math.ceil(Math.max(...vals) + 0.001));
  const x = (i) => L + (i / (days.length - 1)) * (W - L - R), y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const marks = [];
  for (let v = lo; v <= hi; v++) marks.push(`<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="sk-grid"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" class="sk-axis">${FLOW_LEVELS[clamp(v - 1, 0, 5)]}</text>`);
  const last = vals[vals.length - 1];
  return `<svg class="sk-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Общий уровень за ${days.length} ${plural(days.length, 'день', 'дня', 'дней')}">
    ${marks.join('')}
    <path class="sk-line" d="${vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')}"/>
    <circle class="sk-dot" cx="${x(vals.length - 1)}" cy="${y(last)}" r="5"/><text class="sk-now" x="${x(vals.length - 1) + 9}" y="${y(last) + 5}">${flowLevel(last)}</text>
    <text class="sk-axis" x="${L}" y="${H - 5}">${days[0].slice(8)}.${days[0].slice(5, 7)}</text><text class="sk-axis" x="${W - R}" y="${H - 5}" text-anchor="end">сегодня</text>
  </svg>`;
}
function renderSkills(arg) {
  if (arg === 'go') return skill ? renderSkill() : (setTimeout(() => go('#/skills')), '');
  const r = skillsRec(), all = overallOf(), ai = skillAi(), native = S.lang === 'ru';
  const others = Object.keys(LANGS).filter((l) => S.langs[l]?.level).map((l) => `<span class="sk-lang ${l === S.lang ? 'on' : ''}">${esc(LANGS[l].name)} <b>${l === 'ru' ? 'родной' : langTried(l) ? flowLevel(overallOf(l)) : 'уровня пока нет'}</b></span>`).join('');
  const row = (lv, title, note, btn) => `<div class="sk-row"><span class="flow-lv">${flowLevel(lv)}</span><span class="flow-text"><b>${title}</b><small>${note}</small><span class="progress"><i style="width:${Math.round((lv % 1) * 100)}%"></i></span></span>${btn}</div>`;
  const fr = flowRec();
  return `<div class="sk-langs">${others}</div>
    <div class="sk-head"><span class="flow-lv big">${flowLevel(all)}</span><span class="flow-text"><b>${native ? 'Русский, родной язык' : `${esc(LANGS[S.lang].name)}: общий уровень`}</b><small>${native || langTried() ? `${Math.round((all % 1) * 100)} % до ${FLOW_LEVELS[clamp(Math.floor(all), 0, 5)]}. Среднее по навыкам и грамматике.` : `Уровень пока не определён. Задания начнутся с ${flowLevel(all)} и станут сложнее, когда ответы это покажут.`}</small></span></div>
    ${historyChart()}
    ${ai ? `<button class="btn btn-green btn-wide" data-act="sk-check-all">Проверить уровень: все навыки подряд</button>` : '<p class="sk-note">Тренировка навыков с проверкой работает, когда dLang открыт внутри Дворца, на этаже «Языки». Здесь доступны грамматика и слова.</p>'}
    <h2 class="h2">Навыки</h2>
    ${skillKinds().map((k) => row(r[k].lv, SKILLS[k][0], `${SKILLS[k][1]}. Пройдено: ${r[k].n}`, `<button class="btn btn-blue-ghost" data-act="sk-start" data-kind="${k}" ${ai ? '' : 'disabled'}>Тренировать</button>`)).join('')}
    ${row(fr.lv, 'Грамматика и слова', `Бесконечная тренировка. Решено: ${fr.n}`, '<button class="btn btn-blue-ghost" data-act="flow-start">Тренировать</button>')}`;
}
async function startSkill(kind, chain = []) {
  const r = skillsRec()[kind], lang = S.lang;
  const me = (skill = { kind, chain, lang, stage: 'load', lv: r.lv });
  hearing?.stop?.(); window.speechSynthesis?.cancel();
  go('#/skills/go');
  const texty = kind === 'read' || kind === 'listen';
  try {
    const got = await window.DLANG_AI({ mode: texty ? 'text' : 'prompt', kind, lang, level: flowLevel(r.lv), part: +(r.lv % 1).toFixed(2), avoid: r.seen.slice(-25) });
    if (texty) {
      if (!got?.text || !got.questions?.length) throw new Error('empty');
      me.data = { title: got.title || '', text: got.text, qs: got.questions.slice(0, 4).map((q) => ({ q: q.q, right: q.right, why: q.why || '', options: shuffle([q.right, ...q.wrong.filter((x) => x && norm(x) !== norm(q.right)).slice(0, 3)]) })) };
      me.picks = me.data.qs.map(() => null);
    } else {
      if (!got?.task) throw new Error('empty');
      me.data = { task: got.task, hint: got.hint || '' };
      me.said = '';
    }
    me.stage = 'task';
  } catch (e) { me.stage = 'error'; me.error = e.message; }
  if (skill === me && route()[0] === 'skills') render();
}
function skillDone(delta, seen) {
  const all = skillsRec(), r = all[skill.kind];
  r.lv = lvClamp(r.lv + delta);
  r.n++;
  r.seen.push(seen.slice(0, 80));
  r.seen = r.seen.slice(-40);
  skill.delta = delta;
  skill.after = r.lv;
  skillStamp();
}
function skillCheck() {
  const k = skill;
  if (k.kind === 'read' || k.kind === 'listen') {
    if (k.picks.some((p) => p === null)) return toast('Ответь на все вопросы');
    const right = k.data.qs.filter((q, i) => k.picks[i] === q.right).length;
    k.right = right;
    k.stage = 'done';
    skillDone(right * 0.06 - (k.data.qs.length - right) * 0.08, k.data.title || k.data.text);
    sfx(right === k.data.qs.length ? 'ok' : 'bad');
    return render();
  }
  const answer = ($('#sk-text')?.value || '').trim();
  if (answer.split(/\s+/).filter(Boolean).length < 3) return toast('Ответ слишком короткий');
  hearing?.stop?.();
  k.answer = answer;
  k.stage = 'grading';
  render();
  window.DLANG_AI({ mode: 'grade', kind: k.kind, lang: k.lang, level: flowLevel(k.lv), part: +(k.lv % 1).toFixed(2), task: k.data.task, answer }).then((got) => {
    if (skill !== k) return;
    if (typeof got?.score !== 'number') throw new Error('empty');
    k.result = got;
    k.stage = 'done';
    skillDone(clamp(((got.score - 70) / 100) * 0.5, -0.2, 0.15), k.data.task);
    sfx(got.score >= 70 ? 'ok' : 'bad');
  }).catch((e) => { if (skill === k) { k.stage = 'task'; toast('Не получилось проверить. Попробуй ещё раз.'); console.warn('grade', e.message); } }).finally(() => { if (skill === k && route()[0] === 'skills') render(); });
}
function skillMic() {
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Rec) return toast('В этом браузере нет распознавания речи. Скажи ответ вслух и запиши его текстом.');
  if (hearing) { hearing.stop(); return; }
  const rec = (hearing = new Rec()), k = skill, box = $('#sk-text'), before = box.value.trim();
  rec.lang = LANGS[k.lang].speech;
  rec.continuous = true;
  rec.interimResults = true;
  rec.onresult = (e) => { const said = [...e.results].map((x) => x[0].transcript).join(' '); const el = $('#sk-text'); if (el) el.value = `${before} ${said}`.trim(); };
  rec.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('Нет доступа к микрофону. Разреши его для сайта.'); };
  rec.onend = () => { hearing = null; const b = $('[data-act="sk-mic"]'); if (b) { b.textContent = 'Говорить ещё'; b.classList.remove('btn-red'); } };
  try { rec.start(); const b = $('[data-act="sk-mic"]'); b.textContent = 'Остановить запись'; b.classList.add('btn-red'); } catch { hearing = null; }
}
function renderSkill() {
  const k = skill, name = SKILLS[k.kind][0];
  const top = `<div class="cq-top"><button class="icon-btn" data-act="sk-quit" aria-label="Закончить">${IC.close || '✕'}</button><div class="progress"><i style="width:${Math.round((k.lv % 1) * 100)}%"></i></div><b>${name}, ${flowLevel(k.lv)}</b></div>`;
  if (k.stage === 'load') return `<div class="cq-quiz">${top}<div class="sk-wait">${cat('think', 96)}<p>Готовлю задание…</p></div></div>`;
  if (k.stage === 'error') return `<div class="cq-quiz">${top}<div class="sk-wait">${cat('sad', 96)}<p>Не получилось получить задание.</p><button class="btn btn-green" data-act="sk-start" data-kind="${k.kind}">Попробовать ещё раз</button></div></div>`;
  const done = k.stage === 'done';
  const next = k.chain?.length ? `<button class="btn btn-green btn-wide" data-act="sk-next">Дальше: ${SKILLS[k.chain[0]][0].toLowerCase()}</button>` : `<button class="btn btn-green btn-wide" data-act="sk-start" data-kind="${k.kind}">Ещё задание</button>`;
  const foot = `<div class="sk-level ${k.delta >= 0 ? 'ok' : 'bad'}">Уровень навыка: <b>${lvText(k.after ?? k.lv)}</b> (${k.delta >= 0 ? '+' : '−'}${Math.abs(Math.round((k.delta || 0) * 100))} %)</div><div class="th-foot">${next}<a class="btn btn-ghost btn-wide" href="#/skills">К навыкам</a></div>`;
  if (k.kind === 'read' || k.kind === 'listen') {
    const listen = k.kind === 'listen';
    const text = listen && !done
      ? `<div class="sk-listen"><button class="btn btn-blue" data-act="sk-play">Слушать</button><button class="btn btn-ghost" data-act="sk-play" data-slow="1">Медленно</button><small>Слушать можно сколько угодно раз. Текст откроется после проверки.</small></div>`
      : `<article class="sk-text">${k.data.title ? `<h3>${esc(k.data.title)}</h3>` : ''}${k.data.text.split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join('')}</article>`;
    const qs = k.data.qs.map((q, i) => `<div class="sk-q"><b>${i + 1}. ${esc(q.q)}</b><div class="choices one">${q.options.map((o) => `<button class="choice ${done ? (o === q.right ? 'right' : o === k.picks[i] ? 'wrong' : '') : o === k.picks[i] ? 'sel' : ''}" data-act="sk-pick" data-i="${i}" data-o="${esc(o)}" ${done ? 'disabled' : ''}><span>${esc(o)}</span></button>`).join('')}</div>${done && q.why ? `<small class="sk-why">${esc(q.why)}</small>` : ''}</div>`).join('');
    return `<div class="cq-quiz sk-session">${top}<p class="cq-task">${listen ? 'Послушай и ответь на вопросы' : 'Прочитай и ответь на вопросы'}</p>${text}${qs}
      ${done ? `<div class="cq-fb ${k.right === k.data.qs.length ? 'ok' : 'bad'}"><b>Верно ${k.right} из ${k.data.qs.length}</b></div>${foot}` : '<button class="btn btn-green btn-wide" data-act="sk-check">Проверить</button>'}</div>`;
  }
  const speak = k.kind === 'speak', res = k.result;
  const result = done ? `<div class="cq-fb ${res.score >= 70 ? 'ok' : 'bad'}"><b>${res.score} из 100</b><span>Этот ответ похож на уровень ${esc(res.cefr)}. ${esc(res.praise || '')}</span></div>
      <h3 class="sk-h">Твой ответ</h3><p class="sk-own">${esc(k.answer)}</p>
      <h3 class="sk-h">Как правильно</h3><p class="sk-fixed">${esc(res.fixed || '')}</p>
      ${res.notes?.length ? `<h3 class="sk-h">Ошибки</h3><ul class="sk-notes">${res.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}${foot}` : '';
  return `<div class="cq-quiz sk-session">${top}<p class="cq-task">${speak ? 'Ответь вслух' : 'Напиши ответ'}</p><h2 class="cq-q">${esc(k.data.task)}</h2>
    ${k.data.hint ? `<p class="sk-hint">Пригодится: ${esc(k.data.hint)}</p>` : ''}
    ${done ? result : `${speak ? `<button class="btn btn-blue btn-wide" data-act="sk-mic" ${k.stage === 'grading' ? 'disabled' : ''}>Говорить</button><small class="sk-note">Нажми и говори ${LANGS[k.lang].in}. Распознанный текст появится ниже, его можно поправить.</small>` : ''}
      <textarea class="type-input sk-area" id="sk-text" rows="${speak ? 4 : 7}" spellcheck="false" placeholder="${speak ? 'Здесь появится то, что ты сказал' : `Пиши ${LANGS[k.lang].in}`}" ${k.stage === 'grading' ? 'disabled' : ''}>${esc(k.answer || '')}</textarea>
      <button class="btn btn-green btn-wide" data-act="sk-check" ${k.stage === 'grading' ? 'disabled' : ''}>${k.stage === 'grading' ? 'Проверяю…' : 'Проверить'}</button>`}</div>`;
}

// ---------- бесконечная тренировка ----------
// Задания идут без конца. Уровень растёт после верных ответов и опускается после ошибок.
// Когда приложение открыто внутри Дворца, новые задания составляет нейросеть (window.DLANG_AI);
// без неё задания собираются из слов, фраз и вопросов курса.
const FLOW_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const FLOW_UP = 0.05, FLOW_DOWN = 0.08;
let flowBusy = false, flowDownAt = 0;
function flowRec() {
  const start = baseLv(LP());
  const r = (LP().flow ||= { lv: start, n: 0, ok: 0, run: 0, best: 0, queue: [], seen: [], miss: [] });
  r.queue ||= []; r.seen ||= []; r.miss ||= [];
  return r;
}
const flowLevel = (lv = flowRec().lv) => FLOW_LEVELS[clamp(Math.floor(lv) - 1, 0, FLOW_LEVELS.length - 1)];
const flowAi = () => typeof window.DLANG_AI === 'function' && Date.now() - flowDownAt > 120000;

function flowValid(t) {
  if (!t || typeof t.text !== 'string' || !t.text.trim()) return false;
  if (t.kind === 'c') return typeof t.right === 'string' && t.right && Array.isArray(t.wrong) && t.wrong.filter((x) => x && norm(x) !== norm(t.right)).length >= 2;
  if (t.kind === 't') return Array.isArray(t.accept) && t.accept.some((x) => typeof x === 'string' && x.trim());
  if (t.kind === 'b') return typeof t.right === 'string' && t.right.trim().split(/\s+/).length >= 2;
  return false;
}
function flowPrep(t) {
  const base = { topicId: '', kind: t.kind, text: t.text, task: t.task || '', why: t.why || '' };
  if (t.kind === 'c') { const wrong = [...new Set(t.wrong.filter((x) => x && norm(x) !== norm(t.right)))].slice(0, 3); return { ...base, right: t.right, options: shuffle([t.right, ...wrong]) }; }
  if (t.kind === 't') return { ...base, accept: t.accept.filter((x) => typeof x === 'string' && x.trim()) };
  const words = phraseTokens(t.right);
  return { ...base, right: words.join(' '), tiles: shuffle([...words, ...(t.extra || []).filter(Boolean).slice(0, 4)].map((w, i) => ({ w, i }))) };
}

// Задание из того, что уже лежит в приложении: слова, фразы и вопросы курса не выше текущего уровня.
function flowLocal() {
  const r = flowRec(), top = clamp(Math.floor(r.lv) - 1, 0, 5);
  const fits = (lvl) => { const i = FLOW_LEVELS.indexOf(lvl); return i < 0 || i <= top; };
  const near = (list) => { const exact = list.filter((x) => x.lvl === FLOW_LEVELS[top]); return exact.length >= 8 && Math.random() < 0.7 ? exact : list; };
  const wordsPool = near(D().base.filter((w) => fits(w.lvl) && w.t));
  const phrasesPool = near((D().phrases || []).filter((x) => fits(x.lvl)));
  const questions = (D().course || []).filter((l) => fits(l.id)).flatMap((l) => l.topics.flatMap((t) => t.q.map((q) => [t.id, q])));
  const kinds = ['word', 'word', 'back', 'type'];
  if (phrasesPool.length > 8) kinds.push('build', 'build', 'phrase');
  if (questions.length) kinds.push('course', 'course', 'course');
  const fresh = (text) => !r.seen.includes(text);
  for (let attempt = 0; attempt < 12; attempt++) {
    const kind = pick(kinds);
    let t = null;
    if (kind === 'course') { const [id, q] = pick(questions); t = { ...prepare(id, q), task: q[0] === 'b' ? `Собери фразу ${LANGS[S.lang].in}` : '' }; }
    else if (kind === 'build') { const x = pick(phrasesPool), words = phraseTokens(x.w); if (words.length < 2) continue; const extra = shuffle(phrasesPool.filter((y) => y.id !== x.id).flatMap((y) => phraseTokens(y.w))).filter((w) => !words.some((v) => v.toLowerCase() === w.toLowerCase())).slice(0, 3); t = flowPrep({ kind: 'b', text: x.t, right: words.join(' '), extra, task: `Собери фразу ${LANGS[S.lang].in}`, why: x.note || '' }); }
    else if (kind === 'phrase') { const x = pick(phrasesPool), wrong = shuffle(phrasesPool.filter((y) => y.id !== x.id && norm(y.t) !== norm(x.t))).slice(0, 3).map((y) => y.t); t = flowPrep({ kind: 'c', text: x.w, right: x.t, wrong, task: 'Что значит эта фраза?', why: x.note || '' }); }
    else {
      const w = pick(wordsPool);
      if (!w) continue;
      if (kind === 'type') t = { topicId: '', kind: 't', text: w.t, accept: answers(w), task: ask('type') || `Напиши ${LANGS[S.lang].in}`, why: w.ex || '' };
      else { const field = kind === 'word' ? 't' : 'w', wrong = distractors(w, field).map((x) => (typeof x === 'string' ? x : x[field])); t = flowPrep({ kind: 'c', text: kind === 'word' ? w.w : w.t, right: w[field], wrong, task: kind === 'word' ? (ask('choice') || 'Выбери перевод') : (ask('reverse') || `Как это ${LANGS[S.lang].in}?`), why: w.ex || '' }); }
    }
    if (t && (fresh(t.text) || attempt > 8)) return t;
  }
  const w = pick(D().base);
  return { topicId: '', kind: 't', text: w.t, accept: answers(w), task: `Напиши ${LANGS[S.lang].in}`, why: '' };
}

async function flowFetch() {
  const r = flowRec();
  if (flowBusy || !flowAi() || r.queue.length >= 6) return;
  flowBusy = true;
  const lang = S.lang;
  try {
    const got = await window.DLANG_AI({ mode: 'tasks', lang, level: flowLevel(r.lv), part: +(r.lv % 1).toFixed(2), miss: r.miss.slice(0, 6), avoid: [...r.seen.slice(-30), ...r.queue.map((t) => t.text)], n: 12 });
    const rec2 = (LP(lang).flow ||= r);
    const tasks = Array.isArray(got) ? got : got?.tasks;
    rec2.queue.push(...(tasks || []).filter(flowValid).filter((t) => !rec2.seen.includes(t.text)));
    rec2.queue = rec2.queue.slice(-30);
    save();
  } catch (e) { flowDownAt = Date.now(); console.warn('flow', e.message); }
  flowBusy = false;
}
function flowNext() {
  const r = flowRec();
  let t = null;
  while (r.queue.length && !t) { const raw = r.queue.shift(); if (flowValid(raw)) t = { ...flowPrep(raw), ai: 1 }; }
  if (r.queue.length < 4) flowFetch();
  return t || flowLocal();
}
function startFlow() {
  quiz = { kind: 'flow', qs: [flowNext()], i: 0, sel: null, picked: [], answered: false, log: [] };
  go('#/theory/quiz');
}
function flowGrade(q, ok, right) {
  const r = flowRec();
  r.n++;
  if (ok) { r.ok++; r.run++; r.best = Math.max(r.best || 0, r.run); r.lv += FLOW_UP; }
  else { r.run = 0; r.lv -= FLOW_DOWN; r.miss.unshift(`${q.text} = ${right}`); r.miss = r.miss.slice(0, 8); }
  r.lv = clamp(r.lv, 1, FLOW_LEVELS.length + 0.99);
  r.seen.push(q.text);
  r.seen = r.seen.slice(-80);
  skillStamp();
}
function flowCard() {
  const r = flowRec();
  return `<button class="flow-card" data-act="flow-start">
    <span class="flow-lv">${flowLevel(r.lv)}</span>
    <span class="flow-text"><b>Бесконечная тренировка</b><small>${r.n ? `Решено ${r.n}, верно ${pctOf(r.ok, r.n)} %. Задания подстраиваются под уровень.` : 'Перевод, грамматика и слова. Задания подстраиваются под уровень.'}</small></span>
    <span class="flow-go">${r.n ? 'Продолжить' : 'Начать'}</span>
  </button>`;
}

const actions = {
  'ob-pick': (el) => { ob.sel = el.dataset.v; renderOnboarding(); },
  'ob-back': () => { ob.step--; ob.sel = null; renderOnboarding(); },
  'ob-next': () => {
    if (ob.sel == null) return;
    if (ob.step === 0) { ob.lang = ob.sel; S.lang = ob.lang; LP(); ob.step = 1; ob.sel = null; return renderOnboarding(); }
    if (ob.step === 1) { ob.level = ob.sel; ob.step = 2; ob.sel = null; return renderOnboarding(); }
    const lp = LP(ob.lang || S.lang);
    lp.level = ob.level || 'A1';
    lp.daily = +ob.sel;
    S.lang = ob.lang || S.lang;
    ob.step = 0; ob.sel = null;
    save();
    go('#/learn');
  },
  go: (el) => go(el.dataset.to),
  say: (el) => speak(anyWord(el.dataset.id)),
  'say-ex': (el) => speak(anyWord(el.dataset.id), true),
  'say-slow': (el) => { const s = S.settings.slow; S.settings.slow = true; speak(anyWord(el.dataset.id)); S.settings.slow = s; },
  'learn-main': learnMain,
  consolidate: () => startConsolidate(),
  'ph-consolidate': () => {
    const ids = D().phrases.filter((x) => status(x.id) === 'learning').map((x) => x.id).sort((a, b) => strength(b) - strength(a));
    startPhraseLesson([], shuffle(ids.slice(0, 10)), '#/phrases');
  },
  'verbs-consolidate': () => {
    const ids = D().verbs.filter((v) => status(v.id) === 'learning').map((v) => v.id).sort((a, b) => strength(b) - strength(a));
    startVerbLesson([], shuffle(ids.slice(0, 10)));
  },
  'learn-level': (el) => learnFrom(levelWords(el.dataset.lv)),
  'cat-learn': (el) => learnFrom(D().words.filter((w) => w.cat === el.dataset.cat)),
  'cat-quiz': (el) => {
    const ids = D().words.filter((w) => w.cat === el.dataset.cat && status(w.id) !== 'new').map((w) => w.id);
    startLesson({ reviewIds: shuffle(ids).slice(0, 15), practice: true });
  },
  'cat-cards': (el) => startCards(D().words.filter((w) => w.cat === el.dataset.cat).map((w) => w.id), 'cat', `#/cats/${el.dataset.cat}`),
  'review-due': () => startLesson({ reviewIds: shuffle(dueIds()).slice(0, 15), practice: true }),
  word: (el) => wordSheet(el.dataset.id),
  'add-word': () => wordForm(),
  'translate-word': translateWord,
  'edit-word': (el) => wordForm(el.dataset.id),
  'delete-word': (el) => {
    if (!confirm('Удалить слово?')) return;
    const lp = LP(), id = el.dataset.id;
    lp.custom = lp.custom.filter((c) => c.id !== id);
    delete lp.words[id];
    indexLang(); save(); closeSheet(); toast('Удалено'); render();
  },
  'lang-sheet': langSheet,
  'switch-lang': (el) => switchLang(el.dataset.lang),
  'set-level': (el) => { LP().level = el.dataset.level; save(); render(); },
  'set-daily': (el) => { LP().daily = +el.dataset.n; save(); render(); },
  toggle: (el) => { S.settings[el.dataset.key] = !S.settings[el.dataset.key]; save(); render(); },
  'close-sheet': closeSheet,
  star: (el) => { const r = rec(el.dataset.id, true); r.st = !r.st; save(); el.classList.toggle('on', r.st); },
  know: (el) => { markKnown(el.dataset.id); save(); closeSheet(); toast('Отмечено как изученное'); render(); },
  'reset-word': (el) => { resetWord(el.dataset.id); save(); closeSheet(); toast('Вернётся в уроки'); render(); },
  'verbs-tab': (el) => { vv.tab = el.dataset.tab; render(); },
  'cq-start': (el) => startQuiz('topic', el.dataset.id),
  'cq-place': (el) => startQuiz('place', el.dataset.level),
  'cq-pick': (el) => { if (quiz.answered) return; quiz.sel = quizQ().options[+el.dataset.n]; render(); },
  'cq-tile': (el) => { if (quiz.answered) return; quiz.picked.push(+el.dataset.i); render(); },
  'cq-untile': (el) => { if (quiz.answered) return; quiz.picked = quiz.picked.filter((i) => i !== +el.dataset.i); render(); },
  'cq-check': checkQuiz,
  'cq-next': () => { quiz.i++; Object.assign(quiz, { sel: null, picked: [], answered: false, typed: '' }); render(); window.scrollTo(0, 0); if (quiz.i < quiz.qs.length && quizQ().kind === 't') $('#cq-typed')?.focus(); },
  'flow-start': startFlow,
  'sk-start': (el) => startSkill(el.dataset.kind, []),
  'sk-check-all': () => { const order = skillKinds().filter((k) => ['read', 'listen', 'write', 'speak'].includes(k)); const sorted = ['read', 'listen', 'write', 'speak'].filter((k) => order.includes(k)); startSkill(sorted[0], sorted.slice(1)); },
  'sk-next': () => startSkill(skill.chain[0], skill.chain.slice(1)),
  'sk-pick': (el) => { if (skill.stage !== 'task') return; skill.picks[+el.dataset.i] = el.dataset.o; const y = window.scrollY; render(); window.scrollTo(0, y); },
  'sk-check': skillCheck,
  'sk-mic': skillMic,
  'sk-play': (el) => { window.speechSynthesis?.cancel(); const was = S.settings.slow; S.settings.slow = !!el.dataset.slow; tts(skill.data.text); S.settings.slow = was; },
  'sk-quit': () => { hearing?.stop?.(); window.speechSynthesis?.cancel(); skill = null; go('#/skills'); },
  'cq-quit': () => { if (quiz.kind === 'flow') { quiz = null; return go('#/learn'); } if (quiz.log.length && !confirm('Закончить тест? Результат не сохранится.')) return; const back = quiz.kind === 'topic' ? `#/theory/${quiz.topicId}` : `#/theory/lvl-${quiz.level}`; quiz = null; go(back); },
  'th-read': (el) => { const r = theoryRead(); r[el.dataset.id] = !r[el.dataset.id]; save(); render(); },
  'ph-learn': (el) => { const cat = el.dataset.cat; learnPhrases(D().phrases.filter((x) => !cat || x.cat === cat), cat ? `#/phrases/${cat}` : '#/phrases'); },
  'ph-review': (el) => { const cat = el.dataset.cat; reviewPhrases(D().phrases.filter((x) => !cat || x.cat === cat), cat ? `#/phrases/${cat}` : '#/phrases'); },
  tile: (el) => { const st = step(); if (lesson.answered || st.picked.includes(+el.dataset.i)) return; st.picked.push(+el.dataset.i); renderLesson(); },
  'tile-back': (el) => { const st = step(); if (lesson.answered) return; st.picked = st.picked.filter((i) => i !== +el.dataset.i); renderLesson(); },
  'verbs-learn': () => {
    const fresh = (tier) => D().verbs.filter((v) => v.tier === tier && status(v.id) === 'new').map((v) => v.id);
    const pickIds = fresh(1).length ? fresh(1) : fresh(2);
    startVerbLesson(shuffle(pickIds).slice(0, 5), shuffle(verbDue()).slice(0, 4));
  },
  'verbs-review': () => {
    const due = verbDue();
    const ids = due.length ? due : D().verbs.filter((v) => status(v.id) !== 'new').map((v) => v.id);
    startVerbLesson([], shuffle(ids).slice(0, 10));
  },
  'more-rows': () => { wv.limit += 200; $('#wlist').innerHTML = listHTML(); },
  dir: (el) => { cardDir = el.dataset.dir; render(); },
  'card-grade': (el) => gradeCard(el.dataset.ok === '1'),
  'cards-again': () => startCards(cards.again, 'again', cards.back),
  'cards-exit': () => { const back = cards?.back || '#/cats'; cards = null; go(back); },
  quit: () => { if (lesson.total && !confirm('Закончить урок? Пройденное сохранится.')) return; const back = lesson.back; lesson = null; go(back); },
  'end-next': () => { const back = lesson.back; lesson = null; go(back); },
  'intro-next': () => { introduce(step().id); lesson.xp += 3; addXP(3); save(); nextStep(); },
  'intro-known': () => { const id = step().id; markKnown(id); dropFromLesson(id); },
  // пропуск: слово уходит из урока, но остаётся новым — выпадет в другой раз
  'intro-skip': () => dropFromLesson(step().id),
  pick: (el) => { if (lesson.answered) return; lesson.sel = el.dataset.id; if (!['listen', 'vchoice', 'pchoice'].includes(step().t)) speak(anyWord(el.dataset.id)); renderLesson(); },
  check: checkAnswer,
  skip: () => { if (!lesson.answered) answer(false, { typed: $('#typed')?.value || '' }); },
  next: () => nextStep(),
  hint: () => {
    const st = step(), w = W(st.id), input = $('#typed'), target = st.t === 'gap' ? st.gap.form : w.w, cur = input.value;
    let n = 0;
    while (n < cur.length && n < target.length && cur[n].toLowerCase() === target[n].toLowerCase()) n++;
    input.value = target.slice(0, Math.min(target.length, n + 1));
    input.focus();
  },
  accent: (el) => { const input = $('#typed'); const s = input.selectionStart ?? input.value.length; input.value = input.value.slice(0, s) + el.dataset.ch + input.value.slice(input.selectionEnd ?? s); input.focus(); input.setSelectionRange(s + 1, s + 1); },
  match: (el) => {
    const st = step(), id = el.dataset.id;
    if (el.dataset.side === 'l') { st.sel = id; speak(W(id)); return renderLesson(); }
    if (!st.sel) return;
    if (st.sel === id) {
      st.done.push(id); st.sel = null; sfx('ok');
      if (st.done.length >= st.left.length) { lesson.xp += 5; addXP(5); save(); }
      renderLesson();
    } else {
      sfx('bad');
      el.classList.add('wrong-flash');
      setTimeout(() => el.classList.remove('wrong-flash'), 450);
    }
  },
  'import-old': importSheet,
  'copy-snippet': async () => { try { await navigator.clipboard.writeText(SNIPPET); toast('Команда скопирована'); } catch { prompt('Скопируй команду:', SNIPPET); } },
  'run-import': runImport,
  export: exportProgress,
  'reset-lang': () => {
    if (!confirm(`Стереть весь прогресс по языку «${LANGS[S.lang].name}»? Свои слова тоже удалятся.`)) return;
    delete S.langs[S.lang];
    if (DB[S.lang]) indexLang(S.lang);
    save();
    ob.lang = S.lang; ob.step = 1; ob.sel = null;
    renderOnboarding();
  },
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = actions[el.dataset.act];
  if (!fn) return;
  if (el.tagName === 'A') e.preventDefault();
  if (el.closest('.say, .listen-btn, .star-btn')) e.stopPropagation();
  fn(el, e);
});
document.addEventListener('submit', (e) => {
  const form = e.target.closest('[data-form]');
  if (!form) return;
  e.preventDefault();
  if (form.dataset.form === 'word') return saveWordForm(form);
  if (form.dataset.form === 'type') checkAnswer();
});
let assocTimer = null;
document.addEventListener('input', (e) => {
  if (e.target.id === 'typed' && lesson) { $('[data-act=check]')?.toggleAttribute('disabled', !e.target.value.trim()); return; }
  const ta = e.target.closest('[data-assoc]');
  if (!ta) return;
  clearTimeout(assocTimer);
  assocTimer = setTimeout(() => { rec(ta.dataset.assoc, true).as = ta.value.trim(); save(); }, 300);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && sheetRoot.innerHTML) return closeSheet();
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  if (lesson && route()[0] === 'lesson') {
    const st = step();
    if (e.key === 'Enter' && !e.shiftKey) {
      if (!st) return;
      if (typing && !['typed', 'f2', 'f3'].includes(document.activeElement.id)) return;
      e.preventDefault();
      if (document.activeElement.id === 'f2' && !lesson.answered && !$('#f3').value.trim()) return $('#f3').focus();
      if (lesson.answered) return nextStep();
      if (['intro', 'vintro', 'pintro'].includes(st.t)) return actions['intro-next']();
      if (st.t === 'match') { if (st.done?.length >= st.left?.length) nextStep(); return; }
      return checkAnswer();
    }
    if (!st || typing) return;
    if (/^[1-9]$/.test(e.key)) {
      const btn = st.t === 'match' ? $$('.match-item')[+e.key - 1] : $$('.choice')[+e.key - 1];
      btn?.click();
    }
    if (e.key === ' ' && st.id) { e.preventDefault(); speak(W(st.id)); }
  } else if (cards && route()[0] === 'cards' && !typing) {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flipCard(); }
    if (e.key === 'ArrowRight') gradeCard(true);
    if (e.key === 'ArrowLeft') gradeCard(false);
  }
});

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.speechSynthesis?.getVoices();
window.dlang = { get state() { return S; }, get lesson() { return lesson; }, W: (id) => W(id), mainLevel }; // для отладки из консоли
render();
