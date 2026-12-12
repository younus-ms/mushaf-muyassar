# مصادر النص — Sources

_تم تنزيل هذه الملفات بالأمر `node tools/fetch-sources.mjs`، ويُعاد بناء البيانات منها بالأمر `node tools/build-data.mjs`._

| الملف | المصدر | الحجم | SHA-256 |
| --- | --- | --- | --- |
| `quran-tajweed-edition.json` | https://api.alquran.cloud/v1/quran/quran-tajweed | 2488551 | `a80dca6b11351b1d79bea1523c3ff8af3289c6df5e3e48a2e1e11074c80ccb31` |
| `tanzil-uthmani.txt` | https://tanzil.net/pub/download/index.php | 1370878 | `bf4f57b968d03f4131c070b1e285da9be0e0a108a21c910e872801ca273312c8` |
| `tanzil-simple-clean.txt` | https://tanzil.net/pub/download/index.php | 781176 | `228df2a717671aeb9d2ff573002bd28d6b3f973f4bc7153554e3a81663d67610` |

## التفاصيل
- **Quran text with tajweed markup** (`quran-tajweed-edition.json`): Islamic Network / Al Quran Cloud, quran-tajweed edition. Used for the displayed text, the tajweed spans and the page/juz tables.
- **Tanzil Uthmani text** (`tanzil-uthmani.txt`): Tanzil Project, Uthmani text. Verification reference only: never displayed.
- **Tanzil Simple Clean text** (`tanzil-simple-clean.txt`): Tanzil Project, Simple Clean text. Used to build the offline search index (modern spelling).

