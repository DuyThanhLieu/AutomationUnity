import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn') && u.includes('my-matches')) {
  calls.add(JSON.stringify({url: u.replace('https://opta-api.uniscore.vn',''), method: r.method(), postData: r.postData()}));
}});
await p.goto('https://staging.uniscore.vn/en/tennis', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
// try clicking "My matches" tab if it exists
const clicked = await p.evaluate(() => {
  const el = [...document.querySelectorAll('button,a,div')].find(e => /my match/i.test(e.textContent||'') && e.textContent.trim().length < 20);
  if (el) { el.click(); return el.textContent.trim(); }
  return null;
});
console.log('clicked:', clicked);
await p.waitForTimeout(3000);
[...calls].forEach(c=>console.log(c));
await b.close();
