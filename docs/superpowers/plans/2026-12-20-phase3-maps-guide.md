# المرحلة 3: الخرائط والطقس العالمي ودليل الأماكن والطوارئ — خطة التنفيذ

**Spec:** `docs/superpowers/specs/2026-12-20-islamic-daily-app-design.md` (المرحلة 3)

**Architecture:** تبويبان جديدان: "الخريطة" (Leaflet + طبقات NASA GIBS للأقمار الصناعية، OpenStreetMap، رادار RainViewer، علامات البحر OpenSeaMap، ونقر على أي نقطة يعرض الحرارة والرياح والموج من Open-Meteo) و"الدليل" (قائمة منسدلة بفئات الأماكن عبر Overpass حول الموقع الحالي، وأرقام الطوارئ للدولة المكتشفة بـ Nominatim). أرقام الطوارئ بيانات ثابتة داخل التطبيق (من حزمة emergency-numbers، MIT، مصدرها ويكيبيديا CC BY-SA).

## Global Constraints
- مجاني بلا مفاتيح؛ لا خرائط جوجل (تحتاج بطاقة). الاتجاهات تفتح رابط خرائط جوجل فقط.
- كل الطلبات مخزَّنة مؤقتاً؛ عند انقطاع الإنترنت تظهر آخر نتيجة أو رسالة واضحة.
- مواعيد القطارات/الحافلات غير متاحة عالمياً: نعرض المحطات مع رابط الموقع إن وُجد.

## Review Focus
- لا نتائج في المنطقة: رسالة واضحة وليس شاشة فارغة.
- دولة بلا رقم في البيانات: عرض 112 كبديل مع تنبيه للتحقق.
- Overpass بطيء/مرفوض: إعادة المحاولة على خادم ثانٍ.

### Task 1: `src/lib/geo.js` (`haversineM`, `formatDistance`, `directionsUrl`)
### Task 2: `src/lib/places.js` (`CATEGORIES`, `buildQuery`, `parsePlaces`, `fetchPlaces`)
### Task 3: `src/lib/emergency.js` (`emergencyFor`, `countryFromLocation`)
### Task 4: `src/lib/weathermap.js` (`radarTileUrl`, `fetchRadar`, `fetchPointWeather`)
### Task 5: `src/ui/guide.js` (الدليل)، `src/ui/map.js` (الخريطة)، التبويبات
### Task 6: APK + نشر
