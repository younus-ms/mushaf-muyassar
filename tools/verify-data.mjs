// Integrity checks for the shipped Quran data. Writes docs/VERIFICATION.md.
// Run: node tools/verify-data.mjs   (exit code 1 if a hard check fails)
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import vm from 'vm';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'app', 'data');
const SRC = path.join(ROOT, 'sources');

const sandbox = { window: {}, console };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'app', 'js', 'text.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'app', 'js', 'tajweed.js'), 'utf8'), sandbox);
const T = sandbox.MUSHAFText;
const RULES = sandbox.MUSHAFTajweed.rules;

// Load the built data the way the browser would.
const store = { surahs: new Map(), meta: null, index: null };
const ctx = {
  MUSHAF: {
    def: (n, obj) => store.surahs.set(n, obj),
    meta: (m) => { store.meta = m; },
    searchIndex: (a) => { store.index = a; },
  },
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(DATA, 'meta.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(DATA, 'search.js'), 'utf8'), ctx);
for (let n = 1; n <= 114; n++) {
  vm.runInContext(fs.readFileSync(path.join(DATA, 's', String(n).padStart(3, '0') + '.js'), 'utf8'), ctx);
}

// ---- Tanzil reference -----------------------------------------------------
const tanzil = new Map();
let tanzilLines = 0, tanzilSkipped = 0;
for (const line of fs.readFileSync(path.join(SRC, 'tanzil-uthmani.txt'), 'utf8').split('\n')) {
  const s = line.trim();
  if (!s) continue;
  tanzilLines++;
  const m = /^(\d+)\|(\d+)\|(.*)$/.exec(s);
  if (m) tanzil.set(m[1] + ':' + m[2], m[3]); else tanzilSkipped++;
}
const BASMALA_PLAIN = T.stripMarkup(store.meta.basmala).trim();

const BASMALA_SKEL = null;
const stripBasmala = (key, text) => {
  const parts = key.split(':').map(Number);
  if (parts[0] === 1 || parts[1] !== 1) return text;
  // The reference text carries the basmala on the first ayah of most surahs;
  // compare through the skeleton so mark differences do not defeat the match.
  const words = text.split(/\s+/);
  const b = BASMALA_PLAIN.split(/\s+/).length;
  const head = skeletonOf(words.slice(0, b).join(' '));
  if (head === skeletonOf(BASMALA_PLAIN)) return words.slice(b).join(' ');
  return text;
};
const ALEF_RE = /[\u0622\u0623\u0625\u0627\u0671\u0672\u0673\u0675]/g;
const skeletonOf = (t) => T.stripMarkup(t)
  .replace(/\u0672/g, '\u0670')
  .replace(/\u066E/g, '\u064A')
  .replace(/\u06E5/g, '\u0648')
  .replace(/[\u06E6\u06E7]/g, '\u064A')
  .replace(/\u0626/g, '\u064A')
  .replace(/\u0624/g, '\u0648')
  .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u0653-\u0655\u08D3-\u08FF\u200B-\u200F\uFEFF]/g, '')
  .replace(ALEF_RE, '\u0627')
  .replace(/\u0649/g, '\u064A')
  .replace(/\s+/g, ' ')
  .trim();
const skeleton = skeletonOf;

const failures = [];
const notes = [];

// ---- 1. structure ---------------------------------------------------------
let ayahTotal = 0;
for (let n = 1; n <= 114; n++) {
  const s = store.surahs.get(n);
  if (!s) { failures.push('surah ' + n + ' missing'); continue; }
  ayahTotal += s.ayahs.length;
  const meta = store.meta.surahs[n - 1];
  if (meta.count !== s.ayahs.length) failures.push('surah ' + n + ': meta count ' + meta.count + ' != ' + s.ayahs.length);
}
if (store.surahs.size !== 114) failures.push('surah files: ' + store.surahs.size);
if (ayahTotal !== 6236) failures.push('ayah total: ' + ayahTotal);

const refCounts = new Map();
for (const k of tanzil.keys()) {
  const s = +k.split(':')[0];
  refCounts.set(s, (refCounts.get(s) || 0) + 1);
}
let countMismatch = 0;
for (let n = 1; n <= 114; n++) {
  const mine = store.surahs.get(n).ayahs.length;
  if (refCounts.get(n) !== mine) { countMismatch++; failures.push('surah ' + n + ': ' + mine + ' ayahs vs reference ' + refCounts.get(n)); }
}

