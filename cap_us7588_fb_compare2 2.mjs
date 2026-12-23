import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/football')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });

await p.goto('https://staging.uniscore.vn/en/football/compare-team/as-roma/270vqal55kr7w0m', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(4000);
console.log('url:', p.url());
await p.screenshot({ path: '/tmp/us7588_fb_team_compare_initial.png', fullPage: true });
console.log('--- calls ---');
[...calls].sort().forEach(u => console.log('  ', u));
await b.close();
