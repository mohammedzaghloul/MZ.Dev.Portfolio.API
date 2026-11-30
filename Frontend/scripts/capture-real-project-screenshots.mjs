import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

const TARGET_DIR = 'H:/All-Project/Portfolio-v2/backend/Link.Dev.Portfolio.Api/wwwroot/projects';
const FRONTEND_DIR = 'H:/All-Project/Portfolio-v2/Frontend/public/projects';

if (!fs.existsSync(TARGET_DIR)) fs.mkdirSync(TARGET_DIR, { recursive: true });
if (!fs.existsSync(FRONTEND_DIR)) fs.mkdirSync(FRONTEND_DIR, { recursive: true });

async function capture() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1.5
  });
  const page = await context.newPage();

  // 1. E-Commerce CozaStore
  console.log('Capturing CozaStore E-Commerce...');
  await page.goto('file:///H:/All-Project/Project/cozastore-1.0.0/cozastore-1.0.0/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(1000);
  const ecommerceThumb = path.join(TARGET_DIR, 'ecommerce-showcase.png');
  await page.screenshot({ path: ecommerceThumb });
  fs.copyFileSync(ecommerceThumb, path.join(FRONTEND_DIR, 'ecommerce-showcase.png'));
  console.log('Saved ecommerce-showcase.png');

  // CozaStore Product Detail / Shop
  console.log('Capturing CozaStore Shop...');
  await page.goto('file:///H:/All-Project/Project/cozastore-1.0.0/cozastore-1.0.0/product.html', { waitUntil: 'load' });
  await page.waitForTimeout(1000);
  const ecommerceShop = path.join(TARGET_DIR, 'ecommerce-shop.png');
  await page.screenshot({ path: ecommerceShop });
  fs.copyFileSync(ecommerceShop, path.join(FRONTEND_DIR, 'ecommerce-shop.png'));
  console.log('Saved ecommerce-shop.png');

  // 2. .Net Web Project Storefront & Admin
  console.log('Capturing .Net Website Storefront...');
  await page.goto('file:///H:/All-Project/website/.Net_project/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(1000);
  const dotnetStore = path.join(TARGET_DIR, 'dotnet-ecommerce-store.png');
  await page.screenshot({ path: dotnetStore });
  fs.copyFileSync(dotnetStore, path.join(FRONTEND_DIR, 'dotnet-ecommerce-store.png'));
  console.log('Saved dotnet-ecommerce-store.png');

  console.log('Capturing .Net Website Admin Dashboard...');
  await page.goto('file:///H:/All-Project/website/.Net_project/admin.html', { waitUntil: 'load' });
  await page.waitForTimeout(1000);
  const dotnetAdmin = path.join(TARGET_DIR, 'dotnet-ecommerce-admin.png');
  await page.screenshot({ path: dotnetAdmin });
  fs.copyFileSync(dotnetAdmin, path.join(FRONTEND_DIR, 'dotnet-ecommerce-admin.png'));
  console.log('Saved dotnet-ecommerce-admin.png');

  // 3. Kaira Fashion Storefront
  console.log('Capturing Kaira Luxury Storefront...');
  await page.goto('file:///H:/All-Project/Project/kaira-1.0.0/kaira-1.0.0/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(1000);
  const kairaThumb = path.join(TARGET_DIR, 'kaira-store.png');
  await page.screenshot({ path: kairaThumb });
  fs.copyFileSync(kairaThumb, path.join(FRONTEND_DIR, 'kaira-store.png'));
  console.log('Saved kaira-store.png');

  // 4. Portfolio & ATS CV Platform
  console.log('Capturing ATS Resume Platform...');
  await page.goto('http://localhost:4200/resume/mohammed-zaghloul', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const atsPlatform = path.join(TARGET_DIR, 'portfolio-ats-platform.png');
  await page.screenshot({ path: atsPlatform });
  fs.copyFileSync(atsPlatform, path.join(FRONTEND_DIR, 'portfolio-ats-platform.png'));
  console.log('Saved portfolio-ats-platform.png');

  // 5. School Management System
  console.log('Capturing School Management Frontend...');
  await page.goto('file:///H:/All-Project/API/School/frontend/dist/school-management/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(1000);
  const schoolThumb = path.join(TARGET_DIR, 'school-management-system.png');
  await page.screenshot({ path: schoolThumb });
  fs.copyFileSync(schoolThumb, path.join(FRONTEND_DIR, 'school-management-system.png'));
  console.log('Saved school-management-system.png');

  await browser.close();
  console.log('All real project screenshots captured!');
}

capture().catch(err => {
  console.error('Capture failed:', err);
  process.exit(1);
});
