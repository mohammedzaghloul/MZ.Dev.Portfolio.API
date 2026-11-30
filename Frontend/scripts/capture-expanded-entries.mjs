import { chromium } from '@playwright/test';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto('http://localhost:4200/login', { waitUntil: 'networkidle' });
  await page.locator('input[type="email"]').fill('mohammed@example.com');
  await page.locator('input[type="password"]').fill(process.env.E2E_PASSWORD ?? '');
  await page.locator('button[type="submit"]').click();
  await page.waitForTimeout(2000);

  await page.goto('http://localhost:4200/cv/edit/1024', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // Jump to experience and click first entry
  await page.evaluate(() => {
    // @ts-ignore
    const comp = window.ng.getComponent(document.querySelector('app-cv-workspace'));
    comp.jumpTo('experience');
    // @ts-ignore
    window.ng.applyChanges(comp);
  });
  await page.waitForTimeout(500);

  const entryHeader = page.locator('#card-experience .entry__toggle').first();
  await entryHeader.click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'Screenshots/test-expanded-experience.png' });

  // Jump to education and click first entry
  await page.evaluate(() => {
    // @ts-ignore
    const comp = window.ng.getComponent(document.querySelector('app-cv-workspace'));
    comp.jumpTo('education');
    // @ts-ignore
    window.ng.applyChanges(comp);
  });
  await page.waitForTimeout(500);

  const eduHeader = page.locator('#card-education .entry__toggle').first();
  await eduHeader.click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'Screenshots/test-expanded-education.png' });

  // Jump to courses and click first entry or add
  await page.evaluate(() => {
    // @ts-ignore
    const comp = window.ng.getComponent(document.querySelector('app-cv-workspace'));
    comp.jumpTo('courses');
    // @ts-ignore
    window.ng.applyChanges(comp);
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'Screenshots/test-expanded-courses.png' });

  await browser.close();
  console.log('Captured expanded experience & education & courses');
}

main().catch(console.error);
