import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/basketball')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
try {
  // Basketball player page, tab Season comparison
  await p.goto('https://staging.uniscore.vn/en/basketball/player/lebron-james/c467w8raxkmnt8p', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(5000);
  await p.getByText('Player Stats', { exact: false }).first().click({timeout:5000}).catch(()=>{});
  await p.waitForTimeout(4000);
  await p.screenshot({path:'/tmp/us7588_bb_player_compare.png', fullPage:true});
} catch (e) { console.log('err', e.message); }
console.log('--- calls ---');
[...calls].sort().forEach(u => console.log('  ', u));
await b.close();
