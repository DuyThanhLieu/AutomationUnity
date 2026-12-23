import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

const captured = [];
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('api.uni-score.com') && url.includes('basketball') && (url.includes('top-players') || url.includes('unique-tournament'))) {
    captured.push(url);
  }
});

await page.goto('https://uniscore.com/en-GB/basketball/team/indiana-pacers/87dyw5oav7ini6u', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2500);

console.log('CAPTURED:', JSON.stringify([...new Set(captured)], null, 2));

await browser.close();
