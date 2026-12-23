import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn/api/v2/football') && u.includes('search')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
p.on('response', async r => {
  const u = r.url();
  if (u.includes('opta-api.uniscore.vn/api/v2/football') && u.includes('search')) {
    try { console.log('RESP', u, JSON.stringify(await r.json()).slice(0,1000)); } catch {}
  }
});
await p.goto('https://staging.uniscore.vn/en/football', { waitUntil: 'load', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(2000);
const searchBtn = await p.$('input[placeholder="Search"]');
await searchBtn.click();
await p.keyboard.type('Copa', {delay:100});
await p.waitForTimeout(2000);
await b.close();
