import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('https://uniscore.com/amp/en/football/compare-team/charlotte/q69zrnl527srah5', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log('nav',e.message));
await p.waitForTimeout(3000);
console.log('url', p.url());
const rightmost = await p.evaluate(() => {
  const els = [...document.querySelectorAll('*')];
  const matches = els.filter(e => e.textContent?.trim() === 'Select team' && e.children.length === 0);
  const rects = matches.map(el => { const c = el.closest('div.flex.h-full.flex-col'); const r = c.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
  return rects.sort((a,b)=>b.x-a.x)[0];
});
if (!rightmost) { console.log('no select team slot found'); await b.close(); process.exit(); }
await p.mouse.click(rightmost.x, rightmost.y);
await p.waitForTimeout(1000);
const scopedInput = await p.evaluate(() => {
  const el = [...document.querySelectorAll('input')].find(i => i.placeholder?.toLowerCase().includes('team'));
  const r = el.getBoundingClientRect();
  return {x:r.x+r.width/2, y:r.y+r.height/2};
});
await p.mouse.click(scopedInput.x, scopedInput.y);
await p.keyboard.type('Chicago', {delay:100});
await p.waitForTimeout(1800);
const pos = await p.evaluate(() => {
  const el = [...document.querySelectorAll('*')].find(e => e.textContent?.trim() === 'Chicago' && e.children.length===0);
  if (!el) return null;
  const row = el.closest('div[class*=cursor-pointer], a, li') || el.parentElement.parentElement;
  const r = row.getBoundingClientRect();
  return {x:r.x+r.width/2, y:r.y+r.height/2};
});
console.log('pos', JSON.stringify(pos));
if (pos) await p.mouse.click(pos.x, pos.y);
await p.waitForTimeout(4000);
await p.screenshot({path:'/tmp/charlotte_vs_chicago_swapped.png', fullPage:true});
await b.close();
