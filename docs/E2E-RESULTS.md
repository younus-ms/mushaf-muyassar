# نتائج الاختبار الآلي — End-to-end results

_يُنشأ بالأمر `node tools/e2e.mjs`._

- ✅ surah 2 renders 286 ayahs — `got 286`
- ✅ surah index lists 114 surahs — `got 114`
- ✅ interface starts in Arabic RTL
- ✅ KFGQPC font is bundled and active
- ✅ tajweed spans are rendered — `got 4902`
- ✅ surah 9 has no basmala line
- ✅ surah 9 renders 129 ayahs — `got 129`
- ✅ surah 1 shows 7 ayahs and no duplicate basmala — `{"basmala":false,"ayahs":7}`
- ✅ page 100 opens on its first ayah — `{"target":"a-4-135","page":"100"}`
- ✅ juz 15 opens on its first ayah — `got 15`
- ✅ word search returns results — `results 6`
- ✅ search highlights the match — `marks 12`
- ✅ phrase search works — `results 6`
- ✅ reference search shows a jump result — `results 1`
- ✅ bookmark button marks the ayah
- ✅ bookmark survives a reload
- ✅ bookmark drawer lists the saved ayah — `{"open":true,"items":1}`
- ✅ settings dialog opens
- ✅ drawer opens from the menu button — `{"open":true,"visible":0}`
- ✅ night mode switches the theme — `got dark`
- ✅ English interface flips direction to LTR — `{"dir":"ltr","title":"Mushaf Muyassar Mujawwad","sub":"الكهف · 110 ayahs"}`
- ✅ English interface translates the chrome — `Mushaf Muyassar Mujawwad`
- ✅ text size slider updates the reader — `got 52px`
- ✅ diacritics can be switched off — `{"hasMarks":false,"len":47}`
- ✅ tajweed colouring can be switched off — `spans 0`
- ✅ reader resumes at the last ayah — `{"banner":true,"text":"أكمل من حيث توقفت: يوسف — الآية ٥٠","surah":"يوسف"}`
- ✅ app works from file:// with no server — `{"ayahs":7,"err":"ٱلفاتحةآيات ٧ · مكية · صفحة ١بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ١ٱلْحَمْدُ ل"}`
- ✅ no console errors
