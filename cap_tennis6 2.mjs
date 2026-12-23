import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
try {
  await p.goto('https://staging.uniscore.vn/en/tennis/match/lmusetti-rjodar/a8qv3pj9mon4v1c', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(5000);
  await p.getByText('Stats', { exact: false }).first().click({timeout:4000});
  await p.waitForTimeout(3000);
  const el = await p.getByText('Successful first serve', { exact: false }).first();
  await el.scrollIntoViewIfNeeded();
  await p.waitForTimeout(500);
  const box = await el.boundingBox();
  await p.screenshot({path:'/tmp/us6721_fe_firstserve.png', clip: {x:0,y:Math.max(0,box.y-20),width:1294,height:80}});
} catch (e) { console.log('err', e.message); }
await b.close();
