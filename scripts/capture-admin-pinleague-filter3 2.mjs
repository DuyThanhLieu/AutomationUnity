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

const info = await page.evaluate(() => {
  const headings = Array.from(document.querySelectorAll('h1,h2,h3'));
  const heading = headings.find(h => h.textContent?.includes('All Pin Leagues'));
  if (!heading) return 'heading not found';
  // get parent row container, then find elements with text "football"
  let container = heading.closest('div')?.parentElement;
  const results = [];
  let el = heading.parentElement;
  for (let i = 0; i < 3 && el; i++) {
    const found = Array.from(el.querySelectorAll('*')).filter(e => e.children.length === 0 && e.textContent?.trim().toLowerCase() === 'football');
    found.forEach(f => {
      let anc = f;
      let path = [];
      for (let j=0;j<5 && anc; j++){ path.push(anc.tagName + (anc.className?('.'+anc.className.toString().split(' ').slice(0,2).join('.')):'')); anc = anc.parentElement; }
      results.push(path.join(' < '));
    });
    el = el.parentElement;
  }
  return results;
});
console.log(JSON.stringify(info, null, 2));

await browser.close();
