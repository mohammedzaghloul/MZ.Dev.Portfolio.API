/**
 * Proves the autosave loop is gone.
 *
 * Opens the editor, counts every request the app makes to the CV API, then
 * sits completely idle for 20 seconds. A correct editor makes no request in
 * that window: nothing changed, so there is nothing to save.
 *
 * Before the fix this counted dozens of POST/PUT calls with nobody touching
 * the page.
 */
import { chromium } from 'playwright';

const BASE = 'http://localhost:4301';
const EMAIL = process.env.E2E_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD;
const IDLE_MS = 20_000;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();

await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await page.fill('#login-email', EMAIL);
await page.fill('#login-password', PASSWORD);
await page.click('button:has-text("Sign In")');
await page.waitForURL(/\/(dashboard|cv)/, { timeout: 30_000 });
await page.goto(`${BASE}/cv/create`, { waitUntil: 'networkidle' });

// Load sample content so the document is genuinely non-empty, then wait for
// the one legitimate save to finish.
const sample = page.getByText('Load sample content');
if (await sample.count()) {
  await sample.first().click();
  await page.waitForTimeout(2500);
}

// Count from here: the baseline is whatever the load and the one save did.
const writes = [];
page.on('request', (req) => {
  if (req.method() === 'POST' || req.method() === 'PUT' || req.method() === 'PATCH') {
    if (/\/api\/cv/i.test(req.url())) writes.push(`${req.method()} ${req.url()}`);
  }
});

console.log(`idling for ${IDLE_MS / 1000}s with nobody touching the page…`);
await page.waitForTimeout(IDLE_MS);

const status = await page.locator('.ws__status').innerText().catch(() => '(none)');
console.log(`\nwrites while idle : ${writes.length}`);
for (const w of writes.slice(0, 10)) console.log(`   ${w}`);
console.log(`status shown      : ${status.trim()}`);

const pass = writes.length === 0;
console.log(`\n${pass ? 'PASS' : 'FAIL'}  no writes while idle`);

await browser.close();
process.exit(pass ? 0 : 1);