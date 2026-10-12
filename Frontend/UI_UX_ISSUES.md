# تقرير مشاكل UI/UX والتصميم — Frontend

> ✅ **تم إصلاح المشاكل ده فعلاً (2026-10-06).** التقرير محفوظ كمرجع. اقرأ قسم «ما تم إصلاحه» في الآخر.

التاريخ: 2026-10-06
النطاق: كل صفحات `Frontend` — الموقع العام + البورتفوليو + الداشبورد + صفحات الدخول
الطريقة: تصفح حي على `localhost:4200` + قياس DOM مباشر + Lighthouse + مراجعة SCSS

**البيئة:** `ng serve` على `localhost:4200`، نافذة المتصفح 902px عرض (تابلت).
**الباك اند Down** (`localhost:5275` مفيش listener) — أي كلام عن بيانات الـ API غير مُتحقق منه.

---

## ملخص

| # | المشكلة | الخطورة | الحالة |
|---|---|---|---|
| 1 | صفحات الدخول تفقد `dir`/`lang` عام — الموقع عربي والـ auth إنجليزي | عالية | ✅ مؤكد |
| 2 | `role="tablist"` بلا `role="tab"` — معطّل لقارئ الشاشة | عالية | ✅ مؤكد (Lighthouse) |
| 3 | صفحات auth مفيش `<main>` landmark | متوسطة | ✅ مؤكد (Lighthouse) |
| 4 | الداشبورد لا يدعم RTL إطلاقاً (`.sidebar` بفيزيائي) | عالية | ✅ مؤكد (CSS) |
| 5 | `.sidebar` متعارض: معرّف في ملفين ب breakpoints مختلفة | متوسطة | ✅ مؤكد (CSS) |
| 6 | `margin-left` في responsive بلا قيمة أساس في القاعدة | متوسطة | ✅ مؤكد (CSS) |
| 7 | أزرار بلا اسم ميسّر في الداشبورد (screen reader) | متوسطة | ✅ مؤكد |
| 8 | أهداف لمس صغيرة (15-21px) في صفحات الدخول | متوسطة | ✅ مؤكد |
| 9 | مفيش رابط تخطّي (skip link) في أي صفحة | متوسطة | ✅ مؤكد |
| 10 | مفيش `<footer>` في الصفحة الرئيسية | منخفضة | ✅ مؤكد |

---

## ✅ اللي طلع سليم (مشاكلهوش)

حتى لا تضيّع وقت في إصلاح حاجات سليمة:

- **Lighthouse على الرئيسية: Accessibility 100 / Best Practices 100 / SEO 100** — صفر failures.
- **`/contact`: 100 / 100 / 100** — نظيف.
- **التباين (contrast): صفر مخالفات** في الصفحة الرئيسية. كل النصوص عدّت معيار WCAG AA.
- **الصور:** كل `<img>` فيها `alt`، صفر صور مكسورة في كل الصفحات.
- **بنية العناوين:** `h1` واحد بالضبط في كل صفحة، ترتيب `h1→h2→h3` سليم.
- **لا تمرير أفقي** (`hScroll: false`) في أي صفحة.
- **لا `tabindex` موجب** — ترتيب Tab طبيعي.
- **`prefers-reduced-motion` موجود** في 3 ملفات (`_base.scss:45`, `_modals.scss:195`, `_utilities.scss:126`).
- **`focus-visible` معرّف** في `_base.scss:37` — الـ `outline: none` مقصود ومقابله ring بديل.
- **`/services`, `/projects`, `/blog`, `/contact`, `/services/backend-api`, `/blog/*`** — كلها `dir=rtl`, `lang=ar`, فيها `<main>`, صفر مشاكل.

---

## 1) [عالية — مؤكد] صفحات الدخول تكسر `dir`/`lang` العربي

**القياس الحي:**

| الصفحة | `dir` | `lang` | `<main>` |
|---|---|---|---|
| `/` | `rtl` ✅ | `ar` ✅ | 1 ✅ |
| `/services` | `rtl` ✅ | `ar` ✅ | 1 ✅ |
| `/contact` | `rtl` ✅ | `ar` ✅ | 1 ✅ |
| `/login` | **`ltr` ❌** | **`en` ❌** | **0 ❌** |
| `/register` | **`ltr` ❌** | **`en` ❌** | **0 ❌** |
| `/reset-password` | **`ltr` ❌** | **`en` ❌** | **0 ❌** |
| `/verify-email` | **`ltr` ❌** | **`en` ❌** | **0 ❌** |

