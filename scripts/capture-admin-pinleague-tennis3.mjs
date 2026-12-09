import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

await page.goto('https://staging-dashboard.uniscore.tv/signin?callbackUrl=%2Fadmin%2Fpin-leagues', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(1500);

const inputs = await page.$$('input');
console.log('num inputs:', inputs.length);
for (const inp of inputs) {
  const type = await inp.getAttribute('type');
  const name = await inp.getAttribute('name');
  console.log('input:', type, name);
}

await page.fill('input[type="email"], input[name="email"]', 'admin@uniscore.com').catch(e => console.log('email fill err', e.message));
await page.fill('input[type="password"], input[name="password"]', 'uniscore2024!!!').catch(e => console.log('pw fill err', e.message));
await page.waitForTimeout(500);

await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/admin-signin-filled.png', fullPage: true }).catch(() => {});

const submitBtn = await page.$('button[type="submit"]');
if (submitBtn) {
  await submitBtn.click();
} else {
  await page.getByRole('button').first().click({ timeout: 5000 }).catch(e => console.log('btn click err', e.message));
}
await page.waitForTimeout(3000);

console.log('URL after login:', page.url());

const captured = [];
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('pin-league') || url.includes('pin_league')) captured.push(url);
});

if (!page.url().includes('pin-leagues')) {
  await page.goto('https://staging-dashboard.uniscore.tv/admin/pin-leagues', { waitUntil: 'networkidle', timeout: 25000 }).catch(() => {});
}
await page.waitForTimeout(1500);

console.log('final URL:', page.url());
await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/admin-pinleague-after-login.png', fullPage: true }).catch(() => {});

await browser.close();
