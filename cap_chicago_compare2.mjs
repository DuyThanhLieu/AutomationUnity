import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn/api/v2')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });

await p.goto('https://staging.uniscore.vn/en/football/compare-team/chicago-fire/2wogs0kowlrs1xj', { waitUntil: 'load', timeout: 60000 }).catch(()=>{});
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
await p.keyboard.type('Inter Miami', {delay:100});
await p.waitForTimeout(1800);
const rows = await p.evaluate(() => [...document.querySelectorAll('*')].filter(e=>e.children.length===0).map(e=>e.textContent.trim()).filter(t=>/miami/i.test(t)));
console.log('rows:', JSON.stringify(rows));
await b.close();
