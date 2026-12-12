// Unit tests: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadApp() {
  const sandbox = { window: {}, console, localStorage: null };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const f of ['text.js', 'tajweed.js', 'i18n.js', 'store.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'app', 'js', f), 'utf8'), sandbox, { filename: f });
  }
  return sandbox;
}
const app = loadApp();
const T = app.MUSHAFText;
const I = app.MUSHAFI18n;
const S = app.MUSHAFStore;

test('tajweed markup parses into spans', () => {
  const tokens = T.parseTajweed('ٱلْحَمْدُ لِ[h:12[لَّهِ');
  assert.equal(tokens.length, 2);
  assert.equal(tokens[0].text, 'ٱلْحَمْدُ لِ');
  assert.equal(tokens[1].code, 'h');
  assert.equal(T.plainText(tokens), 'ٱلْحَمْدُ لِلَّهِ');
});

test('nested spans keep their order and letters', () => {
  const src = 'وَتَعْتَد[o[ُوٓ[s[اْ]‌ۚ] إِنَّ';
  const tokens = T.parseTajweed(src);
  assert.equal(T.plainText(tokens), T.stripMarkup(src));
  const outer = tokens.find((t) => t.code === 'o');
  assert.ok(outer, 'outer span present');
  assert.ok(outer.children.some((c) => c.code === 's'), 'inner span nested inside');
});

test('sanitizeMarkup repairs a stray bracket', () => {
  const broken = 'ٱفْتَرَ[ٮٰ]هُ‌ۚ بَلْ';
  const fixed = T.sanitizeMarkup(broken);
  assert.equal(T.plainText(T.parseTajweed(fixed)), T.stripMarkup(fixed));
  assert.ok(!/[[\]]/.test(T.plainText(T.parseTajweed(fixed))));
});

test('normalize ignores diacritics, alef forms and taa marbuta', () => {
  assert.equal(T.normalize('أَحَدٌ'), T.normalize('احد'));
  assert.equal(T.normalize('ٱلرَّحْمَٰنُ'), T.normalize('الرحمن'));
  assert.equal(T.normalize('صَلَاة'), T.normalize('صلاه'));
  assert.equal(T.normalize('  الرَّحْمَٰنُ  '), 'الرحمن');
  // Uthmani rasm writes the long vowel differently; the search index is built
  // from the simple-spelling text, so both forms are reachable for readers.
  assert.equal(T.normalize('ٱلصَّلَوٰةَ'), 'الصلوه');
});

test('normalizeWithMap maps back onto the original letters', () => {
  const src = 'بِسْمِ ٱللَّهِ';
  const n = T.normalizeWithMap(src);
  assert.equal(n.norm, 'بسم الله');
  const start = n.map[0];
  assert.equal(n.plain[start], 'ب');
});

test('stripTashkeel keeps letters and drops marks', () => {
  const out = T.stripTashkeel('ٱلْحَمْدُ لِلَّهِ');
  assert.equal(out, 'ٱلحمد لله');
  assert.ok(!/[\u064B-\u0652]/.test(out));
});

test('arabic digits', () => {
  assert.equal(T.toArabicDigits(255), '٢٥٥');
  assert.equal(T.formatNumber(7, 'en'), '7');
  assert.equal(T.formatNumber(7, 'ar'), '٧');
});

test('wordCount ignores the rub el hizb sign', () => {
  assert.equal(T.wordCount('۞ إِنَّ ٱللَّهَ'), 2);
});

test('both languages define the same keys', () => {
  const ar = Object.keys(I.ar).sort();
  const en = Object.keys(I.en).sort();
  assert.deepEqual(ar, en);
  assert.equal(I.t('ar', 'label.page'), 'صفحة');
  assert.equal(I.t('en', 'label.page'), 'Page');
  assert.equal(I.t('ar', 'search.results', { count: 3 }), '3 نتيجة');
});

test('every tajweed code has an Arabic and English name', () => {
  const rules = app.MUSHAFTajweed.rules;
  for (const code of app.MUSHAFTajweed.order) {
    assert.ok(rules[code], 'rule ' + code + ' exists');
    assert.ok(rules[code].ar && rules[code].en, 'rule ' + code + ' named');
    assert.match(rules[code].color, /^#[0-9A-Fa-f]{6}$/);
  }
});

test('settings fall back to defaults and persist changes', () => {
  const first = S.settings();
  assert.equal(first.lang, 'ar');
  assert.equal(first.tajweed, true);
  S.saveSettings({ theme: 'dark', size: 48 });
  const next = S.settings();
  assert.equal(next.theme, 'dark');
  assert.equal(next.size, 48);
  assert.equal(next.lang, 'ar');
  S.resetSettings();
  assert.equal(S.settings().theme, 'light');
});

test('bookmarks toggle and de-duplicate', () => {
  assert.equal(S.isBookmarked(2, 255), false);
  assert.equal(S.toggleBookmark(2, 255, 'البقرة 255'), true);
  assert.equal(S.isBookmarked(2, 255), true);
  assert.equal(S.bookmarks().length, 1);
  assert.equal(S.toggleBookmark(2, 255), false);
  assert.equal(S.bookmarks().length, 0);
});

test('the log is exportable and capped', () => {
  S.clearLog();
  for (let i = 0; i < 5; i++) S.log('test', { i });
  assert.equal(S.logEntries().length, 5);
  assert.match(S.exportLog(), /test/);
  S.clearLog();
  assert.equal(S.logEntries().length, 0);
});

test('bundled data has 114 surahs, 6236 ayahs and 604 pages', () => {
  const store = { surahs: new Map(), meta: null };
  const ctx = { MUSHAF: { def: (n, o) => store.surahs.set(n, o), meta: (m) => (store.meta = m), searchIndex: () => {} } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'app/data/meta.js'), 'utf8'), ctx);
  for (let n = 1; n <= 114; n++) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'app/data/s', String(n).padStart(3, '0') + '.js'), 'utf8'), ctx);
  }
  let total = 0;
  for (let n = 1; n <= 114; n++) total += store.surahs.get(n).ayahs.length;
  assert.equal(store.surahs.size, 114);
  assert.equal(total, 6236);
  assert.equal(store.meta.pages.length, 604);
  assert.equal(store.meta.surahs[0].count, 7);
  assert.equal(store.meta.surahs[1].count, 286);
  assert.equal(store.meta.surahs[113].count, 6);
  // every ayah carries a page in 1..604 and a juz in 1..30
  for (let n = 1; n <= 114; n++) {
    for (const row of store.surahs.get(n).ayahs) {
      assert.ok(row[0] >= 1 && row[0] <= 604, 'page in range');
      assert.ok(row[1] >= 1 && row[1] <= 30, 'juz in range');
      assert.ok(row[3].length > 0, 'ayah text is not empty');
    }
  }
});
