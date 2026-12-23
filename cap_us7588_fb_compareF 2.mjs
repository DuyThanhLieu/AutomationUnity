import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('opta-api.uniscore.vn/api/v2/football')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });

await p.goto('https://staging.uniscore.vn/en/football/team/as-roma/270vqal55kr7w0m', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(3000);
const link = await p.evaluate(() => {
  const a = [...document.querySelectorAll('a')].find(a => a.getAttribute('href')?.includes('compare-team'));
  return a ? a.getAttribute('href') : null;
});
console.log('compare link found via nav:', link);
if (!link) {
  // try clicking a "Compare" tab/button
  const clicked = await p.evaluate(() => {
    const els = [...document.querySelectorAll('button, a, div[role=tab]')];
    const el = els.find(e => /compare/i.test(e.textContent||''));
    if (el) { el.click(); return el.textContent.trim(); }
    return null;
  });
  console.log('clicked:', clicked);
  await p.waitForTimeout(2000);
  console.log('url now:', p.url());
}
await p.waitForTimeout(3000);
console.log('--- calls after team page load ---');
[...calls].sort().forEach(u => console.log(u));
await b.close();
