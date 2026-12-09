import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/football')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });

await p.goto('https://staging.uniscore.vn/en/football/compare-team/as-roma/270vqal55kr7w0m', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(3000);
async function clickSelectTeam(n) {
  const target = await p.evaluate((nth) => {
    const els = [...document.querySelectorAll('*')];
    const matches = els.filter(e => e.textContent?.trim() === 'Select team' && e.children.length === 0);
    const el = matches[nth];
    if (!el) return null;
    const clickable = el.closest('div.flex.h-full.flex-col');
    const r = clickable.getBoundingClientRect();
    return { x: r.x + r.width/2, y: r.y + r.height/2 };
  }, n);
  if (!target) return false;
  await p.mouse.click(target.x, target.y);
  return true;
}
await clickSelectTeam(0);
await p.waitForTimeout(1000);
const scopedInput = await p.evaluate(() => {
  const el = [...document.querySelectorAll('input')].find(i => i.placeholder?.toLowerCase().includes('team'));
  const r = el.getBoundingClientRect();
  return {x:r.x+r.width/2, y:r.y+r.height/2};
});
await p.mouse.click(scopedInput.x, scopedInput.y);
await p.keyboard.type('Juventus', {delay:80});
await p.waitForTimeout(1500);

const rowClicked = await p.evaluate(() => {
  const els = [...document.querySelectorAll('*')];
  const el = els.find(e => e.textContent?.trim() === 'Juventus' && e.nextElementSibling?.textContent?.includes('Italy'));
  if (!el) {
    const alt = els.find(e => e.textContent?.trim() === 'Juventus');
    if (alt) { const row = alt.closest('div[class*=cursor-pointer], a, li') || alt.parentElement.parentElement; row.click(); return 'alt-clicked'; }
    return false;
  }
  const row = el.closest('div[class*=cursor-pointer], a, li') || el.parentElement.parentElement;
  row.click();
  return true;
});
console.log('rowClicked:', rowClicked);
await p.waitForTimeout(4000);
await p.screenshot({ path: '/tmp/us7588_fb_team_compare_final.png', fullPage: true });
console.log('--- calls ---');
[...calls].sort().forEach(u => console.log('  ', u));
await b.close();
