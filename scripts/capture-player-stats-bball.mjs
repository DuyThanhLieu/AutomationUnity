import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

const captured = [];
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('opta-api') && url.includes('basketball') && url.includes('player')) {
    captured.push(url);
  }
});

await page.goto('https://staging.uniscore.vn/vi/basketball/compare-team/bara-vs-lleida/mfiws1oatwjsdxd/2l31xg2ax5ysjyf', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2000);

// scroll down to find a player and click
const playerTexts = await page.$$eval('span, a, div', els => els.map(e => e.textContent?.trim()).filter(t => t && t.length > 2 && t.length < 25));
console.log('candidates (first 60):', JSON.stringify([...new Set(playerTexts)].slice(0, 60), null, 2));

await browser.close();
