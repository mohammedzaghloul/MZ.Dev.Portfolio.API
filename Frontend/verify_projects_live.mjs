import { chromium } from '@playwright/test';
import path from 'path';

const outDir = 'C:/Users/MOHAMMED/.gemini/antigravity/brain/149a6ef9-4a62-4325-928c-3ffee440dea7';

async function run() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  console.log('Capturing Project 1077 (E-Commerce)...');
  await page.goto('http://localhost:4200/project/ccf97419-e4af-4a23-b0c8-4144fff634b5/1077?lang=ar', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(outDir, 'project_ecommerce_detail_live.png') });

  console.log('Capturing Project 1078 (Portfolio & ATS CV)...');
  await page.goto('http://localhost:4200/project/ccf97419-e4af-4a23-b0c8-4144fff634b5/1078?lang=ar', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(outDir, 'project_portfolio_detail_live.png') });

  console.log('Capturing Main Portfolio...');
  await page.goto('http://localhost:4200/portfolio/mohammedzaghlouldev?lang=ar', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: path.join(outDir, 'mohammedzaghlouldev_portfolio_full_live.png') });

  await browser.close();
  console.log('Done verifying live portfolio project details!');
}

run().catch(console.error);
