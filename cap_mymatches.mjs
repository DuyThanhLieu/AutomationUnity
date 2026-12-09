import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn') && (u.includes('my-matches')||u.includes('live-v2')||u.includes('event-count'))) {
  calls.add(JSON.stringify({url: u.replace('https://opta-api.uniscore.vn',''), method: r.method(), postData: r.postData()}));
}});
await p.goto('https://staging.uniscore.vn/en/basketball', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(5000);
[...calls].forEach(c=>console.log(c));
await b.close();
