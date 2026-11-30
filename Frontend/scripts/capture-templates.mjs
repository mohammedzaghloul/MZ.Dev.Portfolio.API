import { chromium } from '@playwright/test';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto('http://localhost:4200/login', { waitUntil: 'networkidle' });
  await page.locator('input[type="email"]').fill('mohammed@example.com');
  await page.locator('input[type="password"]').fill(process.env.E2E_PASSWORD ?? '');
  await page.locator('button[type="submit"]').click();
  await page.waitForTimeout(2000);

  await page.goto('http://localhost:4200/cv/edit/1020', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // Switch to customize tab
  await page.locator('#cv-mode-style').click();
  await page.waitForTimeout(500);

  const templates = ['classic', 'template2', 'template3'];
  for (const t of templates) {
    await page.evaluate((tpl) => {
      // @ts-ignore
      const comp = window.ng.getComponent(document.querySelector('app-cv-workspace'));
      comp.setTemplate(tpl);
      // @ts-ignore
      window.ng.applyChanges(comp);
    }, t);
    await page.waitForTimeout(800);
    await page.screenshot({ path: `Screenshots/test-template-${t}.png` });
    console.log(`Captured template ${t}`);
  }

  await browser.close();
  console.log('All templates captured');
}

main().catch(console.error);
