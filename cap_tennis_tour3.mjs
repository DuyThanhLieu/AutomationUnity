import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn/api/v2/tennis')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
await p.goto('https://staging.uniscore.vn/en/tennis/tournament/davis-cup/g38gsxzmlwgnl7t/70asdo2eb4t7tmm', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
console.log('url1:', p.url());

// Try the real pattern used by basketball: /tournament/{slug}/{id} without extra segment, then click Top Players tab
await p.goto('https://staging.uniscore.vn/en/tennis/tournament/davis-cup/g38gsxzmlwgnl7t', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
console.log('url2:', p.url());
const tabs = await p.evaluate(() => [...document.querySelectorAll('button,a,div[role=tab]')].map(e=>e.textContent?.trim()).filter(t=>t && t.length<25 && t.length>0));
console.log('tabs2:', JSON.stringify([...new Set(tabs)].slice(0,20)));
[...calls].sort().forEach(u=>console.log(u));
await b.close();
