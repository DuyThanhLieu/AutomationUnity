import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const seen = [];
p.on('response', async r => {
  const u = r.url();
  if (u.includes('/api/v2/football/team/') && u.includes('season')) {
    try { const j = await r.json(); seen.push({u: u.replace('https://opta-api.uniscore.vn',''), j}); } catch {}
  }
});
await p.goto('https://staging.uniscore.vn/en/football/compare-team/as-roma/270vqal55kr7w0m', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(5000);
for (const s of seen) {
  console.log('URL:', s.u);
  console.log(JSON.stringify(s.j).slice(0, 2000));
  console.log('---');
}
await b.close();
