import { chromium } from 'playwright';

const browser = await chromium.launch();
const context = await browser.newContext();
const page = await context.newPage();

await page.goto('https://staging-dashboard.uniscore.tv/signin?callbackUrl=%2Fadmin%2Fmulti-sport', { waitUntil: 'networkidle', timeout: 25000 });
await page.getByPlaceholder('Enter your email').fill('admin@uniscore.com');
await page.getByPlaceholder('Enter your password').fill('uniscore2024!!!');
await page.getByText('Sign in', { exact: true }).click();
await page.waitForTimeout(2500);

const captured = [];
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('admin-api')) {
    let body = null;
    try { body = await res.text(); } catch (e) {}
    captured.push({ url, method: res.request().method(), status: res.status(), body: body ? body.slice(0, 500) : null });
  }
});

await page.getByText('Hot Leagues', { exact: true }).click().catch(e => console.log('click hot leagues err', e.message));
await page.waitForTimeout(1500);
await page.getByText('Bóng đá', { exact: true }).click().catch(e => console.log('click sport dropdown err', e.message));
await page.waitForTimeout(500);
await page.getByRole('button', { name: /Tennis/ }).click().catch(e => console.log('click tennis err', e.message));
await page.waitForTimeout(2000);

// click edit icon on first row
await page.locator('button:has(svg)').nth(0).click().catch(e => console.log('click edit err', e.message));
await page.waitForTimeout(1000);

await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/hotleague-edit-modal.png', fullPage: true }).catch(e => console.log('ss err', e.message));

console.log('CAPTURED so far:', JSON.stringify(captured, null, 2));

await browser.close();
