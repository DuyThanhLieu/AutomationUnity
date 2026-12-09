import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

await page.goto('https://staging.uniscore.vn/vi/basketball/match/rockets-suns/ykcv4zx2vkhfv5u', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2000);

const links = await page.$$eval('a', els => els.map(e => e.getAttribute('href')).filter(h => h && h.includes('/team/')));
console.log('team links:', JSON.stringify([...new Set(links)], null, 2));

await browser.close();
