import { chromium } from 'playwright';
import path from 'path';

const ARTIFACTS_DIR = 'C:/Users/MOHAMMED/.gemini/antigravity/brain/149a6ef9-4a62-4325-928c-3ffee440dea7';

function parseJwt(token) {
  const base64Url = token.split('.')[1];
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
    return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
  }).join(''));
  return JSON.parse(jsonPayload);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }
  });
  const page = await context.newPage();

  console.log('Logging in to backend via OAuth API...');
  const loginRes = await fetch('http://localhost:5275/api/OAuth/Login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'mohammed@example.com', password: process.env.E2E_PASSWORD ?? '' })
  });
  const loginData = await loginRes.json();
  const token = loginData.token;
  if (!token) {
    throw new Error('Login failed: ' + JSON.stringify(loginData));
  }
  const payload = parseJwt(token);
  const userId = payload.nameid;
  const role = payload.role || 'User';
  console.log('Logged in successfully. User ID:', userId, 'Role:', role);

  // Set tokens in localStorage for Angular app
  await page.goto('http://localhost:4200/login');
  await page.evaluate(({ token, userId, role }) => {
    localStorage.setItem('ld_token', token);
    localStorage.setItem('ld_userId', userId);
    localStorage.setItem('ld_role', role);
  }, { token, userId, role });

  console.log('Taking screenshot of Public Home...');
  await page.goto('http://localhost:4200/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(ARTIFACTS_DIR, 'audit_home.png'), fullPage: true });

  console.log('Taking screenshot of Public Projects...');
  await page.goto('http://localhost:4200/projects', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(ARTIFACTS_DIR, 'audit_projects.png'), fullPage: true });

  console.log('Taking screenshot of Public Portfolio user page...');
  await page.goto(`http://localhost:4200/portfolio/${userId}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(ARTIFACTS_DIR, 'audit_public_portfolio.png'), fullPage: true });

  console.log('Taking screenshot of Dashboard...');
  await page.goto('http://localhost:4200/dashboard', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(ARTIFACTS_DIR, 'audit_dashboard.png'), fullPage: true });

  console.log('Taking screenshot of CV My-CVs...');
  await page.goto('http://localhost:4200/cv/my-cvs', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(ARTIFACTS_DIR, 'audit_cv_my_cvs.png'), fullPage: true });

  console.log('Taking screenshot of CV Templates gallery...');
  const templatesTab = page.locator('button, a').filter({ hasText: /Templates/i }).first();
  if (await templatesTab.isVisible()) {
    await templatesTab.click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, 'audit_cv_templates.png'), fullPage: true });
  }

  console.log('Taking screenshot of CV Create/Workspace with Classic ATS...');
  await page.goto('http://localhost:4200/cv/create?template=classic-ats', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(ARTIFACTS_DIR, 'audit_cv_workspace_classic_ats.png'), fullPage: false });

  // Mobile viewport check
  console.log('Checking mobile responsive view...');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('http://localhost:4200/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(ARTIFACTS_DIR, 'audit_mobile_home.png'), fullPage: true });

  await page.goto('http://localhost:4200/dashboard', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(ARTIFACTS_DIR, 'audit_mobile_dashboard.png'), fullPage: false });

  await page.goto('http://localhost:4200/cv/create?template=classic-ats', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(ARTIFACTS_DIR, 'audit_mobile_cv_workspace.png'), fullPage: false });

  await browser.close();
  console.log('All audit screenshots captured successfully!');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
