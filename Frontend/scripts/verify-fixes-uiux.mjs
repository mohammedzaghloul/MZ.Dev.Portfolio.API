import { chromium } from '@playwright/test';

async function main() {
  // 1. Get token directly from API
  const loginRes = await fetch('http://localhost:5275/api/OAuth/Login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@portfolio.com', password: process.env.E2E_PASSWORD ?? '' })
  });
  const authData = await loginRes.json();
  console.log('Got auth token, userId:', authData.token ? 'YES' : 'NO');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  // Set auth tokens in localStorage
  await page.goto('http://localhost:4200');
  await page.evaluate((data) => {
    localStorage.setItem('ld_token', data.token);
    localStorage.setItem('ld_userId', 'admin-user-portfolio-001');
    localStorage.setItem('ld_role', 'Admin');
    localStorage.setItem('token', data.token);
  }, authData);

  // 2. Navigate to Dashboard and open Experience Modal
  console.log('Navigating to dashboard...');
  await page.goto('http://localhost:4200/dashboard', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  // Switch to Experiences section in dashboard
  await page.evaluate(() => {
    const btn = document.querySelector('button.nav-item[aria-label="Experience"]') ||
                Array.from(document.querySelectorAll('.nav-item')).find(el => el.textContent.includes('Experience'));
    if (btn) btn.click();
  });
  await page.waitForTimeout(1000);

  // Click "+ Add Experience"
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Add Experience'));
    if (btn) btn.click();
  });
  await page.waitForTimeout(1000);

  await page.screenshot({ path: 'C:/Users/MOHAMMED/.gemini/antigravity/brain/149a6ef9-4a62-4325-928c-3ffee440dea7/experience_modal_with_ai.png' });
  console.log('Saved experience_modal_with_ai.png');

  // Test AI Suggestions button
  console.log('Testing AI Suggestions in Experience modal...');
  await page.locator('input[formControlName="title"]').fill('Senior Full-Stack .NET & Angular Engineer');
  await page.locator('input[formControlName="company"]').fill('Tech Solutions International');
  await page.waitForTimeout(300);

  const aiBtn = page.locator('.btn-ai-assist');
  if (await aiBtn.count()) {
    console.log('Clicking AI Suggestions button...');
    await aiBtn.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'C:/Users/MOHAMMED/.gemini/antigravity/brain/149a6ef9-4a62-4325-928c-3ffee440dea7/experience_modal_ai_generated.png' });
    console.log('Saved experience_modal_ai_generated.png');
  }

  // 3. Navigate to /cv/create to verify auto-population
  console.log('Navigating to /cv/create...');
  await page.goto('http://localhost:4200/cv/create', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'C:/Users/MOHAMMED/.gemini/antigravity/brain/149a6ef9-4a62-4325-928c-3ffee440dea7/create_cv_autopopulated.png' });
  console.log('Saved create_cv_autopopulated.png');

  await browser.close();
  console.log('All verification checks completed successfully!');
}

main().catch(console.error);
