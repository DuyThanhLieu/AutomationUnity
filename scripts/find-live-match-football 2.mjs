import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

await page.goto('https://staging.uniscore.vn/vi/football', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2500);

const links = await page.$$eval('a', els => els.map(e => e.getAttribute('href')).filter(h => h && h.includes('/match/')));
console.log('match links (first 15):', JSON.stringify([...new Set(links)].slice(0,15), null, 2));

await browser.close();
