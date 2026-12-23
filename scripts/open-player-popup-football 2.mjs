import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

await page.goto('https://staging.uniscore.vn/vi/football/match/venezia-sassuolo/a8qv3rlqlk43r1c', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2000);

// try "Đội hình" (lineup) tab
await page.getByText('Đội hình', { exact: true }).first().click({ timeout: 5000 }).catch(e => console.log('lineup click err', e.message));
await page.waitForTimeout(2000);

await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/football-lineup-tab.png', fullPage: true }).catch(() => {});

console.log('URL:', page.url());

await browser.close();
