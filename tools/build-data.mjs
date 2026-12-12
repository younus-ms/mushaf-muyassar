// Builds app/data/*.js from the raw sources in sources/.
// Run: node tools/build-data.mjs
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import vm from 'vm';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'sources');
const OUT = path.join(ROOT, 'app', 'data');

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

// Load the shared text helpers exactly as the browser does (classic script -> global).
function loadTextLib() {
  const sandbox = { window: {}, console };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'app', 'js', 'text.js'), 'utf8'), sandbox, { filename: 'text.js' });
  return sandbox.MUSHAFText;
}
const T = loadTextLib();

const rawTajweed = fs.readFileSync(path.join(SRC, 'quran-tajweed-edition.json'));
const rawTanzil = fs.readFileSync(path.join(SRC, 'tanzil-uthmani.txt'));
const rawSimple = fs.readFileSync(path.join(SRC, 'tanzil-simple-clean.txt'));

// Simple (imlaai) spelling, used only to build the offline search index: readers
// type modern spelling ("إبراهيم", "الصلاة"), not the Uthmani rasm.
const simple = new Map();
for (const line of rawSimple.toString('utf8').split('\n')) {
  const m = /^(\d+)\|(\d+)\|(.*)$/.exec(line.trim());
  if (m) simple.set(m[1] + ':' + m[2], m[3]);
}
if (simple.size !== 6236) throw new Error('simple text: expected 6236 ayahs, got ' + simple.size);
const simpleBasmala = simple.get('1:1');
const tajweed = JSON.parse(rawTajweed.toString('utf8')).data.surahs;

// --- sanity on the source before we write anything -------------------------
if (tajweed.length !== 114) throw new Error('expected 114 surahs, got ' + tajweed.length);
const totalAyahs = tajweed.reduce((n, s) => n + s.ayahs.length, 0);
if (totalAyahs !== 6236) throw new Error('expected 6236 ayahs, got ' + totalAyahs);

// U+0672 (alef with wavy hamza above) is this dataset's spelling of the
// khanjariyyah alef; render it as U+0670 so ordinary Quran fonts draw a small
// alef instead of a hamza. Verified against Tanzil in tools/verify-data.mjs.
let repairedMarkup = 0, normalizedAlef = 0;
const fixText = (t) => {
  const clean = T.sanitizeMarkup(t);
  if (clean !== t) repairedMarkup++;
  if (/\u0672/.test(clean)) normalizedAlef++;
  return clean.replace(/\u0672/g, '\u0670').replace(/[\u200B\uFEFF]/g, '');
};

fs.mkdirSync(path.join(OUT, 's'), { recursive: true });

const surahs = [];
const pages = new Map();      // page -> [surah, ayah]
const juzs = new Map();       // juz  -> [surah, ayah]
const normIndex = [];         // flat, ordered by surah then ayah
let basmala = null;

for (const s of tajweed) {
  const ayahs = [];
  let minPage = Infinity;
  for (const a of s.ayahs) {
    const text = fixText(a.text);
    const flags = a.sajda ? 1 : 0;
    ayahs.push([a.page, a.juz, flags, text]);
    if (a.page < minPage) minPage = a.page;
    if (!pages.has(a.page)) pages.set(a.page, [s.number, a.numberInSurah]);
    if (!juzs.has(a.juz)) juzs.set(a.juz, [s.number, a.numberInSurah]);
    // search text: simple spelling, without the basmala that the reference
    // files repeat at the head of most surahs
    let simpleText = simple.get(s.number + ':' + a.numberInSurah) || '';
    if (s.number !== 1 && a.numberInSurah === 1 && simpleText.startsWith(simpleBasmala)) {
      simpleText = simpleText.slice(simpleBasmala.length).trim();
    }
    if (!simpleText) throw new Error('no simple text for ' + s.number + ':' + a.numberInSurah);
    normIndex.push(T.normalize(simpleText));
    if (s.number === 1 && a.numberInSurah === 1) basmala = text;
  }
  const nameWithTashkeel = s.name.replace(/^سُورَةُ\s*/, '');
  surahs.push({
    n: s.number,
    name: T.stripTashkeel(nameWithTashkeel),   // plain name for the interface
    nameTashkeel: nameWithTashkeel,
    namePlain: T.stripTashkeel(nameWithTashkeel),
    en: s.englishName,
    enMeaning: s.englishNameTranslation,
    type: s.revelationType === 'Meccan' ? 'makki' : 'madani',
    count: s.ayahs.length,
    startPage: minPage,
  });
  const body = 'MUSHAF.def(' + s.number + ',' + JSON.stringify({ ayahs }) + ');\n';
  fs.writeFileSync(path.join(OUT, 's', String(s.number).padStart(3, '0') + '.js'), body);
}

// page and juz jump tables (1..604 / 1..30)
const pageTable = [];
for (let p = 1; p <= 604; p++) pageTable.push(pages.get(p) || null);
const juzTable = [];
for (let j = 1; j <= 30; j++) juzTable.push(juzs.get(j) || null);
const missingPages = pageTable.map((v, i) => (v ? null : i + 1)).filter(Boolean);
if (missingPages.length) throw new Error('missing pages: ' + missingPages.join(','));

const meta = {
  app: 'mushaf-muyassar',
  version: '3.0.0',
  builtAt: new Date().toISOString(),
  counts: { surahs: surahs.length, ayahs: totalAyahs, pages: 604, juz: 30 },
  basmala,
  surahs,
  pages: pageTable,
  juz: juzTable,
  sources: {
    text: {
      name: 'quran-tajweed edition (Islamic Network / Al Quran Cloud)',
      url: 'https://api.alquran.cloud/v1/quran/quran-tajweed',
      fetchedAt: fs.statSync(path.join(SRC, 'quran-tajweed-edition.json')).mtime.toISOString(),
      sha256: sha256(rawTajweed),
    },
    search: {
      name: 'Tanzil Quran Text (Simple Clean, Version 1.1) - search index only',
      url: 'https://tanzil.net/download/',
      licence: 'Creative Commons Attribution 3.0',
      fetchedAt: fs.statSync(path.join(SRC, 'tanzil-simple-clean.txt')).mtime.toISOString(),
      sha256: sha256(rawSimple),
    },
    reference: {
      name: 'Tanzil Uthmani text (verification reference only, not shipped to the reader)',
      url: 'https://tanzil.net/download/',
      fetchedAt: fs.statSync(path.join(SRC, 'tanzil-uthmani.txt')).mtime.toISOString(),
      sha256: sha256(rawTanzil),
    },
  },
};
fs.writeFileSync(path.join(OUT, 'meta.js'), 'MUSHAF.meta(' + JSON.stringify(meta) + ');\n');

// search index: one normalized string per ayah, in mushaf order
fs.writeFileSync(
  path.join(OUT, 'search.js'),
  'MUSHAF.searchIndex(' + JSON.stringify(normIndex) + ');\n'
);

const sizes = fs.readdirSync(path.join(OUT, 's')).length;
console.log(JSON.stringify({
  surahFiles: sizes,
  ayahs: totalAyahs,
  pages: pageTable.length,
  juz: juzTable.length,
  metaBytes: fs.statSync(path.join(OUT, 'meta.js')).size,
  searchBytes: fs.statSync(path.join(OUT, 'search.js')).size,
  surahDirBytes: fs.readdirSync(path.join(OUT, 's')).reduce((n, f) => n + fs.statSync(path.join(OUT, 's', f)).size, 0),
  basmala,
  repairedMarkupAyahs: repairedMarkup,
  normalizedAlefAyahs: normalizedAlef,
}, null, 2));