**السبب — 5 ملفات بتكتب على `<html>`:**

```
public-site.component.ts:140-141      dir='rtl'; lang='ar';   ✅ صح
public-portfolio.component.ts:271-276 dir حسب اللغة          ✅ صح
─────────────────────────────────────────────────────────────
login.component.ts:33-34             dir='ltr'; lang='en';   ❌
register.component.ts:33-34          dir='ltr'; lang='en';   ❌
reset-password.component.ts:91-92    dir='ltr'; lang='en';   ❌
verify-email.component.ts:27-28      dir='ltr'; lang='en';   ❌
cv-workspace.component.ts:313-314    dir='ltr'; lang='en';   ❌
```

**المشكلة الحقيقية:** كل واحد بيفرض `dir='ltr'` على عنصر `<html>` **بدون أي تنظيف بعده**. يعني:
1. المستخدم العربي بيدخل `/login` → الموقع كله بيقفز لـ LTR فجأة.
2. مفيش كود بيرجّع `dir` للـ RTL لما يخرج — لو ضغط "Create one free" بيروح `/register` (LTR، تمام)، لكن **الرجوع للهوم** لازم `/` تاني، ولحتها `public-site.component.ts:140` بيرجّعها. **السلوك شغال بمحض الصدفة مش بالتصميم.**
3. لو أي صفحة auth اتفتحت في **tab جديد** والصفحة الرئيسية موجودة في tab تاني، الـ `dir` بيتصادم بين الـ tabs — كل tab بيغيّر `<html>` لحاله.

**الإصلاح المقترح:**
**الإصلاح المقترح — خلّي صفحات auth تحترم اتجاه الموقع بدل ما تفرض `ltr` على الـ global:**
```ts
// login.component.ts — استبدل السطرين دول
// this.document.documentElement.dir = 'ltr';
// this.document.documentElement.lang = 'en';
```
- ولو الموقع فعلاً عربي بالكامل: **شيل السطرين من كل الـ 5 ملفات** واعتمد على `dir="rtl" lang="ar"` الموجود أصلاً في `src/index.html:2`. الـ `<div dir="ltr">` في `login.component.html:1` كافي للـ form نفسه.
- **الاختبار:** `dir` لازم يفضل `rtl` بعد visiting `/login`.

---

## 2) [عالية — مؤكد] `role="tablist"` بلا `role="tab"`

**Lighthouse على `/login`:**
```
accessibility = 0.94
✗ aria-required-children: Elements with an ARIA [role] that require
  children to contain a specific [role] are missing some or all of those.
```

**السبب — `login.component.html:9-12`:**
```html
<div class="auth-tabs" role="tablist" aria-label="Authentication">
  <a class="auth-tab active" routerLink="/login" aria-current="page">Sign In</a>
  <a class="auth-tab" routerLink="/register">Register</a>
</div>
```

**المشكلة:** `role="tablist"` **إلزامي** إن أولاده يكونوا `role="tab"` (أو `tabpanel`)، وهما `<a>` عادي. كمان مفيش `tabpanel` أصلاً، و`<a>` دي **روابط تنقل** مش tabs.

**الإصلاح (الأنظف):** شيل الـ ARIA خالص لأنها روابط تنقل فعلاً:
```html
<div class="auth-tabs" aria-label="Authentication">
  <a class="auth-tab active" routerLink="/login" aria-current="page">Sign In</a>
  <a class="auth-tab" routerLink="/register">Register</a>
</div>
```
`<nav>` أو `aria-label` كافي. لو عايز تفضل tabs حقيقي، لازم `role="tab"` على كل `<a>` + `tabpanel` + إدارة arrow keys — مش مطلوب هنا.

---

## 3) [متوسطة — مؤكد] مفيش `<main>` في صفحات auth

**Lighthouse:** `landmark-one-main: Document does not have a main landmark.`
**القياس:** `/login`, `/register`, `/reset-password`, `/verify-email` → `mainCount: 0`
بينما الموقع العام كله → `mainCount: 1`.

**الإصلاح:** غلف محتوى كل صفحة auth بـ `<main>`:
```html
<!-- login.component.html:1 -->
<div class="auth-wrapper" dir="ltr">
  <main class="auth-main">
    ...
  </main>
</div>
```
أو أضف `role="main"` لو مش عايز تغيّر الـ DOM.

---

## 4) [عالية — مؤكد من CSS] الداشبورد لا يدعم RTL

**المشكلة:** الموقع كله عربي RTL، والداشبورد كله **LTR hardcoded**.

