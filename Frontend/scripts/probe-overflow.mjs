import { chromium } from 'playwright';
const BASE = 'http://localhost:4301';
const EMAIL = process.env.E2E_EMAIL, PASSWORD = process.env.E2E_PASSWORD;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await ctx.newPage();
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await page.fill('#login-email', EMAIL);
await page.fill('#login-password', PASSWORD);
await page.click('button:has-text("Sign In")');
await page.waitForURL(/\/(dashboard|cv)/, { timeout: 30_000 });
await page.goto(`${BASE}/cv/create`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);

const offenders = await page.evaluate(() => {
  const pane = document.querySelector('.ws__form');
  const r = pane.getBoundingClientRect();
  const out = [];
  for (const el of pane.querySelectorAll('*')) {
    const cr = el.getBoundingClientRect();
    if (cr.width === 0 && cr.height === 0) continue;
    const over = Math.max(r.left - cr.left, cr.right - r.right, r.top - cr.top, cr.bottom - r.bottom);
    if (over > 2) {
      out.push({
        tag: el.tagName.toLowerCase(),
        cls: (el.className || '').toString().slice(0, 60),
        over: Math.round(over),
        side: (r.left - cr.left > 2 ? 'left' : '') + (cr.right - r.right > 2 ? ' right' : '') +
              (r.top - cr.top > 2 ? ' top' : '') + (cr.bottom - r.bottom > 2 ? ' bottom' : ''),
        w: Math.round(cr.width),
      });
    }
  }
  // deepest first: the leaf actually sticking out
  return out.slice(-8);
});
console.log(JSON.stringify(offenders, null, 2));
await browser.close();