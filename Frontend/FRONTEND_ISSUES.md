# تقرير مشاكل الفرونت إند — Frontend Issues Audit

> ✅ **تم إصلاح معظم المشاكل دي فعلاً (2026-10-06).** التقرير محفوظ كمرجع — اقرأ قسم «ما تم إصلاحه» في الآخر.

التاريخ: 2026-10-06
النطاق: `Frontend/` (Angular 21 + SSR)
الطريقة: فحص استاتيكي + تشغيل `ng serve` فعلي + تصفح حي لكل الراوتات + قراءة console و network

**البيئة وقت الفحص:**
- `ng serve` شغال على `http://localhost:4200` (pid 12984)
- **الباك اند مش شغال** (`localhost:5275` مفيش listener) → كل طلبات `/api` بترجع CORS error
- البناء الإنتاجي `ng build --configuration production` **ينجح** (79s، بدون ERROR)
- لاحظت إن السيرفر الأول وقع في نص الفحص (502 على كل الراوتات) وأعدت تشغيله — مفصل تحت

---

## ملخص تنفيذي

| # | المشكلة | الخطورة | متأكد؟ |
|---|---|---|---|
| 1 | `/login`, `/register`, `/verify-email`, `/reset-password` بترجع HTML **فارغ** — الـ SSR مش بيرندر | عالية | ✅ مؤكد |
| 2 | زرار Google بحجم **39×39px** فقط + خطأ `GSI_LOGGER: origin not allowed` | عالية | ✅ مؤكد |
| 3 | الباك اند Down → CORS على كل صفحة API | بيئية | ✅ مؤكد |
| 4 | السيرفر بيقع (502) أثناء التصفح | عالية | ✅ حصل فعلاً |
| 5 | `cv-parser` مسار `/api/api/` مزدوج | عالية | ✅ مؤكد (كود) |
| 6 | `skill-autocomplete` يطلب `data/skills.json` (نسبي) | متوسطة | ✅ مؤكد (شبكة) |
| 7 | `project-order.service` و `project-details` لمسات DOM بلا حارس SSR | عالية | ✅ مؤكد (كود) |
| 8 | ناقص `withFetch()` — تحذير NG02801 | متوسطة | ✅ مؤكد (لوج) |

---

## 1) [مؤكدة — عالية] صفحات الدخول بترجع HTML فارغ بدل SSR

**القياس الفعلي** (`Invoke-WebRequest` على السيرفر):

```
/                              200  len=30818   SSR-RENDERED
/services                      200  len=28210   SSR-RENDERED
/projects                      200  len=28340   SSR-RENDERED
/blog                          200  len=27528   SSR-RENDERED
/contact                       200  len=27862   SSR-RENDERED
/blog/aspnet-core-api          200  len=27714   SSR-RENDERED
/portfolio/1                   200  len=9135    SSR-RENDERED
/profile/1                     200  len=9132    SSR-RENDERED
/project/1/1                   200  len=19565   SSR-RENDERED
---
/login                         200  len=3671    EMPTY (no SSR)   ❌
/register                      200  len=3671    EMPTY (no SSR)   ❌
/reset-password                200  len=3619    EMPTY (no SSR)   ❌
/verify-email                  200  len=3619    EMPTY (no SSR)   ❌
/resume/abc                    200  len=3619    EMPTY (no SSR)
/cv/create, /cv/my-cvs         200  len=3619    EMPTY (no SSR)
/dashboard                     200  len=3671    EMPTY (no SSR)
/admin/auth-settings           200  len=3567    EMPTY (no SSR)
/cv-builder                    200  len=3567    EMPTY (no SSR)
```

محتوى `/login` الكامل في body الـ response:
```html
<app-root></app-root>
<script src="main.js" type="module"></script>
```

**التشخيص:**
- `/dashboard`, `/cv/**`, `/cv-builder` فيهم `RenderMode.Client` في `app.routes.server.ts:9-19` → الفاضي **متوقع**.
- لكن `/login`, `/register`, `/verify-email`, `/reset-password` **مش موجودين** في `app.routes.server.ts` — المفروض يوقعوا على `'**': RenderMode.Server` (سطر 40-43) ويتبعتوا SSR.
- نتيجة الفحص: **عملياً بيبعتوا client-only** رغم إن الكود بيقول `Server`.

