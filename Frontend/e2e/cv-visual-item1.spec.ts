import { expect, test, type Page } from '@playwright/test';

/**
 * Item 1: thumbnails must never scroll, never leak outside their box, and
 * never change the width of the grid column that holds them.
 *
 * Every assertion is a measurement, not a screenshot, so a regression is caught
 * by the run rather than by someone noticing a dark smear.
 */

const VIEWPORTS = [
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
  { width: 360, height: 800 },
];

async function loginViaForm(page: Page): Promise<string> {
  const email = process.env['E2E_EMAIL'];
  const password = process.env['E2E_PASSWORD'];
  expect(email, 'E2E_EMAIL comes from the isolated harness').toMatch(/^e2e\+/);
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email!);
  const passwordField = page.getByRole('textbox', { name: 'Password' });
  await passwordField.fill(password!);
  const responsePromise = page.waitForResponse((r) =>
    new URL(r.url()).pathname.toLowerCase().endsWith('/oauth/login') && r.request().method() === 'POST',
    { timeout: 30_000 });
  await page.getByRole('button', { name: /Sign In/ }).click();
  const response = await responsePromise;
  await passwordField.fill('', { timeout: 1_000 }).catch(() => undefined);
  const body = await response.json() as { token?: string };
  return body.token ?? '';
}

/** Creates a CV through the API so the pages have something real to draw. */
async function createCv(page: Page, token: string, title: string, fullName: string) {
  return page.evaluate(async ({ t, ti, fn }) => {
    const res = await fetch('/api/cv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
      body: JSON.stringify({
        title: ti,
        fullName: fn,
        jobTitle: 'Engineer',
        summary: 'A summary long enough to fill several lines of the preview so the thumbnail has real content to clip.',
        email: 'someone@example.test',
        skills: ['TypeScript', 'Angular'],
        templateKey: JSON.stringify({ template: 'classic' }),
      }),
    });
    return res.ok;
  }, { t: token, ti: title, fn: fullName });
}

/** The measurements item 1 is judged on, taken inside the page. */
async function measureThumbs(page: Page) {
  return page.evaluate(() => {
    const out: any[] = [];
    for (const el of Array.from(document.querySelectorAll('[data-testid="cv-thumb"]'))) {
      const box = el as HTMLElement;
      const cs = getComputedStyle(box);
      // The rendered A4 page is the nearest descendant that carries the scale.
      const page = box.querySelector('.page') as HTMLElement | null;
      const pr = page?.getBoundingClientRect();
      const br = box.getBoundingClientRect();
      out.push({
        scrollWidth: box.scrollWidth,
        clientWidth: box.clientWidth,
        scrollHeight: box.scrollHeight,
        clientHeight: box.clientHeight,
        overflow: cs.overflow,
        aspect: br.width / br.height,
        pageLeft: pr ? pr.left : null,
        pageRight: pr ? pr.right : null,
        pageWidth: pr ? pr.width : null,
        boxLeft: br.left,
        boxRight: br.right,
        boxWidth: br.width,
        // Any descendant that can itself scroll is a scrollbar waiting to appear.
        scrollableDescendants: Array.from(box.querySelectorAll('*')).filter((n) => {
          const s = getComputedStyle(n as HTMLElement);
          return /auto|scroll/.test(s.overflowY) || /auto|scroll/.test(s.overflowX);
        }).length,
      });
    }
    return out;
  });
}

test.describe('Item 1 - thumbnails', () => {
  let token = '';

  test.beforeEach(async ({ page }) => {
    token = await loginViaForm(page);
  });

  test('creates a couple of resumes so there is something to draw', async ({ page }) => {
    expect(await createCv(page, token, 'Visual Check A', 'Alex Morgan')).toBe(true);
    expect(await createCv(page, token, 'Visual Check B', 'Sam Lee')).toBe(true);
    await page.goto('/cv/my-cvs');
    await expect(page.locator('[data-testid="cv-thumb"]').first()).toBeVisible();
  });

  for (const vp of VIEWPORTS) {
    test(`geometry on My CVs at ${vp.width}x${vp.height}`, async ({ page }) => {
      await page.setViewportSize(vp);
      await page.goto('/cv/my-cvs');
      await page.locator('[data-testid="cv-thumb"]').first().waitFor({ state: 'visible' });
      // Let the ResizeObserver land before measuring.
      await page.waitForTimeout(400);

      const thumbs = await measureThumbs(page);
      expect(thumbs.length, 'at least one thumbnail is drawn').toBeGreaterThan(0);

      for (const t of thumbs) {
        const where = `thumb ${Math.round(t.boxLeft)}px`;
        expect(t.scrollWidth, `${where} no horizontal overflow`).toBeLessThanOrEqual(t.clientWidth);
        expect(t.scrollHeight, `${where} no vertical overflow`).toBeLessThanOrEqual(t.clientHeight);
        expect(t.overflow, `${where} clips`).toBe('hidden');
        expect(Math.abs(t.aspect - 1.4142), `${where} A4 ratio`).toBeLessThan(0.0142);
        expect(t.scrollableDescendants, `${where} nothing inside scrolls`).toBe(0);
        if (t.pageWidth != null) {
          expect(t.pageWidth, `${where} page fills the box`).toBeCloseTo(t.boxWidth, 0);
          expect(t.pageLeft!, `${where} page starts inside`).toBeGreaterThanOrEqual(t.boxLeft - 1);
          expect(t.pageRight!, `${where} page ends inside`).toBeLessThanOrEqual(t.boxRight + 1);
        }
      }
    });

    test(`geometry on Templates at ${vp.width}x${vp.height}`, async ({ page }) => {
      await page.setViewportSize(vp);
      await page.goto('/cv/my-cvs');
      await page.getByRole('button', { name: 'Templates', exact: true }).click();
      await page.locator('[data-testid="cv-thumb"]').first().waitFor({ state: 'visible' });
      await page.waitForTimeout(400);

      const thumbs = await measureThumbs(page);
      expect(thumbs.length, 'gallery draws a thumbnail per template').toBeGreaterThan(0);

      for (const t of thumbs) {
        expect(t.scrollWidth).toBeLessThanOrEqual(t.clientWidth);
        expect(t.scrollHeight).toBeLessThanOrEqual(t.clientHeight);
        expect(t.scrollableDescendants, 'nothing inside a gallery thumb scrolls').toBe(0);
      }

      // Every gallery card must be the same width: a leaking thumbnail widened
      // one column and left dark rectangles across the page.
      const widths = await page.evaluate(() =>
        Array.from(document.querySelectorAll('.tile')).map((t) =>
          Math.round((t as HTMLElement).getBoundingClientRect().width)));
      expect(new Set(widths).size, 'all gallery cards share one width').toBe(1);
    });
  }
});