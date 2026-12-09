import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('https://staging.uniscore.vn/en/football/compare-player/paulo-dybala/c467w80o23crt8p', { waitUntil: 'load', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(3000);

async function pickPlayer(idx, query, exactFirst) {
  const target = await p.evaluate((n) => {
    const els = [...document.querySelectorAll('*')];
    const matches = els.filter(e => e.textContent?.trim() === 'Select player' && e.children.length === 0);
    const el = matches[n];
    if (!el) return null;
    const clickable = el.closest('div.flex.h-full.flex-col') || el.closest('div[class*=cursor-pointer]');
    const r = clickable.getBoundingClientRect();
    return { x: r.x + r.width/2, y: r.y + r.height/2 };
  }, idx);
  if (!target) return 'no-target';
  await p.mouse.click(target.x, target.y);
  await p.waitForTimeout(1000);
  const scopedInput = await p.evaluate(() => {
    const el = [...document.querySelectorAll('input')].find(i => i.placeholder?.toLowerCase().includes('player'));
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {x:r.x+r.width/2, y:r.y+r.height/2};
  });
  if (!scopedInput) return 'no-input';
  await p.mouse.click(scopedInput.x, scopedInput.y);
  await p.keyboard.type(query, {delay:80});
  await p.waitForTimeout(1500);
  return 'typed';
}
const r1 = await pickPlayer(0, 'Dybala');
console.log('step1', r1);
await p.screenshot({path:'/tmp/us7588_fb_player_search1.png'});
const opts = await p.evaluate(() => [...document.querySelectorAll('li, [role=option]')].map(el=>el.textContent?.trim()).filter(Boolean));
console.log('opts:', JSON.stringify(opts.slice(0,10)));
await b.close();
