import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1280, height: 1600 } });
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

const y = await p.evaluate(() => {
  const el = [...document.querySelectorAll('*')].find(e => e.textContent?.trim() === 'Red Cards');
  const r = el.getBoundingClientRect();
  return r.y;
});
console.log('redcards y:', y);
await p.mouse.wheel(0, y - 300);
await p.waitForTimeout(500);
await p.screenshot({path:'/tmp/chicago_charlotte_redcards_precise.png'});
await b.close();
