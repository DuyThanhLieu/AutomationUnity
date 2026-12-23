import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

await page.goto('https://staging.uniscore.vn/upcoming-compare/liverpool-sunderland/4m9appl6x0afr6b/623z28l79ejrt8p', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2000);

// click home team tab
await page.mouse.click(452, 442);
await page.waitForTimeout(1000);

await page.getByText('Jacquet', { exact: true }).first().click().catch(e => console.log('click Jacquet err', e.message));
await page.waitForTimeout(2500);

await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/compare-equal2.png', fullPage: true }).catch(e => console.log('ss err', e.message));
console.log('url:', page.url());

await browser.close();
