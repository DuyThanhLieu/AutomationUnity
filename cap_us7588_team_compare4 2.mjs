import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/basketball')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
await p.goto('https://staging.uniscore.vn/en/basketball/compare-team/philadelphia-76ers/bm0nxicar4zs3t6', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(3000);

const target = await p.evaluate(() => {
  const els = [...document.querySelectorAll('*')];
  const el = els.find(e => e.textContent?.trim() === 'Select team' && e.children.length === 0);
  if (!el) return null;
  const clickable = el.closest('div[class*=cursor-pointer], button, [role=button]') || el.parentElement;
  const r = clickable.getBoundingClientRect();
  return { tag: clickable.tagName, cls: clickable.className, x: r.x, y: r.y, w: r.width, h: r.height };
});
console.log('target:', JSON.stringify(target));

if (target) {
  await p.mouse.click(target.x + target.w/2, target.y + target.h/2);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: '/tmp/us7588_team_compare_afterclick.png' });
  const inp = await p.$('input[placeholder="Search"]');
  console.log('input found:', !!inp);
  if (inp) {
    await inp.click();
    await inp.type('Boston', {delay:80});
    await p.waitForTimeout(2000);
    await p.screenshot({ path: '/tmp/us7588_team_compare_search2.png' });
    const opts = await p.evaluate(() => [...document.querySelectorAll('li, [role=option]')].map(el=>el.textContent?.trim()).filter(Boolean));
    console.log('opts:', JSON.stringify(opts));
  }
}
await b.close();
