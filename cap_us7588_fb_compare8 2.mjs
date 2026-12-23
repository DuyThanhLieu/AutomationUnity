import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/football')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });

await p.goto('https://staging.uniscore.vn/en/football/compare-team/as-roma/270vqal55kr7w0m', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(3000);

async function pickTeam(nth, query, exactLabel) {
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
  await p.waitForTimeout(1000);
  const scopedInput = await p.evaluate(() => {
    const el = [...document.querySelectorAll('input')].find(i => i.placeholder?.toLowerCase().includes('team'));
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {x:r.x+r.width/2, y:r.y+r.height/2};
  });
  if (!scopedInput) return false;
  await p.mouse.click(scopedInput.x, scopedInput.y);
  await p.keyboard.type(query, {delay:80});
  await p.waitForTimeout(1500);
  const rowClicked = await p.evaluate((lbl) => {
    const els = [...document.querySelectorAll('*')];
    const el = els.find(e => e.textContent?.trim() === lbl);
    if (!el) return false;
    const row = el.closest('div[class*=cursor-pointer], a, li') || el.parentElement.parentElement;
    row.click();
    return true;
  }, exactLabel);
  return rowClicked;
}

// slot 0 was auto-filled with Juventus somehow previously; now fill slot 1 (index 1) with Roma
const r1 = await pickTeam(0, 'Roma', 'Roma');
console.log('roma picked:', r1);
await p.waitForTimeout(4000);
await p.screenshot({ path: '/tmp/us7588_fb_team_compare_final2.png', fullPage: true });
console.log('--- calls ---');
[...calls].sort().forEach(u => console.log('  ', u));
await b.close();
