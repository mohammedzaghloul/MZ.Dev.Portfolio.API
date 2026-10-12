/**
 * Capture the CV Builder at the four reference widths.
 *
 * Runs against the isolated test stack only: Angular on 4301, API on 5290,
 * database MyDatabase_cvtest. It never touches the live MyDatabase, and the
 * credentials come from the environment (E2E_EMAIL / E2E_PASSWORD) rather than
 * anything written into this file.
 *
 * Usage:
 *   $env:E2E_EMAIL='e2e+<stamp>@example.test'
 *   $env:E2E_PASSWORD='...'
 *   node scripts/capture-uiux-screenshots.mjs
 */
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const BASE = process.env.CV_SHOT_BASE ?? 'http://localhost:4301';
const EMAIL = process.env.E2E_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD;
const OUT = process.env.CV_SHOT_OUT ?? 'Screenshots/cv-builder-uiux';

const WIDTHS = [360, 768, 1280, 1920];
const HEIGHTS = { 360: 780, 768: 1024, 1280: 1000, 1920: 1080 };

const PAGES = [
  { name: 'editor', url: '/cv/create?template=side-panel' },
  { name: 'my-cvs', url: '/cv/my-cvs' },
  { name: 'gallery', url: '/cv/create?template=side-panel' },
];

if (!EMAIL || !PASSWORD) {
  console.error('E2E_EMAIL and E2E_PASSWORD must be set in the environment.');
  process.exit(1);
}

await mkdir(OUT, { recursive: true });

const browser = await chromium.launch();
const results = [];

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  // --- log in through the real form, exactly as a person would ---
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  await page.fill('#login-email', EMAIL);
  await page.fill('#login-password', PASSWORD);
  await page.click('button:has-text("Sign In")');
  await page.waitForURL(/\/(dashboard|cv)/, { timeout: 30_000 });
  console.log('logged in ->', page.url());

  for (const spec of PAGES) {
    await page.goto(BASE + spec.url, { waitUntil: 'networkidle' });
    // The editor only offers "Load demo content" while the sheet is empty.
    const demo = page.locator('button:has-text("Load demo content")');
    if (await demo.count()) {
      await demo.first().click();
      await page.waitForTimeout(1200);
    }
    if (spec.name === 'gallery') {
      // The gallery lives behind the Templates tab on the dashboard.
      const tab = page.locator('.my-cvs__nav-link:has-text("Templates")');
      if (await tab.count()) await tab.first().click();
      await page.waitForTimeout(800);
    }
    await page.waitForTimeout(600);

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: HEIGHTS[width] });
      await page.waitForTimeout(700);
      const file = path.join(OUT, `${spec.name}-${width}.png`);
      await page.screenshot({ path: file });
      results.push({ page: spec.name, width, file });
      console.log(`captured ${file}`);
    }
  }

  await context.close();
} finally {
  await browser.close();
}

console.log(`\n${results.length} screenshots written to ${OUT}`);