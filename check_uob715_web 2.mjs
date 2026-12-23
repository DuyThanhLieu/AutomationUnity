import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn') && u.includes('scheduled-events')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
await p.goto('https://staging.uniscore.vn/en/football', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
const inp = await p.$('input[placeholder="Search"]');
if (inp) {
  await inp.click();
  await inp.type('Noah B', {delay:100});
  await p.waitForTimeout(2000);
  await p.screenshot({path: '/tmp/uob715_search.png'});
}
console.log('--- calls ---');
[...calls].forEach(u=>console.log(u));
await b.close();
