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

// find the "So sánh" section container, then click Idzes within it
const soSanhLabel = page.getByText('So sánh', { exact: true }).first();
const container = soSanhLabel.locator('xpath=ancestor::div[position()<=3]').first();

const allIdzes = page.getByText('Idzes', { exact: true });
const count = await allIdzes.count();
console.log('Idzes elements count:', count);
for (let i = 0; i < count; i++) {
  const box = await allIdzes.nth(i).boundingBox();
  console.log(`Idzes[${i}]`, box);
}
// pick the one with smaller x (inside popup, x < 400)
let targetIdx = -1;
for (let i = 0; i < count; i++) {
  const box = await allIdzes.nth(i).boundingBox();
  if (box && box.x < 400) { targetIdx = i; break; }
}
console.log('targetIdx:', targetIdx);
if (targetIdx >= 0) {
  await allIdzes.nth(targetIdx).click({ timeout: 5000, force: true }).catch(e => console.log('click err', e.message));
}
await page.waitForTimeout(2500);

console.log('URL:', page.url());
console.log('CAPTURED:', JSON.stringify([...new Set(captured)], null, 2));
await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/prod-compare-click4.png', fullPage: false }).catch(() => {});

await browser.close();
