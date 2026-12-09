import { chromium } from 'playwright';
const b = await chromium.launch({ headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
await p.goto('https://staging.uniscore.vn/en/tennis', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
// click directly at known coordinates of the center "ITF Men" row (from earlier screenshot: y=397, x~550)
await p.mouse.click(550, 397);
await p.waitForTimeout(2500);
await p.screenshot({ path: '/tmp/us6699_expand5.png' });
await b.close();
