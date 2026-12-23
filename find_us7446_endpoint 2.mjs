import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn/api/v2/football') && (u.includes('compar')||u.includes('player'))) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
// find a live/recent match first
await p.goto('https://staging.uniscore.vn/en/football', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
console.log('calls so far:', [...calls]);
await b.close();
