import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

const captured = [];
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('opta-api') && (url.includes('team/') || url.includes('overall'))) {
    captured.push(url);
  }
});

await page.goto('https://staging.uniscore.vn/vi', { waitUntil: 'networkidle', timeout: 20000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2000);

const matchLink = await page.$$eval('a', (as) => {
  const found = as.find(a => a.textContent && a.textContent.includes('Real Madrid'));
  return found ? found.href : null;
});
console.log('matchLink:', matchLink);

if (matchLink) {
  await page.goto(matchLink, { waitUntil: 'networkidle', timeout: 20000 }).catch(e => console.log('goto err2', e.message));
  await page.waitForTimeout(3000);
}

console.log('CAPTURED URLS:', JSON.stringify([...new Set(captured)], null, 2));

await browser.close();
