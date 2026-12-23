import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/football')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });

await p.goto('https://staging.uniscore.vn/en/football/compare-team/as-roma/270vqal55kr7w0m', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(3000);

async function clickSelectTeam(nth) {
  const target = await p.evaluate((n) => {
    const els = [...document.querySelectorAll('*')];
    const matches = els.filter(e => e.textContent?.trim() === 'Select team' && e.children.length === 0);
    const el = matches[n];
    if (!el) return null;
    const clickable = el.closest('div.flex.h-full.flex-col');
    const r = clickable.getBoundingClientRect();
    return { x: r.x + r.width/2, y: r.y + r.height/2 };
  }, nth);
  if (!target) return false;
  await p.mouse.click(target.x, target.y);
  return true;
}

const ok = await clickSelectTeam(0);
console.log('clicked:', ok);
await p.waitForTimeout(1200);
const inp = await p.$('input[placeholder="Search"], input[placeholder*="Team" i]');
console.log('input found:', !!inp);
if (inp) { await inp.click(); await inp.type('Juventus', {delay:80}); await p.waitForTimeout(1500); }
await p.screenshot({ path: '/tmp/us7588_fb_search_debug.png' });
const opts = await p.evaluate(() => [...document.querySelectorAll('li, [role=option]')].map(el=>el.textContent?.trim()).filter(Boolean));
console.log('opts:', JSON.stringify(opts.slice(0,15)));
await b.close();
