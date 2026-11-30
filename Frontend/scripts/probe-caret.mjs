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

  await page.evaluate(() => {
    // @ts-ignore
    const comp = window.ng.getComponent(document.querySelector('app-cv-workspace'));
    comp.jumpTo('experience');
    // @ts-ignore
    window.ng.applyChanges(comp);
  });
  await page.waitForTimeout(500);

  // click first entry to open it
  await page.locator('#card-experience .entry__toggle').first().click();
  await page.waitForTimeout(500);

  const caretInfo = await page.evaluate(() => {
    const closedCaret = document.querySelectorAll('.entry .entry__caret')[1];
    const openCaret = document.querySelectorAll('.entry .entry__caret')[0];
    return {
      closedTransform: closedCaret ? window.getComputedStyle(closedCaret).transform : 'none',
      closedSvgTransform: closedCaret?.querySelector('svg') ? window.getComputedStyle(closedCaret.querySelector('svg')).transform : 'none',
      openTransform: openCaret ? window.getComputedStyle(openCaret).transform : 'none',
      openSvgTransform: openCaret?.querySelector('svg') ? window.getComputedStyle(openCaret.querySelector('svg')).transform : 'none',
    };
  });
  console.log('Caret Info:', caretInfo);
  await browser.close();
}

main().catch(console.error);
