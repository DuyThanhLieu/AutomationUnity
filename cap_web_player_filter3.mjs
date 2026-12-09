import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = [];
p.on('request', r => { const u=r.url(); if (u.includes('opta-api.uniscore.vn/api/v2/tennis/player') && u.includes('statistics/overall')) calls.push(u.replace('https://opta-api.uniscore.vn','')); });
await p.goto('https://staging.uniscore.vn/en/tennis/player/wei-sijia/54cvbxjefd1nl7t', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
await p.evaluate(() => { const el = [...document.querySelectorAll('button,a,div[role=tab]')].find(e => e.textContent?.trim() === 'Player Stats'); if(el) el.click(); });
await p.waitForTimeout(2000);
const box = await p.evaluate(() => {
  const el = [...document.querySelectorAll('*')].find(e => e.textContent?.trim() === 'All Surface');
  const r = el.getBoundingClientRect();
  return {x: r.x + r.width/2, y: r.y + r.height/2};
});
await p.mouse.click(box.x, box.y);
await p.waitForTimeout(800);
const hardBox = await p.evaluate(() => {
  const el = [...document.querySelectorAll('*')].find(e => e.textContent?.trim() === 'Hard' && e.children.length===0);
  const r = el.getBoundingClientRect();
  return {x: r.x + r.width/2, y: r.y + r.height/2};
});
await p.mouse.click(hardBox.x, hardBox.y);
await p.waitForTimeout(2500);
await p.screenshot({path: '/tmp/us6717_hard_surface.png'});
console.log('--- calls ---');
calls.forEach(c=>console.log(c));
await b.close();
