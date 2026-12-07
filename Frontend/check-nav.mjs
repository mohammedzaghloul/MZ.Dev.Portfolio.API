import { chromium } from 'playwright';
const b = await chromium.launch();
const out = '/downloads/verify';

for (const w of [788, 390]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 700 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:4300/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const navH = await p.evaluate(() => Math.round(document.querySelector('.site-nav').getBoundingClientRect().height));
  const btnVisible = await p.isVisible('.nav-menu-btn');
  await p.screenshot({ path: `${out}/nav-${w}-closed.png`, clip: { x: 0, y: 0, width: w, height: 220 } });
  await p.click('.nav-menu-btn');
  await p.waitForTimeout(400);
  const open = await p.isVisible('.nav-links');
  await p.screenshot({ path: `${out}/nav-${w}-open.png`, clip: { x: 0, y: 0, width: w, height: 520 } });
  // clicking a link closes the menu and navigates
  await p.click('.nav-links a >> nth=1');
  await p.waitForTimeout(900);
  const closedAfterNav = !(await p.isVisible('.nav-links'));
  console.log(w, { navH, btnVisible, open, closedAfterNav, url: p.url(), errs: errs.length });
  await ctx.close();
}
await b.close();
