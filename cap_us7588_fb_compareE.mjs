import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const calls = new Set();
p.on('request', r => { calls.add(r.url()); });
await p.goto('https://staging.uniscore.vn/en/football/compare-team/as-roma/270vqal55kr7w0m', { waitUntil: 'networkidle', timeout: 60000 }).catch(e=>console.log('nav err', e.message));
await p.waitForTimeout(3000);
[...calls].filter(u => u.includes('api')).sort().forEach(u => console.log(u));
await b.close();
