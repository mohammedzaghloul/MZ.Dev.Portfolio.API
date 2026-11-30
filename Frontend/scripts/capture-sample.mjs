import { chromium } from '@playwright/test';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto('http://localhost:4200/login', { waitUntil: 'networkidle' });
  await page.locator('input[type="email"]').fill('admin@portfolio.com');
  await page.locator('input[type="password"]').fill(process.env.E2E_PASSWORD ?? '');
  await page.locator('button[type="submit"]').click();
  await page.waitForTimeout(2000);

  await page.goto('http://localhost:4200/cv/create', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // Click Load sample
  const sampleBtn = await page.locator('button:has-text("Load sample")');
  if (await sampleBtn.isVisible()) {
    await sampleBtn.click();
    await page.waitForTimeout(1500);
  }

  const cvSheet = await page.$('#cv-page');
  if (cvSheet) {
    await cvSheet.screenshot({ path: 'C:/Users/MOHAMMED/.gemini/antigravity/brain/149a6ef9-4a62-4325-928c-3ffee440dea7/live_classic_ats_sample.png' });
    console.log('Sample captured!');
  }

  await browser.close();
}

main().catch(console.error);
