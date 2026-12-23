import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/basketball')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
try {
  await p.goto('https://staging.uniscore.vn/en/basketball/player/lebron-james/c467w8raxkmnt8p', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(5000);
  // Tìm tất cả button/a trong vùng header (y < 250) có svg con, click lần lượt ghi log url
  const clickable = await p.locator('a, button').all();
  for (const el of clickable) {
    const box = await el.boundingBox().catch(()=>null);
    if (box && box.y < 230 && box.y > 150 && box.x > 1100) {
      console.log('ứng viên tại', box);
      await el.click({timeout:3000}).catch(e=>console.log('click lỗi',e.message));
      await p.waitForTimeout(3000);
      console.log('url:', p.url());
      if (p.url().includes('compar')) break;
    }
  }
  await p.screenshot({path:'/tmp/us7588_try3.png', fullPage:true});
} catch (e) { console.log('err', e.message); }
console.log('--- calls ---');
[...calls].sort().forEach(u => console.log('  ', u));
await b.close();