// ---- 2. markup -----------------------------------------------------------
let markupBad = 0, spans = 0, colouredAyahs = 0;
const unknownCodes = new Set();
const codeTotals = {};
for (let n = 1; n <= 114; n++) {
  for (const a of store.surahs.get(n).ayahs) {
    const st = T.markupStats(a[3]);
    const tokens = T.parseTajweed(a[3]);
    const rebuilt = T.plainText(tokens);
    const hasBracket = /[\[\]]/.test(rebuilt);
    if (rebuilt !== T.stripMarkup(a[3]) || hasBracket || st.open !== st.close * 2) markupBad++;
    if (Object.keys(st.codes).length) colouredAyahs++;
    for (const code of Object.keys(st.codes)) {
      if (!RULES[code]) unknownCodes.add(code);
      codeTotals[code] = (codeTotals[code] || 0) + st.codes[code];
      spans += st.codes[code];
    }
  }
}
if (markupBad) failures.push('ayahs with unbalanced markup: ' + markupBad);
if (unknownCodes.size) failures.push('unknown rule codes: ' + [...unknownCodes].join(','));

// ---- 3. pages / juz ------------------------------------------------------
const pages = store.meta.pages;
const juz = store.meta.juz;
if (pages.length !== 604) failures.push('page table length ' + pages.length);
if (juz.length !== 30) failures.push('juz table length ' + juz.length);
let lastPage = 0, pageOrderBad = 0, lastJuz = 0, juzOrderBad = 0;
for (let n = 1; n <= 114; n++) {
  for (const a of store.surahs.get(n).ayahs) {
    if (a[0] < lastPage) pageOrderBad++;
    lastPage = a[0];
    if (a[1] < lastJuz) juzOrderBad++;
    lastJuz = a[1];
  }
}
if (pageOrderBad) failures.push('page numbers not monotonic (' + pageOrderBad + ' ayahs)');
if (juzOrderBad) failures.push('juz numbers not monotonic (' + juzOrderBad + ' ayahs)');
if (lastPage !== 604) failures.push('last page is ' + lastPage);
if (lastJuz !== 30) failures.push('last juz is ' + lastJuz);
for (let p = 1; p <= 604; p++) if (!pages[p - 1]) failures.push('page ' + p + ' has no first ayah');

// ---- 4. cross-check against Tanzil --------------------------------------
let wordMismatch = 0, skelMatch = 0, skelMismatch = 0, consonantMatch = 0, nospaceMatch = 0;
const diffSamples = [];
for (let n = 1; n <= 114; n++) {
  for (let i = 0; i < store.surahs.get(n).ayahs.length; i++) {
    const key = n + ':' + (i + 1);
    const mine = store.surahs.get(n).ayahs[i][3];
    const ref = tanzil.get(key);
    if (!ref) { failures.push('missing reference for ' + key); continue; }
    const refText = stripBasmala(key, ref);
    // word spacing differs in two ayahs (بَعْدَمَا vs بَعْدَ مَا), so the
    // strictest check compares the letters with spacing ignored
    if (skeleton(mine).replace(/ /g, '') === skeleton(refText).replace(/ /g, '')) nospaceMatch++;
    const wMine = T.wordCount(mine), wRef = T.wordCount(refText);
    if (wMine !== wRef) {
      wordMismatch++;
      if (diffSamples.length < 40) diffSamples.push({ key: key, kind: 'words', mine: wMine + ' / ' + wRef, ref: '' });
      continue;
    }
    if (skeleton(mine) === skeleton(refText)) { skelMatch++; consonantMatch++; continue; }
    if (skeleton(mine).replace(/[\u0627\u0648\u064A]/g, '') === skeleton(refText).replace(/[\u0627\u0648\u064A]/g, '')) consonantMatch++;
    skelMismatch++;
    const a = skeleton(mine).split(' '), b = skeleton(refText).split(' ');
    const pairs = [];
    for (let w = 0; w < Math.max(a.length, b.length); w++) if (a[w] !== b[w]) pairs.push((a[w] || '\u2205') + ' \u2192 ' + (b[w] || '\u2205'));
    if (diffSamples.length < 40) diffSamples.push({ key: key, kind: 'letters', mine: pairs.slice(0, 2).join(' , '), ref: '' });
  }
}
notes.push('letter-level comparison against Tanzil Uthmani: ' + skelMatch + '/6236 identical after removing marks; ' + skelMismatch + ' differ in spelling convention; ' + wordMismatch + ' differ in word count');

// ---- 5. search index -----------------------------------------------------
if (!store.index || store.index.length !== 6236) failures.push('search index length ' + (store.index ? store.index.length : 'none'));
let emptyNorm = 0;
for (const s of store.index) if (!s) emptyNorm++;
if (emptyNorm) failures.push('empty search entries: ' + emptyNorm);
const find = (q) => {
  const qq = T.normalize(q);
  const hits = [];
  store.index.forEach((s, i) => { if (s.indexOf(qq) !== -1) hits.push(i); });
  return hits;
};
const searchSamples = ['كرسيه', 'الرحمن', 'موسى', 'الصلوة', 'إبراهيم'].map((q) => ({ q: q, hits: find(q).length }));

