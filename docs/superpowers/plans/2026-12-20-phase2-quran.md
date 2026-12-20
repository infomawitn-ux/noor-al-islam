# المرحلة 2: القرآن (آيات منفصلة، قرّاء، بحث، تفسير، مصحف) — خطة التنفيذ

**Spec:** `docs/superpowers/specs/2026-12-20-islamic-daily-app-design.md` (المرحلة 2)

**Architecture:** نص القرآن (Tanzil، CC BY 3.0) يُجمَّع مرة واحدة في `public/data/quran.json` بسكربت `scripts/build-quran.mjs`، ويُحمَّل ويُخزَّن محلياً فيعمل البحث والمصحف بلا إنترنت. الصوت لكل آية على حدة من `cdn.islamic.network/quran/audio/128/{edition}/{رقم الآية العام}.mp3`. التفسير عند الطلب من `api.alquran.cloud/v1/ayah/{n}/{edition}` مع كاش. المصحف = صفحات مدنية (604) تُعرض آياتها منفصلة، مع تشغيل كل آية.

## Global Constraints
- مجاني بلا مفاتيح؛ الآيات منفصلة دائماً (لا ملف صوتي لسورة كاملة).
- العربية RTL؛ البحث يتجاهل التشكيل وتنويع الألف والهمزة.
- الاعتماد على نص Tanzil دون تعديل سوى حذف البسملة المكرّرة من الآية الأولى.

## Review Focus
- بحث بكلمة فارغة أو مشكّلة أو بألف مختلفة؛ بحث بلا نتائج.
- آخر آية في الصفحة/السورة عند التشغيل المتتابع؛ سورة التوبة بلا بسملة.
- لا اتصال: النص والبحث يعملان، والصوت والتفسير يعرضان رسالة واضحة.

### Task 1: بيانات القرآن — `src/lib/quran.js` (`loadQuran`, `surahAyahs`, `pageAyahs`, `locate`)
### Task 2: البحث — `src/lib/search.js` (`normalize`, `searchAyahs`)
### Task 3: الصوت — `src/lib/audio.js` (`RECITERS`, `ayahAudioUrl`, `createPlayer`)
### Task 4: التفسير — `src/lib/tafsir.js` (`TAFSIRS`, `fetchTafsir`)
### Task 5: الواجهة — شريط تنقل، قائمة السور والبحث، عرض سورة/صفحة المصحف، اختيار القارئ والتفسير
### Task 6: APK + نشر الموقع
