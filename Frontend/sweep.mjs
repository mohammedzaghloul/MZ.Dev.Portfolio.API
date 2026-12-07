import { chromium } from 'playwright';
const routes = ['/', '/services', '/services/backend-api', '/services/business-website',
  '/services/portfolio-website', '/services/dashboard-development', '/projects', '/blog',
  '/cv-builder', '/contact', '/login', '/register'];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
const p = await ctx.newPage();
const rows = [];
for (const lang of ['ar', 'en']) {
  for (const r of routes) {
    await p.goto('http://localhost:4300/', { waitUntil: 'domcontentloaded' });
    await p.evaluate(l => localStorage.setItem('ld_lang', l), lang);
    await p.goto('http://localhost:4300' + r, { waitUntil: 'networkidle' });
    await p.waitForTimeout(700);
    const info = await p.evaluate(() => {
      const t = document.body.innerText;
      return {
        dir: document.documentElement.dir,
        ar: (t.match(/[\u0600-\u06FF]/g) || []).length,
        en: (t.match(/[A-Za-z]{3,}/g) || []).length,
        bad: /undefined|\[object Object\]|NaN/.test(t),
        h: document.body.scrollHeight
      };
    });
    rows.push({ lang, r, ...info });
  }
}
for (const x of rows) console.log([x.lang, x.r, 'dir=' + x.dir, 'ar=' + x.ar, 'en=' + x.en, x.bad ? 'BAD' : 'ok', 'h=' + x.h].join('  '));
await b.close();
