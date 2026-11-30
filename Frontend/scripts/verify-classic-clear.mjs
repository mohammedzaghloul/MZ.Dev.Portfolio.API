import { chromium } from '@playwright/test';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto('http://localhost:4200/login', { waitUntil: 'networkidle' });
  await page.locator('#login-email').fill('admin@portfolio.com');
  await page.locator('#login-password').fill(process.env.E2E_PASSWORD ?? '');
  await page.locator('button[type="submit"]').click();
  await page.waitForTimeout(2500);

  await page.goto('http://localhost:4200/cv/edit/1042', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);

  // Switch to Customize tab
  await page.locator('#cv-mode-style').click();
  await page.waitForTimeout(800);

  // Click on Classic Clear template
  const classicBtn = await page.$('.tpick__item:has-text("Classic Clear")');
  if (classicBtn) {
    console.log('Clicking Classic Clear template button...');
    await classicBtn.click();
    await page.waitForTimeout(1000);
  }

  await page.screenshot({ path: 'C:/Users/MOHAMMED/.gemini/antigravity/brain/cbf8cec3-42dd-46df-a463-4cc218c5d19e/classic_clear_live_preview.png' });
  console.log('Classic Clear captured!');
  await browser.close();
}

main().catch(console.error);
