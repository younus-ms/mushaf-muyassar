// Downloads the three source files this project is built from, records their
// hashes and writes sources/SOURCES.md. Run: node tools/fetch-sources.mjs [--force]
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'sources');
const FORCE = process.argv.includes('--force');
const UA = 'mushaf-muyassar-build/3.0 (offline Quran reader; one-off data fetch)';

const TANZIL_FORM = (type) =>
  'quranType=' + type + '&outType=txt-2&marks=true&sajdah=true&agree=true';

const JOBS = [
  {
    file: 'quran-tajweed-edition.json',
    label: 'Quran text with tajweed markup',
    url: 'https://api.alquran.cloud/v1/quran/quran-tajweed',
    note: 'Islamic Network / Al Quran Cloud, quran-tajweed edition. Used for the displayed text, the tajweed spans and the page/juz tables.'
  },
  {
    file: 'tanzil-uthmani.txt',
    label: 'Tanzil Uthmani text',
    url: 'https://tanzil.net/pub/download/index.php',
    post: TANZIL_FORM('uthmani'),
    note: 'Tanzil Project, Uthmani text. Verification reference only: never displayed.'
  },
  {
    file: 'tanzil-simple-clean.txt',
    label: 'Tanzil Simple Clean text',
    url: 'https://tanzil.net/pub/download/index.php',
    post: TANZIL_FORM('simple-clean'),
    note: 'Tanzil Project, Simple Clean text. Used to build the offline search index (modern spelling).'
  }
];

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

async function fetchOne(job) {
  const target = path.join(SRC, job.file);
  if (fs.existsSync(target) && !FORCE) {
    console.log('keep  ' + job.file + ' (' + fs.statSync(target).size + ' bytes, already present)');
    return;
  }
  const init = job.post
    ? { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': UA }, body: job.post }
    : { headers: { 'user-agent': UA } };
  const res = await fetch(job.url, init);
  if (!res.ok) throw new Error(job.url + ' -> HTTP ' + res.status);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 100000) throw new Error(job.file + ' looks too small: ' + buf.length + ' bytes');
  fs.writeFileSync(target, buf);
  console.log('fetch ' + job.file + ' (' + buf.length + ' bytes)');
}

const rows = [];
for (const job of JOBS) {
  await fetchOne(job);
  const buf = fs.readFileSync(path.join(SRC, job.file));
  rows.push({ ...job, size: buf.length, sha: sha256(buf) });
}

const md = [];
md.push('# مصادر النص — Sources', '');
md.push('_تم تنزيل هذه الملفات بالأمر `node tools/fetch-sources.mjs`، ويُعاد بناء البيانات منها بالأمر `node tools/build-data.mjs`._', '');
md.push('| الملف | المصدر | الحجم | SHA-256 |');
md.push('| --- | --- | --- | --- |');
for (const r of rows) md.push('| `' + r.file + '` | ' + r.url + ' | ' + r.size + ' | `' + r.sha + '` |');
md.push('');
md.push('## التفاصيل');
for (const r of rows) md.push('- **' + r.label + '** (`' + r.file + '`): ' + r.note);
md.push('');
fs.writeFileSync(path.join(SRC, 'SOURCES.md'), md.join('\n') + '\n');
fs.writeFileSync(path.join(SRC, 'SHA256SUMS'), rows.map((r) => r.sha + '  ' + r.file).join('\n') + '\n');
console.log('wrote sources/SOURCES.md and sources/SHA256SUMS');
