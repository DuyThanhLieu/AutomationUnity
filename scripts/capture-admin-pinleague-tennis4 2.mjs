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

const captured = [];
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('pin-league') || url.includes('pin_league')) captured.push(url);
});

// click sport dropdown button (currently showing "Bóng đá")
await page.getByRole('button', { name: /Bóng đá/i }).first().click({ timeout: 5000 }).catch(e => console.log('sport dropdown click err', e.message));
await page.waitForTimeout(800);

await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/admin-sport-dropdown-open.png', fullPage: true }).catch(() => {});

const options = await page.$$eval('[role="option"], li, div[class*="item"], span', els => els.map(e => e.textContent?.trim()).filter(t => t && t.length < 20));
console.log('options:', JSON.stringify([...new Set(options)].slice(0, 50), null, 2));

await page.getByText('Tennis', { exact: true }).first().click({ timeout: 5000 }).catch(e => console.log('tennis click err', e.message));
await page.waitForTimeout(2000);

console.log('CAPTURED:', JSON.stringify([...new Set(captured)], null, 2));
console.log('URL:', page.url());

await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/admin-pinleague-tennis-final.png', fullPage: true }).catch(() => {});

await browser.close();
