import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('https://uniscore.com/amp/en/football/compare-team/chicago-fire/2wogs0kowlrs1xj', { waitUntil: 'load', timeout: 60000 }).catch(()=>{});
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
await p.keyboard.type('Charlotte', {delay:100});
await p.waitForTimeout(1800);
const pos = await p.evaluate(() => {
  const el = [...document.querySelectorAll('*')].find(e => e.textContent?.trim() === 'Charlotte' && e.children.length===0);
  const row = el.closest('div[class*=cursor-pointer], a, li') || el.parentElement.parentElement;
  const r = row.getBoundingClientRect();
  return {x:r.x+r.width/2, y:r.y+r.height/2};
});
await p.mouse.click(pos.x, pos.y);
await p.waitForTimeout(4000);

const redCardsRow = await p.evaluate(() => {
  const el = [...document.querySelectorAll('*')].find(e => e.textContent?.trim() === 'Red Cards' && e.children.length===0);
  const row = el.closest('div[class*=grid], div.flex') || el.parentElement;
  // find the whole row container (likely a div wrapping label+2 values)
  let container = el;
  for (let i=0;i<5;i++) { if (container.parentElement) container = container.parentElement; }
  const r = container.getBoundingClientRect();
  return {x:r.x, y:r.y, w:r.width, h:r.height};
});
console.log('redCardsRow', JSON.stringify(redCardsRow));
await b.close();
