/**
 * Viewport screenshots of the simplified editor.
 *
 * Viewport captures, not full-page: a full-page capture grows the viewport to
 * fit the content, which hides exactly the overflow and scroll bugs these are
 * meant to show.
 *
 * Runs against the isolated test stack only. Credentials from E2E_EMAIL /
 * E2E_PASSWORD in the environment.
 */
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const BASE = process.env.CV_SHOT_BASE ?? 'http://localhost:4301';
const EMAIL = process.env.E2E_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD;
const OUT = process.env.CV_SHOT_OUT ?? 'Screenshots/cv-builder-editor-simplified';

const SIZES = [
  [1920, 1080], [1440, 900], [1280, 720], [768, 1024], [360, 800],
];

if (!EMAIL || !PASSWORD) { console.error('E2E_EMAIL/E2E_PASSWORD required.'); process.exit(1); }
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch();
const written = [];

try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  await page.fill('#login-email', EMAIL);
  await page.fill('#login-password', PASSWORD);
  await page.click('button:has-text("Sign In")');
  await page.waitForURL(/\/(dashboard|cv)/, { timeout: 30_000 });

  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });

    // --- blank CV, Content tab
    await page.goto(`${BASE}/cv/create`, { waitUntil: 'networkidle' });
    await page.evaluate(() => { try { localStorage.removeItem('cv.tip.dismissed'); } catch {} });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(900);
    let f = `${OUT}/content-blank-${w}x${h}.png`;
    await page.screenshot({ path: f }); written.push(f);

    // --- with sample content
    const sample = page.getByText('Load sample content');
    if (await sample.count()) { await sample.first().click(); await page.waitForTimeout(1200); }
    f = `${OUT}/content-sample-${w}x${h}.png`;
    await page.screenshot({ path: f }); written.push(f);

    // --- Customize tab
    await page.getByRole('tab', { name: 'Customize' }).click();
    await page.waitForTimeout(700);
    f = `${OUT}/customize-${w}x${h}.png`;
    await page.screenshot({ path: f }); written.push(f);

    // --- mobile panes (only meaningful below 900px)
    if (w < 900) {
      await page.getByRole('tab', { name: 'Content' }).click();
      await page.waitForTimeout(400);
      f = `${OUT}/mobile-edit-${w}x${h}.png`;
      await page.screenshot({ path: f }); written.push(f);

      const preview = page.locator('.ws__viewswitch-btn:has-text("Preview")');
      if (await preview.count()) {
        await preview.first().click();
        await page.waitForTimeout(600);
        f = `${OUT}/mobile-preview-${w}x${h}.png`;
        await page.screenshot({ path: f }); written.push(f);
      }
    }
    console.log(`done ${w}x${h}`);
  }
  await ctx.close();
} finally {
  await browser.close();
}

console.log(`\n${written.length} viewport screenshots in ${OUT}`);