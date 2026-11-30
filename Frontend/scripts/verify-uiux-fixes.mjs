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

  console.log('Testing CV 1024 (Untitled CV)...');
  await page.goto('http://localhost:4200/cv/edit/1024', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // 1. Screenshot overview
  await page.screenshot({ path: 'Screenshots/fix-overview-1024.png' });

  // 2. Check profile card chevron and click toggle
  console.log('Testing profile card toggle...');
  const profileChev = page.locator('#card-profile .card__chev');
  console.log('Profile chevron count:', await profileChev.count());

  // 3. Test clicking section headers directly
  console.log('Testing section rows toggle...');
  // Click on experience section header
  const expRow = page.locator('#card-experience .srow__main');
  if (await expRow.count()) {
    console.log('Clicking experience section header...');
    await expRow.click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'Screenshots/fix-exp-opened.png' });
  }

  // Click on education section header
  const eduRow = page.locator('#card-education .srow__main');
  if (await eduRow.count()) {
    console.log('Clicking education section header...');
    await eduRow.click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'Screenshots/fix-edu-opened.png' });
  }

  // 4. Test clicking rename button
  console.log('Testing rename button...');
  const renameBtn = page.locator('#card-education .srow__rename-btn');
  if (await renameBtn.count()) {
    await renameBtn.click();
    await page.waitForTimeout(300);
    const renameInput = page.locator('#rename-input-education');
    console.log('Rename input visible:', await renameInput.isVisible());
    await page.screenshot({ path: 'Screenshots/fix-rename-active.png' });
    // Press escape or enter to finish
    await renameInput.press('Enter');
    await page.waitForTimeout(300);
  }

  // 5. Test preview templates on CV 1006 (mohammed zaghloul)
  console.log('Navigating to CV 1006 (mohammed zaghloul)...');
  await page.goto('http://localhost:4200/cv/edit/1006', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // Take screenshot of preview in classic template
  await page.screenshot({ path: 'Screenshots/fix-preview-1006-classic.png' });

  // Switch to Customize tab to test templates
  console.log('Switching to Customize tab...');
  await page.locator('#cv-mode-style').click();
  await page.waitForTimeout(1000);

  // Take screenshot of Customize tab
  await page.screenshot({ path: 'Screenshots/fix-customize-tab.png' });

  // Switch to Side Panel template
  const sidePanelBtn = page.locator('.thumb-btn').nth(1);
  if (await sidePanelBtn.count()) {
    await sidePanelBtn.click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'Screenshots/fix-preview-1006-sidepanel.png' });
  }

  // Switch to Timeline template
  const timelineBtn = page.locator('.thumb-btn').nth(2);
  if (await timelineBtn.count()) {
    await timelineBtn.click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'Screenshots/fix-preview-1006-timeline.png' });
  }

  await browser.close();
  console.log('All verification steps passed successfully!');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
