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
  if (url.includes('hot-league') || url.includes('top-league') || url.includes('admin-api')) {
    captured.push(url);
  }
});

await page.getByText('Hot Leagues', { exact: true }).click().catch(e => console.log('click hot leagues err', e.message));
await page.waitForTimeout(2500);

console.log('url:', page.url());
console.log('CAPTURED:', JSON.stringify([...new Set(captured)], null, 2));
await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/admin-hotleagues.png', fullPage: true }).catch(e => console.log('ss err', e.message));

await browser.close();
