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

// inspect the filter dropdown element near "All Pin Leagues"
const info = await page.evaluate(() => {
  const all = Array.from(document.querySelectorAll('button, select, [role="combobox"]'));
  const matches = all.filter(el => el.textContent?.trim().toLowerCase() === 'football' || el.tagName === 'SELECT');
  return matches.map(el => ({
    tag: el.tagName,
    text: el.textContent?.trim().slice(0,30),
    class: el.className?.toString().slice(0,80),
    outerHTML: el.outerHTML.slice(0, 200)
  }));
});
console.log('matches:', JSON.stringify(info, null, 2));

await browser.close();
