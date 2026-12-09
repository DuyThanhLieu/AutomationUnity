import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
const bodies = {};
p.on('response', async r => {
  const u = r.url();
  if (u.includes('opta-api.uniscore.vn/api/v2') && (u.includes('2wogs0kowlrs1xj') || u.includes('statistics'))) {
    calls.add(u.replace('https://opta-api.uniscore.vn',''));
    try { bodies[u] = await r.json(); } catch {}
  }
});
await p.goto('https://staging.uniscore.vn/en/football/compare-team/chicago-fire/2wogs0kowlrs1xj', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log('nav err', e.message));
await p.waitForTimeout(6000);
console.log('url:', p.url());
await p.screenshot({ path: '/tmp/chicago_compare_web_initial.png', fullPage: true });
console.log('--- calls ---');
[...calls].sort().forEach(u=>console.log(u));
await b.close();
