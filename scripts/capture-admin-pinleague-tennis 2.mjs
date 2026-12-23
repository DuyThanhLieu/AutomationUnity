import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

await page.goto('https://staging-dashboard.uniscore.tv/admin/login', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(1500);

await page.getByPlaceholder(/email/i).first().fill('admin@uniscore.com').catch(async () => {
  const inputs = await page.$$('input');
  console.log('inputs found:', inputs.length);
});
await page.getByPlaceholder(/password|mật khẩu/i).first().fill('uniscore2024!!!').catch(e => console.log('pw fill err', e.message));
await page.waitForTimeout(500);
await page.getByRole('button', { name: /đăng nhập|login|sign in/i }).first().click({ timeout: 5000 }).catch(e => console.log('login click err', e.message));
await page.waitForTimeout(2500);

console.log('URL after login:', page.url());

const captured = [];
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('pin-league') || url.includes('pin_league')) captured.push(url);
});

await page.goto('https://staging-dashboard.uniscore.tv/admin/pin-leagues', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto pinleague err', e.message));
await page.waitForTimeout(2000);

console.log('URL:', page.url());
console.log('CAPTURED:', JSON.stringify([...new Set(captured)], null, 2));

await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/admin-pinleague-list.png', fullPage: true }).catch(e => console.log('ss err', e.message));

await browser.close();
