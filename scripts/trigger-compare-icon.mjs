import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

const captured = [];
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('opta-api') && url.includes('football')) captured.push(url);
});

await page.goto('https://staging.uniscore.vn/vi/football/match/venezia-sassuolo/a8qv3rlqlk43r1c#lineups', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2500);

await page.mouse.click(345, 560);
await page.waitForTimeout(2000);

// click compare icon (2 people) at approx x=388, y=275
await page.mouse.click(388, 275);
await page.waitForTimeout(2000);

console.log('URL:', page.url());
console.log('CAPTURED:', JSON.stringify([...new Set(captured)], null, 2));
await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/football-compare-trigger.png', fullPage: false }).catch(() => {});

await browser.close();