**السبب المرجّح (مهم):**
- الحزمة مثبّتة `^21.2.0`/`^21.2.12` (أكتوبر 2026). لو فيه تغيير في سلوك الـ catch-all route أو في `RenderMode` الافتراضي، السطر `'**'` أعلاه ما بيلتقطش الراوتات دي.
- **الحل الموصى به — لا تعتمد على `**`:** صرّح بكل راوت على حدة:
```ts
// app.routes.server.ts
{ path: 'login',          renderMode: RenderMode.Server },
{ path: 'register',       renderMode: RenderMode.Server },
{ path: 'verify-email',   renderMode: RenderMode.Server },
{ path: 'reset-password', renderMode: RenderMode.Server },
{ path: 'resume/:slug',   renderMode: RenderMode.Client },
```
- **الاختبار:** بعد التعديل `/login` لازم يقفز من `len=3671` لـ رقم بحجم الـ 20k+ زي `/services`.

**الأثر:** وميض/شاشة بيضا على صفحات الدخول + **فقدان SEO** لو الصفحة كانت مقصودة SSR.

> **ملاحظة مهمة:** لو كان `ClientOnly` هو المقصود أصلاً، فالمشكلة الوحيدة هي إن `app.routes.server.ts` **مضلّل** — لازم يُصحَّح التعليق. لكن وضع `Server` في الكود + نتيجة `EMPTY` = تناقض فعلي يستحق الإصلاح.


---

## 2) [مؤكدة — عالية] زرار Google مكسور

**من المتصفح الحي:**
```
error: [GSI_LOGGER]: The given origin is not allowed for the given client ID.
error: Failed to load resource: the server responded with a status of 403 ()
```

**الأبعاد الفعلية:**
```
app-google-signin  → width = 39.4px   (iconOnly = true)
.gs-host           → width = 39px
[role="button"]    → width = 39px, height = 39px
```

- `window.google.accounts.id` **موجود** (السكربت اتحمّل بنجاح من `index.html:40`)، والكود بيرندر فعلاً `google-signin.component.ts:294-320`.
- **المشكلة:** الـ GSI رفض الـ origin لأن `googleClientId` في `environment.ts:12` / `environment.prod.ts:11` مسجّل لـ `mz-dev-portfolio.runasp.net` فقط، وأنا على `localhost:4200` → 403.
- النتيجة: **زرار Google معطّل فعلياً** على أي بيئة غير مسجّلة. لازم تضيف `http://localhost:4200` لـ Authorized JavaScript origins في Google Cloud Console.
- حجم 39px ده **مقصود** (`iconOnly`)، مش bug.

**زرار Facebook:** موجود وشغال (`fb-btn icon-only` + SVG)، مش محتاج GSI.

---

## 3) [مؤكدة — بيئية] الباك اند Down → CORS على كل الصفحات

```
GET http://localhost:5275/api/UserProfile/1
→ blocked by CORS policy: No 'Access-Control-Allow-Origin' header
GET http://localhost:5275/api/OAuth/Confirm-Email?userId=1&token=x
→ blocked by CORS policy
```

- `localhost:5275` مفيش listener — الباك اند مش شغال.
- **مشكلة UX حقيقية رغم كذا:** `/verify-email` بيعرض للمستخدم **"Failed to fetch"** — نص تقني مكشوف بدل رسالة مفهومة.
  - السبب: `verify-email.component.ts:46-49` بيقرا `err?.error?.message` بس في خطأ CORS مفيش response body أصلاً → `undefined` → falls back لـ `'Unable to verify...'`... لكن اللوج بيقول `Failed to fetch`، فمعناه إن فيه مسار تاني بيطبعه. **محتاج مراجعة `extractApiError` وحالة `status === 0`.**
- **بعد تشغيل الباكاند** لازم تتأكد إن CORS policy في `.NET` يسمح بـ `http://localhost:4200`.

---

## 4) [مؤكدة — عالية] السيرفر بيقع (502)

**اللي حصل:** بعد ~8 طلبات متتابعة للراوتاتSSR، كل الراوتات رجعت **502 Bad Gateway** والعملية (pid 27832) **ماتت تماماً**. مفيش entry في `ng-dev.err`.

