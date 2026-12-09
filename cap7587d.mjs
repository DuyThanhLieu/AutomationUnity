import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
try {
  await p.goto('https://staging.uniscore.vn/en/basketball/competition/nba/70asdo2eb4t7tmm#standings', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(6000);
  const links = await p.evaluate(() => [...document.querySelectorAll('a[href*="/team/"]')].map(a => a.getAttribute('href')).slice(0,3));
  console.log('team links found:', links);
  if (links[0]) {
    await p.goto('https://staging.uniscore.vn' + links[0], { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(6000);
    const tabs = await p.evaluate(() => [...document.querySelectorAll('[role=tab],nav a,button')].map(e=>e.innerText.trim()).filter(t=>t&&t.length<25));
    console.log('tabs available:', [...new Set(tabs)].slice(0,20));
    for (const t of ['Top Player','Statistics','Compare']) {
      const el = p.getByText(t, { exact: false }).first();
      if (await el.count().catch(()=>0)) { await el.click({timeout:3000}).catch(()=>{}); await p.waitForTimeout(3500); }
    }
  }
} catch (e) { console.log('err', e.message); }
console.log('--- calls ---');
[...calls].sort().forEach(u => console.log('  ', u));
await b.close();
