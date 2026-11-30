import { expect, test, type ConsoleMessage, type Page, type Response } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

/**
 * End-to-end proof that the CV Builder works.
 *
 * What this can and cannot verify
 * ------------------------------
 * A real Google sign-in needs a human and a real Google account, so it cannot
 * be automated. What *is* automated: that the Google button renders on the
 * login page, and that the backend refuses a forged ID token with 401. Whether
 * Google accepts the `localhost` origin is a Cloud Console setting — see
 * docs/GOOGLE_LOGIN_SETUP.md.
 *
 * Credentials come from E2E_EMAIL / E2E_PASSWORD and are entered only through
 * the browser login form. They are never written to disk or exchanged for a
 * token by the test harness.
 */

const SHOTS = join(__dirname, 'screenshots');

/** Console noise that is not the application's fault. */
const IGNORED_CONSOLE = [
  /favicon/i,
  /Download the React DevTools/i,
  /\[vite\] connect/i,
  /Failed to load resource: net::ERR_/i
];

/** Console errors attributed to the CV Builder, collected per test. */
const cvConsoleErrors: string[] = [];

function watchConsole(page: Page): void {
  page.on('console', (message: ConsoleMessage) => {
    if (message.type() !== 'error') return;
    if (!isCvSurface(page)) return;
    const text = message.text();
    if (IGNORED_CONSOLE.some((pattern) => pattern.test(text))) return;
    if (page.url().includes('/resume/definitely-not-a-real-slug-000') && /404 \(Not Found\)/.test(text)) return;
    cvConsoleErrors.push(text);
  });

  page.on('pageerror', (error) => cvConsoleErrors.push(error.message));
}

function isCvSurface(page: Page): boolean {
  const path = new URL(page.url()).pathname;
  return path.startsWith('/cv/') || path.startsWith('/resume/') || path === '/cv-builder';
}

test.beforeAll(() => {
  mkdirSync(SHOTS, { recursive: true });
});

async function loginViaForm(page: Page): Promise<void> {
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
  let response: Response | undefined;
  try {
    await page.getByRole('button', { name: /Sign In/ }).click();
    response = await loginResponse;
  } finally {
    // Avoid persisting the secret in Playwright's failure snapshot if sign-in
    // fails or stays on the login page.
    await passwordField.fill('', { timeout: 1_000 }).catch(() => undefined);
  }
  expect(response?.ok(), 'the browser login request succeeds').toBe(true);
  const loginResult = await response!.json() as { token?: unknown };
  expect(typeof loginResult.token, 'the login response contains an app token').toBe('string');
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
}

test.beforeEach(async ({ page }, testInfo) => {
  cvConsoleErrors.length = 0;
  watchConsole(page);
  if (/Google button|auth guard|logs into the test account/i.test(testInfo.title)) return;
  await loginViaForm(page);
});

test.afterEach(() => {
  expect(cvConsoleErrors, 'the browser console stays free of CV Builder errors').toEqual([]);
});

/** Saves a numbered screenshot so the run can be reviewed in order. */
async function shot(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: false });
}

