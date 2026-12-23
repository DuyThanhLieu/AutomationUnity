import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

const captured = new Set();
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('api') && url.includes('basketball')) {
    captured.add(url);
  }
});

await page.goto('https://uniscore.com/en-GB/basketball/player/tyrese-haliburton/9zuz9mxdhv3ni6u', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(1500);

await page.getByText('Player Stats', { exact: true }).first().click({ timeout: 5000 }).catch(e => console.log('click err', e.message));
await page.waitForTimeout(2500);

console.log('CAPTURED:', JSON.stringify([...captured], null, 2));
console.log('URL after nav:', page.url());

await browser.close();
