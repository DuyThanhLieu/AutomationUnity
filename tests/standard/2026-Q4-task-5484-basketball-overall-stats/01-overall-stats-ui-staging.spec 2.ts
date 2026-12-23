/**
 * US-5484 — [Web][Basketball][Match detail] Overall Stats.
 *
 * Theo tên nhánh/commit GitLab (uniscore-client): "basketball match overall tab - order sections
 * by match status" + "add overall stats block under the...". Đây là tab "Details" (tab mặc định)
 * của trang Match Detail bóng rổ, có thêm block "Overall Stats" mới ở cuối (Points, Rebounds,
 * Turnovers, Free Throws %...), nằm dưới biểu đồ "Stats" và bảng điểm theo quarter.
 *
 * Nội dung Overall Stats lấy cùng nguồn dữ liệu với tab "Stats" đầy đủ — endpoint
 * GET /event/{id}/home/{homeId}/away/{awayId}/statistics, group "shooting"/"rebounds"/
 * "playmaking_defense"/"others" (đã verify khớp field-by-field qua network capture).
 *
 * BUG PHÁT HIỆN (mục đích chính của file test này — UI/hash-routing, không test được qua API
 * thuần, cần trình duyệt thật):
 *   Navigate TRỰC TIẾP vào URL match detail kèm hash `#details` (tên hash trùng tên tab mặc định)
 *   hoặc `#match-detail` → toàn bộ nội dung tab Details (Stats chart, bảng điểm theo quarter,
 *   và ĐẶC BIỆT là block "Overall Stats" — chính phần việc của US-5484) BIẾN MẤT HOÀN TOÀN.
 *   Trang chỉ còn hiện header trận đấu + tab buttons + dòng text SEO, phần nội dung giữa trống.
 *
 *   Không lỗi khi:
 *     - Navigate cùng URL nhưng KHÔNG có hash (hiển thị đúng — đây cũng là URL mà client-side
 *       navigation từ tab "Details" tạo ra, FE tự xoá hash khi chuyển sang tab này).
 *     - Navigate với hash của tab khác (#box-score, #stats, #standings) — tất cả đều đúng.
 *
 *   Đã verify tái hiện ổn định trên 2 trận khác nhau (Pacers vs Wizards, Raptors vs Celtics),
 *   nhiều lần độc lập. Khả năng cao: component tab "Details" không xử lý đúng khi hash URL ban đầu
 *   (lúc SSR/hydration) đã trùng với giá trị hash mặc định của chính nó.
 */
import { test, expect } from '@playwright/test';

const BASE = 'https://staging.uniscore.vn/en/basketball/match';

const SAMPLE_MATCHES = [
  { slug: 'pacers-wizards', eventId: '7kbz87xg0pbwv9b', name: 'Pacers vs Wizards' },
  { slug: 'toronto-raptors-boston-celtics', eventId: '270vq0x9d5gor0m', name: 'Raptors vs Celtics' },
];

async function getVisibleText(page: import('@playwright/test').Page) {
  return page.evaluate(() => document.body.innerText);
}

test.describe('US-5484 · [BUG] Navigate trực tiếp URL #details/#match-detail → tab Details trống hoàn toàn', () => {
  for (const m of SAMPLE_MATCHES) {
    test(`BUG-01 [${m.name}]: URL kèm #details → không còn "Overall Stats", "Stats" trên trang`, async ({ page }) => {
      await page.goto(`${BASE}/${m.slug}/${m.eventId}#details`);
      await page.waitForLoadState('networkidle');
      const text = await getVisibleText(page);
      expect(text, 'Trang không được chứa "Overall Stats" khi bug xảy ra').not.toContain('Overall Stats');
      expect(text, 'Trang không được chứa bảng điểm theo quarter (header "Team") khi bug xảy ra').not.toContain('Team');
    });

    test(`BUG-02 [${m.name}]: URL kèm #match-detail → cùng hiện tượng trống như #details`, async ({ page }) => {
      await page.goto(`${BASE}/${m.slug}/${m.eventId}#match-detail`);
      await page.waitForLoadState('networkidle');
      const text = await getVisibleText(page);
      expect(text).not.toContain('Overall Stats');
    });

    test(`BASELINE-01 [${m.name}]: URL KHÔNG hash → "Overall Stats" hiển thị đúng (xác nhận đây không phải do thiếu data)`, async ({ page }) => {
      await page.goto(`${BASE}/${m.slug}/${m.eventId}`);
      await page.waitForLoadState('networkidle');
      const text = await getVisibleText(page);
      expect(text).toContain('Overall Stats');
      expect(text).toContain('Points');
      expect(text).toContain('Rebounds');
    });

    test(`BASELINE-02 [${m.name}]: URL kèm #box-score (tab khác) → hiển thị đúng, không bị ảnh hưởng bởi bug`, async ({ page }) => {
      await page.goto(`${BASE}/${m.slug}/${m.eventId}#box-score`);
      await page.waitForLoadState('networkidle');
      const text = await getVisibleText(page);
      expect(text).toMatch(/PTS|MIN|REB|AST/);
    });

    test(`BASELINE-03 [${m.name}]: URL kèm #stats (tab khác) → hiển thị đúng, không bị ảnh hưởng bởi bug`, async ({ page }) => {
      await page.goto(`${BASE}/${m.slug}/${m.eventId}#stats`);
      await page.waitForLoadState('networkidle');
      const text = await getVisibleText(page);
      expect(text).toContain('Shooting');
    });
  }

  test('ROOT-CAUSE-01: click tab "Details" từ UI (client-side) → FE tự XOÁ hash, không đặt lại thành #details — nên user bình thường không thể tự tạo ra URL lỗi qua thao tác UI', async ({ page }) => {
    const m = SAMPLE_MATCHES[0];
    await page.goto(`${BASE}/${m.slug}/${m.eventId}#box-score`);
    await page.waitForLoadState('networkidle');
    await page.getByRole('tab', { name: 'Details' }).click();
    await page.waitForLoadState('networkidle');
    const url = page.url();
    expect(url.includes('#details'), `URL sau khi click tab Details: ${url} — không nên tự có hash #details`).toBe(false);
    const text = await getVisibleText(page);
    expect(text).toContain('Overall Stats');
  });
});
