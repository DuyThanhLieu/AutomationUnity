import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn/api/v2/tennis')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
await p.goto('https://staging.uniscore.vn/en/tennis/player/wei-sijia/54cvbxjefd1nl7t', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
const clicked = await p.evaluate(() => {
  const el = [...document.querySelectorAll('button,a,div[role=tab]')].find(e => e.textContent?.trim() === 'Player Stats');
  if (el) { el.click(); return true; }
  return false;
});
console.log('clicked Player Stats:', clicked);
await p.waitForTimeout(3000);
console.log('url now:', p.url());
await p.screenshot({ path: '/tmp/us6717_stats_tab.png', fullPage: true });
console.log('--- calls ---');
[...calls].sort().forEach(u=>console.log(u));
await b.close();
