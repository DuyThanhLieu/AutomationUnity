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
  if (url.includes('admin-api') || url.includes('pin-league')) captured.push(url);
});

await page.getByRole('button', { name: /Bóng đá/i }).first().click({ timeout: 5000 }).catch(e => console.log('sport dropdown click err', e.message));
await page.waitForTimeout(500);

// Target the popover/listbox that appears near top of page (role listbox/menu), not sidebar
const popover = page.locator('[role="listbox"], [role="menu"], [data-radix-popper-content-wrapper]').first();
const popoverExists = await popover.count();
console.log('popover found:', popoverExists);

if (popoverExists > 0) {
  await popover.getByText('Tennis', { exact: true }).click({ timeout: 5000 }).catch(e => console.log('tennis in popover click err', e.message));
} else {
  // fallback: click the second visible "Tennis" text (first is sidebar)
  const allTennis = page.getByText('Tennis', { exact: true });
  const count = await allTennis.count();
  console.log('tennis text count:', count);
  for (let i = 0; i < count; i++) {
    const box = await allTennis.nth(i).boundingBox();
    console.log(`tennis[${i}] box:`, box);
  }
  // click the one near top (y < 100)
  for (let i = 0; i < count; i++) {
    const box = await allTennis.nth(i).boundingBox();
    if (box && box.y < 300) {
      await allTennis.nth(i).click({ timeout: 5000 });
      break;
    }
  }
}
await page.waitForTimeout(2000);

console.log('CAPTURED:', JSON.stringify([...new Set(captured)], null, 2));
console.log('URL:', page.url());

await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/admin-pinleague-tennis-final2.png', fullPage: true }).catch(() => {});

await browser.close();
