import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { const u = r.url(); if (u.includes('opta-api.uniscore.vn') && u.includes('player')) calls.add(u.replace('https://opta-api.uniscore.vn','')); });

// find a football player url to discover compare-player route
await p.goto('https://staging.uniscore.vn/en/football/player/paulo-dybala/c467w80o23crt8p', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(e=>console.log('nav',e.message));
await p.waitForTimeout(3000);
console.log('url:', p.url());
const link = await p.evaluate(() => [...document.querySelectorAll('a')].map(a=>a.getAttribute('href')).find(h => h && h.includes('compare-player')));
console.log('compare link:', link);
await b.close();
