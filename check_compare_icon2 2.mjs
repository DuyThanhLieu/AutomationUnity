import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1280, height: 1000 } });
await p.goto('https://staging.uniscore.vn/en/football/match/bayer-04-leverkusen-rb-leipzig/mx7a61l2t0axwi4', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
await p.evaluate(() => { const el=[...document.querySelectorAll('button,a')].find(e=>e.textContent?.trim()==='Lineups'); if(el) el.click(); });
await p.waitForTimeout(2000);
await p.mouse.click(593, 757);
await p.waitForTimeout(2000);
// dump clickable elements inside the popup area (top-left region)
const icons = await p.evaluate(() => {
  const els = [...document.querySelectorAll('svg, button, [role=button]')];
  return els.filter(e => {
    const r = e.getBoundingClientRect();
    return r.x < 320 && r.y < 260 && r.width > 0;
  }).map(e => {
    const r = e.getBoundingClientRect();
    return {tag: e.tagName, x: r.x, y: r.y, w: r.width, h: r.height};
  });
});
console.log(JSON.stringify(icons, null, 1));
await b.close();
