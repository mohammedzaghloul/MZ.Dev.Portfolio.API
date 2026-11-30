import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

const TARGET_DIR_FRONTEND = 'H:/All-Project/Portfolio-v2/Frontend/public/projects';
const TARGET_DIR_BACKEND = 'H:/All-Project/Portfolio-v2/backend/Link.Dev.Portfolio.Api/wwwroot/projects';
const ARTIFACT_DIR = 'C:/Users/MOHAMMED/.gemini/antigravity/brain/149a6ef9-4a62-4325-928c-3ffee440dea7';

async function capture() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1.5
  });
  const page = await context.newPage();

  async function saveScreenshot(filename, fullPage = false) {
    const p1 = path.join(TARGET_DIR_FRONTEND, filename);
    const p2 = path.join(TARGET_DIR_BACKEND, filename);
    const p3 = path.join(ARTIFACT_DIR, filename);
    await page.screenshot({ path: p1, fullPage });
    fs.copyFileSync(p1, p2);
    fs.copyFileSync(p1, p3);
    console.log(`Saved screenshot: ${filename}`);
  }

  // 1. School Management System Frontend
  console.log('Capturing School Management System on http://localhost:3000...');
  try {
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(2000);
    await saveScreenshot('school-management-system-live.png', false);
  } catch (err) {
    console.warn('School frontend capture error:', err.message);
  }

  // 2. School Management System Swagger API
  console.log('Capturing School Management Swagger on http://localhost:5033/swagger...');
  try {
    await page.goto('http://localhost:5033/swagger/index.html', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(2000);
    await saveScreenshot('school-management-swagger.png', false);
  } catch (err) {
    console.warn('School swagger capture error:', err.message);
  }

  // 3. ShopHub E-Commerce Storefront
  console.log('Capturing ShopHub Home on http://localhost:8085...');
  try {
    await page.goto('http://localhost:8085', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(2000);
    await saveScreenshot('ecommerce-store-live.png', false);
  } catch (err) {
    console.warn('ShopHub home capture error:', err.message);
  }

  // 4. ShopHub Products Catalog
  console.log('Capturing ShopHub Products on http://localhost:8085/products.html...');
  try {
    await page.goto('http://localhost:8085/products.html', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(2000);
    await saveScreenshot('ecommerce-catalog-live.png', false);
  } catch (err) {
    console.warn('ShopHub products capture error:', err.message);
  }

  // 4.5. ShopHub Product Details & Cart
  console.log('Capturing ShopHub Product Details on http://localhost:8085/product.html?id=1...');
  try {
    await page.goto('http://localhost:8085/product.html?id=1', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(1500);
    await saveScreenshot('ecommerce-product-details-live.png', false);

    const addBtn = page.locator('button:has-text("Add to cart")').first();
    if (await addBtn.isVisible()) {
      await addBtn.click();
      await page.waitForTimeout(500);
    }
    await page.goto('http://localhost:8085/cart.html', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(1500);
    await saveScreenshot('ecommerce-cart-live.png', false);
  } catch (err) {
    console.warn('ShopHub product/cart capture error:', err.message);
  }

  // 5. ShopHub Admin Dashboard
  console.log('Capturing ShopHub Admin on http://localhost:8085/admin.html...');
  try {
    // Fill demo credentials if on login or directly visit admin
    await page.goto('http://localhost:8085/login.html', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(1000);
    const loginBtn = page.locator('button[type="submit"], button:has-text("Sign in")').first();
    if (await loginBtn.isVisible()) {
      await loginBtn.click();
      await page.waitForTimeout(1500);
    }
    await page.goto('http://localhost:8085/admin.html', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(2000);
    await saveScreenshot('ecommerce-admin-live.png', false);
  } catch (err) {
    console.warn('ShopHub admin capture error:', err.message);
  }

  // 6. AqarPlatform Real Estate API Swagger
  console.log('Capturing AqarPlatform Swagger on http://localhost:5186/swagger...');
  try {
    await page.goto('http://localhost:5186/swagger/index.html', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(2000);
    await saveScreenshot('aqar-platform-swagger.png', false);
  } catch (err) {
    console.warn('AqarPlatform swagger capture error:', err.message);
  }

  // 7. Portfolio ATS Builder
  console.log('Capturing ATS Resume on http://localhost:4200/resume/mohammed-zaghloul...');
  try {
    await page.goto('http://localhost:4200/resume/mohammed-zaghloul', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(2000);
    await saveScreenshot('portfolio-ats-live.png', false);
  } catch (err) {
    console.warn('Portfolio ATS capture error:', err.message);
  }

  await browser.close();
  console.log('Done capturing live running projects!');
}

capture().catch(console.error);
