import { chromium } from '@playwright/test';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  console.log('Logging in...');
  await page.goto('http://localhost:4200/login', { waitUntil: 'networkidle' });
  await page.locator('input[type="email"]').fill('mohammed@example.com');
  await page.locator('input[type="password"]').fill(process.env.E2E_PASSWORD ?? '');
  await page.locator('button[type="submit"]').click();
  await page.waitForTimeout(2000);

  console.log('Navigating to CV 1024...');
  await page.goto('http://localhost:4200/cv/edit/1024', { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.removeItem('cv.form.width'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  const sections = ['profile', 'summary', 'education', 'languages', 'skills', 'experience', 'projects', 'certificates', 'courses'];
  for (const s of sections) {
    await page.evaluate((k) => {
      // @ts-ignore
      const comp = window.ng.getComponent(document.querySelector('app-cv-workspace'));
      comp.jumpTo(k);
      // @ts-ignore
      window.ng.applyChanges(comp);
    }, s);
    await page.waitForTimeout(600);

    // If it's a list section, expand first entry if available
    await page.evaluate(() => {
      const entryHeader = document.querySelector('.entries__item-header');
      if (entryHeader && !document.querySelector('.entries__item--open')) {
        entryHeader.click();
      }
    });
    await page.waitForTimeout(300);

    await page.screenshot({ path: `Screenshots/test-section-${s}.png` });
    console.log(`Captured ${s}`);
  }

  await browser.close();
  console.log('All sections captured successfully');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
