import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn/api/v2') && u.includes('player')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
await p.goto('https://staging.uniscore.vn/en/football/compare-player/paulo-dybala/c467w80o23crt8p', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);

// slot1 (x~539) currently "Select player", slot2 (x~998) currently Dybala prefilled
// click slot1 first to add Haaland there
let slots = await p.evaluate(() => {
  const els = [...document.querySelectorAll('*')];
  const matches = els.filter(e => e.textContent?.trim() === 'Select player' && e.children.length === 0);
  return matches.map(el => { const c = el.closest('div.flex.h-full.flex-col') || el.closest('div[class*=cursor-pointer]'); const r = c.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
});
console.log('initial slots:', JSON.stringify(slots));
const target = slots[0]; // the only "Select player" slot, since other is prefilled with Dybala
await p.mouse.click(target.x, target.y);
await p.waitForTimeout(1000);
let inp = await p.evaluate(() => { const el=[...document.querySelectorAll('input')].find(i=>i.placeholder?.toLowerCase().includes('player')); const r=el.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
await p.mouse.click(inp.x, inp.y);
await p.keyboard.type('Haaland', {delay:100});
await p.waitForTimeout(1800);
const haalandPos = await p.evaluate(() => {
  const el = [...document.querySelectorAll('*')].find(e => e.textContent?.trim() === 'E.Haaland');
  const row = el.closest('div[class*=cursor-pointer], a, li') || el.parentElement.parentElement;
  const r = row.getBoundingClientRect();
  return {x:r.x+r.width/2, y:r.y+r.height/2};
});
await p.mouse.click(haalandPos.x, haalandPos.y);
await p.waitForTimeout(4000);
await p.screenshot({path:'/tmp/retest_fb_player_compare3.png', fullPage:true});
console.log('--- calls ---');
[...calls].sort().forEach(u=>console.log(u));
await b.close();
