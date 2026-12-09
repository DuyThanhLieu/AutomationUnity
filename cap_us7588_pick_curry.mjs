import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/basketball')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
try {
  await p.goto('https://staging.uniscore.vn/en/basketball/compare-player/lebron-james-test/c467w8raxkmnt8p', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(5000);
  await p.getByText('Select player', { exact: false }).first().click({timeout:5000});
  await p.waitForTimeout(2000);
  await p.locator('input[placeholder]').first().fill('Stephen Curry');
  await p.waitForTimeout(2500);
  await p.getByText('S. Curry', { exact: false }).first().click({timeout:5000});
  await p.waitForTimeout(5000);
  await p.screenshot({path:'/tmp/us7588_bb_compare_final.png', fullPage:true});
} catch (e) { console.log('err', e.message); }
console.log('--- calls ---');
[...calls].sort().forEach(u => console.log('  ', u));
await b.close();
