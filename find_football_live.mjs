import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn/api/v2/football')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
await p.goto('https://staging.uniscore.vn/en/football', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(4000);
[...calls].sort().forEach(u=>console.log(u));
await b.close();