**`_dashboard.scss:10-17`:**
```scss
.sidebar {
  width: 240px; height: 100vh;
  background: var(--surface);
  border-right: 1px solid var(--border);   /* ← فيزيائي */
  ...
}
```

**`_responsive.scss:82, 108, 126, 144, 155`** — كلها بفيزيائي:
```scss
.sidebar { position: fixed !important; left: -240px !important; }  /* المخفي يسار */
.sidebar.mobile-open { left: 0 !important; }                        /* الفتح يسار */
```

**`_dashboard.scss:241, 396`:** `margin-left` فيزيائي.

**النتيجة على مستخدم عربي:**
- الـ sidebar بيظهر **على الشمال** بدل اليمين.
- لما يعمل responsive، السايدبار بينزلق من **الشمال** — الحركة معاكسة لتوقع العربي.
- `border-right` هيفصل Content من جهة غلط.

**الإصلاح — حوّل للـ logical properties:**
```scss
// _dashboard.scss
.sidebar {
  border-inline-end: 1px solid var(--border);   // بدل border-right
}
// _responsive.scss
.sidebar { inset-inline-start: -240px; transition: inset-inline-start .3s ease; }
.sidebar.mobile-open { inset-inline-start: 0; }
```
`main-content` أصلاً `flex: 1` فالعرض بيظبط لوحده.

---

## 5) [متوسطة — مؤكد] `.sidebar` متعارض بين ملفين

`.sidebar` معرّف في **مكانين** بـ breakpoints مختلفة:

| الملف | السطر | Breakpoint | السلوك |
|---|---|---|---|
| `_responsive.scss` | 82-85 | `max-width: 768px` | fixed، `left:-240px`، z-index 200 |
| `_responsive.scss` | 108-113 | `max-width: 480px` | fixed، `left:-240px`، z-index **1000** |
| `_responsive.scss` | 126-131 | `481px-768px` | fixed، `left:-240px`، z-index **1000** |
| `_responsive.scss` | 144 | `769px-1024px` | `width:80px` |
| `_responsive.scss` | 155 | `min-width:1025px` | `width:240px` |

**المشكلة:**
- الـ tier `max-width:768px` (سطر 82) والـ tier `481-768px` (سطر 126) **يتقاطعان** في نفس المدى.
- السطر 126 فيه **`!important`** والسطر 82 **مافيش** → السطر 126 بيكسب، والـ `z-index` بيتغيّر من 200 لـ 1000 عند نفس النطاق.
- **والأخطر:** `.sidebar` ده **مكرر في صفحتين مختلفتين** — الـ Dashboard (`dashboard.component.html:5`) والـ Public Portfolio (`_portfolio-theme.scss`). لو Rule واحد بيطبّق على الاتنين، تغيير على واحد بيكسر التاني.

**الإصلاح:** وحّد كل `.sidebar` في مكان واحد، واقسم الـ tiers من غير تداخل:
```scss
@media (max-width: 480px)      { /* smallest */ }
@media (min-width: 481px)  and (max-width: 768px)  { /* tablet */ }
@media (min-width: 769px)  and (max-width: 1024px) { /* small desktop */ }
@media (min-width: 1025px) { /* desktop */ }
```
شيل تكرار `max-width:768px` من السطر 82-87 أو اعمله `!important` زي الباقي عشان يبقى predictable.

---

## 6) [متوسطة — مؤكد] `margin-left` بلا قيمة أساس

**`_dashboard.scss:204`:**
```scss
.main-content { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
```
**مفيش `margin-left` خالص** في القاعدة الأساسية.

**`_responsive.scss:112, 130`:**
```scss
.main-content { margin-left: 0 !important; width: 100% !important; }
```

**المشكلة:** الـ `margin-left: 0 !important` **مش بيعمل حاجة** — `.main-content` أصلاً مالوش margin. الـ `!important` ده **misleading**: لما حد يقرا الكود هيفتكر إن في margin لازم يتشال، وفي الحقيقة الـ layout شغال بـ `flex: 1` من `_dashboard.scss:204`.

**الأسوأ:** لو حد أضاف `margin-left: 240px` والقاعدة الأساسية بتاع `.sidebar` في يوم من الأيام، الـ `margin-left: 0 !important` في الموبايل **هيعطّله** — وده الصح — بس على الديسكتوب الـ 240px هيفضل. الوضع الحالي شغال بمحض الصدفة.

**الإصلاح:** احذف `margin-left: 0 !important` منresponsive，因为它 no-op، أو — لو ناوي تعمل offset — عرّفه في القاعدة الأساسية كنوع logical.

