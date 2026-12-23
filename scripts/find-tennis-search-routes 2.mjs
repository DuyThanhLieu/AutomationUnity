import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

const captured = [];
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('opta-api') && url.includes('tennis')) {
    captured.push(url);
  }
});

// search page often lists all competitions when typing something generic
await page.goto('https://staging.uniscore.vn/en-GB/tennis', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2000);

// try clicking into "Competitions"/rankings or a tournament list page
await page.goto('https://staging.uniscore.vn/en-GB/search?q=open&sport=tennis', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto search err', e.message));
await page.waitForTimeout(2000);

console.log('CAPTURED:', JSON.stringify([...new Set(captured)], null, 2));

await browser.close();
