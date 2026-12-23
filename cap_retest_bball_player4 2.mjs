import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('https://staging.uniscore.vn/en/basketball/compare-player/lebron-james-test/c467w8raxkmnt8p', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
const pos = await p.evaluate(() => {
  const el = [...document.querySelectorAll('*')].find(e => e.textContent?.trim() === 'Select player');
  const r = el.getBoundingClientRect();
  return {x: r.x + r.width/2, y: r.y + r.height/2};
});
await p.mouse.click(pos.x, pos.y);
await p.waitForTimeout(1000);
const inp = await p.evaluate(() => { const el = [...document.querySelectorAll('input')].find(i=>i.placeholder?.toLowerCase().includes('player')); const r=el.getBoundingClientRect(); return {x:r.x+r.width/2, y:r.y+r.height/2}; });
await p.mouse.click(inp.x, inp.y);
await p.keyboard.type('Stephen Curry', {delay:100});
await p.waitForTimeout(1800);
const rows = await p.evaluate(() => {
  const els = [...document.querySelectorAll('*')].filter(e=>e.children.length===0 && e.textContent?.trim());
  return els.map(e => { const r = e.getBoundingClientRect(); return {text: e.textContent.trim(), y: r.y}; }).filter(x=>x.text.includes('Curry') || x.text.includes('Warriors'));
});
console.log(JSON.stringify(rows.slice(0,10)));
await b.close();
