# المرحلة 1: الواجهة الرئيسية (المواقيت والأذان والتاريخ والطقس والبث) — خطة التنفيذ

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** تطبيق أندرويد (APK) وموقع PWA عربي RTL يعرض الصلاة القادمة والتاريخين الميلادي والهجري والطقس وبثّ مكة، ويشغّل الأذان بإشعارات محلية دقيقة.

**Architecture:** ويب (Vite + JavaScript عادي بوحدات ES) يستدعي Aladhan وOpen-Meteo مباشرة من الجهاز مع تخزين مؤقت في localStorage. منطق نقي في `src/lib/` تغطيه اختبارات Vitest، وواجهة رقيقة في `src/ui/`. Capacitor يغلّف الناتج ويجدول الإشعارات المحلية للأذان.

**Tech Stack:** Vite, Vitest, Capacitor (android, geolocation, local-notifications), Aladhan API, Open-Meteo API.

**Spec:** `docs/superpowers/specs/2026-12-20-islamic-daily-app-design.md`

## Global Constraints

- تكلفة صفر: لا مفاتيح مدفوعة ولا بطاقة دفع؛ APIs بلا مفتاح فقط.
- واجهة عربية، `dir="rtl"`، خط Cairo (يُضمَّن محلياً لا من CDN ليعمل بلا اتصال).
- الأذان بإشعار محلي حتى والتطبيق مغلق (أندرويد).
- المواقيت والتاريخ وآخر طقس تعمل بلا إنترنت من التخزين المؤقت.
- لا تُرسل بيانات الموقع إلى أي خادم غير Aladhan وOpen-Meteo.
- لا تُنسخ أصوات أذان إلا بترخيص يسمح بالتضمين، وإلا يُستعمل صوت الإشعار الافتراضي.
- تاريخ الميلادي والهجري كلاهما يظهر، والهجري من Aladhan.

## Review Focus

- الموقع مرفوض أو غير متاح: يعرض التطبيق إدخال مدينة يدوياً (Nominatim) ولا ينهار.
- لا إنترنت وليس في الكاش شيء: رسالة واضحة بدل شاشة فارغة.
- الصلاة القادمة بعد العشاء: يجب أن تكون فجر الغد، لا `undefined`.
- مناطق قريبة من القطب (فجر/عشاء غير معرّفان): لا يتعطل التطبيق ويعرض "غير متاح".
- تغيّر المنطقة الزمنية أو سفر المستخدم: إعادة جدولة الأذان عند تغيّر الموقع.

---

## هيكل الملفات

- `package.json`, `vite.config.js`, `index.html`, `capacitor.config.json`
- `src/main.js` — نقطة الدخول وربط الواجهة
- `src/styles.css`
- `src/lib/cache.js` — تخزين مؤقت بصلاحية
- `src/lib/prayer.js` — جلب المواقيت وحساب الصلاة القادمة
- `src/lib/dates.js` — تنسيق الميلادي والهجري
- `src/lib/weather.js` — Open-Meteo
- `src/lib/location.js` — الموقع الحالي أو مدينة يدوية
- `src/lib/scheduler.js` — بناء جدول إشعارات الأذان
- `src/ui/home.js` — رسم الشاشة الرئيسية
- `src/config.js` — رابط البث وأسماء الصلوات
- `tests/*.test.js`

---

### Task 1: هيكل المشروع وشاشة RTL فارغة

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `src/main.js`, `src/styles.css`, `src/config.js`, `tests/smoke.test.js`

**Interfaces:**
- Produces: `PRAYER_NAMES_AR: {Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha}` و`PRAYER_ORDER: string[]` في `src/config.js`.

- [ ] **Step 1:** اختبار `smoke.test.js`: `PRAYER_ORDER` طوله 6 و`PRAYER_NAMES_AR.Fajr === "الفجر"`، `PRAYER_NAMES_AR.Maghrib === "المغرب"`.
- [ ] **Step 2:** `npm create vite@latest . -- --template vanilla` ثم `npm i -D vitest` وأضف سكربت `test`. شغّل `npm test` وتأكد أنه يفشل (config غير موجود).
- [ ] **Step 3:** أنشئ `src/config.js` وصفحة `index.html` بـ `<html lang="ar" dir="rtl">` وخط Cairo محلياً.
- [ ] **Step 4:** `npm test` ينجح، و`npm run dev` يفتح صفحة عربية.
- [ ] **Step 5:** Commit: `scaffold vite app with rtl shell`

### Task 2: التخزين المؤقت

**Files:** Create `src/lib/cache.js`, `tests/cache.test.js`

**Interfaces:**
- Produces: `cacheSet(key: string, value: any, ttlMs: number): void`, `cacheGet(key: string, now?: number): any | null`, `cacheGetStale(key: string): any | null` (يعيد القيمة ولو انتهت صلاحيتها).

