import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn')) {
  calls.add(JSON.stringify({url: u.replace('https://opta-api.uniscore.vn',''), method: r.method()}));
}});
await p.goto('https://staging.uniscore.vn/en/basketball', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
// click the star/favorite icon on a match to follow it, which might trigger my-matches related calls
const starClicked = await p.evaluate(() => {
  const el = document.querySelector('svg[class*=star], [aria-label*=follow i], [aria-label*=favorite i]');
  if (el) { el.closest('button,div')?.click(); return true; }
  return false;
});
console.log('star clicked:', starClicked);
await p.waitForTimeout(2000);
[...calls].filter(c => c.includes('my-match') || c.includes('My')).forEach(c=>console.log(c));
console.log('--- ALL calls with "match" ---');
[...calls].filter(c => c.toLowerCase().includes('match')).forEach(c=>console.log(c));
await b.close();