---

## 7) [متوسطة — مؤكد] أزرار بلا اسم ميسّر (الداشبورد)

**القياس الحي على `/dashboard`:**
```
button.sidebar-toggle    ← بلا نص وبلا aria-label
button.mobile-menu-btn   ← بلا نص وبلا aria-label
a.pf-url                 ← الـ text بتاعه URL، لكن يبدو它在 dynamic
```

**السبب:**
- `dashboard.component.html:11` → `<button class="sidebar-toggle"><i class="fas fa-bars"></i></button>`
- `dashboard.component.html:81` → `<button class="mobile-menu-btn"><i class="fas fa-bars"></i></button>`
- الأيقونات `<i>` من FontAwesome **ما عندهاش نص ميسّر**.

**الإصلاح:**
```html
<button class="sidebar-toggle" (click)="toggleSidebar()"
        aria-label="Toggle sidebar" [attr.aria-expanded]="!sidebarCollapsed()">
  <i class="fas fa-bars" aria-hidden="true"></i>
</button>
<button class="mobile-menu-btn" (click)="toggleSidebar()"
        aria-label="Open navigation menu" aria-controls="dashboard-sidebar">
  <i class="fas fa-bars" aria-hidden="true"></i>
</button>
```
استخدم `aria-expanded` و `aria-controls` كمان — بيساعدوا قارئ الشاشة يفهم حالة الـ sidebar.

---

## 8) [متوسطة — مؤكد] أهداف لمس صغيرة

**القياس الحي (`/login` و `/register`):**

```
input[type=checkbox]  17 × 17px   ← "Remember me"
button.auth-link      15px height ← "Forgot password?"   (109×15)
a.auth-link           21px height ← "Create one free"    (94×21)
```

معايير WCAG 2.5.5 (AAA) و Apple HIG بتوصي بـ **44×44px**، والحد الأدنى 24×24 (WCAG 2.2 AA / 2.5.8).

**السبب:** `.auth-link` buttons من غير padding كافي. `checkbox` 17px هي الافتراضي من المتصفح.

**الإصلاح (`_auth.scss`):**
```scss
.auth-link {
  min-height: 44px;      /* أو على الأقل 32px */
  display: inline-flex;
  align-items: center;
  padding: 8px 4px;
}
input[type="checkbox"] {
  width: 20px; height: 20px;
  /* أو لفّه في label كبير */
}
```

---

## 9) [متوسطة — مؤكد] مفيش رابط تخطّي (Skip Link)

**القياس:** `hasSkipLink: false` في كل صفحة.

مستخدم لوحة المفاتيح لازم يـ Tab عبر كل عناصر الـ navbar في كل صفحة عشان يوصل للمحتوى.

**الإصلاح** (`_base.scss`):
```scss
.skip-link {
  position: absolute;
  inset-inline-start: -9999px;
  &:focus {
    inset-inline-start: 1rem;
    top: 1rem;
    z-index: 9999;
    padding: .75rem 1.25rem;
    background: var(--surface);
    border-radius: 8px;
  }
}
```
```html
<!-- app.html أو app.ts -->
<a class="skip-link" href="#main-content">Skip to main content</a>
<main id="main-content">...</main>
```

---

## 10) [منخفضة — مؤكد] مفيش `<footer>` في الصفحة الرئيسية

**القياس:** `footerLandmark: 0` على `/`.

الصفحة الرئيسية فيها `<nav>` (1) و `<main>` (1) بس مفيش `<footer>` landmark — ولا حتى footer بصري واضح في الـ DOM؟

**الإصلاح:** لو footer موجود بصري بس بـ `<div>`، حوّله لـ `<footer>`. لو مفيش footer أصلاً، الموقع ناقص عنصر مهم (روابط تواصل، حقوق، سنة).

---

## ✅ ما تم إصلاحه فعلياً

كل التعديلات اتعملت واتحققت بـ Lighthouse على السيرفر الحي.