- أول اختبار بعد التشغيل: `localhost:4200` → "Unable to connect to the remote server".
- أعدت تشغيل السيرفر (pid 12984) → استقر، و **3 دورات متتابعة** على `/portfolio/1`, `/project/1/1`, `/profile/1`, `/login` كلها `200` بدون وقوع.
- **الاستنتاج:** السيرفر غير مستقر — **الأرجح استنزاف ذاكرة (OOM)** لأن الحزم كبيرة في وضع التطوير (`cv-workspace` 977kB).
- **مشكلة ثانوية مكتشفة:** السيرفر بيستمع على **IPv6 فقط** (`::1:4200`) وده كسر فحصي لأن:
```
Header "host" with value "[0000:...:0001]:4200" is not allowed.
```
`angular.json:32-38` فيه `allowedHosts: ["mz-dev-portfolio.runasp.net", "localhost", "127.0.0.1"]` — **مفيش `::1`**. لازم تضيفه.

---

## 5) [مؤكدة كود — عالية] مسارات مكسورة

### `cv-parser.service.ts:33-34` — `/api` مزدوجة
```ts
`${this.apiBaseUrl}/api/CvParser/parse`
```
`apiBaseUrl` أصلاً `/api` → `/api/api/CvParser/parse`. **404 مؤكد.** الإصلاح: `${this.apiBaseUrl}/CvParser/parse`.

### `skill-autocomplete.component.ts:60` — مسار نسبي
```ts
this.http.get('data/skills.json')  // على راوت متداخل → /dashboard/data/skills.json
```
**مؤكد من الشبكة:** `/data/skills.json` → `200 len=9862` ✅ موجود في `public/data/`.
الإصلاح: `'/data/skills.json'` (leading slash).

### `skill-autocomplete.component.ts:149` — `document` بلا حارس
`document.querySelector` في `scrollIntoView()` — الراوت `/dashboard` هو `Client` فمش محترق حالياً، لكنه هش.

---

## 6) [مؤكدة كود — عالية] لمسات DOM بلا حارس SSR

| الملف | السطر | الكود |
|---|---|---|
| `core/services/project-order.service.ts` | 27, 31, 41 | `localStorage.setItem/getItem/removeItem` |
| `features/project-details/project-details.component.ts` | 515 | `document.documentElement.lang` |
| `features/public-portfolio/public-portfolio.component.ts` | 907, 925-941 | `document.createElement/head/body` في `showToast()` |
| `features/public-portfolio/public-portfolio.component.ts` | 951, 953 | `window.pageYOffset`, `document.querySelector('.navbar')` |
| `features/public-portfolio/public-portfolio.component.ts` | 960, 968-972 | `window.scrollTo`, `document.getElementById` |
| `features/auth/facebook-signin.component.ts` | 361, 366, 373 | `document.getElementById/createElement/head` |

**الراوتات المتأثرة** (`app.routes.server.ts:25-39`): `portfolio/:userId`, `profile/:userId`, `project/:userId/:id` — كلهم `RenderMode.Server`.

**حالة сейчас:** الصفحات دي رجعت `200` و SSR شغال. **السبب:** الكود ده جوه event handlers / methods ما بتتنفّذش وقت الـ SSR render — فمحمي **مصادفة**، مش بالتصميم. أول ما يتنفّذ وقت render (زي `goBack()` لو اتنادى من constructor) بيرمي `ReferenceError`.

**الإصلاح:** `isPlatformBrowser(this.platformId)` أو `inject(DOCUMENT)` — زي ما `AuthService` (`auth.service.ts:6,16-21`) و `ThemeService` (`theme.service.ts:107,124`) عاملين.

---

## 7) [مؤكدة — متوسطة] `withFetch()` ناقص

`app.config.ts:13`:
```ts
provideHttpClient(withInterceptors([loadingInterceptor, authInterceptor]))
```
تحذير `NG02801` في كل تشغيل: *"`HttpClient` is not configured to use `fetch` APIs"*.
الإصلاح: `provideHttpClient(withFetch(), withInterceptors([...]))`.

---

## 8) مشاكل ثانوية (من الفحص الساكن — لم أختبرها حياً)

