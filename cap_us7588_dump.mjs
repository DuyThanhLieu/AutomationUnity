import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
try {
  await p.goto('https://staging.uniscore.vn/en/basketball/player/lebron-james/c467w8raxkmnt8p', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(5000);
  const info = await p.evaluate(() => {
    const els = [...document.querySelectorAll('a,button')];
    return els.map(e => {
      const r = e.getBoundingClientRect();
      return { tag: e.tagName, href: e.getAttribute('href'), title: e.getAttribute('title') || e.getAttribute('aria-label'), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), hasSvg: !!e.querySelector('svg') };
    }).filter(x => x.y < 250 && x.w > 0);
  });
  console.log(JSON.stringify(info, null, 1));
} catch (e) { console.log('err', e.message); }
await b.close();
