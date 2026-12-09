import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
try {
  await p.goto('https://staging.uniscore.vn/en/basketball/team/los-angeles-lakers/2wogs0bawkcr1xj', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(5000);
  for (const t of ['Compare','Comparison','Statistics','Top Player']) {
    const el = p.getByText(t, { exact: false }).first();
    if (await el.count().catch(()=>0)) { await el.click({timeout:3000}).catch(()=>{}); await p.waitForTimeout(3000); }
  }
} catch (e) { console.log('err', e.message); }
console.log('--- basketball team page calls ---');
[...calls].sort().forEach(u => console.log('  ', u));
await b.close();
