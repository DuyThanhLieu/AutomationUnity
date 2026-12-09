import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/basketball')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
try {
  await p.goto('https://staging.uniscore.vn/en/basketball/player/lebron-james/c467w8raxkmnt8p', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(5000);
  // click icon 2 người (compare) ở header
  const icons = await p.locator('header svg, a svg, button svg').all();
  console.log('tổng icon svg tìm thấy:', icons.length);
  // thử click vào icon đầu tiên trong vùng góc phải khung info (toạ độ ~978,201 theo ảnh gốc 1280 width)
  await p.mouse.click(978, 201);
  await p.waitForTimeout(4000);
  console.log('url sau click:', p.url());
  await p.screenshot({path:'/tmp/us7588_after_click.png', fullPage:true});
} catch (e) { console.log('err', e.message); }
console.log('--- calls ---');
[...calls].sort().forEach(u => console.log('  ', u));
await b.close();
