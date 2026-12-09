/**
 * UTD-1361 — Kiểm tra UI thật: cờ positive/negative có được FE dùng để highlight đúng không.
 *
 * Bối cảnh: API basketball trả compareCode ĐÃ BỊ ĐẢO khi statisticsType=negative
 * (turnovers/fouls), khác football (giữ compareCode theo so sánh số học thuần).
 * Mẫu Sofascore user cung cấp xác nhận chuẩn đúng là KHÔNG đảo ở BE, client tự reverse.
 *
 * File này mở trang match detail trên staging, vào tab Stats, đọc giá trị + màu thật
 * của từng dòng để xác định bên nào đang được highlight trên UI.
 */
import { test, expect } from '@playwright/test';

const MATCH_URL = 'https://staging.uniscore.vn/en/basketball/match/knicks-bucks/a8qv35x048h2w1c';

test('UTD-1361 UI: đọc highlight thật của Turnovers / Fouls trên match stats', async ({ page }) => {
  await page.goto(MATCH_URL, { waitUntil: 'domcontentloaded' });

  // Vào tab Stats
  const statsTab = page.getByRole('tab', { name: /stats/i }).first();
  if (await statsTab.count()) {
    await statsTab.click();
  }
  await page.waitForTimeout(4000);

  // Tìm mọi dòng chứa tên field quan tâm, đọc text + màu của 2 số 2 bên
  const rows = await page.evaluate(() => {
    const wanted = ['Turnovers', 'Fouls', 'Assists', 'Rebounds', 'Steals'];
    const out: any[] = [];
    const all = Array.from(document.querySelectorAll('*'));
    for (const el of all) {
      if (el.children.length !== 0) continue;
      const text = (el.textContent || '').trim();
      if (!wanted.includes(text)) continue;

      // leo lên tìm container của cả dòng (có cả 2 số)
      let row: Element | null = el;
      for (let i = 0; i < 6 && row; i++) {
        const t = (row.textContent || '').trim();
        const nums = t.match(/\d+/g);
        if (nums && nums.length >= 2 && t.includes(text)) break;
        row = row.parentElement;
      }
      if (!row) continue;

      // thu thập các leaf node là số trong dòng, kèm màu
      const leaves = Array.from(row.querySelectorAll('*')).filter(
        (n) => n.children.length === 0 && /^\d+$/.test((n.textContent || '').trim()),
      );
      const values = leaves.map((n) => {
        const cs = getComputedStyle(n as Element);
        return {
          value: (n.textContent || '').trim(),
          color: cs.color,
          fontWeight: cs.fontWeight,
        };
      });
      if (values.length >= 2) out.push({ field: text, values });
    }
    return out;
  });

  console.log('=== DỮ LIỆU UI ĐỌC ĐƯỢC ===');
  console.log(JSON.stringify(rows, null, 2));

  expect(rows.length).toBeGreaterThan(0);
});
