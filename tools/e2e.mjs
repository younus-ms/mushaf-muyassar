// End-to-end checks in a real browser: node tools/e2e.mjs [baseUrl]
// Prints one line per check and exits non-zero if any check fails.
import fs from 'fs';
import { launch } from './cdp.mjs';

const BASE = process.argv[2] || 'http://localhost:8099';
const OUT = new URL('../docs/img/', import.meta.url).pathname;
const results = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  [' + detail + ']' : ''));
}

const b = await launch({ port: 9338, width: 430, height: 932 });
try {
  // 1. reader loads
  await b.goto(BASE + '/#/s/2/1', 1500);
  await b.waitFor("document.querySelectorAll('.ayah').length > 100", 15000);
  const basic = await b.evaluate(`({
    ayahs: document.querySelectorAll('.ayah').length,
    surahs: document.querySelectorAll('#surah-list button').length,
    title: document.getElementById('appbar-title').textContent,
    dir: document.documentElement.dir,
    fontLoaded: document.fonts.check('36px "KFGQPC Hafs"'),
    coloured: document.querySelectorAll('.reader [class*="tw-"]').length
  })`);
  check('surah 2 renders 286 ayahs', basic.ayahs === 286, 'got ' + basic.ayahs);
  check('surah index lists 114 surahs', basic.surahs === 114, 'got ' + basic.surahs);
  check('interface starts in Arabic RTL', basic.dir === 'rtl');
  check('KFGQPC font is bundled and active', basic.fontLoaded);
  check('tajweed spans are rendered', basic.coloured > 1000, 'got ' + basic.coloured);

  // 2. surah 9 has no basmala line
  await b.goto(BASE + '/#/s/9/1', 1200);
  await b.waitFor("document.querySelectorAll('.ayah').length > 100");
  const s9 = await b.evaluate("({basmala: !!document.querySelector('.surah-head__bismillah'), ayahs: document.querySelectorAll('.ayah').length})");
  check('surah 9 has no basmala line', s9.basmala === false);
  check('surah 9 renders 129 ayahs', s9.ayahs === 129, 'got ' + s9.ayahs);

  // 3. surah 1 does show the basmala as verse 1 (no separate header line)
  await b.goto(BASE + '/#/s/1/1', 900);
  await b.waitFor("document.querySelectorAll('.ayah').length > 0");
  const s1 = await b.evaluate("({basmala: !!document.querySelector('.surah-head__bismillah'), ayahs: document.querySelectorAll('.ayah').length})");
  check('surah 1 shows 7 ayahs and no duplicate basmala', s1.ayahs === 7 && s1.basmala === false, JSON.stringify(s1));

  // 4. page and juz routes
  await b.goto(BASE + '/#/p/100', 1200);
  await b.waitFor("document.querySelectorAll('.ayah').length > 0");
  const page = await b.evaluate("({target: (document.querySelector('.ayah.is-target')||{}).id, page: (document.querySelector('.ayah.is-target')||{getAttribute:function(){return null}}).getAttribute('data-page')})");
  check('page 100 opens on its first ayah', page.page === '100', JSON.stringify(page));
  await b.goto(BASE + '/#/j/15', 1200);
  await b.waitFor("document.querySelectorAll('.ayah').length > 0");
  const juz = await b.evaluate("(document.querySelector('.ayah.is-target')||{getAttribute:function(){return null}}).getAttribute('data-juz')");
  check('juz 15 opens on its first ayah', juz === '15', 'got ' + juz);

  // 5. search: words, phrase, reference
  await b.goto(BASE + '/#/s/2/1', 1200);
  await b.waitFor("document.querySelectorAll('.ayah').length > 0");
  await b.evaluate(`(function(){ document.getElementById('btn-search').click();
    var i = document.getElementById('search-input'); i.value='الرحمن الرحيم';
    i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await b.waitFor("document.querySelectorAll('#search-results li').length > 0", 15000);
  const hits = await b.evaluate("({count: document.querySelectorAll('#search-results li').length, marks: document.querySelectorAll('#search-results mark').length, status: document.getElementById('search-status').textContent})");
  check('word search returns results', hits.count > 3, 'results ' + hits.count);
  check('search highlights the match', hits.marks > 0, 'marks ' + hits.marks);

  await b.evaluate(`(function(){ var i=document.getElementById('search-input'); i.value='"الرحمن الرحيم"'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await wait(900);
  const phrase = await b.evaluate("document.querySelectorAll('#search-results li').length");
  check('phrase search works', phrase > 0, 'results ' + phrase);

  await b.evaluate(`(function(){ var i=document.getElementById('search-input'); i.value='2:255'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await wait(700);
  const refHit = await b.evaluate("document.querySelectorAll('#search-results li').length");
  check('reference search shows a jump result', refHit === 1, 'results ' + refHit);

  // 6. bookmark + persistence across reload
  await b.evaluate("document.getElementById('search-close').click()");
  await b.goto(BASE + '/#/s/2/255', 1200);
  await b.waitFor("document.getElementById('a-2-255')");
  await b.evaluate("document.getElementById('a-2-255').querySelector('button[data-act=bookmark]').click()");
  const marked = await b.evaluate("document.getElementById('a-2-255').querySelector('button[data-act=bookmark]').classList.contains('is-on')");
  check('bookmark button marks the ayah', marked);
  await b.goto(BASE + '/#/s/2/255', 1200);
  await b.waitFor("document.getElementById('a-2-255')");
  const persisted = await b.evaluate("document.getElementById('a-2-255').querySelector('button[data-act=bookmark]').classList.contains('is-on')");
  check('bookmark survives a reload', persisted);
  await b.evaluate("document.getElementById('btn-bookmark').click()");
  await wait(500);
  const bmPanel = await b.evaluate("({open: document.getElementById('drawer').classList.contains('is-open'), items: document.querySelectorAll('#bookmark-list li').length})");
  check('bookmark drawer lists the saved ayah', bmPanel.open && bmPanel.items >= 1, JSON.stringify(bmPanel));
  await b.screenshot(OUT + '07-bookmarks.png');
  await b.evaluate("document.getElementById('drawer-close').click()");

  // 7. settings dialog + drawer (screenshots)
  await b.evaluate("document.getElementById('btn-settings').click()");
  await wait(500);
  const dlg = await b.evaluate("document.getElementById('settings').open === true");
  check('settings dialog opens', dlg);
  await b.screenshot(OUT + '05-settings.png');
  await b.evaluate("document.getElementById('settings').close()");
  await wait(300);
  await b.evaluate("document.getElementById('btn-menu').click()");
  await wait(500);
  const drawer = await b.evaluate("({open: document.getElementById('drawer').classList.contains('is-open'), visible: document.getElementById('drawer').getBoundingClientRect().left})");
  check('drawer opens from the menu button', drawer.open, JSON.stringify(drawer));
  await b.screenshot(OUT + '06-drawer-surahs.png');
  await b.evaluate("document.getElementById('drawer-close').click()");

  // 8. theme, language, size, tashkeel, tajweed
  await b.goto(BASE + '/#/s/18/1', 1000);
  await b.waitFor("document.querySelectorAll('.ayah').length > 0");
  await b.evaluate("document.getElementById('btn-theme').click()");
  const theme = await b.evaluate("document.documentElement.getAttribute('data-theme')");
  check('night mode switches the theme', theme === 'dark', 'got ' + theme);
  await b.evaluate("document.getElementById('btn-theme').click()");

  await b.evaluate(`(function(){ document.getElementById('btn-settings').click();
    document.querySelector('#set-language button[data-value=en]').click(); })()`);
  await wait(900);
  const en = await b.evaluate("({dir: document.documentElement.dir, title: document.getElementById('appbar-title').textContent, sub: document.getElementById('appbar-sub').textContent})");
  check('English interface flips direction to LTR', en.dir === 'ltr', JSON.stringify(en));
  check('English interface translates the chrome', /Mushaf/.test(en.title), en.title);
  await b.screenshot(OUT + '03-reader-english.png');
  await b.evaluate(`document.querySelector('#set-language button[data-value=ar]').click()`);
  await wait(700);

  await b.evaluate(`(function(){ var s=document.getElementById('set-size'); s.value=52; s.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await wait(300);
  const size = await b.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--quran-size').trim()");
  check('text size slider updates the reader', size === '52px', 'got ' + size);

  await b.evaluate("document.getElementById('set-tashkeel').click()");
  await wait(700);
  const noTashkeel = await b.evaluate(`(function(){
    var txt = document.querySelector('.ayah__text').textContent;
    return {hasMarks: /[\\u064B-\\u0652]/.test(txt), len: txt.length};
  })()`);
  check('diacritics can be switched off', noTashkeel.hasMarks === false, JSON.stringify(noTashkeel));
  await b.evaluate("document.getElementById('set-tashkeel').click()");
  await wait(600);

  await b.evaluate("document.getElementById('set-tajweed').click()");
  await wait(700);
  const noColour = await b.evaluate("document.querySelectorAll('.reader [class*=tw-]').length");
  check('tajweed colouring can be switched off', noColour === 0, 'spans ' + noColour);
  await b.evaluate("document.getElementById('set-tajweed').click()");
  await wait(600);
  await b.evaluate("document.getElementById('settings').close()");

  // 9. resume: last position is remembered
  await b.goto(BASE + '/#/s/12/50', 1500);
  await b.waitFor("document.getElementById('a-12-50')");
  await wait(1400);
  await b.goto(BASE + '/', 1600);
  await b.waitFor("document.querySelectorAll('.ayah').length > 0");
  const resume = await b.evaluate("({banner: !document.getElementById('resume-banner').hidden, text: document.getElementById('resume-text').textContent, surah: document.querySelector('.surah-head__name') ? document.querySelector('.surah-head__name').textContent : null})");
  check('reader resumes at the last ayah', resume.banner && /50|٥٠/.test(resume.text), JSON.stringify(resume));

  // 10. file:// (no server) still works
  const fileUrl = 'file://' + new URL('../app/index.html', import.meta.url).pathname + '#/s/1/1';
  await b.goto(fileUrl, 2500);
  const offline = await b.evaluate("({ayahs: document.querySelectorAll('.ayah').length, err: document.getElementById('reader').textContent.slice(0,80)})");
  check('app works from file:// with no server', offline.ayahs === 7, JSON.stringify(offline));

  check('no console errors', b.consoleErrors.length === 0, b.consoleErrors.join(' | ').slice(0, 300));
} catch (err) {
  check('e2e run completed', false, err.message);
} finally {
  await b.close();
}

const failed = results.filter((r) => !r.ok);
console.log('\n' + (results.length - failed.length) + '/' + results.length + ' checks passed');
fs.writeFileSync(new URL('../docs/E2E-RESULTS.md', import.meta.url).pathname,
  '# نتائج الاختبار الآلي — End-to-end results\n\n_يُنشأ بالأمر `node tools/e2e.mjs`._\n\n' +
  results.map((r) => '- ' + (r.ok ? '✅' : '❌') + ' ' + r.name + (r.detail ? ' — `' + r.detail + '`' : '')).join('\n') + '\n');
process.exit(failed.length ? 1 : 0);
