import { test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Walks every builder page, screenshots it at each required viewport, and records
 * the measurements the task judges each item on.
 *
 * Writes one JSON report so the problems can be read off a list instead of off
 * a pile of screenshots. Credentials come from the environment; the password is
 * never printed.
 */

const SHOTS = join(__dirname, 'screenshots', 'cv-builder-visual-fix');
const REPORT = join(__dirname, 'cv-visual-audit.json');

const VIEWPORTS = [
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1280x720', width: 1280, height: 720 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '360x800', width: 360, height: 800 },
];

async function login(page: Page): Promise<string> {
  const email = process.env['E2E_EMAIL']!;
  const password = process.env['E2E_PASSWORD']!;
  await page.goto('http://localhost:4301/login');
  await page.getByLabel('Email address').fill(email);
  const pw = page.getByRole('textbox', { name: 'Password' });
  await pw.fill(password);
  const respP = page.waitForResponse((r) =>
    new URL(r.url()).pathname.toLowerCase().endsWith('/oauth/login') && r.request().method() === 'POST',
    { timeout: 30_000 });
  await page.getByRole('button', { name: /Sign In/ }).click();
  const resp = await respP;
  await pw.fill('', { timeout: 1_000 }).catch(() => undefined);
  const body = await resp.json() as { token?: string };
  return body.token ?? '';
}

async function seed(page: Page, token: string) {
  const api = process.env['E2E_API_URL'] ?? 'http://localhost:5290/api';
  const specs = [
    { title: 'Visual Audit - Frontend Engineer With A Very Long Title That Should Ellipsize', fullName: 'Alex Morgan', body: 'Senior engineer with a long summary so the preview has real content to draw and clip into the thumbnail frame.' },
    { title: 'Visual Audit B', fullName: 'Sam Lee', body: 'Designer.' },
    { title: 'Visual Audit C', fullName: '', body: '' },
  ];
  for (const s of specs) {
    await page.evaluate(async ({ a, t, title, fullName, body }) => {
      await fetch(`${a}/cv`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
        body: JSON.stringify({ title, fullName, jobTitle: fullName ? 'Engineer' : '', summary: body, email: fullName ? 'a@example.test' : '', templateKey: JSON.stringify({ template: 'classic' }) }),
      });
    }, { a: api, t: token, title: s.title, fullName: s.fullName, body: s.body });
  }
}

/** Everything the checks need, measured in the page. */
async function probe(page: Page) {
  return page.evaluate(() => {
    const de = document.documentElement;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const offenders: any[] = [];
    // Anything wider than the viewport is a horizontal-overflow bug.
    for (const el of Array.from(document.querySelectorAll('body *'))) {
      const r = (el as HTMLElement).getBoundingClientRect();
      if (r.width > 0 && (r.right > vw + 2 || r.left < -2)) {
        const cs = getComputedStyle(el as HTMLElement);
        offenders.push({
          sel: (el as HTMLElement).tagName.toLowerCase() + '.' + String((el as HTMLElement).className || '').split(' ').filter(Boolean).slice(0, 2).join('.'),
          left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), position: cs.position,
        });
      }
    }

    // Elements that create a scroll container.
    const scrollers: any[] = [];
    for (const el of Array.from(document.querySelectorAll('*'))) {
      const cs = getComputedStyle(el as HTMLElement);
      if (/auto|scroll/.test(cs.overflowY) || /auto|scroll/.test(cs.overflowX)) {
        scrollers.push({ sel: (el as HTMLElement).tagName.toLowerCase() + '.' + String((el as HTMLElement).className || '').split(' ').filter(Boolean).slice(0, 2).join('.'), oy: cs.overflowY, ox: cs.overflowX });
      }
    }

    return {
      docScrollW: de.scrollWidth, docScrollH: de.scrollHeight, innerW: vw, innerH: vh,
      pageScrolls: de.scrollHeight > vh + 1,
      horizontalOverflow: de.scrollWidth > vw + 1,
      offenders: offenders.slice(0, 8),
      scrollers: scrollers.slice(0, 8),
      thumbs: document.querySelectorAll('[data-testid="cv-thumb"]').length,
      cards: Array.from(document.querySelectorAll('.card, .tile')).slice(0, 8).map((c) => {
        const r = (c as HTMLElement).getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left) };
      }),
    };
  });
}

test.describe.configure({ mode: 'serial' });

test('audit every builder page', async ({ page }) => {
  mkdirSync(SHOTS, { recursive: true });
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|vite/i.test(m.text())) errors.push(m.text()); });

  const token = await login(page);
  await seed(page, token);

  const report: any = { at: new Date().toISOString(), pages: {} };

  const pages: { key: string; url: string; prepare?: (p: Page) => Promise<void> }[] = [
    { key: 'my-cvs', url: 'http://localhost:4301/cv/my-cvs' },
    { key: 'templates', url: 'http://localhost:4301/cv/my-cvs', prepare: async (p) => { await p.getByRole('button', { name: 'Templates', exact: true }).click(); await p.waitForTimeout(600); } },
    { key: 'editor-blank', url: 'http://localhost:4301/cv/create?template=classic' },
    { key: 'editor-content', url: 'http://localhost:4301/cv/create?template=classic', prepare: async (p) => { await p.getByRole('button', { name: /Sample Data|Sample content|Load sample/i }).first().click(); await p.waitForTimeout(900); } },
    { key: 'editor-customize', url: 'http://localhost:4301/cv/create?template=classic', prepare: async (p) => { await p.getByRole('button', { name: /Sample Data|Sample content|Load sample/i }).first().click(); await p.waitForTimeout(600); await p.getByRole('tab', { name: 'Customize' }).click(); await p.waitForTimeout(600); } },
  ];

  for (const spec of pages) {
    report.pages[spec.key] = {};
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(spec.url);
      await page.waitForTimeout(500);
      if (spec.prepare) { await spec.prepare(page); }
      await page.waitForTimeout(400);
      await page.screenshot({ path: join(SHOTS, `${spec.key}-${vp.name}.png`) });
      report.pages[spec.key][vp.name] = await probe(page);
    }
  }

  report.consoleErrors = errors.slice(0, 12);
  writeFileSync(REPORT, JSON.stringify(report, null, 2));
  console.log('REPORT WRITTEN: ' + REPORT);
});
