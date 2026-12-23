/**
 * TEST FILE: esport-realtime-homepage.spec.ts
 *
 * JIRA: US-9027 — [API][Esport - General][Homepage] Realtime socket Homepage
 * Esports. Status: READY ON STAGING. Story cha: US-7774 ("Xử lý realtime
 * socket Homepage").
 *
 * PHẠM VI:
 *   - Verify trận đang Live trên Homepage Esports tự cập nhật trạng thái/tỉ
 *     số KHÔNG CẦN reload trang (trải nghiệm thực tế).
 *   - Verify cơ chế cập nhật có đúng là WebSocket (socket) như tên ticket
 *     yêu cầu, hay chỉ là HTTP polling.
 *
 * QUAN SÁT THỰC TẾ (2026-12-14, staging.uniscore.vn/en/esport):
 *   - Dữ liệu CÓ tự cập nhật (trận magic vs WBT Academy chuyển "Game 1 Live"
 *     -> "Game 2, magic Victory" không cần reload).
 *   - KHÔNG tìm thấy kết nối WebSocket nào (không có request ws://, wss://,
 *     không có header Upgrade: websocket).
 *   - Cơ chế thực tế: HTTP polling lặp lại ~8-10s/lần cho các API:
 *       GET /api/v2/csgo/event/{id}?language=en
 *       GET /api/v2/esport/event-count?language=en
 *       GET /api/v2/esport/events/live-v2/locale/VN?language=en
 *   -> Sai lệch so với tên/mô tả ticket ("realtime socket"), cần dev xác
 *      nhận đây là polling có chủ đích hay chưa triển khai xong WebSocket.
 *
 * CHẠY:
 *   npx playwright test tests/esport-realtime-homepage.spec.ts --project=chrome
 */

import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const RESULTS_DIR = path.join(__dirname, '..', 'results');
const HOMEPAGE_URL = 'https://staging.uniscore.vn/en/esport';
const OBSERVE_SECONDS = 50;

function saveJson(filename: string, data: unknown): void {
  if (!fs.existsSync(RESULTS_DIR)) fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(RESULTS_DIR, filename), JSON.stringify(data, null, 2), 'utf-8');
  console.log(`Đã lưu: results/${filename}`);
}

test.describe('Realtime Homepage Esports — US-9027', () => {
  test.setTimeout(0);

  test('[1] Trận Live tự động cập nhật trạng thái/tỉ số mà không cần reload trang', async ({ page }) => {
    await page.goto(HOMEPAGE_URL, { waitUntil: 'domcontentloaded' });

    const liveTab = page.getByRole('button', { name: /^Live \d+$/ });
    await expect(liveTab).toBeVisible({ timeout: 15000 });
    await liveTab.click();

    // Chọn trận live đầu tiên để theo dõi (mở panel chi tiết bên trái).
    const firstLiveMatch = page.locator('[cursor=pointer]').filter({ hasText: /Live|G\d/ }).first();
    await firstLiveMatch.click({ trial: false }).catch(() => {});

    const bodyTextBefore = await page.locator('body').innerText();

    console.log(`\n[1] Bắt đầu quan sát ${OBSERVE_SECONDS}s để xem trang có tự cập nhật không cần reload...`);
    await page.waitForTimeout(OBSERVE_SECONDS * 1000);

    const bodyTextAfter = await page.locator('body').innerText();
    const hasChanged = bodyTextBefore !== bodyTextAfter;

    saveJson('realtime-homepage-content-diff.json', {
      observedSeconds: OBSERVE_SECONDS,
      contentChanged: hasChanged,
    });

    console.log(`[1] Nội dung trang có thay đổi sau ${OBSERVE_SECONDS}s không reload: ${hasChanged}`);

    // Ghi nhận hành vi: nếu không có trận nào chuyển trạng thái/tỉ số trong
    // cửa sổ quan sát, test có thể không phát hiện thay đổi dù cơ chế vẫn
    // đúng (do live score không phải lúc nào cũng đổi mỗi 50s) — xem đây là
    // quan sát hỗ trợ, không phải assertion chặn absolute.
    expect.soft(
      hasChanged,
      `[QUAN SÁT] Nội dung trang không đổi sau ${OBSERVE_SECONDS}s dù đang ở tab Live. Có thể do không có trận nào ` +
        `đổi trạng thái đúng lúc quan sát — không nhất thiết là bug, nhưng cần re-test nếu lặp lại nhiều lần.`
    ).toBe(true);
  });

  test('[2] [SAI LỆCH SO VỚI SPEC] Cơ chế cập nhật là HTTP polling, không phải WebSocket thật', async ({ page }) => {
    const requestLog: Array<{ url: string; timestamp: number }> = [];
    const wsConnections: string[] = [];

    page.on('request', (req) => {
      const url = req.url();
      if (
        url.includes('/esport/event-count') ||
        url.includes('/esport/events/live-v2') ||
        /\/(csgo|lol|dota2)\/event\//.test(url)
      ) {
        requestLog.push({ url, timestamp: Date.now() });
      }
    });
    page.on('websocket', (ws) => {
      wsConnections.push(ws.url());
    });

    await page.goto(HOMEPAGE_URL, { waitUntil: 'domcontentloaded' });

    const liveTab = page.getByRole('button', { name: /^Live \d+$/ });
    await expect(liveTab).toBeVisible({ timeout: 15000 });
    await liveTab.click();

    await page.waitForTimeout(OBSERVE_SECONDS * 1000);

    const uniqueUrls = [...new Set(requestLog.map((r) => r.url.split('?')[0]))];
    const repeatCounts = uniqueUrls.map((u) => ({
      endpoint: u,
      count: requestLog.filter((r) => r.url.split('?')[0] === u).length,
    }));

    saveJson('realtime-homepage-polling-evidence.json', {
      observedSeconds: OBSERVE_SECONDS,
      websocketConnections: wsConnections,
      repeatedHttpCalls: repeatCounts,
    });

    console.log(`\n[2] WebSocket connections found: ${wsConnections.length} (${JSON.stringify(wsConnections)})`);
    console.log(`[2] Repeated HTTP calls trong ${OBSERVE_SECONDS}s: ${JSON.stringify(repeatCounts)}`);

    // ASSERTION BÁO HIỆU SAI LỆCH: ticket tên "Realtime SOCKET Homepage
    // Esports" nhưng không có kết nối WebSocket nào — chỉ polling HTTP lặp
    // lại nhiều lần. Nếu dev đã chuyển sang WebSocket thật, wsConnections
    // sẽ > 0 và assertion dưới sẽ pass.
    expect.soft(
      wsConnections.length,
      `[SAI LỆCH SPEC] Không tìm thấy kết nối WebSocket nào trong ${OBSERVE_SECONDS}s quan sát, dù ticket yêu cầu ` +
        `"realtime socket". Cơ chế thực tế là HTTP polling lặp lại: ${JSON.stringify(repeatCounts)}`
    ).toBeGreaterThan(0);

    const hasRepeatedPolling = repeatCounts.some((r) => r.count >= 3);
    expect(
      hasRepeatedPolling,
      `Xác nhận có HTTP polling lặp lại (>=3 lần trong ${OBSERVE_SECONDS}s) cho ít nhất 1 endpoint: ${JSON.stringify(repeatCounts)}`
    ).toBe(true);
  });
});
