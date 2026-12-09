import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

const captured = [];
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('opta-api') && url.includes('search')) {
    captured.push(url);
  }
});

await page.goto('https://staging.uniscore.vn/vi/basketball', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(1500);

await page.getByPlaceholder('Tìm kiếm').click().catch(e => console.log('click search box err', e.message));
await page.keyboard.type('Lakers', { delay: 100 });
await page.waitForTimeout(2500);

console.log('CAPTURED:', JSON.stringify([...new Set(captured)], null, 2));

await browser.close();
