import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  console.log('Logging in...');
  await page.goto('http://localhost:4200/login', { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', 'mohammed@example.com');
  await page.fill('input[type="password"]', process.env.E2E_PASSWORD ?? '');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(2000);
  console.log('Logged in! Navigating to /cv/edit/1024...');
  await page.goto('http://localhost:4200/cv/edit/1024');

  await page.waitForSelector('#cv-editor-panel', { timeout: 15000 });
  await page.waitForTimeout(2000);

  // 1. Content tab screenshot with Add section button visible
  console.log('Capturing Content tab with Add section button...');
  const addBtn = await page.$('.content-add-btn');
  console.log('Add section button found:', !!addBtn);
  if (addBtn) {
    await addBtn.scrollIntoViewIfNeeded();
  }
  await page.screenshot({ path: 'C:/Users/MOHAMMED/.gemini/antigravity/brain/27109321-48ec-4258-9872-75e53578262b/screenshot_content_add_section.png' });

  // 2. Click Add section button to open modal
  console.log('Clicking Add section button to open modal...');
  await page.click('.content-add-btn');
  await page.waitForSelector('.asm-modal', { timeout: 5000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'C:/Users/MOHAMMED/.gemini/antigravity/brain/27109321-48ec-4258-9872-75e53578262b/screenshot_add_section_modal.png' });

  // 3. Close modal
  await page.click('.asm-close-btn');
  await page.waitForTimeout(500);

  // 4. Switch to Customize tab
  console.log('Switching to Customize tab...');
  await page.click('#cv-mode-style');
  await page.waitForTimeout(1000);

  // Scroll editor panel to the top to capture Template picker
  await page.evaluate(() => {
    const el = document.querySelector('#cv-editor-panel');
    if (el) el.scrollTop = 0;
  });
  await page.waitForTimeout(500);
  console.log('Capturing Template Wireframes at top of Customize tab...');
  await page.screenshot({ path: 'C:/Users/MOHAMMED/.gemini/antigravity/brain/27109321-48ec-4258-9872-75e53578262b/screenshot_template_wireframes.png' });

  // Scroll down to Paper color
  const paperGrid = await page.$('.paper-grid');
  console.log('Paper grid found:', !!paperGrid);
  if (paperGrid) {
    await paperGrid.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'C:/Users/MOHAMMED/.gemini/antigravity/brain/27109321-48ec-4258-9872-75e53578262b/screenshot_paper_color.png' });
  }

  // Scroll down to Manage Sections
  const secManager = await page.$('.sec-manager');
  console.log('Manage Sections found:', !!secManager);
  if (secManager) {
    await secManager.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'C:/Users/MOHAMMED/.gemini/antigravity/brain/27109321-48ec-4258-9872-75e53578262b/screenshot_manage_sections.png' });
  }

  console.log('All screenshots captured successfully!');
  await browser.close();
})();
