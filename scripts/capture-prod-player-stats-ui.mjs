import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

await page.goto('https://uniscore.com/en-GB/basketball/player/tyrese-haliburton/9zuz9mxdhv3ni6u#player-stats', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2000);

await page.getByText('Player Stats', { exact: true }).first().click({ timeout: 5000 }).catch(e => console.log('click err', e.message));
await page.waitForTimeout(2000);

await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/prod-player-stats.png', fullPage: false }).catch(e => console.log('ss err', e.message));

await browser.close();
