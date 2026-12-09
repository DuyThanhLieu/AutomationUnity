import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = [];
p.on('response', async r => {
  const u = r.url();
  if (u.includes('opta-api.uniscore.vn/api/v2/basketball') && u.includes('/statistics')) {
    try { const j = await r.json(); calls.push({u, j}); } catch {}
  }
});
// find a finished NBA game from a recent date, check if any had OT (basketball status / period info)
await p.goto('https://opta-api.uniscore.vn/api/v2/basketball/category/70asdo2eb4t7tmm/unique-tournament/70asdo2eb4t7tmm/events/by-date?date=2026-11-28&language=en', {waitUntil:'load', timeout:30000}).catch(e=>console.log(e.message));
await p.waitForTimeout(1000);
const txt = await p.evaluate(()=>document.body.innerText);
console.log(txt.slice(0,500));
await b.close();
