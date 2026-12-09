import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
try {
  await p.goto('https://staging.uniscore.vn/en/tennis/match/b44vvajl67okrxp', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(5000);
  for (const t of ['Stats','Statistics']) {
    const el = p.getByText(t, { exact: false }).first();
    if (await el.count().catch(()=>0)) { await el.click({timeout:4000}).catch(()=>{}); await p.waitForTimeout(4000); break; }
  }
} catch (e) { console.log('err', e.message); }
console.log('--- calls ---');
[...calls].sort().forEach(u => console.log('  ', u));
await b.close();
