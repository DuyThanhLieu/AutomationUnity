import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('/api/v2/football') || u.includes('/api/v2/') && u.includes('compar')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });

// find a football player page to get compare-player link
await p.goto('https://staging.uniscore.vn/en/football/team/as-roma/270vqal55kr7w0m', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(4000);
console.log('url:', p.url());
const links = await p.evaluate(() => [...document.querySelectorAll('a')].map(a=>a.getAttribute('href')).filter(h=>h && (h.includes('compare-player')||h.includes('compare-team')||h.includes('/player/'))));
console.log('links sample:', JSON.stringify([...new Set(links)].slice(0,20)));
await b.close();
