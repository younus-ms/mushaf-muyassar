# المصحف الميسّر المجوّد / Mushaf Muyassar Mujawwad

![screenshot](docs/screenshot.png)

---

## العربية

### ما هو المشروع

قارئ مصحف أوفلاين بتلوين التجويد: نص عثماني بخط حفص، تلوين أحكام التجويد، فهرس سور وأجزاء وصفحات، علامات مرجعية، بحث، وإعدادات قراءة. تطبيق ويب يعمل في المتصفح بدون سيرفر وبدون إنترنت.

الصورة اللي فوق من التشغيل الفعلي: صفحة سورة الفاتحة بتلوين التجويد وأرقام الآيات.

### اللي بيعمل

- نص المصحف كامل (114 سورة) في `app/data/s/`، بخطوط عثمانية محفوظة جوه المشروع.
- تلوين أحكام التجويد مع مفتاح ألوان (legend) وإمكانية قفله.
- تبويبات: سور، أجزاء، صفحات، وعلامات مرجعية.
- بحث في النص.
- إعدادات: اللغة، الثيم (فاتح، سيبيًا، داكن، تباين عالي)، الخط (KFGQPC عثماني أو Amiri)، التشكيل، والتجويد.
- تطبيق ويب تقدمي (manifest + service worker) يشتغل أوفلاين.

### التشغيل

```bash
node tools/serve.mjs            # ثم http://localhost:5173/ (أو البورت اللي تحدده)
node tools/serve.mjs 5185
npm run verify                  # فحص البيانات
npm test                        # اختبارات
```

أو افتح `app/index.html` مباشرة.

### اللي اتجرّب واللي ما اتجرّبش

اتجرّب هنا في 12 ديسمبر 2026 على Node 22.24 لينكس:

- تشغيل `node tools/serve.mjs 5185`، وفتح الصفحة في Chrome headless، وصورة سورة الفاتحة. الصورة فوق من الجلسة دي، وفيها التلوين وأرقام الآيات.

ما اتجرّبش:

- `npm run verify` و`npm test` ما اتشغّلوش في الجلسة دي.
- مافيش صوت تلاوة ولا تحميل صوتيات في المشروع.
- ما اتجرّبش على موبايل حقيقي، ولا الطباعة.
- التلوين التجويدي اتعرض بصريًا، وما اتراجعش مع مقرئ أو مرجع تجويد.

### الملفات الجاهزة على Drive

https://drive.google.com/drive/folders/1QZgtdBBBdKym98Pl0FOlmL6yra6-dNeJ

- `mushaf-muyassar-v3.zip` نسخة كاملة

---

## English

### What this is

An offline Quran reader with tajweed colour coding: Uthmani text in Hafs, tajweed rule colouring, indexes by surah, juz and page, bookmarks, search, and reading settings. It is a web app that runs in the browser with no server and no internet.

The image above is a real run: the Al-Fatiha page with tajweed colouring and verse numbers.

### What works

- The full text (114 surahs) in `app/data/s/`, with the Uthmani fonts bundled in the project.
- Tajweed rule colouring with a legend, and a switch to turn it off.
- Tabs for surahs, juz, pages and bookmarks.
- Text search.
- Settings: language, theme (light, sepia, dark, high contrast), font (KFGQPC Uthmani or Amiri), tashkeel, and tajweed.
- A progressive web app (manifest and service worker) that works offline.

### How to run

```bash
node tools/serve.mjs            # then http://localhost:5173/ (or the port you pass)
node tools/serve.mjs 5185
npm run verify                  # data checks
npm test                        # tests
```

Or open `app/index.html` directly.

### What was tested and what was not

Tested here on December 12, 2026, on Node 22.24 on Linux:

- Ran `node tools/serve.mjs 5185`, opened the page in headless Chrome and captured the Al-Fatiha page. The image above is that session, with colouring and verse numbers.

Not tested:

- `npm run verify` and `npm test` were not run in this session.
- There is no recitation audio and no audio download in the project.
- Not tested on a real phone, and printing was not tested.
- The tajweed colouring was checked visually only, not reviewed with a reciter or a tajweed reference.

### Files on Drive

https://drive.google.com/drive/folders/1QZgtdBBBdKym98Pl0FOlmL6yra6-dNeJ

- `mushaf-muyassar-v3.zip`: the full build
