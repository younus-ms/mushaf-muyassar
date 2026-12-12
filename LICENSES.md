# التراخيص والإسناد — Licences and attribution

هذا المشروع خيري (غير تجاري). الكود مفتوح للتعديل. أما النص القرآني والخطوط فلكل منها مصدره وشرطه، وهذا بيانها.

## ١) نص المصحف المعروض — طبعة التجويد

- **المصدر:** `quran-tajweed` edition, Islamic Network / Al Quran Cloud — <https://alquran.cloud> (واجهة: `https://api.alquran.cloud/v1/quran/quran-tajweed`).
- **ما استُخدم:** نص الآيات، وسوم أحكام التجويد، أرقام الصفحات (١–٦٠٤) والأجزاء، وأسماء السور.
- **جدول الألوان والأحكام:** منشور في دليل التجويد الرسمي للواجهة: <https://alquran.cloud/tajweed-guide>.
- **البصمة (SHA-256):** مسجّلة في `sources/SHA256SUMS` وفي `docs/VERIFICATION.md`.
- **ملاحظة:** الواجهة تتيح البيانات للاستخدام العام، لكن شروط النشر التجاري لم تُراجع هنا. هذا المشروع خيري؛ قبل أي استخدام تجاري راجع شروط Islamic Network مباشرة.

## ٢) نص تنزيل — للتحقق وفهرس البحث

- **المصدر:** Tanzil Project — <https://tanzil.net/download/>
- **النسخ:** Uthmani (مرجع مقارنة فقط، لا يُعرض) و Simple Clean (لبناء فهرس البحث).
- **الترخيص:** Creative Commons Attribution 3.0 — <https://tanzil.net/docs/quran_text_license>
- **الإسناد المطلوب:** «Quran text: Tanzil Project — tanzil.net» ويُذكر مع أي توزيع لهذا التطبيق. ملفا النص في `sources/` يحتويان نص الترخيص كما نُزّل.

## ٣) الخطوط

| الخط | الملف | المصدر | الترخيص |
| --- | --- | --- | --- |
| KFGQPC Uthmanic Hafs | `app/fonts/kfgqpc-uthmanic-hafs.woff2` | King Fahd Glorious Quran Printing Complex، كما يُقدَّم عبر quran.com — <https://verses.quran.foundation/fonts/quran/hafs/uthmanic_hafs/UthmanicHafs1Ver18.woff2> | استخدام وإعادة توزيع مجانًا، **دون تعديل** — لذلك يُشحن الملف كما نُزّل دون تقطيع أو تحويل |
| Amiri Quran | `app/fonts/amiri-quran-0.woff2` | Amiri Project عبر Google Fonts | SIL Open Font License 1.1 |
| Noto Naskh Arabic (400/700) | `app/fonts/noto-naskh-*.woff2` | Google Fonts | SIL Open Font License 1.1 |

## ٤) الكود

كود التطبيق وأدوات البناء في هذا المشروع: MIT License — يُستخدم ويُعدَّل ويُوزَّع مع ذكر المصدر.

```
MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## ٥) ما يجب أن يظهر مع أي نسخة توزَّع

> نص المصحف: طبعة التجويد (Islamic Network / Al Quran Cloud) — مرجع التحقق وفهرس البحث: Tanzil Project (CC-BY 3.0). الخط: مجمع الملك فهد لطباعة المصحف الشريف، وأميري قرآن ونوتو نسخ (SIL OFL 1.1).
