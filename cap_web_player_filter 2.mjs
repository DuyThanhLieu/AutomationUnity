import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = [];
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn/api/v2/tennis/player') && u.includes('statistics')) calls.push(u.replace('https://opta-api.uniscore.vn','')); });
await p.goto('https://staging.uniscore.vn/en/tennis/player/wei-sijia/54cvbxjefd1nl7t', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
await p.evaluate(() => { const el = [...document.querySelectorAll('button,a,div[role=tab]')].find(e => e.textContent?.trim() === 'Player Stats'); if(el) el.click(); });
await p.waitForTimeout(2500);

// click Surface dropdown and select Hard
const surfaceClicked = await p.evaluate(() => {
  const el = [...document.querySelectorAll('*')].find(e => e.textContent?.trim() === 'All Surface' && e.children.length < 3);
  if (el) { el.click(); return true; }
  return false;
});
console.log('surface dropdown clicked:', surfaceClicked);
await p.waitForTimeout(1000);
await p.screenshot({path: '/tmp/us6717_surface_dropdown.png'});
await b.close();
console.log('--- calls so far ---');
calls.forEach(c=>console.log(c));
