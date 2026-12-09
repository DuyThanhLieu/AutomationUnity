import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('https://staging.uniscore.vn/en/basketball/match/bulls-vs-nuggets/a8qv35x04842w1c', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(4000);
await p.evaluate(() => { const el=[...document.querySelectorAll('button, a')].find(e=>e.textContent?.trim()==='Stats'); if(el) el.click(); });
await p.waitForTimeout(2000);
const clicked = await p.evaluate(() => {
  const el = [...document.querySelectorAll('button, a, div')].find(e => e.textContent?.trim() === 'OT1' && e.children.length===0);
  if (el) { el.click(); return true; }
  return false;
});
console.log('OT1 clicked:', clicked);
await p.waitForTimeout(2000);
// make sure on Playmaking & Defense sub-tab to see turnovers/fouls
await p.evaluate(() => { const el=[...document.querySelectorAll('button,div')].find(e=>e.textContent?.trim()==='Playmaking & Defense'); if(el) el.click(); });
await p.waitForTimeout(1500);
await p.screenshot({path:'/tmp/us7588_ot1_stats.png', fullPage:true});
await b.close();
