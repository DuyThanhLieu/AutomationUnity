import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

const captured = [];
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('opta-api') && url.includes('basketball')) {
    captured.push(url);
  }
});

await page.goto('https://staging.uniscore.vn/vi/basketball/compare-team/bara-vs-lleida/mfiws1oatwjsdxd/2l31xg2ax5ysjyf', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2500);

console.log('CAPTURED:', JSON.stringify([...new Set(captured)], null, 2));
await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/bball-compare-team-page.png', fullPage: true }).catch(e => console.log('ss err', e.message));

await browser.close();
