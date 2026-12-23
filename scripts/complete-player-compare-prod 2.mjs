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
await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/prod-player-popup.png', fullPage: false }).catch(() => {});

await page.mouse.click(388, 275);
await page.waitForTimeout(2000);

console.log('URL after compare click:', page.url());
await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/prod-compare-select.png', fullPage: false }).catch(() => {});

// try select 2nd player "Idzes"
await page.getByText('Idzes', { exact: true }).first().click({ timeout: 5000 }).catch(e => console.log('select idzes err', e.message));
await page.waitForTimeout(2500);

console.log('CAPTURED:', JSON.stringify([...new Set(captured)], null, 2));
await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/prod-compare-full.png', fullPage: true }).catch(() => {});

await browser.close();
