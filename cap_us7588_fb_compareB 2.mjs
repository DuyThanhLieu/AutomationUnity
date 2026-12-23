import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/football') && (u.includes('compar') || u.includes('vs'))) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
p.on('response', async r => {
  const u = r.url();
  if (u.includes('/api/v2/football') && u.includes('compar')) {
    try { const j = await r.json(); console.log('RESP', u.replace('https://opta-api.uniscore.vn',''), JSON.stringify(j).slice(0,500)); } catch {}
  }
});

await p.goto('https://staging.uniscore.vn/en/football/compare-team/as-roma/270vqal55kr7w0m', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(3000);
const rightmost = await p.evaluate(() => {
  const els = [...document.querySelectorAll('*')];
  const matches = els.filter(e => e.textContent?.trim() === 'Select team' && e.children.length === 0);
  const rects = matches.map(el => { const c = el.closest('div.flex.h-full.flex-col'); const r = c.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
  return rects.sort((a,b)=>b.x-a.x)[0];
});
await p.mouse.click(rightmost.x, rightmost.y);
await p.waitForTimeout(1000);
const scopedInput = await p.evaluate(() => {
  const el = [...document.querySelectorAll('input')].find(i => i.placeholder?.toLowerCase().includes('team'));
  const r = el.getBoundingClientRect();
  return {x:r.x+r.width/2, y:r.y+r.height/2};
});
await p.mouse.click(scopedInput.x, scopedInput.y);
await p.keyboard.type('Juventus', {delay:80});
await p.waitForTimeout(1500);
await p.evaluate(() => {
  const el = [...document.querySelectorAll('*')].find(e => e.textContent?.trim() === 'Juventus');
  const row = el.closest('div[class*=cursor-pointer], a, li') || el.parentElement.parentElement;
  row.click();
});
await p.waitForTimeout(4000);
console.log('--- calls ---');
[...calls].sort().forEach(u => console.log('  ', u));
await b.close();