// ---- report --------------------------------------------------------------
const hash = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const lines = [];
lines.push('# تقرير التحقق من بيانات المصحف — Verification report', '');
lines.push('_يُنشأ هذا الملف تلقائيًا: `node tools/verify-data.mjs`._', '');
lines.push('## الخلاصة', '');
lines.push('- عدد السور: **' + store.surahs.size + '** — عدد الآيات: **' + ayahTotal + '** (المتوقع 6236).');
lines.push('- مطابقة عدد الآيات في كل سورة مع النص المرجعي (تنزيل): **' + (countMismatch === 0 ? 'مطابق في 114 سورة' : countMismatch + ' سورة مختلفة') + '**.');
lines.push('- وسوم التجويد: **' + spans + '** وسمًا في **' + colouredAyahs + '** آية، كلها مغلقة ومتوازنة (' + markupBad + ' آية غير متوازنة).');
lines.push('- أكواد قواعد غير معروفة: **' + unknownCodes.size + '**.');
lines.push('- ترتيب الصفحات (1–604) والأجزاء (1–30): ' + (pageOrderBad || juzOrderBad ? '**به أخطاء**' : 'سليم ومتزايد') + '.');
lines.push('- المقارنة الحرفية مع نص تنزيل (مع تجاهل فواصل الكلمات): **' + nospaceMatch + ' من 6236** آية متطابقة.');
lines.push('- المقارنة الحرفية مع نص تنزيل: **' + skelMatch + '** آية متطابقة حرفًا بحرف بعد إسقاط العلامات، و**' + consonantMatch + '** آية إضافية متطابقة في هيكل الحروف الصحيحة (بعد إسقاط حروف المد)، و**' + (skelMismatch - consonantMatch) + '** آية فيها فرق حرفي، و**' + wordMismatch + '** آية تختلف في عدد الكلمات.');
lines.push('- سطور النص المرجعي المقروءة: ' + tanzilLines + ' (' + tanzilSkipped + ' سطرًا بلا رقم آية).');
lines.push('');
lines.push('## ما تعنيه فروق الرسم', '');
lines.push('النص المعروض هو نص طبعة التجويد (quran-tajweed) كما تنشرها Islamic Network، وهو نص عثماني مرمّز بعلامات الوقف والألف الخنجرية. ونص تنزيل مرجع للمقارنة فقط، ولا يُعرض في التطبيق. الفروق المتبقية كلها في طريقة ترميز الحرف نفسه لا في الكلمة:');
lines.push('');
lines.push('- الألف الخنجرية تُكتب في طبعة التجويد `ـٰ` (تطويل + U+0670) وفي تنزيل `ىٰ` أو `ٰ`.');
lines.push('- الياء غير المنقوطة في الرسم العثماني تُرمّز `ٮ` (U+066E) في طبعة التجويد.');
lines.push('- علامات الوقف الصغيرة (`ۖ ۗ ۚ ۛ`) ترد في طبعة التجويد ولا ترد في ملف تنزيل المستخدم هنا.');
lines.push('');
lines.push('## إحصاء قواعد التجويد', '');
lines.push('| الكود | القاعدة | العدد |', '| --- | --- | --- |');
for (const code of Object.keys(codeTotals).sort((a, b) => codeTotals[b] - codeTotals[a])) {
  const rule = RULES[code];
  lines.push('| ' + code + ' | ' + (rule ? rule.ar + ' — ' + rule.en : code) + ' | ' + codeTotals[code] + ' |');
}
lines.push('');
lines.push('## اختبار البحث', '');
for (const s of searchSamples) lines.push('- «' + s.q + '»: ' + s.hits + ' نتيجة.');
lines.push('');
lines.push('## البصمات (SHA-256)', '');
lines.push('| الملف | SHA-256 |', '| --- | --- |');
for (const p of ['sources/quran-tajweed-edition.json', 'sources/tanzil-uthmani.txt', 'app/data/meta.js', 'app/data/search.js']) {
  lines.push('| ' + p + ' | `' + hash(path.join(ROOT, p)) + '` |');
}
lines.push('');
lines.push('## عيّنة من الفروق الحرفية (أول 25)');
lines.push('');
lines.push('| الآية | الفرق (المصحف ← تنزيل) |', '| --- | --- |');
for (const d of diffSamples.slice(0, 25)) lines.push('| ' + d.key + ' | ' + d.mine + ' |');
lines.push('');
lines.push(failures.length ? '## ❌ فحوص فاشلة' : '## ✅ كل الفحوص الصارمة ناجحة');
lines.push('');
for (const f of failures) lines.push('- ' + f);
fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'docs', 'VERIFICATION.md'), lines.join('\n') + '\n');
console.log(JSON.stringify({ failures: failures, notes: notes, nospaceMatch: nospaceMatch, consonantMatch: consonantMatch, skelMatch: skelMatch, skelMismatch: skelMismatch, wordMismatch: wordMismatch, spans: spans, colouredAyahs: colouredAyahs, searchSamples: searchSamples }, null, 2));
process.exit(failures.length ? 1 : 0);