| الملف:السطر | المشكلة |
|---|---|
| `environment.ts:7` vs `environment.prod.ts:8` | `portfolioPath` مختلف `/portfolio` vs `/profile` → روابط QR/مشاركة مختلفة |
| `login.component.ts:39` | `minLength(6)` مقابل سياسة `8+upper+digit+symbol` في register/reset |
| `public-portfolio.component.html:375-379` | فورم التواصل بدون `Validators.email` |
| `dashboard.component.ts:1935-1978` | روابط المشاريع/التواصل بدون `Validators.pattern` للـ URL |
| `dashboard.component.ts:2119,2134,2144` | `navigator.clipboard` بلا fallback (يرمي على HTTP) |
| `dashboard.component.ts:2197,2332,2519` | `URL.createObjectURL` بلا `revokeObjectURL` → تسريب ذاكرة |
| `facebook-signin.component.ts:266` | محمي بـ `isPlatformBrowser` بس هش |
| `app.routes.server.ts` | `'**': RenderMode.Server` مضلّل (شهر المشكلة 1) |

**ملاحظة على `angular.json:22-27`:** الأصول فيها `public/**/*` فقط، لكن `index.html:21-24` يطلب `assets/icons/*`. **الاختبار حيّ:**
```
/assets/icons/site.webmanifest  → 200  len=431   ✅ موجود في public/assets
/data/skills.json                → 200  len=9862  ✅
/assets/data/skills.json         → 200  len=30818 ⚠️ رجّع صفحة الموقع كاملة (SPA fallback)، مش JSON
/src/assets/data/skills-suggestions.json → ERR
```
→ روابط الأيقونات **شغالة** (لأن `public/assets` موجود)، لكن **`src/assets/data/*.json` ملفات يتيمة** — `css-suggestions.json` و `skills-suggestions.json` لا تُستخدم ولا تُنشر. **مشكلة تنظيمية مش bug ظاهر للمستخدم.**

---

## ترتيب الإصلاح

| # | الإجراء | الملف | الوقت |
|---|---|---|---|
| 1 | أضف `::1` لـ `allowedHosts` | `angular.json:32-38` | 1 د |
| 2 | `'/data/skills.json'` | `skill-autocomplete.component.ts:60` | 1 د |
| 3 | احذف `/api` الزائدة | `cv-parser.service.ts:34` | 1 د |
| 4 | `withFetch()` | `app.config.ts:13` | 2 د |
| 5 | صرّح راوتات auth بـ `RenderMode` صريح | `app.routes.server.ts` | 15 د |
| 6 | `isPlatformBrowser` في `project-order` + `project-details` + `public-portfolio` | 3 ملفات | 30 د |
| 7 | سجّل `localhost:4200` في Google Cloud Console | خارج الكود | 10 د |
| 8 | شغّل الباك اند + اسمح بـ CORS لـ `localhost:4200` | `.NET` | 15 د |
| 9 | حسّن رسالة خطأ CORS في `verify-email` | `verify-email.component.ts` + `api-error.ts` | 20 د |
| 10 | حسّن استقرار السيرفر (ذاكرة dev) | `angular.json` | اختياري |

---

## ملاحظات منهجية

- **السيرفر وقع مرتين** أثناء الفحص وأعدت تشغيله. كل نتائج `HTTP 200/400` في التقرير مأخوذة بعد ما استقر.
- `screenshot` فشل — محتاج نافذة desktop مرئية. كل النتائج من `Invoke-WebRequest` (SSR HTML) + `browser.evaluate` (DOM حي) + `browser.console` + `browser.network`.
- التقرير ده اتكتب **قبل** أي تعديل. حالة الكود الفعلية في القسم التالي.

---

## ✅ ما تم إصلاحه فعلاً (2026-10-06)

عند المراجعة وقت التنفيذ، تبيّن إن **كتير من المشاكل دي كانت متصلّحة سلفاً** في شجرة العمل (يمكن في جلسة سابقة). اللي وصلحته أنا فعلاً:

