import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

const captured = [];
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('api.uni-score.com') && url.includes('football') && (url.includes('compare') || url.includes('vs'))) {
    captured.push(`${res.status()} ${res.request().method()} ${url}`);
  }
});

await page.goto('https://uniscore.com/vi/football/match/venezia-sassuolo/a8qv3rlqlk43r1c#lineups', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2500);

await page.mouse.click(345, 560);
await page.waitForTimeout(1500);

// click compare icon precisely (two-people icon, left of star)
await page.mouse.click(387, 218);
await page.waitForTimeout(2000);
console.log('URL after compare click:', page.url());

// select 2nd player from list, by filtering to those within popup bounds (x<400)
const allMatches = page.getByText('Idzes', { exact: true });
const count = await allMatches.count();
let targetIdx = -1;
for (let i = 0; i < count; i++) {
  const box = await allMatches.nth(i).boundingBox();
  if (box && box.x < 400) { targetIdx = i; break; }
}
if (targetIdx >= 0) {
  await allMatches.nth(targetIdx).click({ timeout: 5000, force: true }).catch(e => console.log('click err', e.message));
}
await page.waitForTimeout(2500);

console.log('CAPTURED:', JSON.stringify([...new Set(captured)], null, 2));

await browser.close();
