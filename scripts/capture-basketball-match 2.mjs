import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

await page.goto('https://staging.uniscore.vn/vi/basketball', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2000);

// click "Kết quả" / finished filter if available, or look for match rows with final score pattern
const finishedLinks = await page.$$eval('a[href*="/basketball/match/"]', (as) => {
  return as.map(a => ({ href: a.href, text: a.closest('[class*="row"],[class*="match"]')?.textContent?.slice(0, 100) }));
});
console.log(JSON.stringify(finishedLinks, null, 2));

await browser.close();