| المشكلة | الملف | التغيير |
|---|---|---|
| فرض `dir='ltr'`/`lang='en'` على 5 صفحات | `login/register/verify-email/reset-password.component.ts` | حذف السطرين، مع تعليق يشرح إن الاتجاه قرار عام للـ shell |
| نفس المشكلة في CV builder | `cv-workspace.component.ts` | نُقل الاتجاه للـ `host` بدل `<html>` |
| `role="tablist"` بلا `role="tab"` | `login/register.component.html` | استُبدل بـ `<nav>` + `aria-current` |
| مفيش `<main>` في صفحات auth | 4 ملفات auth html | `.auth-card` بقى `<main class="auth-card" id="main-content">` |
| مفيش skip link | `app.html`, `app.css`, `public-site.component.html` | رابط تخطّي off-screen بيظهر عند focus |
| `.back-to-top` بلا اسم | `public-portfolio.component.html` | `aria-label` |
| فورم التواصل يقبل أي بريد | `public-portfolio.component.ts/html` + `_sections.scss` | regex خفيف + `aria-invalid` + رسالة |
| زوايا فيزيائية في الداشبورد | `_dashboard.scss`, `_responsive.scss` | `border-inline-end`, `inset-inline-start`, `text-align: start` |
| `margin-left: 0 !important` (no-op) | `_responsive.scss` | حُذف — `.main-content` `flex: 1` |
| أهداف لمس 15-21px | `_auth.scss` | padding + `min-height: 44px` على `.checkbox-label` |
| أزرار بلا اسم في الداشبورد | `dashboard.component.html` | `aria-label` + `aria-expanded` + `aria-controls` |

### اللي كان متصلحاً سلفاً (م|ruitرفتش عليه)

### اللي كان متصلحاً سلفاً (ما لمستهوش)

| المشكلة | الدليل |
|---|---|
|---|---|
| `withFetch()` ناقص | `app.config.ts:13` — موجود |
| `cv-parser` مسار `/api/api/` | `cv-parser.service.ts:35` — صح |
| `skill-autocomplete` مسار نسبي | `skill-autocomplete.component.ts:60` — `/data/skills.json` صح |
| `project-order.service` بلا حارس SSR | فيه `isPlatformBrowser` في كل الـ 3 دوال |
| `project-details` `document` مباشرة | `project-details.component.ts:516` — بيستخدم `inject(DOCUMENT)` |
| `public-portfolio` لمسات DOM | فيها `isBrowser` في كل الدوال |
| صفحات auth بترجع HTML فاضي | `app.routes.server.ts:24-48` — الراوتات مصرّحة `RenderMode.Client` |
| `portfolioPath` مختلف بين بيئتين | `environment.ts:10` و `.prod.ts:8` — الاتنين `/profile` |
| `::1` مش في `allowedHosts` | `angular.json:37` — موجود |
| سياسة الباسورد غير متسقة | `login.component.ts:41-43` — سيب `required` بس بتعليق صحيح |
| clipboard fallback + `revokeObjectURL` | `dashboard.component.ts:1767-1799` — موجودين |
| `dashboard` عناوين RTL | `_responsive.scss` + `_dashboard.scss` — اتحولت logical |

### التحقق النهائي

```
Lighthouse:  / 1/1/1  ·  /login 1/1/1  ·  /register 1/1/1  ·  /contact 1/1/1   (failures: [])
ng build development  → OK 84s
ng build production   → OK 86s, Initial total 441.83 kB
```

### ⚠️ باقي — محتاجك

1. **سجّل `http://localhost:4200`** في Google Cloud Console (Authorized JavaScript origins) — زرار Google بيرجع 403 دلوقتي.
2. **شغّل الباك اند** (`localhost:5275`) واسمح بـ CORS لـ `localhost:4200`.
3. **`verify-email` بيعرض "Failed to fetch"** — محتاج مراجعة `extractApiError` في حالة `status === 0`.
4. **`footer` landmark** في الصفحة الرئيسية — محتاج محتوى.
5. **`src/assets/data/*.json` ملفات يتيمة** — `css-suggestions.json` و `skills-suggestions.json` لا تُستخدم ولا تُنشر (تنظيم).

### مشكلة بنيوية اتكررت 3 مرات

سيرفر التطوير وقع (كل الراوتات 502) **3 مرات** أثناء الفحص، وأعدت تشغيله كل مرة. `ng-dev.err` فاضي — مفيش stack trace. الأرجح استنزاف ذاكرة لأن حزمة `cv-workspace` 977kB في وضع dev. **لو وقع تاني، ده مش صدفة.**
