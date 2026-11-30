import { chromium } from 'playwright';
import path from 'path';

function parseJwt(token) {
  const base64Url = token.split('.')[1];
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const jsonPayload = decodeURIComponent(atob(base64).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
  return JSON.parse(jsonPayload);
}

async function deepAudit() {
  const issues = [];
  const warnings = [];

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  page.on('console', msg => {
    if (msg.type() === 'error') {
      const text = msg.text();
      // Ignore known favicon/analytics noise if any
      if (!text.includes('favicon') && !text.includes('Google Identity Services')) {
        issues.push({ type: 'CONSOLE_ERROR', url: page.url(), text });
      }
    } else if (msg.type() === 'warning') {
      // Keep track of severe warnings
    }
  });

  page.on('response', resp => {
    if (resp.status() >= 400 && resp.url().includes('localhost')) {
      issues.push({ type: 'HTTP_ERROR', status: resp.status(), url: resp.url(), pageUrl: page.url() });
    }
  });

  console.log('1. Logging in via OAuth API...');
  const loginRes = await fetch('http://localhost:5275/api/OAuth/Login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'mohammed@example.com', password: process.env.E2E_PASSWORD ?? '' })
  });
  const loginData = await loginRes.json();
  const token = loginData.token;
  const payload = parseJwt(token);
  const userId = payload.nameid;
  const role = payload.role || 'User';

  await page.goto('http://localhost:4200/login');
  await page.evaluate(({ token, userId, role }) => {
    localStorage.setItem('ld_token', token);
    localStorage.setItem('ld_userId', userId);
    localStorage.setItem('ld_role', role);
  }, { token, userId, role });

  const publicRoutes = [
    '/',
    '/services',
    '/services/backend-api',
    '/services/business-website',
    '/services/portfolio-website',
    '/projects',
    '/blog',
    '/blog/aspnet-core-api',
    '/blog/clean-architecture-aspnet-core',
    '/contact',
    `/portfolio/${userId}`,
    `/project/${userId}/1023`,
    `/project/${userId}/1025`
  ];

  console.log('2. Auditing Public Pages...');
  for (const route of publicRoutes) {
    try {
      console.log(`Checking ${route}...`);
      await page.goto(`http://localhost:4200${route}`, { waitUntil: 'networkidle', timeout: 15000 });
      await page.waitForTimeout(500);
    } catch (e) {
      issues.push({ type: 'NAVIGATION_ERROR', route, message: e.message });
    }
  }

  console.log('3. Auditing Dashboard & Interactive Modals...');
  await page.goto('http://localhost:4200/dashboard', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  // Test Projects Tab & Add Project Modal
  console.log('Testing Projects Tab...');
  const projTab = page.locator('.dash-nav-item, button, a').filter({ hasText: /^Projects/i }).first();
  if (await projTab.isVisible()) {
    await projTab.click();
    await page.waitForTimeout(600);

    const addProjBtn = page.locator('button').filter({ hasText: /Add Project/i }).first();
    if (await addProjBtn.isVisible()) {
      await addProjBtn.click();
      await page.waitForTimeout(500);
      // Check if modal opened
      const modal = page.locator('.modal, .dash-modal, [role="dialog"]').first();
      if (!await modal.isVisible()) {
        issues.push({ type: 'UI_INTERACTION_ERROR', tab: 'Projects', error: 'Add Project modal did not open' });
      } else {
        // Cancel modal
        const cancelBtn = modal.locator('button').filter({ hasText: /Cancel|Close/i }).first();
        if (await cancelBtn.isVisible()) await cancelBtn.click();
        await page.waitForTimeout(400);
      }
    }
  }

  // Test Experiences Tab & Add Experience Modal with AI button
  console.log('Testing Experiences Tab & AI Suggestion Button...');
  const expTab = page.locator('.dash-nav-item, button, a').filter({ hasText: /^Experience/i }).first();
  if (await expTab.isVisible()) {
    await expTab.click();
    await page.waitForTimeout(600);

    const addExpBtn = page.locator('button').filter({ hasText: /Add Experience/i }).first();
    if (await addExpBtn.isVisible()) {
      await addExpBtn.click();
      await page.waitForTimeout(500);
      const modal = page.locator('.modal, .dash-modal, [role="dialog"]').first();
      if (!await modal.isVisible()) {
        issues.push({ type: 'UI_INTERACTION_ERROR', tab: 'Experience', error: 'Add Experience modal did not open' });
      } else {
        // Check AI Suggestions button
        const aiBtn = modal.locator('.btn-ai-suggest, button:has-text("AI Suggestions")').first();
        if (!await aiBtn.isVisible()) {
          issues.push({ type: 'UI_INTERACTION_ERROR', tab: 'Experience', error: 'AI Suggestions button not visible in Experience modal' });
        } else {
          // Fill title and company to test AI suggestion
          const titleInput = modal.locator('input[name="title"], input#exp-title, input[placeholder*="Senior"]').first();
          if (await titleInput.isVisible()) {
            await titleInput.fill('Senior .NET Backend Developer');
          }
          await aiBtn.click();
          await page.waitForTimeout(2000);
          console.log('AI suggestion clicked, checking response...');
        }
        const cancelBtn = modal.locator('button').filter({ hasText: /Cancel|Close/i }).first();
        if (await cancelBtn.isVisible()) await cancelBtn.click();
        await page.waitForTimeout(400);
      }
    }
  }

  // Test Skills Tab
  console.log('Testing Skills Tab...');
  const skillTab = page.locator('.dash-nav-item, button, a').filter({ hasText: /^Skills/i }).first();
  if (await skillTab.isVisible()) {
    await skillTab.click();
    await page.waitForTimeout(600);
  }

  // Test Appearance Tab
  console.log('Testing Appearance Tab...');
  const appTab = page.locator('.dash-nav-item, button, a').filter({ hasText: /^Appearance/i }).first();
  if (await appTab.isVisible()) {
    await appTab.click();
    await page.waitForTimeout(600);
  }

  console.log('4. Auditing CV Builder Workspace...');
  await page.goto('http://localhost:4200/cv/create?template=classic-ats', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  // Check section toggles
  const sectionHeaders = page.locator('.srow__main');
  const count = await sectionHeaders.count();
  console.log(`Found ${count} CV section headers in workspace.`);
  if (count === 0) {
    issues.push({ type: 'CV_WORKSPACE_ERROR', error: 'No CV section headers found in workspace.' });
  }

  console.log('5. Auditing Mobile Responsiveness on 375px width...');
  await page.setViewportSize({ width: 375, height: 812 });

  const mobileCheckUrls = [
    '/',
    `/portfolio/${userId}`,
    '/dashboard',
    '/cv/my-cvs',
    '/cv/create?template=classic-ats'
  ];

  for (const mUrl of mobileCheckUrls) {
    await page.goto(`http://localhost:4200${mUrl}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);

    // Check horizontal scroll overflow
    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });

    if (hasHorizontalOverflow) {
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
      issues.push({
        type: 'RESPONSIVE_OVERFLOW',
        url: mUrl,
        scrollWidth,
        clientWidth,
        diff: scrollWidth - clientWidth
      });
    }
  }

  await browser.close();

  console.log('\n=== AUDIT RESULTS ===');
  console.log('Total issues found:', issues.length);
  console.log(JSON.stringify(issues, null, 2));
}

deepAudit().catch(console.error);
