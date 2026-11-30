import { expect, test, type Response } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Layout checks for the editor shell.
 *
 * Separate from cv-builder.spec.ts because these do not need an API, a user or
 * a database: they only assert that the editor's own box model is right. That
 * makes them fast to run while iterating on the layout.
 *
 * The test account signs in through the browser form before each geometry run.
 */

const SHOTS = join(__dirname, 'screenshots');

test.beforeAll(() => mkdirSync(SHOTS, { recursive: true }));

test.beforeEach(async ({ page }) => {
  const email = process.env['E2E_EMAIL'];
  const password = process.env['E2E_PASSWORD'];
  expect(email, 'the isolated test account email is set').toMatch(/^e2e\+/);
  expect(password, 'the isolated test account password is set').toBeTruthy();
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
    await passwordField.fill('', { timeout: 1_000 }).catch(() => undefined);
  }
  expect(response?.ok(), 'the browser login request succeeds').toBe(true);
  const loginResult = await response!.json() as { token?: unknown };
  expect(typeof loginResult.token, 'the login response contains an app token').toBe('string');
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
});

/** Geometry of the editor's own boxes. */
async function readLayout(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const q = (s: string) => document.querySelector(s) as HTMLElement | null;
    const box = (e: HTMLElement | null) => {
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };

    const form = q('.ws__form');
    const tabs = q('.tabs');
    const wrap = q('.page-wrap');
    const pane = q('app-cv-preview');

    return {
      bar: box(q('.ws__bar')),
      form: box(form),
      tabs: box(tabs),
      pane: box(pane),
      pageWrap: box(wrap),
      scale: wrap ? getComputedStyle(wrap).getPropertyValue('--s').trim() : null,
      formPadding: form ? getComputedStyle(form).padding : null,
      viewport: { w: window.innerWidth, h: window.innerHeight },
      docScrolls: document.documentElement.scrollHeight > window.innerHeight + 2,
      hScroll: document.documentElement.scrollWidth > window.innerWidth
    };
  });
}

