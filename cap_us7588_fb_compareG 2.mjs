import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
const bodies = {};
p.on('response', async r => {
  const u = r.url();
  if (u.includes('opta-api.uniscore.vn/api/v2/football/team/h5bhxp8ov4gr35v')) {
    calls.add(u.replace('https://opta-api.uniscore.vn',''));
    try { bodies[u] = await r.json(); } catch {}
  }
});
await p.goto('https://staging.uniscore.vn/en/football/compare-team/juventus/h5bhxp8ov4gr35v', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(6000);
console.log('--- calls ---');
[...calls].sort().forEach(u => console.log(u));
for (const [u, j] of Object.entries(bodies)) {
  if (u.includes('top-five-best') ) continue;
  console.log('BODY', u.replace('https://opta-api.uniscore.vn',''));
  console.log(JSON.stringify(j).slice(0,3000));
}
await b.close();
