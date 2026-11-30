import { chromium } from '@playwright/test';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto('http://localhost:4200/login', { waitUntil: 'networkidle' });
  await page.locator('input[type="email"]').fill('mohammed@example.com');
  await page.locator('input[type="password"]').fill(process.env.E2E_PASSWORD ?? '');
  await page.locator('button[type="submit"]').click();
  await page.waitForURL('**/dashboard');
  await page.goto('http://localhost:4200/cv/edit/1006', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  const doc = await page.evaluate(() => {
    // @ts-ignore
    return window.ng.getComponent(document.querySelector('app-cv-workspace')).doc();
  });
  console.log('Doc 1024 template:', doc.template);
  console.log('Doc 1024 data:', JSON.stringify(doc.data, null, 2));
  await browser.close();
}

main().catch(console.error);
