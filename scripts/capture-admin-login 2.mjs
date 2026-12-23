import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

await page.goto('https://staging-dashboard.uniscore.tv/signin?callbackUrl=%2Fadmin%2Fmulti-sport', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(1500);

await page.getByPlaceholder('Enter your email').fill('admin@uniscore.com');
await page.getByPlaceholder('Enter your password').fill('uniscore2024!!!');
await page.getByText('Sign in', { exact: true }).click().catch(e => console.log('click signin err', e.message));
await page.waitForTimeout(3000);

console.log('current url after login:', page.url());
await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/admin-after-login.png', fullPage: true }).catch(e => console.log('ss err', e.message));

await browser.close();
