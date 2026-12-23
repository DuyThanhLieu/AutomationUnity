/**
 * US-4958 — events/live-v2 và event-count. TDD mục 4.2 (#2, #4).
 */
import { test, expect } from '@playwright/test';
import { get, liveV2, eventCount, SAMPLE_LOCALE } from './lib/homepage-client';

test.describe('US-4958 · events/live-v2', () => {
  test('trả {events, pagination}, mọi trận status.type = inprogress', async ({ request }) => {
    const res = await get(request, liveV2(SAMPLE_LOCALE));
    expect(res.status).toBe(200);
    // code=1 (OK, có trận live) hoặc code=2 (EMPTY_DATA, không có trận live lúc
    // gọi) đều hợp lệ — số trận live thay đổi liên tục theo thời gian thực.
    expect([1, 2]).toContain(res.body.code);
    expect(Array.isArray(res.body.data.events)).toBe(true);
    expect(res.body.data.pagination).toHaveProperty('total');

    for (const e of res.body.data.events) {
      expect(e.status.type).toBe('inprogress');
      expect(e.status.code).toBeGreaterThanOrEqual(2);
      expect(e.status.code).toBeLessThanOrEqual(9);
    }
  });

  test('trận live có time {runSeconds, countDown, updateTime, remainTime} khác rỗng', async ({ request }) => {
    const res = await get(request, liveV2(SAMPLE_LOCALE));
    test.skip(res.body.data.events.length === 0, 'Không có trận live lúc chạy test');

    const ev = res.body.data.events[0];
    expect(ev.time).toHaveProperty('runSeconds');
    expect(ev.time).toHaveProperty('countDown');
    expect(ev.time).toHaveProperty('updateTime');
    expect(ev.time).toHaveProperty('remainTime');
  });

  test('scheduled với type=live không được hỗ trợ đúng nghĩa (phải dùng live-v2)', async ({ request }) => {
    // Theo FAQ Client Contract mục 8: scheduled type lạ xử lý như finish, không phải live thật.
    const res = await get(request, `/scheduled-events-pagination-v2/2026-10-21/locale/${SAMPLE_LOCALE}/type/live`);
    expect(res.status).toBe(200);
    const statusCodes = new Set(res.body.data.events.map((e: any) => e.status.code));
    // Vì "live" không nằm trong {all,upcoming,finish}, xử lý như finish => chỉ status 10.
    for (const code of statusCodes) {
      expect(code).toBe(10);
    }
  });
});

test.describe('US-4958 · event-count', () => {
  test('trả {live: n} với n là số nguyên >= 0', async ({ request }) => {
    const res = await get(request, eventCount() + `?locale=${SAMPLE_LOCALE}`);
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(1);
    expect(typeof res.body.data.live).toBe('number');
    expect(Number.isInteger(res.body.data.live)).toBe(true);
    expect(res.body.data.live).toBeGreaterThanOrEqual(0);
  });

  test('event-count khớp số lượng trận trả về bởi live-v2', async ({ request }) => {
    const [countRes, liveRes] = await Promise.all([
      get(request, eventCount() + `?locale=${SAMPLE_LOCALE}`),
      get(request, liveV2(SAMPLE_LOCALE)),
    ]);
    // Cho phép lệch nhỏ vì 2 request không atomic (trận có thể đổi trạng thái giữa 2 lần gọi).
    expect(Math.abs(countRes.body.data.live - liveRes.body.data.events.length)).toBeLessThanOrEqual(2);
  });
});
