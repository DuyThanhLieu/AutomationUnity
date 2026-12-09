import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/basketball')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
await p.goto('https://staging.uniscore.vn/en/basketball/compare-team/philadelphia-76ers/bm0nxicar4zs3t6', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(3000);

// click "Select team" (+ button on right slot)
await p.mouse.click(703*0.634, 235*0.634); // scale back using displayed/orig ratio approx
await p.waitForTimeout(1500);
const inp = await p.$('input[placeholder="Search"], input[placeholder*="team" i], input');
if (inp) { await inp.click(); await inp.type('Boston', {delay:80}); }
await p.waitForTimeout(2000);
await p.screenshot({ path: '/tmp/us7588_team_compare_search.png' });

const opts = await p.evaluate(() => [...document.querySelectorAll('li, [role=option], div[class*=item]')].slice(0,30).map(el => el.textContent?.trim()).filter(Boolean));
console.log('opts:', JSON.stringify(opts));
await b.close();
