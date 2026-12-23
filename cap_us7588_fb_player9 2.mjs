import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('https://staging.uniscore.vn/en/football/compare-player/paulo-dybala/c467w80o23crt8p', { waitUntil: 'load', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(3000);

async function pickAndClick(target, query, label) {
  await p.mouse.click(target.x, target.y);
  await p.waitForTimeout(1000);
  const inp = await p.evaluate(() => { const el=[...document.querySelectorAll('input')].find(i=>i.placeholder?.toLowerCase().includes('player')); const r=el.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
  await p.mouse.click(inp.x, inp.y);
  await p.keyboard.type(query, {delay:100});
  await p.waitForTimeout(1800);
  const pos = await p.evaluate((lbl) => {
    const el=[...document.querySelectorAll('*')].find(e=>e.textContent?.trim()===lbl && e.children.length===0);
    if (!el) return null;
    const row=el.closest('div[class*=cursor-pointer], a, li')||el.parentElement.parentElement;
    const r = row.getBoundingClientRect();
    return {x:r.x+r.width/2, y:r.y+r.height/2};
  }, label);
  if (pos) await p.mouse.click(pos.x, pos.y);
  return !!pos;
}

function getSlots() {
  return p.evaluate(() => {
    const els = [...document.querySelectorAll('*')];
    const matches = els.filter(e => e.textContent?.trim() === 'Select player' && e.children.length === 0);
    return matches.map(el => { const c = el.closest('div.flex.h-full.flex-col') || el.closest('div[class*=cursor-pointer]'); const r = c.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
  });
}

let slots = await getSlots();
const rightmost = slots.sort((a,b)=>b.x-a.x)[0];
const r1 = await pickAndClick(rightmost, 'Rudiger', 'D.Rudiger');
console.log('rudiger', r1);
await p.waitForTimeout(3000);

slots = await getSlots();
const leftmost = slots.sort((a,b)=>a.x-b.x)[0];
const r2 = await pickAndClick(leftmost, 'Dybala', 'P.DybalaRoma');
console.log('dybala', r2);
await p.waitForTimeout(4000);
await p.screenshot({path:'/tmp/us7588_fb_dybala_rudiger.png', fullPage:true});
await b.close();
