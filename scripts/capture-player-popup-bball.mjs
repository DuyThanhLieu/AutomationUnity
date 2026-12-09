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

const matchUrl = 'https://staging.uniscore.vn/vi/basketball/match/rockets-suns/ykcv4zx2vkhfv5u';
await page.goto(matchUrl, { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2000);

await page.getByText('Bảng điểm', { exact: true }).first().click({ timeout: 5000 }).catch(e => console.log('click boxscore err', e.message));
await page.waitForTimeout(2000);

await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/bball-boxscore.png', fullPage: true }).catch(e => console.log('ss err', e.message));

console.log('CAPTURED:', JSON.stringify([...new Set(captured)], null, 2));

await browser.close();
