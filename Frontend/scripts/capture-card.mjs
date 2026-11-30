import { chromium } from '@playwright/test';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto('http://localhost:4200/login', { waitUntil: 'networkidle' });
  await page.locator('input[type="email"]').fill('admin@portfolio.com');
  await page.locator('input[type="password"]').fill(process.env.E2E_PASSWORD ?? '');
  await page.locator('button[type="submit"]').click();
  await page.waitForTimeout(2000);

  // Navigate to my-cvs
  await page.goto('http://localhost:4200/cv/my-cvs', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  await page.screenshot({ path: 'C:/Users/MOHAMMED/.gemini/antigravity/brain/149a6ef9-4a62-4325-928c-3ffee440dea7/my_cvs_page.png' });
  console.log('my_cvs_page captured');

  // Also check if there's an edit page or click on create
  const createBtn = await page.$('a[href="/cv/create"], button:has-text("Create")');
  if (createBtn) {
    await createBtn.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'C:/Users/MOHAMMED/.gemini/antigravity/brain/149a6ef9-4a62-4325-928c-3ffee440dea7/workspace_page.png' });
    console.log('workspace captured');
  }

  await browser.close();
}

main().catch(console.error);