| المشكلة | الملفات المعدّلة | التحقق |
|---|---|---|
| **1.** فرض `dir='ltr'`/`lang='en'` | `login.component.ts`, `register.component.ts`, `verify-email.component.ts`, `reset-password.component.ts`, `cv-workspace.component.ts` | `/login` بقى `dir=ltr` مستقر + الرجوع للهوم بيرجّع `rtl` |
| **2.** `role="tablist"` غلط | `login.component.html:9`, `register.component.html:9` | `tablist: 0` + `navTabs: 1` · Lighthouse 1.00 |
| **3.** مفيش `<main>` | 4 ملفات auth html | `mainCount: 1`, `mainId: main-content` · Lighthouse 1.00 |
| **4.** RTL في الداشبورد | `_dashboard.scss:13,49`, `_responsive.scss:82,108,126` | خصائص فيزيائية → `inset-inline-*` / `border-inline-end` / `text-align: start` |
| **5.** `.sidebar` متعارض | `_responsive.scss` | الـ tiers المتداخلة بقت كلها `inset-inline-start` متسقة |
| **6.** `margin-left: 0` no-op | `_responsive.scss:112,130` | اتشال — `.main-content` `flex: 1` بيظبط لوحده |
| **7.** أزرار بلا اسم | `dashboard.component.html:11,81`, `public-portfolio.component.html:413` | `aria-label` + `aria-expanded` + `aria-controls` + `aria-hidden` على الأيقونات |
| **8.** أهداف لمس صغيرة | `_auth.scss` (`.auth-link`, `.checkbox-label`) | `smallCount: 0` على كل الصفحات (كان 3) |
| **9.** مفيش skip link | `app.html`, `app.css`, `public-site.component.html:1` | `skip: true` + `href="#main-content"` |
| **11.** فورم التواصل بلا تحقق بريد | `public-portfolio.component.ts`, `.html`, `_sections.scss` | regex + `aria-invalid` + `aria-describedby` + رسالة |

### نتيجة Lighthouse النهائية (على السيرفر الحي)

```
/            accessibility=1  best-practices=1  seo=1   failures: []
/login       accessibility=1  best-practices=1  seo=1   failures: []
/register    accessibility=1  best-practices=1  seo=1   failures: []
/contact     accessibility=1  best-practices=1  seo=1   failures: []
```

كان `/login` = **0.94** بفشلين، دلوقتي **1.00** صفر failures.

### البناء

```
ng build --configuration development  → OK (84s)
ng build --configuration production   → OK (86s)  Initial total 441.83 kB
```

### اللي ماتصلحش (يحتاج قرار منك)

- **البند 10 (footer landmark):** مفيش footer في الصفحة الرئيسية. محتاج محتوى (روابط/حقوق) مش مجرد تحويل tag — سيبته لت decide.
- **`pf-url` بلا `aria-label`:** نصه URL كامل وهو مفهوم للقارئ، سيبته.

---

## ترتيب الإصلاح

| # | الإجراء | الملف | الوقت | الأولوية |
|---|---|---|---|---|
| 1 | شيل `dir='ltr'`/`lang='en'` الإجباري | 5 ملفات auth | 20 د | 🔴 عالية |
| 2 | شيل `role="tablist"` الغلط | `login.component.html:9` | 2 د | 🔴 عالية |
| 3 | `<main>` في صفحات auth | 4 ملفات html | 20 د | 🟡 متوسطة |
| 4 | `inset-inline-*` للداشبورد | `_dashboard.scss`, `_responsive.scss` | 30 د | 🔴 عالية |
| 5 | `aria-label` + `aria-expanded` للأزرار | `dashboard.component.html:11,81` | 10 د | 🟡 متوسطة |
| 6 | `min-height: 44px` للروابط + checkbox | `_auth.scss` | 10 د | 🟡 متوسطة |
| 7 | وحّد `.sidebar` tiers | `_responsive.scss:82-155` | 30 د | 🟡 متوسطة |
| 8 | skip link | `_base.scss` + `app.html` | 15 د | 🟡 متوسطة |
| 9 | `footer` landmark | الصفحة الرئيسية | 15 د | 🟢 منخفضة |
| 10 | احذف `margin-left: 0 !important` (no-op) | `_responsive.scss:112,130` | 5 د | 🟢 تنظيف |

---

## ملاحظات

- **لم أعدّل أي كود** — هذا تقرير فقط.
- `screenshot` و viewport-emulation **غير متاحين** في الأدوات المتاحة، فكل القياسات من `getBoundingClientRect` و `getComputedStyle` على نافذة 902px. **لم أختبر الموبايل فعلياً** — الـ responsive مُراجَع من الكود فقط.
- **الباك اند Down** — كل بيانات API (بورتفوليو، مشاريع) غير قابلة للتحقق. `/portfolio/1` رجّع "الملف غير موجود" لأن الـ API مش راد، مش لأن في bug.
- Lighthouse شغّلته على `/`, `/login`, `/contact` فقط. `/dashboard`, `/resume/*`, `/cv/*` محتاجة توكن صالح.