- [ ] **Step 1:** اختبارات: قيمة داخل المدة تعاد؛ بعد انتهاء المدة `cacheGet` يعيد `null` و`cacheGetStale` يعيد القيمة؛ مفتاح غير موجود يعيد `null`.
- [ ] **Step 2:** شغّل وتأكد من الفشل.
- [ ] **Step 3:** نفّذ فوق `localStorage` (في الاختبار استعمل `vi.stubGlobal`).
- [ ] **Step 4:** الاختبارات تنجح.
- [ ] **Step 5:** Commit: `add ttl cache`

### Task 3: المواقيت والصلاة القادمة

**Files:** Create `src/lib/prayer.js`, `tests/prayer.test.js`

**Interfaces:**
- Consumes: `cacheGet/cacheSet/cacheGetStale` (Task 2), `PRAYER_ORDER` (Task 1).
- Produces:
  - `fetchDay(lat: number, lon: number, date: Date): Promise<{times: Record<string,string>, hijri: {day:number, monthAr:string, year:number}}>` من `https://api.aladhan.com/v1/timings/{DD-MM-YYYY}?latitude=&longitude=` (الحقول `data.timings` و`data.date.hijri`)، ويرجع للكاش القديم عند فشل الشبكة.
  - `nextPrayer(timesToday: Record<string,string>, timesTomorrow: Record<string,string>, now: Date): {name: string, at: Date} | null`.

- [ ] **Step 1:** اختبارات `nextPrayer`: الساعة 05:00 والفجر 05:30 → الفجر؛ بعد العشاء → فجر الغد؛ وقت مفقود أو `"--:--"` يُتجاوز؛ كل الأوقات مفقودة → `null`. واختبار `fetchDay` بـ `fetch` مزيّف: يحوّل الاستجابة، وعند رفض الشبكة يعيد الكاش القديم، وبدون كاش يرمي خطأ بعبارة "لا اتصال ولا بيانات محفوظة".
- [ ] **Step 2:** شغّل وتأكد من الفشل.
- [ ] **Step 3:** نفّذ الدالتين. أزل لاحقة المنطقة الزمنية مثل `" (EET)"` من نص الوقت قبل التحليل.
- [ ] **Step 4:** الاختبارات تنجح.
- [ ] **Step 5:** Commit: `add prayer times and next prayer`

### Task 4: التاريخان الميلادي والهجري

**Files:** Create `src/lib/dates.js`, `tests/dates.test.js`

**Interfaces:**
- Consumes: كائن `hijri` من Task 3.
- Produces: `formatGregorian(d: Date): string` (مثل "السبت 20 ديسمبر 2026" بـ `Intl.DateTimeFormat('ar', ...)` بأرقام لاتينية `numberingSystem: 'latn'`), `formatHijri(h: {day, monthAr, year}): string` (مثل "9 رجب 1448 هـ").

- [ ] **Step 1:** اختبارات بقيم ثابتة لكلا الدالتين، ومنها `new Date('2026-12-20T12:00:00Z')`.
- [ ] **Step 2–4:** فشل ثم تنفيذ ثم نجاح.
- [ ] **Step 5:** Commit: `add gregorian and hijri formatting`

### Task 5: الموقع والطقس

**Files:** Create `src/lib/location.js`, `src/lib/weather.js`, `tests/weather.test.js`

**Interfaces:**
- Produces: `getLocation(): Promise<{lat:number, lon:number, label:string}>` (يحاول `@capacitor/geolocation` ثم `navigator.geolocation`، ثم آخر موقع محفوظ، وإلا يرمي `LocationUnavailable`), `searchCity(q: string): Promise<{lat, lon, label}[]>` عبر Nominatim, `fetchWeather(lat, lon): Promise<{tempC:number, code:number, textAr:string}>` من `https://api.open-meteo.com/v1/forecast?latitude=&longitude=&current=temperature_2m,weather_code` مع كاش 30 دقيقة، و`weatherText(code: number): string` يعيد وصفاً عربياً (0 صافٍ، 1–3 غائم جزئياً، 45/48 ضباب، 51–67 مطر، 71–77 ثلج، 95+ عاصفة رعدية).

- [ ] **Step 1:** اختبارات `weatherText` على الرموز 0 و2 و63 و95، و`fetchWeather` بـ `fetch` مزيّف، وسقوط الكاش القديم عند فشل الشبكة.
- [ ] **Step 2–4:** فشل ثم تنفيذ ثم نجاح.
- [ ] **Step 5:** Commit: `add location and weather`

### Task 6: جدولة الأذان

**Files:** Create `src/lib/scheduler.js`, `tests/scheduler.test.js`

