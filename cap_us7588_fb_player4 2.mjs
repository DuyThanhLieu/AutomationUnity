import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('https://staging.uniscore.vn/en/football/compare-player/paulo-dybala/c467w80o23crt8p', { waitUntil: 'load', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(3000);

async function pickPlayer(idx, query, exactLabel) {
  const target = await p.evaluate((n) => {
    const els = [...document.querySelectorAll('*')];
    const matches = els.filter(e => e.textContent?.trim() === 'Select player' && e.children.length === 0);
    const el = matches[n];
    if (!el) return null;
    const clickable = el.closest('div.flex.h-full.flex-col') || el.closest('div[class*=cursor-pointer]');
    const r = clickable.getBoundingClientRect();
    return { x: r.x + r.width/2, y: r.y + r.height/2 };
  }, idx);
  if (!target) return false;
  await p.mouse.click(target.x, target.y);
  await p.waitForTimeout(1000);
  const scopedInput = await p.evaluate(() => {
    const el = [...document.querySelectorAll('input')].find(i => i.placeholder?.toLowerCase().includes('player'));
    const r = el.getBoundingClientRect();
    return {x:r.x+r.width/2, y:r.y+r.height/2};
  });
  await p.mouse.click(scopedInput.x, scopedInput.y);
  await p.keyboard.type(query, {delay:80});
  await p.waitForTimeout(1500);
  const clicked = await p.evaluate((lbl) => {
    const els = [...document.querySelectorAll('*')];
    const el = els.find(e => e.textContent?.trim() === lbl);
    if (!el) return false;
    const row = el.closest('div[class*=cursor-pointer], a, li') || el.parentElement.parentElement;
    row.click();
    return true;
  }, exactLabel);
  return clicked;
}
const r1 = await pickPlayer(0, 'Dybala', 'P.DybalaRoma');
console.log('r1', r1);
await p.waitForTimeout(2000);
const r2 = await pickPlayer(0, 'Haaland', 'E.Haaland');
console.log('r2', r2);
await p.waitForTimeout(4000);
await p.screenshot({path:'/tmp/us7588_fb_player_compare_final.png', fullPage:true});
await b.close();
