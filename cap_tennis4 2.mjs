import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/statistics') || u.includes('/api/v2/tennis')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
try {
  await p.goto('https://staging.uniscore.vn/en/tennis/match/lmusetti-rjodar/a8qv3pj9mon4v1c', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(5000);
  const tabs = await p.evaluate(() => [...document.querySelectorAll('[role=tab],nav a,button')].map(e=>e.innerText.trim()).filter(t=>t&&t.length<20));
  console.log('tabs:', [...new Set(tabs)]);
  for (const t of ['Stats','Statistics','Match Stats']) {
    const el = p.getByText(t, { exact: false }).first();
    if (await el.count().catch(()=>0)) { console.log('clicking', t); await el.click({timeout:4000}).catch(()=>{}); await p.waitForTimeout(4000); break; }
  }
  await p.screenshot({path:'/tmp/us6721_fe.png', fullPage:true});
} catch (e) { console.log('err', e.message); }
console.log('--- calls ---');
[...calls].sort().forEach(u => console.log('  ', u));
await b.close();
