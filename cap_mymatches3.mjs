import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn') && u.includes('my-matches')) {
  calls.add(JSON.stringify({url: u.replace('https://opta-api.uniscore.vn',''), method: r.method(), postData: r.postData()}));
}});
await p.goto('https://staging.uniscore.vn/en/basketball', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(4000);
const tabs = await p.evaluate(() => [...document.querySelectorAll('button,a,div')].map(e=>e.textContent?.trim()).filter(t=>t && t.toLowerCase().includes('match') && t.length<30));
console.log('tabs with "match":', JSON.stringify([...new Set(tabs)]));
[...calls].forEach(c=>console.log(c));
await b.close();
