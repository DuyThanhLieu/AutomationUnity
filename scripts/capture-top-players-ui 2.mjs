import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

await page.goto('https://staging.uniscore.vn/vi/basketball/team/bara/mfiws1oatwjsdxd', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2000);

// try to find and click "Top Players" / "Cầu thủ nổi bật" tab
const tabTexts = await page.$$eval('button, a, div[role="tab"]', els => els.map(e => e.textContent?.trim()).filter(t => t && t.length < 30));
console.log('tabs candidates:', JSON.stringify([...new Set(tabTexts)].slice(0, 80), null, 2));

await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/bball-team-page.png', fullPage: true }).catch(e => console.log('ss err', e.message));

await browser.close();
