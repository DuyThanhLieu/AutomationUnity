import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn/api/v2') && u.includes('top-players')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
await p.goto('https://staging.uniscore.vn/en/basketball/tournament/nba/70asdo2eb4t7tmm', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
const clicked = await p.evaluate(() => {
  const el = [...document.querySelectorAll('button,a,div[role=tab]')].find(e => /top player/i.test(e.textContent||'') && e.textContent.trim().length<20);
  if (el) { el.click(); return el.textContent.trim(); }
  return null;
});
console.log('clicked:', clicked);
await p.waitForTimeout(3000);
console.log('url:', p.url());
[...calls].sort().forEach(u=>console.log(u));
await b.close();
