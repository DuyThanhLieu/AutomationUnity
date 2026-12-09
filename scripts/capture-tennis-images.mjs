import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

const imgUrls = [];
page.on('response', async (res) => {
  const url = res.url();
  const ct = res.headers()['content-type'] || '';
  if (ct.includes('image') || url.includes('.png') || url.includes('.svg') || url.includes('/image')) {
    imgUrls.push(url);
  }
});

await page.goto('https://staging.uniscore.vn/vi/tennis', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2500);

const relevant = imgUrls.filter(u => u.toLowerCase().includes('challenger') || u.toLowerCase().includes('exhibition') || u.toLowerCase().includes('itf') || u.toLowerCase().includes('wta') || u.toLowerCase().includes('category') || u.toLowerCase().includes('tennis'));
console.log('ALL image-ish urls count:', imgUrls.length);
console.log('RELEVANT:', JSON.stringify([...new Set(relevant)], null, 2));
console.log('SAMPLE ALL:', JSON.stringify([...new Set(imgUrls)].slice(0, 30), null, 2));

await browser.close();