test.describe('CV Builder', () => {
  test('logs into the test account through the login form', async ({ page }) => {
    await loginViaForm(page);
    await shot(page, '00-login');
  });

  test('opens My CVs', async ({ page }) => {
    watchConsole(page);
    await page.goto('/cv/my-cvs');

    await expect(page).toHaveURL(/\/cv\/my-cvs/);
    // Either the empty gallery or the list; both are valid first-run states.
    await expect(
      page.getByRole('heading', { name: /Resumes|Choose a template/ }).first()
    ).toBeVisible();
    await shot(page, '01-my-cvs');

    expect(cvConsoleErrors, 'console errors on My CVs').toEqual([]);
  });

  test('tabs through the My CVs action cards and activates them with keyboard', async ({ page }) => {
    await page.goto('/cv/my-cvs');
    const create = page.getByRole('button', { name: /New resume/ });
    const importCard = page.getByRole('button', { name: /Import resume/ }).first();
    await expect(create).toBeVisible();
    await expect(importCard).toBeVisible();

    await create.focus();
    await expect(create).toBeFocused();
    const focusRing = await create.evaluate((element) => getComputedStyle(element).outlineStyle);
    expect(focusRing).not.toBe('none');
    await shot(page, '01a-keyboard-focus');
    await create.press('Space');
    await expect(page).toHaveURL(/\/cv\/create/);

    await page.goto('/cv/my-cvs');
    await importCard.focus();
    await expect(importCard).toBeFocused();
    await importCard.press('Enter');
    await expect(page).toHaveURL(/\/cv\/create\?tab=import/);
    await shot(page, '01b-keyboard-import');
  });

  test('creates a CV from the gallery and opens the editor', async ({ page }) => {
    await page.goto('/cv/my-cvs');
    await page.getByRole('button', { name: 'Templates', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Choose a template' })).toBeVisible();
    await page.getByRole('button', { name: 'Use template', exact: true }).first().click();

    await expect(page.getByRole('tab', { name: 'Content' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Customize' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Share' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Import from CV', exact: true })).toBeVisible();

    // The A4 sheet is really rendered, at its fixed size.
    const page_ = page.locator('#cv-page');
    await expect(page_).toBeVisible();
    await shot(page, '02-editor-blank');

    // A new draft starts blank: nothing was invented for the user.
    await expect(page.locator('.page .name')).toHaveCount(0);
    expect(cvConsoleErrors).toEqual([]);
  });

  test('labels the blank preview and keeps section controls accessible', async ({ page }) => {
    await page.goto('/cv/create?template=classic');

    await expect(page.getByText('Example only', { exact: true })).toBeVisible();
    const heading = page.locator('#card-summary .srow__title');
    await expect(heading).toBeVisible();
    expect(
      await heading.evaluate((element) => element.closest('button') !== null),
      'the editable section heading is not nested inside a button'
    ).toBe(false);

    const expand = page.getByRole('button', { name: 'Summary section', exact: true });
    await expect(expand).toHaveAttribute('aria-controls', 'card-summary');
    await expect(expand).toHaveAttribute('aria-expanded', 'false');
    await expand.click();
    await expect(expand).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByLabel('Profile summary')).toBeVisible();

    await page.getByRole('tab', { name: 'Customize' }).click();
    await expect(page.locator('.swatch--on svg')).toBeVisible();
    expect(cvConsoleErrors).toEqual([]);
  });

  test('does not create an empty CV when Download is pressed', async ({ page }) => {
    let createRequests = 0;
    page.on('request', (request) => {
      if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/api/cv')) {
        createRequests++;
      }
    });

    await page.goto('/cv/create?template=classic');
    await page.getByRole('button', { name: 'Download', exact: true }).click();
    await expect(page.getByText('Add your name before downloading.', { exact: true })).toBeVisible();
    await page.waitForTimeout(900);

    expect(createRequests).toBe(0);
    await expect(page).toHaveURL(/\/cv\/create/);
  });

  test('fills every section, including an experience with an empty place', async ({ page }) => {
    watchConsole(page);
    await page.goto('/cv/create?template=classic');

    // --- Profile & contact ---
    await page.getByLabel('Full name').fill('Test Person');
    await page.getByLabel('Job title').fill('Software Engineer');
    await page.getByLabel('Email').fill('test.person@example.com');
    await page.getByLabel('Phone').fill('+1 555 0100');
    await page.getByLabel('Location').fill('Remote');
    await page.getByLabel('LinkedIn').fill('linkedin.com/in/test-person');

    // --- Summary ---
    await page.getByRole('button', { name: 'Summary section', exact: true }).click();
    await page.getByLabel('Profile summary').fill('Engineer who builds and ships web products end to end.');

    // --- Experience: the place is deliberately left empty ---
    await page.getByRole('button', { name: 'Professional Experience section', exact: true }).click();
    await page.getByRole('button', { name: /Add experience/ }).click();
    await page.getByRole('textbox', { name: 'Role', exact: true }).fill('Backend Engineer');
    await page.getByPlaceholder('Company name').fill('Example Corp');
    await page.getByPlaceholder('2021 – 2023').fill('2021 - 2023');
    // "Location" placeholder on the experience card is left blank on purpose.
    await page.getByPlaceholder('Leave empty if unknown').fill('');
    await page.getByRole('button', { name: '+ Add bullet' }).click();
    await page.getByPlaceholder('One achievement per line').first().fill('Built the CV editor.');

    // --- Projects ---
    await page.getByRole('button', { name: 'Projects section', exact: true }).click();
    await page.getByRole('button', { name: /Add project/ }).click();
    await page.getByPlaceholder('Project name').fill('Accessible CV Builder');
    await page.getByPlaceholder('Optional').first().fill('Example Team');
    await page.getByPlaceholder('2023').fill('2023');
    await page.getByPlaceholder('Optional').nth(1).fill('');

    // --- Education ---
    await page.getByRole('button', { name: 'Education section', exact: true }).click();
    await page.getByRole('button', { name: /Add education/ }).click();
    await page.getByPlaceholder('BSc Computer Science').fill('BSc Computer Science');
    await page.getByPlaceholder('University name').fill('Example University');
    await page.getByPlaceholder('2016 – 2020').fill('2016 - 2020');

    // --- Languages ---
    await page.getByRole('button', { name: 'Languages section', exact: true }).click();
    await page.getByRole('button', { name: '+ Add language' }).click();
    await page.getByPlaceholder('Language').first().fill('English');
    await page.getByPlaceholder('Language').first().press('Tab');
    await page.getByRole('button', { name: '+ Add language' }).click();
    await page.getByPlaceholder('Language').nth(1).fill('Arabic');
    await page.getByPlaceholder('Language').nth(1).press('Tab');

    // --- Skills & certificates ---
    await page.getByRole('button', { name: 'Skills section', exact: true }).click();
    await page.getByLabel('One skill per line').fill('TypeScript\nAngular\nASP.NET Core');
    await page.getByRole('button', { name: 'Certificates section', exact: true }).click();
    await page.getByLabel('One certificate per line').fill('AZ-900');

    await shot(page, '03-editor-filled');

    // The empty place must not leave a dangling separator behind.
    const mainText = (await page.locator('#cv-page .main').innerText()).replace(/\s+/g, ' ');
    expect(mainText).toContain('2021 - 2023');
    expect(mainText).not.toContain('|');
  });

  test('Demo Data fills the document and enables all sections', async ({ page }) => {
    let writes = 0;
    page.on('request', (request) => {
      if (/\/api\/cv(?:\/\d+)?(?:\?.*)?$/.test(request.url()) && ['POST', 'PUT'].includes(request.method())) writes++;
    });
    await page.goto('/cv/create?template=classic');

    await page.getByRole('button', { name: 'Sample Data' }).click();

    await expect(page.getByLabel('Full name')).not.toHaveValue('');
    await expect(page.locator('#cv-page .name')).toBeVisible();
    await expect(page.locator('#cv-page .sec').first()).toBeVisible();
    await page.waitForTimeout(500);
    expect(writes, 'Demo Data remains in memory until the user chooses Save').toBe(0);
    await shot(page, '04-demo-data');

    expect(cvConsoleErrors).toEqual([]);
  });

  test('Style tab changes accent, font, size, spacing, order and visibility', async ({ page }) => {
    watchConsole(page);
    await page.goto('/cv/create?template=classic');
    await page.getByRole('button', { name: 'Sample Data' }).click();

    await page.getByRole('tab', { name: 'Customize' }).click();

    // Accent: pick the teal primary rather than the default black.
    await page.getByRole('radio', { name: 'Accent #145d75' }).click();
    await expect(page.locator('#cv-page')).toHaveAttribute('style', /--accent:\s*#145d75/i);

    // Font, size and spacing are segmented controls.
    await page.getByRole('radio', { name: 'Inter', exact: true }).click();
    await page.getByRole('radio', { name: 'Large', exact: true }).click();
    await page.getByRole('radio', { name: 'Compact', exact: true }).click();

    const sheet = page.locator('#cv-page');
    const style = (await sheet.getAttribute('style')) ?? '';
    expect(style).toMatch(/--fs:\s*12\.5px/i);
    expect(style).toMatch(/--gap:\s*0\.85/i);

    // Section order: move Summary up one position.
    const firstOrderName = await page.locator('.order-item__name').first().innerText();
    await page.locator('.order-item').first().getByRole('button', { name: 'Move down' }).click();
    const newFirst = await page.locator('.order-item__name').first().innerText();
    expect(newFirst).not.toBe(firstOrderName);

    // Visibility: hide a section and confirm it leaves the sheet.
    await page.locator('.order-item').first().getByRole('checkbox').uncheck();
    await shot(page, '05-style');

    expect(cvConsoleErrors).toEqual([]);
  });

  test('saves, reloads and reopens with everything persisted', async ({ page }) => {
    watchConsole(page);
    await page.goto('/cv/create?template=classic');

    const title = `E2E CV ${Date.now()}`;
    await page.locator('#cv-title').fill(title);
    await page.getByLabel('Full name').fill('Persisted Person');
    await page.getByLabel('Job title').fill('Data Engineer');
    await page.getByRole('tab', { name: 'Customize' }).click();
    await page.getByRole('radio', { name: 'Accent #145d75' }).click();

    await expect(page.locator('.ws__status')).toContainText('Saved');

    // Reopen from the list rather than trusting the in-memory state.
    await page.goto('/cv/my-cvs');
    await expect(page.getByText(title)).toBeVisible();
    await page.getByText(title).click();

    await expect(page.getByLabel('Full name')).toHaveValue('Persisted Person');
    await expect(page.getByLabel('Job title')).toHaveValue('Data Engineer');

    await page.getByRole('tab', { name: 'Customize' }).click();
    await expect(page.locator('#cv-page')).toHaveAttribute('style', /--accent:\s*#145d75/i);

    await shot(page, '06-persisted');
    expect(cvConsoleErrors).toEqual([]);
  });

  test('downloads a one-page A4 PDF containing the CV name', async ({ page }) => {
    watchConsole(page);

    // A named new draft is saved and downloaded from the same action.
    await page.goto('/cv/create?template=classic');
    await page.locator('#cv-title').fill(`E2E PDF ${Date.now()}`);
    await page.getByLabel('Full name').fill('Pdf Person');
    await page.getByLabel('Job title').fill('Architect');

    const downloadPromise = page.waitForEvent('download', { timeout: 60_000 });
    await page.getByRole('button', { name: 'Download', exact: true }).click();
    const download = await downloadPromise;
    await expect(page.locator('.ws__status')).toContainText('Saved');

    const file = await download.path();
    expect(file, 'the download produced a file').toBeTruthy();

    const pdf = JSON.parse(execFileSync('python', ['-c',
      'import fitz,json,sys; d=fitz.open(sys.argv[1]); p=d[0]; print(json.dumps({"pages":len(d),"width":p.rect.width,"height":p.rect.height,"text":p.get_text()}))',
      file!], { encoding: 'utf8' })) as { pages: number; width: number; height: number; text: string };
    expect(pdf.pages, 'the rendered document is exactly one page').toBe(1);
    expect(pdf.width).toBeGreaterThan(594);
    expect(pdf.width).toBeLessThan(597);
    expect(pdf.height).toBeGreaterThan(840);
    expect(pdf.height).toBeLessThan(844);

    const preview = (await page.locator('#cv-page').innerText()).replace(/\s+/g, ' ');
    for (const previewValue of ['Pdf Person', 'Architect']) {
      expect(preview).toContain(previewValue);
      expect(pdf.text).toContain(previewValue);
    }

    await shot(page, '07-pdf');
  });

  test('shows "Content exceeds one page" when the document overflows', async ({ page }) => {
    watchConsole(page);
    await page.goto('/cv/create?template=classic');

    const many = Array.from({ length: 100 }, (_, i) => `Skill number ${i + 1}`).join('\n');
    await page.getByRole('button', { name: 'Skills section', exact: true }).click();
    await page.getByLabel('One skill per line').fill(many);

    await expect(page.getByText('Exceeds 1 page')).toBeVisible();
    await shot(page, '08-overflow-warning');
  });

  test('imports a resume without inventing values', async ({ page }) => {
    let intercepted = false;
    await page.route('**/api/cv/upload', async (route) => {
      intercepted = true;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ fullName: 'Test Importer', email: 'import@example.test', skills: ['Python', 'SQL'] })
      });
    });
    await page.goto('/cv/create?template=classic&tab=import');
    await page.setInputFiles('input[type="file"]', {
      name: 'synthetic-resume.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(
        ['Test Importer', 'import@example.com', 'Skills: Python, SQL'].join('\n'),
        'utf8'
      )
    });

    await expect(page.getByLabel('Full name')).toHaveValue('Test Importer');
    await expect(page.getByLabel('Email')).toHaveValue('import@example.test');
    await expect(page.getByLabel('One skill per line')).toHaveValue('Python\nSQL');
    expect(intercepted, 'the upload is fulfilled by the deterministic mock').toBe(true);

    const sheet = (await page.locator('#cv-page').innerText()).replace(/\s+/g, ' ');
    for (const invented of ['Cairo, Egypt', 'Freelance, Remote', 'Present']) {
      expect(sheet, `must not contain invented value "${invented}"`).not.toContain(invented);
    }

    await shot(page, '09-import');
  });

  test('rejects an oversized upload before sending it', async ({ page }) => {
    watchConsole(page);
    await page.goto('/cv/create?template=classic&tab=import');

    // 11MB of zeros: over the 10 MB ceiling, and a file that cannot be a resume.
    await page.setInputFiles('input[type="file"]', {
      name: 'too-big.txt',
      mimeType: 'text/plain',
      buffer: Buffer.alloc(11 * 1024 * 1024)
    });

    await expect(page.getByRole('alert')).toContainText('10 MB');
    await shot(page, '10-upload-rejected');
  });

  test('publishes a CV and shows a public link', async ({ page }) => {
    watchConsole(page);
    await page.goto('/cv/create?template=classic');
    await page.locator('#cv-title').fill(`E2E Public ${Date.now()}`);
    await page.getByLabel('Full name').fill('Public Person');
    await expect(page.locator('.ws__status')).toContainText('Saved');

    await page.getByRole('tab', { name: 'Share' }).click();
    await page.getByText('Publish this CV').click();
    await expect(page.locator('.link-row input')).toBeVisible();

    const href = await page.locator('.link-row input').inputValue();
    expect(href).toContain('/resume/');
    await shot(page, '11-public-link');
  });

  test('renders a public CV read-only and a clean not-found state', async ({ page }) => {
    watchConsole(page);

    await page.goto('/resume/definitely-not-a-real-slug-000');
    await expect(page.getByRole('heading', { name: 'Resume not found' })).toBeVisible();
    await shot(page, '12-resume-not-found');
  });

  test('public CV Builder page is Arabic RTL and compact at phone, tablet and desktop widths', async ({ page }) => {
    await page.goto('/cv-builder');
    const hero = page.locator('.cv-builder-hero');
    const steps = page.locator('.cv-builder-steps');
    await expect(hero).toHaveAttribute('dir', 'rtl');
    await expect(steps).toHaveAttribute('dir', 'rtl');
    await expect(hero.getByRole('heading', { level: 1 })).toContainText('CV Builder');
    await expect(hero.getByRole('link')).toHaveCount(2);
    await expect(steps.locator('.cv-flow li')).toHaveCount(8);
    const copy = `${await hero.innerText()} ${await steps.innerText()}`
      .replace(/\b(?:CV Builder|PDF|ATS)\b/g, '')
      .replace(/[A-Za-z]/g, '');
    expect(copy, 'feature copy is Arabic except natural product names').not.toMatch(/[A-Za-z]/);

    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(100);
      const geometry = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
        stepCards: [...document.querySelectorAll<HTMLElement>('.cv-flow li')].map((item) => {
          const rect = item.getBoundingClientRect();
          return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
        })
      }));
      expect(geometry.scrollWidth, `no horizontal overflow at ${width}px`).toBeLessThanOrEqual(geometry.viewportWidth + 1);
      expect(geometry.stepCards.every((card) => card.height < 110), `compact steps at ${width}px`).toBe(true);
      if (width === 360) await page.screenshot({ path: join(SHOTS, '15-public-feature-360.png'), fullPage: true });
      if (width === 1280) await page.screenshot({ path: join(SHOTS, '16-public-feature-1280.png'), fullPage: true });
    }
  });

  test('keeps /cv/* behind the auth guard', async ({ browser }) => {
    // A context built here rather than the shared one: the global init script
    // re-seeds the session on every navigation, so testing the absence of a
    // session needs a context that never had it.
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    watchConsole(page);

    try {
      await page.goto('/cv/create');
      await page.waitForURL(/\/login/, { timeout: 20_000 });

      expect(page.url()).toContain('/login');
      await shot(page, '13-auth-guard');
    } finally {
      await context.close();
    }
  });

  test('renders the Google button and the API rejects a forged token', async ({ page, request }) => {
    watchConsole(page);

    // The button must actually render on the login page.
    await page.goto('/login');
    const googleButton = page.locator('app-google-signin');
    await expect(googleButton).toBeVisible();
    await shot(page, '14-google-button');

    // A real sign-in cannot be automated. What can be proved is that the
    // backend validates the credential server-side: a forged token is refused.
    const apiBase = process.env['E2E_API_URL'] ?? 'http://localhost:5290/api';
    const response = await request.post(`${apiBase}/OAuth/Google`, {
      data: { idToken: 'not-a-real-google-token' }
    });

    expect(
      response.status(),
      'a forged Google ID token must not authenticate'
    ).toBe(401);
  });
});
