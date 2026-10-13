import { expect, test } from '@playwright/test';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { injectAxe, checkA11y } from '@axe-core/playwright';

const SHOTS = join(__dirname, 'screenshots', 'cv-builder-template-capabilities');

test.beforeAll(() => {
  mkdirSync(SHOTS, { recursive: true });
});

async function loginViaForm(page: any): Promise<void> {
  const email = process.env['E2E_EMAIL'];
  const password = process.env['E2E_PASSWORD'];
  expect(email, 'E2E_EMAIL is provided by the isolated test harness').toMatch(/^e2e\+/);
  expect(password, 'E2E_PASSWORD is provided by the isolated test harness').toBeTruthy();
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email!);
  const passwordField = page.getByRole('textbox', { name: 'Password' });
  await passwordField.fill(password!);
  const loginResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname.toLowerCase().endsWith('/oauth/login') &&
    response.request().method() === 'POST', { timeout: 20_000 });
  let response: any;
  try {
    await page.getByRole('button', { name: /Sign In/ }).click();
    response = await loginResponse;
  } finally {
    await passwordField.fill('', { timeout: 1_000 }).catch(() => undefined);
  }
  expect(response?.ok(), 'the browser login request succeeds').toBe(true);
  const loginResult = await response!.json() as { token?: unknown };
  expect(typeof loginResult.token, 'the login response contains an app token').toBe('string');
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
}

async function fillProfileBasics(page: any) {
  await page.getByLabel('Full name').fill('Test User');
  await page.getByLabel('Job title').fill('Software Engineer');
  await page.getByLabel('Email').fill('test@example.com');
  await page.getByLabel('Phone').fill('+1 555 0100');
  await page.getByLabel('Location').fill('Remote');
}

async function addDetail(page: any, detailName: string) {
  await page.getByRole('button', { name: 'Add details' }).click();
  await page.locator('.pcard__picker-item', { hasText: detailName }).click();
  await expect(page.getByRole('button', { name: 'Add details' })).toBeVisible();
}

async function addLink(page: any, typeName: string, value: string) {
  await page.getByRole('button', { name: 'Add a link' }).click();
  await page.locator('.pcard__picker-item', { hasText: typeName }).click();
  // Wait for the link row to appear and fill the value
  const row = page.locator('.pcard__link-row').last();
  await row.locator('.field__input').first().fill(value);
}

async function switchTemplate(page: any, templateName: string) {
  await page.getByRole('tab', { name: 'Customize' }).click();
  // The template picker uses the template's display name
  await page.locator('.tpick__item:has(.tpick__name:has-text("' + templateName + '"))').click();
  await page.getByRole('tab', { name: 'Content' }).click();
}

