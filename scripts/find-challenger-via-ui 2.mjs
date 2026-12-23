import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

const captured = [];
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('opta-api') && url.includes('tennis')) captured.push(url);
});

await page.goto('https://staging.uniscore.vn/en-GB/tennis', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2000);

await page.getByText('Challenger', { exact: true }).first().click({ timeout: 5000 }).catch(e => console.log('click err', e.message));
await page.waitForTimeout(2500);

console.log('URL:', page.url());
console.log('CAPTURED:', JSON.stringify([...new Set(captured)], null, 2));

await browser.close();
