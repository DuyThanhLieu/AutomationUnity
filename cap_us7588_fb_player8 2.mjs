import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('https://staging.uniscore.vn/en/football/compare-player/paulo-dybala/c467w80o23crt8p', { waitUntil: 'load', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(3000);

async function pickAt(target, query) {
  await p.mouse.click(target.x, target.y);
  await p.waitForTimeout(1000);
  const inp = await p.evaluate(() => { const el=[...document.querySelectorAll('input')].find(i=>i.placeholder?.toLowerCase().includes('player')); const r=el.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
  await p.mouse.click(inp.x, inp.y);
  await p.keyboard.type(query, {delay:100});
  await p.waitForTimeout(1800);
  const opts = await p.evaluate(() => [...document.querySelectorAll('*')].filter(e=>e.children.length===0 && e.textContent?.trim().length>0).map(e=>e.textContent.trim()));
  return opts;
}
const slots1 = await p.evaluate(() => {
  const els = [...document.querySelectorAll('*')];
  const matches = els.filter(e => e.textContent?.trim() === 'Select player' && e.children.length === 0);
  return matches.map(el => { const c = el.closest('div.flex.h-full.flex-col') || el.closest('div[class*=cursor-pointer]'); const r = c.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
});
const rightmost = slots1.sort((a,b)=>b.x-a.x)[0];
const opts = await pickAt(rightmost, 'Rudiger');
console.log(JSON.stringify(opts.filter(o=>/rudiger/i.test(o)).slice(0,10)));
await b.close();