test.describe('CV Builder - Template Capabilities', () => {
  test.beforeEach(async ({ page }) => {
    await loginViaForm(page);
  });

  test('Profile card shows photo section with fixture-photo template', async ({ page }) => {
    await page.goto('/cv/create?template=fixture-photo');
    await fillProfileBasics(page);

    // Photo section should be visible
    await expect(page.locator('.pcard__photo')).toBeVisible();
    await expect(page.locator('.pcard__photo .field__label')).toContainText('Photo');
    await page.screenshot({ path: join(SHOTS, '01-profile-with-photo.png'), fullPage: true });
  });

  test('Profile card hides photo section with fixture-plain template', async ({ page }) => {
    await page.goto('/cv/create?template=fixture-plain');
    await fillProfileBasics(page);

    // Photo section should NOT be visible
    await expect(page.locator('.pcard__photo')).not.toBeVisible();
    await page.screenshot({ path: join(SHOTS, '02-profile-without-photo.png'), fullPage: true });
  });

  test('Personal details and links are added and shown per template manifest', async ({ page }) => {
    await page.goto('/cv/create?template=fixture-photo');
    await fillProfileBasics(page);

    // Add personal details
    await addDetail(page, 'Nationality');
    await addDetail(page, 'Date of birth');
    await addDetail(page, 'Passport or ID');

    // Fill detail values - they're in .field__input under the detail labels
    await page.locator('.field__label:has-text("Nationality") + .field__control .field__input').fill('French');
    await page.locator('.field__label:has-text("Date of birth") + .field__control .field__input').fill('1990-01-01');
    await page.locator('.field__label:has-text("Passport or ID") + .field__control .field__input').fill('FR123456');

    // Add links
    await addLink(page, 'LinkedIn', 'linkedin.com/in/testuser');
    await addLink(page, 'GitHub', 'github.com/testuser');
    await addLink(page, 'Website', 'example.com');
    await addLink(page, 'Portfolio', 'portfolio.com');

    // Check link count shows
    await expect(page.locator('.hint')).toContainText('Using 4 of 6 links');

    await page.screenshot({ path: join(SHOTS, '03-details-and-links.png'), fullPage: true });
  });

  test('Link picker opens and shows searchable list', async ({ page }) => {
    await page.goto('/cv/create?template=fixture-photo');
    await fillProfileBasics(page);

    await page.getByRole('button', { name: 'Add a link' }).click();
    await expect(page.locator('.pcard__picker')).toBeVisible();
    await expect(page.locator('.pcard__picker-search')).toBeVisible();

    // Search for a type
    await page.locator('.pcard__picker-search').fill('git');
    await expect(page.locator('.pcard__picker-item:has-text("GitHub")')).toBeVisible();
    await expect(page.locator('.pcard__picker-item:has-text("GitLab")')).toBeVisible();

    await page.screenshot({ path: join(SHOTS, '04-link-picker-open.png'), fullPage: true });
  });

  test('Switching to no-photo template hides photo but keeps data', async ({ page }) => {
    await page.goto('/cv/create?template=fixture-photo');
    await fillProfileBasics(page);

    // Upload a photo (use a tiny synthetic image)
    const photoInput = page.locator('.pcard__photo-upload input[type="file"]');
    await photoInput.setInputFiles({
      name: 'test-photo.png',
      mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
    });

    // Wait for crop and save
    await expect(page.locator('.pcard__crop')).toBeVisible();
    await page.getByRole('button', { name: /Save photo/ }).click();
    await expect(page.locator('.pcard__photo .pcard__photo-thumb')).toBeVisible();

    // Add a detail that fixture-plain doesn't show
    await addDetail(page, 'Nationality');
    await page.locator('.field__label:has-text("Nationality") + .field__control .field__input').fill('French');

    // Switch to fixture-plain (no photo, no details, 2 links)
    await switchTemplate(page, 'Fixture Plain');

    // Toast notice should appear
    await expect(page.locator('.toast')).toContainText(/photo|detail|doesn't show|kept/i);

    // Photo should be hidden
    await expect(page.locator('.pcard__photo')).not.toBeVisible();

    // Nationality should be in hidden group
    await expect(page.locator('.pcard__notshown')).toBeVisible();
    await page.locator('.pcard__notshown-head').click();
    await expect(page.locator('.pcard__notshown .field__label:has-text("Nationality")')).toBeVisible();

    await page.screenshot({ path: join(SHOTS, '05-switched-to-plain.png'), fullPage: true });
  });

  test('Switching back to photo template restores photo and details', async ({ page }) => {
    await page.goto('/cv/create?template=fixture-photo');
    await fillProfileBasics(page);

    // Upload photo
    const photoInput = page.locator('.pcard__photo-upload input[type="file"]');
    await photoInput.setInputFiles({
      name: 'test-photo.png',
      mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
    });
    await expect(page.locator('.pcard__crop')).toBeVisible();
    await page.getByRole('button', { name: /Save photo/ }).click();
    await expect(page.locator('.pcard__photo .pcard__photo-thumb')).toBeVisible();

    // Add detail
    await addDetail(page, 'Nationality');
    await page.locator('.field__label:has-text("Nationality") + .field__control .field__input').fill('French');

    // Switch to plain
    await switchTemplate(page, 'Fixture Plain');
    await expect(page.locator('.pcard__photo')).not.toBeVisible();

    // Switch back to photo
    await switchTemplate(page, 'Fixture Photo');

    // Photo should reappear
    await expect(page.locator('.pcard__photo .pcard__photo-thumb')).toBeVisible();

    // Nationality should be visible again
    await expect(page.locator('.field__label:has-text("Nationality") + .field__control .field__input')).toHaveValue('French');

    await page.screenshot({ path: join(SHOTS, '06-switched-back.png'), fullPage: true });
  });

  test('Adding more links than template max shows warning', async ({ page }) => {
    await page.goto('/cv/create?template=fixture-plain'); // max 2 links
    await fillProfileBasics(page);

    // Add 3 links (max is 2)
    await addLink(page, 'LinkedIn', 'linkedin.com/in/a');
    await addLink(page, 'GitHub', 'github.com/b');
    await addLink(page, 'Website', 'example.com');

    // Warning should show
    await expect(page.locator('.hint--warning')).toContainText(/first 2 links/i);
    await expect(page.locator('.pcard__link-row--hidden')).toHaveCount(1);

    await page.screenshot({ path: join(SHOTS, '07-link-warning.png'), fullPage: true });
  });

  test('PDF download with photo stays one A4 page', async ({ page }) => {
    await page.goto('/cv/create?template=fixture-photo');
    await page.locator('#cv-title').fill(`E2E PDF ${Date.now()}`);
    await fillProfileBasics(page);

    // Upload photo
    const photoInput = page.locator('.pcard__photo-upload input[type="file"]');
    await photoInput.setInputFiles({
      name: 'test-photo.png',
      mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
    });
    await expect(page.locator('.pcard__crop')).toBeVisible();
    await page.getByRole('button', { name: /Save photo/ }).click();
    await expect(page.locator('.pcard__photo .pcard__photo-thumb')).toBeVisible();

    // Save first
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.locator('.ws__status')).toContainText('Saved');

    // Download PDF
    const downloadPromise = page.waitForEvent('download', { timeout: 60_000 });
    await page.getByRole('button', { name: 'Download PDF' }).click();
    const download = await downloadPromise;

    const file = await download.path();
    expect(file).toBeTruthy();

    // Verify PDF is one page A4 using Python/PyMuPDF
    const pdfInfo = JSON.parse(execFileSync('python', ['-c',
      'import fitz,json,sys; d=fitz.open(sys.argv[1]); p=d[0]; print(json.dumps({"pages":len(d),"width":p.rect.width,"height":p.rect.height,"text":p.get_text()}))',
      file!], { encoding: 'utf8' })) as { pages: number; width: number; height: number; text: string };

    expect(pdfInfo.pages, 'PDF must be exactly one page').toBe(1);
    expect(pdfInfo.width).toBeGreaterThan(594);
    expect(pdfInfo.width).toBeLessThan(597);
    expect(pdfInfo.height).toBeGreaterThan(840);
    expect(pdfInfo.height).toBeLessThan(844);
    expect(pdfInfo.text).toContain('Test User');
  });

  test('Old CV with only legacy linkedin field opens correctly', async ({ page }) => {
    // Create a CV via the editor: create a CV, save, then verify the linkedin field works
    await page.goto('/cv/create?template=classic');
    await page.locator('#cv-title').fill('Legacy LinkedIn Test');
    await fillProfileBasics(page);
    await page.getByLabel('LinkedIn').fill('linkedin.com/in/legacyuser');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.locator('.ws__status')).toContainText('Saved');

    // Reload and verify linkedin is still there
    await page.reload();
    await expect(page.getByLabel('LinkedIn')).toHaveValue('linkedin.com/in/legacyuser');

    // Switch template and verify linkedin still works
    await switchTemplate(page, 'Side Panel');
    await expect(page.locator('.contact li:has-text("linkedin.com/in/legacyuser")')).toBeVisible();
  });

  test('Axe accessibility on Profile card', async ({ page }) => {
    await page.goto('/cv/create?template=fixture-photo');
    await fillProfileBasics(page);

    // Open details picker and link picker to test those states too
    await page.getByRole('button', { name: 'Add details' }).click();
    await injectAxe(page);
    await checkA11y(page, '.pcard__picker', {
      detailedReport: true,
      includedImpacts: ['critical', 'serious']
    });

    await page.getByRole('button', { name: 'Add details' }).click(); // close
    await page.getByRole('button', { name: 'Add a link' }).click();
    await injectAxe(page);
    await checkA11y(page, '.pcard__picker', {
      detailedReport: true,
      includedImpacts: ['critical', 'serious']
    });

    // Check the whole profile card
    await injectAxe(page);
    await checkA11y(page, '.pcard', {
      detailedReport: true,
      includedImpacts: ['critical', 'serious']
    });
  });

  test('Screenshot at 1440x900 and 360x800', async ({ page }) => {
    await page.goto('/cv/create?template=fixture-photo');
    await fillProfileBasics(page);
    await addDetail(page, 'Nationality');
    await page.locator('.field__label:has-text("Nationality") + .field__control .field__input').fill('French');
    await addLink(page, 'LinkedIn', 'linkedin.com/in/testuser');
    await addLink(page, 'GitHub', 'github.com/testuser');

    // Desktop screenshot
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(200);
    await page.screenshot({ path: join(SHOTS, '12-profile-1440x900.png'), fullPage: true });

    // Mobile screenshot
    await page.setViewportSize({ width: 360, height: 800 });
    await page.waitForTimeout(200);
    await page.screenshot({ path: join(SHOTS, '13-profile-360x800.png'), fullPage: true });

    // Screenshot with link picker open
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: 'Add a link' }).click();
    await page.screenshot({ path: join(SHOTS, '14-link-picker-1440x900.png'), fullPage: true });
  });

  test('Notice after switching templates', async ({ page }) => {
    await page.goto('/cv/create?template=fixture-photo');
    await fillProfileBasics(page);

    // Upload photo
    const photoInput = page.locator('.pcard__photo-upload input[type="file"]');
    await photoInput.setInputFiles({
      name: 'test-photo.png',
      mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
    });
    await expect(page.locator('.pcard__crop')).toBeVisible();
    await page.getByRole('button', { name: /Save photo/ }).click();

    // Add detail
    await addDetail(page, 'Nationality');
    await page.locator('.field__label:has-text("Nationality") + .field__control .field__input').fill('French');

    // Switch to plain template
    await switchTemplate(page, 'Fixture Plain');

    // Toast notice should appear
    await expect(page.locator('.toast')).toContainText(/doesn't show|kept/i);
    await page.screenshot({ path: join(SHOTS, '11-notice-switch.png'), fullPage: true });
  });
});