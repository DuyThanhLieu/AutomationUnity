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
  if (url.includes('admin-api') && url.includes('tennis')) {
    try {
      const body = await res.json();
      captured.push({ url, body });
    } catch(e) { captured.push({ url, body: 'non-json' }); }
  }
});

const buttons = page.locator('button.rizzui-select-button');
await buttons.nth(0).click({ timeout: 5000 });
await page.waitForTimeout(500);
await page.getByRole('option', { name: /tennis/i }).first().click({ timeout: 5000 }).catch(() => {});
await page.waitForTimeout(1500);

// click edit icon on the row (pencil icon button, last column)
await page.locator('a, button').filter({ has: page.locator('svg') }).last().click({ timeout: 5000 }).catch(e => console.log('edit click err', e.message));
await page.waitForTimeout(2000);

console.log('URL after edit click:', page.url());
console.log('CAPTURED:', JSON.stringify(captured, null, 2));

await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/pinleague-edit-view.png', fullPage: true }).catch(() => {});

await browser.close();
