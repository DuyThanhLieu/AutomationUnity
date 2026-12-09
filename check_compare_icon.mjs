import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1280, height: 1000 } });
const calls = new Set();
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn/api/v2/football')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
await p.goto('https://staging.uniscore.vn/en/football/match/bayer-04-leverkusen-rb-leipzig/mx7a61l2t0axwi4', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
await p.evaluate(() => { const el=[...document.querySelectorAll('button,a')].find(e=>e.textContent?.trim()==='Lineups'); if(el) el.click(); });
await p.waitForTimeout(2000);
await p.mouse.click(593, 757);
await p.waitForTimeout(2000);
// click the compare icon (2 people) near top right of popup, around x=267,y=206
await p.mouse.click(267, 206);
await p.waitForTimeout(2500);
await p.screenshot({path:'/tmp/us7446_after_compare.png', fullPage:true});
console.log('--- calls ---');
[...calls].forEach(u=>console.log(u));
await b.close();
