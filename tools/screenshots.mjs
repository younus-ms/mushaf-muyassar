// Captures the screenshots used in the README and the user guide.
// Usage: node tools/screenshots.mjs [baseUrl]
import fs from 'fs';
import { launch } from './cdp.mjs';

const BASE = process.argv[2] || 'http://localhost:8099';
const OUT = new URL('../docs/img/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });

const b = await launch({ port: 9335, width: 430, height: 932 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function shot(name, url, before) {
  // a unique query keeps each scenario a real navigation (the hash alone would not reload)
  const sep = url.indexOf('?') === -1 ? '?' : '&';
  await b.goto(url.split('#')[0] + sep + 'shot=' + name + (url.indexOf('#') > -1 ? '#' + url.split('#')[1] : ''), 900);
  await b.waitFor("document.querySelectorAll('.ayah').length > 0", 10000);
  await wait(700);
  if (before) { await before(); await wait(600); }
  await b.screenshot(OUT + name + '.png');
  const size = fs.statSync(OUT + name + '.png').size;
  console.log(name + '.png', size + ' bytes');
}

await b.setViewport(430, 932);
await shot('01-reader-mobile', BASE + '/#/s/2/255');
await shot('02-reader-dark', BASE + '/?theme=dark#/s/18/10');
await shot('03-reader-english', BASE + '/?lang=en#/s/1/1');
await shot('04-search', BASE + '/#/s/2/1', async () => {
  await b.evaluate(`(function(){
    document.getElementById('btn-search').click();
    var i = document.getElementById('search-input');
    i.value = 'الرحمن الرحيم';
    i.dispatchEvent(new Event('input', {bubbles:true}));
  })()`);
  await wait(1200);
});
await shot('05-settings', BASE + '/#/s/2/1', async () => {
  await b.evaluate("document.getElementById('btn-settings').click()");
  await wait(400);
});
await shot('06-drawer-surahs', BASE + '/#/s/2/1', async () => {
  await b.evaluate("document.getElementById('btn-menu').click()");
  await wait(500);
});
await shot('07-bookmarks', BASE + '/#/s/2/255', async () => {
  await b.evaluate(`(function(){
    var ayah = document.getElementById('a-2-255');
    ayah.querySelector('button[data-act=bookmark]').click();
    document.getElementById('a-2-286').querySelector('button[data-act=bookmark]').click();
    document.getElementById('btn-bookmark').click();
  })()`);
  await wait(600);
});
await b.setViewport(1280, 900);
await shot('08-desktop', BASE + '/#/s/2/255');
await b.setViewport(430, 932);
await shot('09-sepia', BASE + '/?theme=sepia&size=48#/s/36/1');
await shot('10-contrast', BASE + '/?theme=contrast#/s/55/1');
await shot('11-legend', BASE + '/?open=settings#/s/1/1', async () => {
  await b.evaluate(`(function(){
    var el = document.getElementById('legend');
    if (el) el.scrollIntoView({block:'center'});
  })()`);
  await wait(400);
});
await shot('12-tashkeel-off', BASE + '/?tashkeel=0&size=44#/s/112/1');

console.log('console errors:', b.consoleErrors);
await b.close();
