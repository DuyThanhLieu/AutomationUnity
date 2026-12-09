import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

await page.goto('https://staging.uniscore.vn/vi/basketball', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(1500);

await page.getByText('T2 07/12', { exact: true }).click().catch(e => console.log('click date err', e.message));
await page.waitForTimeout(2500);

const finishedLinks = await page.$$eval('a[href*="/basketball/match/"]', (as) => [...new Set(as.map(a => a.href))]);
console.log('match links on 07/12:', JSON.stringify(finishedLinks, null, 2));

await browser.close();
