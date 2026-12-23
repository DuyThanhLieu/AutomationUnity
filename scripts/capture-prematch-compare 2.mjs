import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

await page.goto('https://staging.uniscore.vn/upcoming-compare/tottenham-fulham/go6v7ilslz6mrxk/cq0afilgd6nr31c', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2000);

await page.getByText('Rodrigo Muniz', { exact: true }).first().click().catch(e => console.log('click err', e.message));
await page.waitForTimeout(2500);

await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/prematch-result.png', fullPage: true }).catch(e => console.log('ss err', e.message));

await browser.close();
