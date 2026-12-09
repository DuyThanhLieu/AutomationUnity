/** UTD-1361 — dump toàn bộ dòng stats hiển thị trên UI + screenshot, để xác định field nào có mặt. */
import { test } from '@playwright/test';

const URL = 'https://staging.uniscore.vn/en/basketball/match/knicks-bucks/a8qv35x048h2w1c';

test('dump UI stats rows', async ({ page }) => {
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  const tab = page.getByRole('tab', { name: /stats/i }).first();
  if (await tab.count()) await tab.click();
  await page.waitForTimeout(5000);

  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 300) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 150));
    }
  });
  await page.waitForTimeout(2000);

  const text = await page.evaluate(() => {
    const main = document.querySelector('main') || document.body;
    return (main.innerText || '').split('\n').map((s) => s.trim()).filter(Boolean);
  });
  console.log('=== INNER TEXT (main) ===');
  console.log(JSON.stringify(text, null, 1));

  await page.screenshot({ path: 'test-results/utd1361-stats.png', fullPage: true });
  console.log('screenshot: test-results/utd1361-stats.png');
});
