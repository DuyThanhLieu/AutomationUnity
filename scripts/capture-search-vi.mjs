import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

await page.goto('https://staging.uniscore.vn/vi/basketball', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(1500);

const box = await page.getByPlaceholder('Tìm kiếm').first();
await box.click();
await box.fill('tây ban nha');
await page.waitForTimeout(2500);

await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/search-vi-spain2.png', fullPage: false }).catch(e => console.log('ss err', e.message));

await browser.close();