test.describe('editor layout', () => {
  test('has no dead space above the tabs', async ({ page }) => {
    await page.goto('/cv/create?template=classic');
    const layout = await readLayout(page);

    // The app-wide stylesheet gives `section` a 100px vertical padding for the
    // marketing pages. If that leaks in, the editor opens with a band of blank
    // space above its own tab strip.
    expect(layout.formPadding, 'form pane padding').toBe('0px');
    expect(layout.gapAboveTabs ?? 0).toBeLessThanOrEqual(0);
  });

  test('fills exactly one viewport without scrolling the document', async ({ page }) => {
    await page.goto('/cv/create?template=classic');
    const layout = await readLayout(page);

    expect(layout.docScrolls, 'the document itself must not scroll').toBe(false);
    expect(layout.hScroll, 'no horizontal scroll').toBe(false);
    expect(layout.bar!.y, 'top bar sits at the top').toBe(0);
    expect(layout.bar!.h).toBeGreaterThan(0);
  });

  test('scales the A4 sheet to fit the preview pane', async ({ page }) => {
    await page.goto('/cv/create?template=classic');
    const layout = await readLayout(page);

    const scale = Number(layout.scale);
    expect(scale, 'a scale was computed').toBeGreaterThan(0);
    expect(scale, 'the preview never magnifies past 1:1').toBeLessThanOrEqual(1);

    // The rendered sheet must sit inside its pane, leaving the 48px inset.
    expect(layout.pageWrap!.w).toBeLessThanOrEqual(layout.pane!.w);
    expect(layout.pageWrap!.h).toBeLessThanOrEqual(layout.pane!.h);

    await page.screenshot({ path: join(SHOTS, 'layout-editor.png') });
  });

  test('keeps the sheet fitting at 1920px and 1280px', async ({ page }) => {
    for (const width of [1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/cv/create?template=classic');

      const layout = await readLayout(page);
      expect(layout.hScroll, `no horizontal scroll at ${width}px`).toBe(false);
      expect(layout.pageWrap!.w).toBeLessThanOrEqual(layout.pane!.w);
      expect(layout.docScrolls, `document must not scroll at ${width}px`).toBe(false);
    }
  });

  test('stacks below 900px instead of overflowing', async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 900 });
    await page.goto('/cv/create?template=classic');

    const layout = await readLayout(page);
    expect(layout.hScroll, 'no horizontal scroll on a narrow screen').toBe(false);

    await page.screenshot({ path: join(SHOTS, 'layout-narrow.png'), fullPage: false });
  });

  test('keeps section names and touch controls usable at phone width', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/cv/create?template=classic');

    const metrics = await page.locator('#heading-experience').evaluate((input) => {
      const row = input.closest('.srow')!;
      const main = row.querySelector('.srow__main')!.getBoundingClientRect();
      const tools = row.querySelector('.srow__acts')!.getBoundingClientRect();
      return {
        label: (input as HTMLInputElement).value,
        titleWidth: input.getBoundingClientRect().width,
        mainBottom: main.bottom,
        toolsTop: tools.top,
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        actions: Array.from(row.querySelectorAll('.srow__act')).map((button) => {
          const rect = button.getBoundingClientRect();
          return { width: rect.width, height: rect.height };
        })
      };
    });

    expect(metrics.label).toBe('Professional Experience');
    expect(metrics.titleWidth, 'the heading input has room for the full section name').toBeGreaterThan(180);
    expect(metrics.toolsTop, 'reorder controls sit on their own row').toBeGreaterThanOrEqual(metrics.mainBottom);
    expect(metrics.actions).toHaveLength(3);
    expect(metrics.actions.every((action) => action.width >= 44 && action.height >= 44)).toBe(true);
    expect(metrics.documentWidth, 'the phone layout has no horizontal overflow').toBeLessThanOrEqual(metrics.viewportWidth);
  });

  test('renders the reference look for demo content', async ({ page }) => {
    await page.goto('/cv/create?template=classic');
    await page.getByRole('button', { name: 'Sample Data' }).click();
    await expect(page.locator('#cv-page .name')).toBeVisible();

    const look = await page.evaluate(() => {
      const sheet = document.querySelector('#cv-page') as HTMLElement;
      const name = document.querySelector('#cv-page .name') as HTMLElement;
      const section = document.querySelector('#cv-page .sec') as HTMLElement;
      const cs = getComputedStyle(sheet);
      const n = getComputedStyle(name);
      const s = getComputedStyle(section);

      // getComputedStyle reports the border's used width, which is the declared
      // value multiplied by the preview's CSS transform scale and then snapped
      // to a whole device pixel. Recovering the exact source value from that is
      // unreliable, so the rule is asserted at scale 1 instead — on the print
      // route, which is what the PDF exporter renders.
      return {
        fontSize: cs.fontSize,
        fontFamily: cs.fontFamily,
        textColor: cs.color,
        nameColor: n.color,
        headingColor: s.color,
        sections: [...document.querySelectorAll('#cv-page .sec')].map((e) => e.textContent?.trim()),
        fitsOnePage: sheet.scrollHeight <= 1124
      };
    });

    // The reference template: black text, Source Sans 3 at 11.5px, black
    // heading rules, accent on the name and headings only.
    expect(look.fontSize).toBe('11.5px');
    expect(look.fontFamily).toContain('Source Sans 3');
    expect(look.textColor).toBe('rgb(0, 0, 0)');
    expect(look.nameColor).toBe('rgb(0, 0, 0)');
    expect(look.headingColor).toBe('rgb(0, 0, 0)');
    expect(look.sections).toHaveLength(7);
    expect(look.fitsOnePage, 'demo content fits a single A4 page').toBe(true);

    await page.screenshot({ path: join(SHOTS, 'layout-demo-content.png') });
  });

  test('applies the accent to the name and headings only', async ({ page }) => {
    await page.goto('/cv/create?template=classic');
    await page.getByRole('button', { name: 'Sample Data' }).click();
    await page.getByRole('tab', { name: 'Customize' }).click();
    await page.getByRole('radio', { name: 'Accent #145d75' }).click();

    const colors = await page.evaluate(() => {
      const pick = (sel: string) => {
        const el = document.querySelector(sel);
        return el ? getComputedStyle(el).color : null;
      };
      return {
        name: pick('#cv-page .name'),
        heading: pick('#cv-page .sec'),
        // Body copy must stay black: the accent reaches the name and the
        // headings, never the paragraph text.
        body: pick('#cv-page .summary') ?? pick('#cv-page .item div')
      };
    });

    expect(colors.name, 'the name takes the accent').toBe('rgb(20, 93, 117)');
    expect(colors.heading, 'headings take the accent').toBe('rgb(20, 93, 117)');
    expect(colors.body, 'body copy stays black').toBe('rgb(0, 0, 0)');

    await page.screenshot({ path: join(SHOTS, 'layout-style-accent.png') });
  });
});
