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
  if (url.includes('admin-api')) captured.push(`${res.status()} ${url}`);
});

const buttons = page.locator('button.rizzui-select-button');
const count = await buttons.count();
console.log('select buttons count:', count);
for (let i = 0; i < count; i++) {
  const box = await buttons.nth(i).boundingBox();
  const text = await buttons.nth(i).innerText();
  console.log(`button[${i}]`, text, box);
}

// the filter one near "All Pin Leagues" row (y around 170-190), not the top global one (y~36)
let targetIdx = -1;
for (let i = 0; i < count; i++) {
  const box = await buttons.nth(i).boundingBox();
  if (box && box.y > 150 && box.y < 220) { targetIdx = i; break; }
}
console.log('targetIdx:', targetIdx);
if (targetIdx >= 0) {
  await buttons.nth(targetIdx).click({ timeout: 5000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/filter-select-open.png', fullPage: true }).catch(() => {});

  // click option "tennis" within the opened listbox
  await page.getByRole('option', { name: /tennis/i }).first().click({ timeout: 5000 }).catch(async (e) => {
    console.log('role option click err', e.message);
    await page.getByText('tennis', { exact: false }).last().click({ timeout: 5000 }).catch(e2 => console.log('fallback click err', e2.message));
  });
  await page.waitForTimeout(2000);
}

console.log('CAPTURED:', JSON.stringify([...new Set(captured)], null, 2));
await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/pinleague-tennis-filtered.png', fullPage: true }).catch(() => {});

await browser.close();
