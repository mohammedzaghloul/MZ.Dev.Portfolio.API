import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  console.log('1. Testing Language toggle on Public Portfolio...');
  await page.goto('http://localhost:4200/portfolio/d355cdc8-9832-413a-913a-5cf5de7a2280', { waitUntil: 'networkidle' });
  
  // Click EN button
  const enBtn = page.locator('button.btn-lang').filter({ hasText: 'EN' }).first();
  if (await enBtn.isVisible()) {
    await enBtn.click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'C:/Users/MOHAMMED/.gemini/antigravity/brain/149a6ef9-4a62-4325-928c-3ffee440dea7/audit_portfolio_en.png', fullPage: true });
    console.log('EN screenshot captured');
  }

  console.log('2. Testing Project Details page...');
  await page.goto('http://localhost:4200/project/d355cdc8-9832-413a-913a-5cf5de7a2280/1023', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'C:/Users/MOHAMMED/.gemini/antigravity/brain/149a6ef9-4a62-4325-928c-3ffee440dea7/audit_project_details.png', fullPage: true });
  console.log('Project Details screenshot captured');

  console.log('3. Testing /contact page...');
  await page.goto('http://localhost:4200/contact', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'C:/Users/MOHAMMED/.gemini/antigravity/brain/149a6ef9-4a62-4325-928c-3ffee440dea7/audit_contact_page.png', fullPage: true });

  await browser.close();
  console.log('All tests finished successfully.');
}

main().catch(console.error);
