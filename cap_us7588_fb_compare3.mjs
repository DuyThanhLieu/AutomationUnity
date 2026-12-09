import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/football')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });

await p.goto('https://staging.uniscore.vn/en/football/compare-team/as-roma/270vqal55kr7w0m', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(3000);

async function selectTeam(label, query) {
  const target = await p.evaluate((lbl) => {
    const els = [...document.querySelectorAll('*')];
    const el = els.find(e => e.textContent?.trim() === lbl && e.children.length === 0);
    if (!el) return null;
    const clickable = el.closest('div[class*=cursor-pointer]');
    const r = clickable.getBoundingClientRect();
    return { x: r.x + r.width/2, y: r.y + r.height/2 };
  }, label);
  if (!target) { console.log('not found:', label); return false; }
  await p.mouse.click(target.x, target.y);
  await p.waitForTimeout(1200);
  const inp = await p.$('input[placeholder="Search"], input[placeholder*="Team"]');
  if (inp) { await inp.click(); await inp.type(query, {delay:80}); await p.waitForTimeout(1500); }
  return true;
}

await selectTeam('Select team', 'Juventus');
await p.screenshot({ path: '/tmp/us7588_fb_search_debug.png' });
const opts = await p.evaluate(() => [...document.querySelectorAll('li, [role=option]')].map(el=>el.textContent?.trim()).filter(Boolean));
console.log('opts:', JSON.stringify(opts.slice(0,15)));
await b.close();