**Interfaces:**
- Consumes: `fetchDay`.
- Produces: `buildSchedule(days: {date: Date, times: Record<string,string>}[], now: Date): {id:number, name:string, at: Date}[]` تستثني الشروق والأوقات الماضية، والمعرّف `id` فريد ومستقر (`yyyymmdd * 10 + فهرس الصلاة`)؛ و`scheduleAdhan(lat, lon): Promise<number>` تجلب 7 أيام، تلغي القديم وتسجّل `LocalNotifications.schedule` بقناة `adhan` وصوتها، وتعيد عدد الإشعارات.

- [ ] **Step 1:** اختبارات `buildSchedule`: يومان → خمس صلوات لكل يوم دون الشروق؛ وقت ماضٍ يُستثنى؛ الـ ids فريدة ومرتبة؛ وقت `"--:--"` يُتجاوز.
- [ ] **Step 2–4:** فشل ثم تنفيذ ثم نجاح. `scheduleAdhan` يُختبر يدوياً على الجهاز (Task 8).
- [ ] **Step 5:** Commit: `add adhan schedule builder`

### Task 7: الشاشة الرئيسية

**Files:** Create `src/ui/home.js`; Modify `src/main.js`, `src/styles.css`, `src/config.js` (أضف `LIVE_STREAM_URL`)

**Interfaces:**
- Consumes: كل ما سبق.
- Produces: `renderHome(root: HTMLElement, state): void` تعرض: بطاقة الصلاة القادمة مع عدّاد تنازلي يتحدث كل ثانية، قائمة صلوات اليوم، التاريخان، الطقس، إطار iframe صغير للبث، وزر "تغيير المدينة" عند فشل الموقع.

- [ ] **Step 1:** اختبار على DOM (jsdom عبر Vitest): `renderHome` بحالة جاهزة يضع نص الصلاة القادمة والتاريخين ودرجة الحرارة؛ وبحالة `error: 'no-data'` يضع رسالة عربية واضحة؛ وبحالة موقع مرفوض يظهر حقل المدينة.
- [ ] **Step 2–4:** فشل ثم تنفيذ ثم نجاح.
- [ ] **Step 5:** تحقق رابط البث يدوياً: افتح `npm run dev` في المتصفح وتأكد أن بثّ مكة الرسمي (قناة القرآن الكريم السعودية على YouTube) يُضمَّن ويعمل، واكتب الرابط في `LIVE_STREAM_URL`. إن منع الموقع التضمين فاعرض زر "افتح البث" بدل الإطار.
- [ ] **Step 6:** Commit: `add home screen`

### Task 8: APK وجدولة الأذان على الجهاز

**Files:** Create `capacitor.config.json`, `android/` (يولده Capacitor), `src/assets/adhan/` (إن وُجد ترخيص)

- [ ] **Step 1:** `npm i @capacitor/core @capacitor/cli @capacitor/android @capacitor/geolocation @capacitor/local-notifications` ثم `npx cap init` و`npx cap add android`.
- [ ] **Step 2:** صوت الأذان: ابحث عن تسجيل أذان بترخيص يسمح بالتضمين (مثل Wikimedia Commons)، وإن لم تجد ترخيصاً واضحاً فاستعمل صوت الإشعار الافتراضي واكتب ذلك في README. ضع الملف المرخّص في `android/app/src/main/res/raw/` وسمّ قناة الإشعار `adhan` به.
- [ ] **Step 3:** في `AndroidManifest.xml` أضف صلاحيات `POST_NOTIFICATIONS` و`SCHEDULE_EXACT_ALARM`، واطلب إذن الإشعارات عند أول تشغيل.
- [ ] **Step 4:** `npm run build && npx cap sync android && cd android && ./gradlew assembleDebug` (يتطلب JDK 17 وAndroid SDK؛ إن لم يكونا مثبتين فأخبر المستخدم بالخطوات). يُنتج `android/app/build/outputs/apk/debug/app-debug.apk`.
- [ ] **Step 5:** تحقق يدوي على هاتف أندرويد: ثبّت الـ APK، امنح الإذن، واجعل وقت صلاة قادمة بعد دقيقتين، وأغلق التطبيق، وتأكد أن الإشعار والصوت يصلان في وقتهما.
- [ ] **Step 6:** Commit: `add capacitor android and adhan notifications`

---

## مراجعة ذاتية

- تغطية المواصفات: المواقيت (T3)، التاريخان (T4)، الطقس (T5)، الأذان (T6, T8)، البث (T7)، APK (T8)، العمل بلا اتصال (T2, T3, T5).
- Review Focus: الموقع المرفوض (T5, T7)، بلا اتصال بلا كاش (T3, T7)، بعد العشاء (T3)، أوقات مفقودة (T3, T6)، إعادة الجدولة عند تغيّر الموقع (يستدعي T7 `scheduleAdhan` عند اختلاف الموقع المحفوظ).
- أسماء الدوال متسقة عبر المهام.
