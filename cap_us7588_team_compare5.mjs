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
  const clickable = el.closest('div[class*=cursor-pointer]');
  const r = clickable.getBoundingClientRect();
  return { x: r.x + r.width/2, y: r.y + r.height/2 };
});
await p.mouse.click(target.x, target.y);
await p.waitForTimeout(1200);
// click directly on Celtics in the suggested list
const celticsClicked = await p.evaluate(() => {
  const els = [...document.querySelectorAll('*')];
  const el = els.find(e => e.textContent?.trim() === 'Celtics' && e.children.length === 0);
  if (!el) return false;
  const row = el.closest('div[class*=cursor-pointer], li, a') || el.parentElement.parentElement;
  row.click();
  return true;
});
console.log('celticsClicked', celticsClicked);
await p.waitForTimeout(4000);
await p.screenshot({ path: '/tmp/us7588_team_compare_final.png', fullPage: true });
console.log('--- calls ---');
[...calls].sort().forEach(u => console.log('  ', u));
await b.close();
