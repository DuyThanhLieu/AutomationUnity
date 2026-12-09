import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
await p.goto('https://staging.uniscore.vn/en/tennis', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
const clicked = await p.evaluate(() => {
  const el = [...document.querySelectorAll('button,div')].find(e => e.textContent?.trim().startsWith('Live') && e.textContent.trim().length < 15);
  if (el) { el.click(); return el.textContent.trim(); }
  return null;
});
console.log('clicked:', clicked);
await p.waitForTimeout(3000);
await p.screenshot({ path: '/tmp/us6699_tennis_live_tab.png', fullPage: true });
[...calls].sort().forEach(u=>console.log(u));
await b.close();
