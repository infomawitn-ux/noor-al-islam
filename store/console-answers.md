# إجابات استمارات Play Console

أسماء الحقول قد تختلف قليلاً في الموقع. راجع كل إجابة قبل إرسالها، فأنت المسؤول عنها.

## إعداد التطبيق
| السؤال | الإجابة |
|---|---|
| Default language | Arabic |
| App or game | App |
| Free or paid | Free |
| Category | Lifestyle |
| Privacy policy | https://infomawitn-ux.github.io/noor-al-islam/privacy.html |
| Contact email | بريد تختاره أنت، وسيظهر للعموم |
| Ads | No |
| App access | All functionality is available without restrictions |
| Content rating | Reference / utility app; no violence, sex, gambling or user interaction |
| Target audience | 13 and over |
| News app / Government app / Financial features | No |
| Health features | لا شيء؛ التطبيق يعرض أماكن الصيدليات فقط |

## أمان البيانات (Data safety)
| السؤال | الإجابة |
|---|---|
| Does your app collect or share user data? | Yes |
| Encrypted in transit? | Yes |
| Account creation | No accounts |
| Data type | Location: Approximate and Precise |
| Collected / Shared | Both (يُرسَل إلى خدمات خارجية لحساب الأوقات والطقس والأماكن) |
| Processed ephemerally? | Yes |
| Required or optional? | Optional (يمكن كتابة اسم المدينة) |
| Purpose | App functionality |
| كل الأنواع الأخرى | No (صور الكاميرا تُعالَج على الهاتف ولا تُرسَل) |

## Full-screen intent
**Core functionality:** Alarm

**Explanation:**
Mishkat plays the adhan (call to prayer) at the five daily prayer times chosen by the user. These are user-set alarms: the full-screen view lets the user see which prayer it is and stop the sound while the phone is locked.

## Foreground service (mediaPlayback)
**Explanation:**
When a prayer time the user chose arrives, the app plays the adhan audio. The foreground service shows a notification with a stop button and ends when the recording ends (about 2.5 minutes).
قد تطلب Google فيديو قصيراً يُظهر ذلك.

## التوقيع
عند أول رفع، في صفحة App signing اختر استعمال **مفتاحك الحالي** (Export and upload a key from Java keystore)، واتبع أوامر أداة PEPK التي تعطيها الصفحة. اكتب كلمة المرور في نافذة الأوامر بنفسك، ولا ترسلها لأحد.

## الاختبار المغلق
أنشئ Closed testing، وارفع `mishkat.aab`، وأضف عناوين Gmail لاثني عشر مختبِراً على الأقل، وأرسل لهم رابط الانضمام. يجب أن يبقوا منضمين 14 يوماً متواصلة، ثم اطلب Production access.
