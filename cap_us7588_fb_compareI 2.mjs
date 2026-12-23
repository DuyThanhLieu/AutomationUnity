import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('https://staging.uniscore.vn/en/football/compare-team/juventus/h5bhxp8ov4gr35v', { waitUntil: 'load', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(5000);

// click rightmost "Select team"
const rightmost = await p.evaluate(() => {
  const els = [...document.querySelectorAll('*')];
  const matches = els.filter(e => e.textContent?.trim() === 'Select team' && e.children.length === 0);
  const rects = matches.map(el => { const c = el.closest('div.flex.h-full.flex-col'); const r = c.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
  return rects.sort((a,b)=>b.x-a.x)[0];
});
await p.mouse.click(rightmost.x, rightmost.y);
await p.waitForTimeout(1000);
const scopedInput = await p.evaluate(() => {
  const el = [...document.querySelectorAll('input')].find(i => i.placeholder?.toLowerCase().includes('team'));
  const r = el.getBoundingClientRect();
  return {x:r.x+r.width/2, y:r.y+r.height/2};
});
await p.mouse.click(scopedInput.x, scopedInput.y);
await p.keyboard.type('Roma', {delay:80});
await p.waitForTimeout(1500);
await p.screenshot({path:'/tmp/us7588_fb_roma_search.png'});
const opts = await p.evaluate(() => [...document.querySelectorAll('li, [role=option]')].map(el=>el.textContent?.trim()).filter(Boolean));
console.log('opts:', JSON.stringify(opts.slice(0,10)));
await b.close();
