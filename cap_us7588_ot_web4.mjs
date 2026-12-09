import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('https://staging.uniscore.vn/en/basketball/match/bulls-vs-nuggets/a8qv35x04842w1c', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(4000);
await p.evaluate(() => { const el=[...document.querySelectorAll('button, a')].find(e=>e.textContent?.trim()==='Stats'); if(el) el.click(); });
await p.waitForTimeout(2000);
const periodTabs = await p.evaluate(() => [...document.querySelectorAll('button, div[role=tab]')].filter(e=>/^(All|1st|2nd|3rd|4th|OT)/.test(e.textContent?.trim()||'') && e.textContent.trim().length<15).map(e=>e.textContent.trim()));
console.log('period tabs:', JSON.stringify(periodTabs));
const pos = await p.evaluate(() => {
  const el = [...document.querySelectorAll('button, div[role=tab]')].find(e => e.textContent?.trim() === 'OT1');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return {x:r.x+r.width/2, y:r.y+r.height/2};
});
console.log('pos', JSON.stringify(pos));
if (pos) { await p.mouse.click(pos.x, pos.y); }
await p.waitForTimeout(2000);
await p.screenshot({path:'/tmp/us7588_ot1_stats.png', fullPage:true});
await b.close();
