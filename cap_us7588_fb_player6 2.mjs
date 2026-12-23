import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('https://staging.uniscore.vn/en/football/compare-player/paulo-dybala/c467w80o23crt8p', { waitUntil: 'load', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(3000);

// pick Haaland first (rightmost) same as before worked
const slots1 = await p.evaluate(() => {
  const els = [...document.querySelectorAll('*')];
  const matches = els.filter(e => e.textContent?.trim() === 'Select player' && e.children.length === 0);
  return matches.map(el => { const c = el.closest('div.flex.h-full.flex-col') || el.closest('div[class*=cursor-pointer]'); const r = c.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
});
const rightmost = slots1.sort((a,b)=>b.x-a.x)[0];
await p.mouse.click(rightmost.x, rightmost.y);
await p.waitForTimeout(1000);
let inp = await p.evaluate(() => { const el=[...document.querySelectorAll('input')].find(i=>i.placeholder?.toLowerCase().includes('player')); const r=el.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
await p.mouse.click(inp.x, inp.y);
await p.keyboard.type('Haaland', {delay:80});
await p.waitForTimeout(1500);
await p.evaluate(() => { const el=[...document.querySelectorAll('*')].find(e=>e.textContent?.trim()==='E.Haaland'); const row=el.closest('div[class*=cursor-pointer], a, li')||el.parentElement.parentElement; row.click(); });
await p.waitForTimeout(3000);

// now pick leftmost remaining "Select player" for Dybala
const slots2 = await p.evaluate(() => {
  const els = [...document.querySelectorAll('*')];
  const matches = els.filter(e => e.textContent?.trim() === 'Select player' && e.children.length === 0);
  return matches.map(el => { const c = el.closest('div.flex.h-full.flex-col') || el.closest('div[class*=cursor-pointer]'); const r = c.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
});
console.log('slots2', JSON.stringify(slots2));
const leftmost = slots2.sort((a,b)=>a.x-b.x)[0];
await p.mouse.click(leftmost.x, leftmost.y);
await p.waitForTimeout(1000);
inp = await p.evaluate(() => { const el=[...document.querySelectorAll('input')].find(i=>i.placeholder?.toLowerCase().includes('player')); const r=el.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
await p.mouse.click(inp.x, inp.y);
await p.keyboard.type('Dybala', {delay:80});
await p.waitForTimeout(1500);
const clicked = await p.evaluate(() => { const el=[...document.querySelectorAll('*')].find(e=>e.textContent?.trim()==='P.DybalaRoma'); if(!el) return false; const row=el.closest('div[class*=cursor-pointer], a, li')||el.parentElement.parentElement; row.click(); return true; });
console.log('dybala clicked', clicked);
await p.waitForTimeout(4000);
await p.screenshot({path:'/tmp/us7588_fb_player_compare_clean.png', fullPage:true});
await b.close();
