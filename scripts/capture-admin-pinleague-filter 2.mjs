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
  if (url.includes('admin-api') || url.includes('pin-leagues')) captured.push(`${res.status()} ${url}`);
});

// Click the small filter dropdown next to "All Pin Leagues" heading that currently shows "football"
const filterDropdown = page.locator('button, [role="combobox"]').filter({ hasText: /^football$/i }).first();
const exists = await filterDropdown.count();
console.log('filter dropdown found:', exists);
await filterDropdown.click({ timeout: 5000 }).catch(e => console.log('filter click err', e.message));
await page.waitForTimeout(700);

await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/filter-dropdown-open.png', fullPage: true }).catch(() => {});

await page.getByText('tennis', { exact: true }).first().click({ timeout: 5000 }).catch(async () => {
  await page.getByText('Tennis', { exact: true }).last().click({ timeout: 5000 }).catch(e => console.log('tennis filter click err', e.message));
});
await page.waitForTimeout(2000);

console.log('CAPTURED:', JSON.stringify([...new Set(captured)], null, 2));

await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/pinleague-filter-tennis-result.png', fullPage: true }).catch(() => {});

await browser.close();
