/**
 * Automated acceptance checks for the simplified CV editor.
 *
 * Runs against the isolated test stack only (Angular 4301, API 5290,
 * MyDatabase_cvtest). Credentials come from E2E_EMAIL / E2E_PASSWORD in the
 * environment; nothing is written to this file and no token is injected.
 *
 *   $env:E2E_EMAIL='e2e+<stamp>@example.test'
 *   $env:E2E_PASSWORD='...'
 *   node scripts/check-editor.mjs
 */
import { chromium } from 'playwright';

const BASE = process.env.CV_SHOT_BASE ?? 'http://localhost:4301';
const EMAIL = process.env.E2E_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD;

if (!EMAIL || !PASSWORD) {
  console.error('E2E_EMAIL and E2E_PASSWORD must be set.');
  process.exit(1);
}

const results = [];
const check = (name, pass, detail = '') => {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};

const browser = await chromium.launch();

try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  await page.fill('#login-email', EMAIL);
  await page.fill('#login-password', PASSWORD);
  await page.click('button:has-text("Sign In")');
  await page.waitForURL(/\/(dashboard|cv)/, { timeout: 30_000 });

  await page.goto(`${BASE}/cv/create`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);

  // ---- 1. one section navigation, no tab strip ----
  const railCount = await page.locator('.ws__rail, .ws__rail-item').count();
  check('no section tab strip', railCount === 0, `found ${railCount}`);

  // ---- 2. no blank overlay over the paper ----
  const blankText = await page.getByText('This page is still blank').count();
  const blankCard = await page.locator('.ws__blank').count();
  check('no blank overlay', blankText === 0 && blankCard === 0,
    `text=${blankText} card=${blankCard}`);

  // ---- 3. top bar contents ----
  const bar = page.locator('.ws__bar');
  const barText = (await bar.innerText()).replace(/\s+/g, ' ').trim();
  const tabCount = await bar.locator('.ws__tab').count();
  const hasSave = await bar.locator('button:has-text("Save")').count();
  check('exactly two mode tabs', tabCount === 2, `found ${tabCount}`);
  check('no Save button in the top bar', hasSave === 0, `found ${hasSave}`);
  for (const needed of ['Resumes', 'Content', 'Customize', 'Import', 'Download']) {
    const n = await bar.getByText(needed, { exact: false }).count();
    check(`top bar has ${needed}`, n > 0, `found ${n}`);
  }
  // Undo and Redo are icon-only by design, with the name in aria-label and the
  // shortcut in the tooltip, so they are matched on those rather than on text.
  for (const [name, shortcut] of [['Undo', 'Ctrl+Z'], ['Redo', 'Ctrl+Y']]) {
    const btn = bar.locator(`[aria-label^="${name}"]`);
    const n = await btn.count();
    const tip = n ? await btn.first().getAttribute('title') : '';
    check(`top bar has ${name}`, n > 0 && (tip ?? '').includes(shortcut),
      `found ${n}, tooltip "${tip}"`);
  }

  // ---- 4. panes scroll internally, nothing overflows ----
  const paneReport = await page.evaluate(() => {
    const out = {};
    for (const sel of ['.ws__form', '.ws__preview']) {
      const el = document.querySelector(sel);
      if (!el) { out[sel] = null; continue; }
      const r = el.getBoundingClientRect();
      const scroller = el.querySelector('.ws__panel, .ws__preview-canvas');
      // Horizontal only. A child sitting below the fold of a scrollable pane is
      // what scrolling means, not an overflow bug; what must never happen is a
      // card breaking out sideways through the pane's border.
      let worst = 0;
      for (const child of el.querySelectorAll('*')) {
        const cr = child.getBoundingClientRect();
        if (cr.width === 0 && cr.height === 0) continue;
        const over = Math.max(r.left - cr.left, cr.right - r.right);
        if (over > worst) worst = over;
      }
      out[sel] = {
        overflowY: getComputedStyle(el).overflowY,
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
        scrollerOverflowY: scroller ? getComputedStyle(scroller).overflowY : null,
        maxChildOverflowPx: Math.round(worst),
      };
    }
    return out;
  });
  for (const [sel, r] of Object.entries(paneReport)) {
    if (!r) { check(`pane ${sel} exists`, false); continue; }
    check(`pane ${sel}: children inside bounds`, r.maxChildOverflowPx <= 1,
      `worst overflow ${r.maxChildOverflowPx}px`);
    const scrollable = r.scrollerOverflowY === 'auto' || r.scrollerOverflowY === 'scroll';
    check(`pane ${sel}: scrolls internally`, scrollable,
      `scroller overflow-y=${r.scrollerOverflowY}`);
  }

  // ---- 5. no page-level scroll at the three desktop sizes ----
  for (const [w, h] of [[1920, 1080], [1440, 900], [1280, 720]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(350);
    const over = await page.evaluate(() =>
      document.documentElement.scrollHeight - window.innerHeight);
    check(`no page scroll at ${w}x${h}`, over <= 1, `overflow ${over}px`);
  }

  // ---- 6. header does not shift while typing and saving ----
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.waitForTimeout(350);
  const before = await page.locator('.ws__bar').boundingBox();
  const nameInput = page.locator('input#field-fullName, .ws__panel input[type="text"]').first();
  await nameInput.click();
  await nameInput.type('Layout Shift Probe', { delay: 30 });
  await page.waitForTimeout(1200);
  const after = await page.locator('.ws__bar').boundingBox();
  const shift = Math.max(
    Math.abs(after.y - before.y), Math.abs(after.height - before.height),
    Math.abs(after.width - before.width));
  check('header layout shift = 0', shift <= 1, `shift ${shift}px`);

  await ctx.close();
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);