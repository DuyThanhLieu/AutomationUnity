import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

await page.goto('https://staging-dashboard.uniscore.tv/admin/login', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(1500);

await page.getByPlaceholder(/email/i).first().fill('admin@uniscore.com').catch(() => {});
await page.getByPlaceholder(/password|mật khẩu/i).first().fill('uniscore2024!!!').catch(() => {});
await page.waitForTimeout(500);
await page.getByRole('button', { name: /đăng nhập|login|sign in/i }).first().click({ timeout: 5000 }).catch(() => {});
await page.waitForTimeout(2000);

const captured = [];
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('pin-league') || url.includes('pin_league')) captured.push(url);
});

await page.goto('https://staging-dashboard.uniscore.tv/admin/pin-leagues', { waitUntil: 'networkidle', timeout: 25000 }).catch(() => {});
await page.waitForTimeout(1500);

// click sport dropdown and select Tennis
await page.getByText('football', { exact: true }).first().click({ timeout: 5000 }).catch(e => console.log('dropdown click err', e.message));
await page.waitForTimeout(800);

const options = await page.$$eval('[role="option"], li, div', els => els.map(e => e.textContent?.trim()).filter(t => t && t.length < 20));
console.log('dropdown options candidates:', JSON.stringify([...new Set(options)].slice(0, 40), null, 2));

await page.getByText('Tennis', { exact: false }).first().click({ timeout: 5000 }).catch(e => console.log('tennis click err', e.message));
await page.waitForTimeout(2000);

console.log('CAPTURED:', JSON.stringify([...new Set(captured)], null, 2));

await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/admin-pinleague-tennis.png', fullPage: true }).catch(e => console.log('ss err', e.message));

await browser.close();
