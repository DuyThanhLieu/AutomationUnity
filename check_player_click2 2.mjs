import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('https://staging.uniscore.vn/en/football/match/bayer-04-leverkusen-rb-leipzig/mx7a61l2t0axwi4', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
await p.evaluate(() => { const el=[...document.querySelectorAll('button,a')].find(e=>e.textContent?.trim()==='Lineups'); if(el) el.click(); });
await p.waitForTimeout(2000);
// find Schick's avatar image element bounds
const pos = await p.evaluate(() => {
  const el = [...document.querySelectorAll('*')].find(e => e.textContent?.trim() === '14 Schick' && e.children.length < 3);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return {x: r.x+r.width/2, y: r.y - 20}; // click slightly above text, on the avatar
});
console.log('pos:', JSON.stringify(pos));
if (pos) {
  await p.mouse.click(pos.x, pos.y);
  await p.waitForTimeout(2000);
}
await p.screenshot({path:'/tmp/us7446_avatar_click.png', fullPage:false});
await b.close();
