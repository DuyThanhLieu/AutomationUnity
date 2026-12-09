import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('https://staging.uniscore.vn/en/basketball/match/bulls-vs-nuggets/a8qv35x04842w1c', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(e=>console.log('nav', e.message));
await p.waitForTimeout(4000);
console.log('url:', p.url());
const tabs = await p.evaluate(() => [...document.querySelectorAll('button, a, [role=tab]')].map(e=>e.textContent?.trim()).filter(t=>t && t.length<30));
console.log('tabs sample:', JSON.stringify([...new Set(tabs)].slice(0,40)));
await b.close();
