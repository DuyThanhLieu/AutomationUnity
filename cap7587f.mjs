import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
try {
  await p.goto('https://staging.uniscore.vn/en/football/player/florian-thauvin/270vqal16j0s6pk', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(4000);
  await p.getByText('Player Stats', { exact: false }).first().click({timeout:5000});
  await p.waitForTimeout(4000);
  await p.screenshot({ path: '/tmp/us7587_playerstats.png', fullPage: true });
} catch (e) { console.log('err', e.message); }
console.log('--- calls ---');
[...calls].sort().forEach(u => console.log('  ', u));
await b.close();
