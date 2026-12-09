import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/basketball')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });
await p.goto('https://staging.uniscore.vn/en/basketball/compare-team/philadelphia-76ers/bm0nxicar4zs3t6', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(4000);
console.log('url:', p.url());
await p.screenshot({ path: '/tmp/us7588_team_compare_initial.png', fullPage: true });

// try to find a search/select input to pick second team
const inputs = await p.evaluate(() => [...document.querySelectorAll('input')].map(i => ({placeholder: i.placeholder, id: i.id, cls: i.className})));
console.log('inputs:', JSON.stringify(inputs));

const buttons = await p.evaluate(() => [...document.querySelectorAll('button, [role=button], div[class*=select], div[class*=search]')].slice(0,40).map(el => ({tag: el.tagName, text: el.textContent?.trim().slice(0,40), cls: el.className?.toString().slice(0,60)})));
console.log('buttons:', JSON.stringify(buttons, null, 1));

console.log('--- calls ---');
[...calls].sort().forEach(u => console.log('  ', u));
await b.close();
