import { chromium } from 'playwright';
import path from 'path';

const ARTIFACT_DIR = 'C:/Users/MOHAMMED/.gemini/antigravity/brain/149a6ef9-4a62-4325-928c-3ffee440dea7';

async function runAudit() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1.5
  });
  const page = await context.newPage();

  console.log('1. Loading Arabic Portfolio...');
  await page.goto('http://localhost:4200/portfolio/mohammedzaghlouldev', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'mohammedzaghlouldev_portfolio_ar.png'), fullPage: true });
  console.log('Saved mohammedzaghlouldev_portfolio_ar.png');

  console.log('2. Loading English Portfolio...');
  await page.goto('http://localhost:4200/portfolio/mohammedzaghlouldev?lang=en', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'mohammedzaghlouldev_portfolio_en.png'), fullPage: true });
  console.log('Saved mohammedzaghlouldev_portfolio_en.png');

  console.log('3. Opening Certificate Modal...');
  const viewCertBtn = page.locator('.cert-timeline-card .btn-primary').first();
  if (await viewCertBtn.isVisible()) {
    await viewCertBtn.click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'mohammedzaghlouldev_cert_modal.png') });
    console.log('Saved mohammedzaghlouldev_cert_modal.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }

  console.log('3.5. Capturing Projects Section & Details...');
  await page.goto('http://localhost:4200/portfolio/mohammedzaghlouldev#projects', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const projectsSection = page.locator('#projects');
  if (await projectsSection.isVisible()) {
    await projectsSection.screenshot({ path: path.join(ARTIFACT_DIR, 'mohammedzaghlouldev_projects_section.png') });
    console.log('Saved mohammedzaghlouldev_projects_section.png');
  }

  // Click on the first project card or details link
  const firstProjectDetailsBtn = page.locator('.project-card a[href*="/project/"], .project-card button, .project-card').first();
  if (await firstProjectDetailsBtn.isVisible()) {
    await firstProjectDetailsBtn.click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'mohammedzaghlouldev_project_details.png'), fullPage: true });
    console.log('Saved mohammedzaghlouldev_project_details.png');
  }

  console.log('4. Loading Public ATS Resume...');
  await page.goto('http://localhost:4200/resume/mohammed-zaghloul', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'mohammedzaghlouldev_ats_resume.png'), fullPage: true });
  console.log('Saved mohammedzaghlouldev_ats_resume.png');

  console.log('5. Testing Login & Dashboard...');
  await page.goto('http://localhost:4200/login', { waitUntil: 'networkidle' });
  await page.waitForSelector('input[name="email"], input[type="email"]');
  await page.fill('input[name="email"], input[type="email"]', 'mohammedzaghlouldev@gmail.com');
  await page.fill('input[name="password"], input[type="password"]', process.env.E2E_PASSWORD ?? '');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(2000);
  console.log('Current URL after login:', page.url());
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'mohammedzaghlouldev_dashboard.png'), fullPage: true });
  console.log('Saved mohammedzaghlouldev_dashboard.png');

  await browser.close();
  console.log('All audits completed successfully!');
}

runAudit().catch(err => {
  console.error('Audit failed:', err);
  process.exit(1);
});
