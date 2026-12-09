import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn/api/v2') && u.includes('player') && u.includes('statistics')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
await p.goto('https://staging.uniscore.vn/en/football/compare-player/paulo-dybala/c467w80o23crt8p', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);

// step 1: fill slot1 with Haaland
let slots = await p.evaluate(() => [...document.querySelectorAll('*')].filter(e => e.textContent?.trim() === 'Select player' && e.children.length === 0).map(el => { const c = el.closest('div.flex.h-full.flex-col') || el.closest('div[class*=cursor-pointer]'); const r = c.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; }));
await p.mouse.click(slots[0].x, slots[0].y);
await p.waitForTimeout(900);
let inp = await p.evaluate(() => { const el=[...document.querySelectorAll('input')].find(i=>i.placeholder?.toLowerCase().includes('player')); const r=el.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
await p.mouse.click(inp.x, inp.y);
await p.keyboard.type('Haaland', {delay:100});
await p.waitForTimeout(1500);
let pos = await p.evaluate(() => { const el=[...document.querySelectorAll('*')].find(e=>e.textContent?.trim()==='E.Haaland'); const row=el.closest('div[class*=cursor-pointer], a, li')||el.parentElement.parentElement; const r=row.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
await p.mouse.click(pos.x, pos.y);
await p.waitForTimeout(3000);

// step 2: find remaining "Select player" slot and fill with Dybala
slots = await p.evaluate(() => [...document.querySelectorAll('*')].filter(e => e.textContent?.trim() === 'Select player' && e.children.length === 0).map(el => { const c = el.closest('div.flex.h-full.flex-col') || el.closest('div[class*=cursor-pointer]'); const r = c.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; }));
console.log('remaining slots:', JSON.stringify(slots));
if (slots.length > 0) {
  await p.mouse.click(slots[0].x, slots[0].y);
  await p.waitForTimeout(900);
  inp = await p.evaluate(() => { const el=[...document.querySelectorAll('input')].find(i=>i.placeholder?.toLowerCase().includes('player')); const r=el.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
  await p.mouse.click(inp.x, inp.y);
  await p.keyboard.type('Dybala', {delay:100});
  await p.waitForTimeout(1500);
  pos = await p.evaluate(() => { const el=[...document.querySelectorAll('*')].find(e=>e.textContent?.trim()==='P.DybalaRoma'); if(!el) return null; const row=el.closest('div[class*=cursor-pointer], a, li')||el.parentElement.parentElement; const r=row.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
  console.log('dybala pos:', JSON.stringify(pos));
  if (pos) await p.mouse.click(pos.x, pos.y);
  await p.waitForTimeout(3500);
}
await p.screenshot({path:'/tmp/retest_fb_player_final.png', fullPage:true});
console.log('--- calls ---');
[...calls].sort().forEach(u=>console.log(u));
await b.close();
