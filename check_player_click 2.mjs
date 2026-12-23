import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn/api/v2/football')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
await p.goto('https://staging.uniscore.vn/en/football/match/bayer-04-leverkusen-rb-leipzig/mx7a61l2t0axwi4', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
await p.evaluate(() => { const el=[...document.querySelectorAll('button,a')].find(e=>e.textContent?.trim()==='Lineups'); if(el) el.click(); });
await p.waitForTimeout(2000);
const clicked = await p.evaluate(() => {
  const el = [...document.querySelectorAll('*')].find(e => e.textContent?.trim() === '14 Schick' || e.textContent?.trim()==='Schick');
  if (el) { el.click(); return true; }
  return false;
});
console.log('schick clicked:', clicked);
await p.waitForTimeout(2000);
await p.screenshot({path:'/tmp/us7446_player_click.png', fullPage:true});
console.log('--- calls ---');
[...calls].forEach(u=>console.log(u));
await b.close();
