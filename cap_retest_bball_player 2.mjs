import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('https://staging.uniscore.vn/en/basketball/compare-player/lebron-james-test/c467w8raxkmnt8p', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
const rightmost = await p.evaluate(() => {
  const els = [...document.querySelectorAll('*')];
  const matches = els.filter(e => e.textContent?.trim() === 'Select player' && e.children.length === 0);
  const rects = matches.map(el => { const c = el.closest('div.flex.h-full.flex-col') || el.closest('div[class*=cursor-pointer]'); const r = c.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
  return rects.sort((a,b)=>b.x-a.x)[0];
});
if (rightmost) {
  await p.mouse.click(rightmost.x, rightmost.y);
  await p.waitForTimeout(1000);
  const scopedInput = await p.evaluate(() => { const el = [...document.querySelectorAll('input')].find(i => i.placeholder?.toLowerCase().includes('player')); const r = el.getBoundingClientRect(); return {x:r.x+r.width/2, y:r.y+r.height/2}; });
  await p.mouse.click(scopedInput.x, scopedInput.y);
  await p.keyboard.type('Curry', {delay:100});
  await p.waitForTimeout(1800);
  const pos = await p.evaluate(() => { const el = [...document.querySelectorAll('*')].find(e => e.textContent?.trim().includes('S.Curry') || e.textContent?.trim().includes('Stephen Curry')); if(!el) return null; const row = el.closest('div[class*=cursor-pointer], a, li') || el.parentElement.parentElement; const r = row.getBoundingClientRect(); return {x:r.x+r.width/2, y:r.y+r.height/2}; });
  console.log('curry pos:', JSON.stringify(pos));
  if (pos) await p.mouse.click(pos.x, pos.y);
  await p.waitForTimeout(4000);
}
await p.screenshot({path:'/tmp/retest_bball_player.png', fullPage:true});
await b.close();
