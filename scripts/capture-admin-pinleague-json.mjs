import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

await page.goto('https://staging-dashboard.uniscore.tv/signin?callbackUrl=%2Fadmin%2Fpin-leagues', { waitUntil: 'networkidle', timeout: 25000 }).catch(() => {});
await page.waitForTimeout(1000);
await page.fill('input[type="email"]', 'admin@uniscore.com').catch(() => {});
await page.fill('input[type="password"]', 'uniscore2024!!!').catch(() => {});
await page.waitForTimeout(300);
const submitBtn = await page.$('button[type="submit"]');
if (submitBtn) await submitBtn.click();
await page.waitForTimeout(2500);

if (!page.url().includes('pin-leagues')) {
  await page.goto('https://staging-dashboard.uniscore.tv/admin/pin-leagues', { waitUntil: 'networkidle', timeout: 25000 }).catch(() => {});
}
await page.waitForTimeout(1500);

let jsonBody = null;
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('admin-api') && url.includes('pin-leagues') && url.includes('sport=tennis')) {
    try { jsonBody = await res.json(); } catch(e) {}
  }
});

const buttons = page.locator('button.rizzui-select-button');
await buttons.nth(0).click({ timeout: 5000 });
await page.waitForTimeout(500);
await page.getByRole('option', { name: /tennis/i }).first().click({ timeout: 5000 }).catch(() => {});
await page.waitForTimeout(2000);

console.log('JSON:', JSON.stringify(jsonBody, null, 2));

await browser.close();
