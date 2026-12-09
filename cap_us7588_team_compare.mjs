import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/basketball')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
try {
  await p.goto('https://staging.uniscore.vn/en/basketball/competitor/philadelphia-76ers/bm0nxicar4zs3t6', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
  await p.waitForTimeout(5000);
  console.log('url:', p.url());
  const info = await p.evaluate(() => [...document.querySelectorAll('a')].map(a=>a.getAttribute('href')).filter(h=>h && h.includes('compar')));
  console.log('compare links:', info);
} catch (e) { console.log('err', e.message); }
console.log('--- calls ---');
[...calls].sort().forEach(u => console.log('  ', u));
await b.close();
