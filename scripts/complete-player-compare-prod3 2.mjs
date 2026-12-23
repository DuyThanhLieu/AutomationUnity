import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

const captured = [];
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('api.uni-score.com') && url.includes('football')) captured.push(url);
});

await page.goto('https://uniscore.com/vi/football/match/venezia-sassuolo/a8qv3rlqlk43r1c#lineups', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2500);
await page.mouse.click(345, 560);
await page.waitForTimeout(2000);
await page.mouse.click(388, 275);
await page.waitForTimeout(1500);

// use locator by text, force click to bypass potential overlay issues
const idzesRow = page.getByText('Idzes', { exact: true }).first();
const box = await idzesRow.boundingBox();
console.log('Idzes row box:', box);
await idzesRow.click({ timeout: 5000, force: true }).catch(e => console.log('click err', e.message));
await page.waitForTimeout(2500);

console.log('URL:', page.url());
console.log('CAPTURED:', JSON.stringify([...new Set(captured)], null, 2));
await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/prod-compare-click3.png', fullPage: false }).catch(() => {});

await browser.close();
