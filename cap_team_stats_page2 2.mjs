import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('https://staging.uniscore.vn/en/basketball/team/dallas-mavericks/7au4xboam30s31c', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(4000);
const tabs = await p.evaluate(() => [...document.querySelectorAll('button, a, div[role=tab]')].map(e=>e.textContent?.trim()).filter(t=>t && t.length<25));
console.log(JSON.stringify([...new Set(tabs)]));
await b.close();
