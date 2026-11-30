import { chromium } from '@playwright/test';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  console.log('Logging in as admin@portfolio.com...');
  await page.goto('http://localhost:4200/login', { waitUntil: 'networkidle' });
  await page.locator('#login-email').fill('admin@portfolio.com');
  await page.locator('#login-password').fill(process.env.E2E_PASSWORD ?? '');
  await page.locator('button[type="submit"]').click();
  await page.waitForTimeout(3000);
  console.log('Current URL after login:', page.url());

  console.log('Navigating to /cv/edit/1042...');
  await page.goto('http://localhost:4200/cv/edit/1042', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  console.log('Current URL in editor:', page.url());

  // Switch to Customize tab
  console.log('Switching to Customize tab...');
  await page.locator('#cv-mode-style').click();
  await page.waitForTimeout(1000);

  // 1. Capture top of Customize tab (template picker wireframes)
  console.log('Capturing top of Customize tab (template picker)...');
  await page.screenshot({ path: 'C:/Users/MOHAMMED/.gemini/antigravity/brain/cbf8cec3-42dd-46df-a463-4cc218c5d19e/customize_templates_top.png' });

  // 2. Scroll to design actions (bottom of Templates subcategory)
  const designActions = await page.$('.design-actions');
  if (designActions) {
    console.log('Found design-actions, scrolling into view...');
    await designActions.scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'C:/Users/MOHAMMED/.gemini/antigravity/brain/cbf8cec3-42dd-46df-a463-4cc218c5d19e/customize_templates_bottom.png' });
  }

  // 3. Switch to Colors subcategory
  const colorsNav = await page.$('button.style-subnav__item:has-text("Colors")');
  if (colorsNav) {
    console.log('Clicking Colors subnav...');
    await colorsNav.click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'C:/Users/MOHAMMED/.gemini/antigravity/brain/cbf8cec3-42dd-46df-a463-4cc218c5d19e/customize_colors_view.png' });
  }

  console.log('Screenshots captured successfully!');
  await browser.close();
}

main().catch(console.error);
