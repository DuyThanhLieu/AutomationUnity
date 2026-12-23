import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
try {
  await p.goto('https://staging.uniscore.vn/en/basketball/player/lebron-james/c467w8raxkmnt8p', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(5000);
  // thử click tab compare/comparison nếu có
  for (const t of ['Comparison','Compare','So sánh']) {
    const el = p.getByText(t, { exact: false }).first();
    if (await el.count().catch(()=>0)) { await el.click({timeout:3000}).catch(()=>{}); await p.waitForTimeout(3000); }
  }
} catch (e) { console.log('err', e.message); }
console.log('--- player page calls ---');
[...calls].sort().forEach(u => console.log('  ', u));
await b.close();
