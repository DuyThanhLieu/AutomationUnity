/**
 * US-4958 — sport-events/my-matches. TDD mục 4.2 (#3, "my-matches").
 */
import { test, expect } from '@playwright/test';
import { get, myMatches, SAMPLE_LOCALE, SAMPLE_DATE } from './lib/homepage-client';

test.describe('US-4958 · my-matches · validate', () => {
  test('thiếu startDate (bắt buộc) → 422', async ({ request }) => {
    const res = await get(request, myMatches(SAMPLE_LOCALE, 'all'));
    expect(res.status).toBe(422);
    expect(res.body.errors.startDate).toContain('ISO 8601');
  });

  test('startDate không hợp lệ (không phải ngày ISO 8601) → 422', async ({ request }) => {
    const res = await get(request, myMatches(SAMPLE_LOCALE, 'all') + '?startDate=not-a-date');
    expect(res.status).toBe(422);
    expect(res.body.errors.startDate).toBeTruthy();
  });

  test('type ngoài {all,upcoming,live,finish} → 422 (kiểm tra trước path locale)', async ({ request }) => {
    const res = await get(request, myMatches(SAMPLE_LOCALE, 'bogus') + `?startDate=${SAMPLE_DATE}`);
    expect(res.status).toBe(422);
  });

  test('startDate hợp lệ, không có favourite nào → events rỗng, code vẫn 1', async ({ request }) => {
    const res = await get(request, myMatches(SAMPLE_LOCALE, 'all') + `?startDate=${SAMPLE_DATE}`);
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(1);
    expect(res.body.data.events).toEqual([]);
    expect(res.body.data.pagination.size).toBe(50);
  });
});

test.describe('US-4958 · my-matches · theo dõi trận/đội', () => {
  test('matchesFavorite với id không tồn tại → không lỗi, trả rỗng', async ({ request }) => {
    const res = await get(request, myMatches(SAMPLE_LOCALE, 'all') + `?startDate=${SAMPLE_DATE}&matchesFavorite=nonexistent_id_12345`);
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(1);
    expect(res.body.data.events).toEqual([]);
  });

  test('teamsFavorite với id đội thật (lấy từ scheduled) → trả đúng trận của đội đó trong ngày', async ({ request }) => {
    const scheduledRes = await get(request, `/scheduled-events-pagination-v2/${SAMPLE_DATE}/locale/${SAMPLE_LOCALE}/type/all`);
    const sample = scheduledRes.body.data.events[0];
    expect(sample).toBeTruthy();

    const res = await get(
      request,
      myMatches(SAMPLE_LOCALE, 'all') + `?startDate=${SAMPLE_DATE}&teamsFavorite=${sample.homeTeam.id}`,
    );
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(1);
    const found = res.body.data.events.find((e: any) => e.id === sample.id);
    expect(found).toBeTruthy();
  });

  test('matchesFavorite với id trận thật → trận đó xuất hiện trong kết quả', async ({ request }) => {
    const scheduledRes = await get(request, `/scheduled-events-pagination-v2/${SAMPLE_DATE}/locale/${SAMPLE_LOCALE}/type/all`);
    const sample = scheduledRes.body.data.events[0];
    expect(sample).toBeTruthy();

    const res = await get(request, myMatches(SAMPLE_LOCALE, 'all') + `?startDate=${SAMPLE_DATE}&matchesFavorite=${sample.id}`);
    expect(res.status).toBe(200);
    const ids = res.body.data.events.map((e: any) => e.id);
    expect(ids).toContain(sample.id);
  });

  test('type=live → không phụ thuộc startDate, chỉ trả trận đang đá được theo dõi', async ({ request }) => {
    const scheduledRes = await get(request, `/scheduled-events-pagination-v2/${SAMPLE_DATE}/locale/${SAMPLE_LOCALE}/type/all`);
    const sample = scheduledRes.body.data.events[0];

    const res = await get(request, myMatches(SAMPLE_LOCALE, 'live') + `?startDate=${SAMPLE_DATE}&teamsFavorite=${sample.homeTeam.id}`);
    expect(res.status).toBe(200);
    for (const e of res.body.data.events) {
      expect(e.status.type).toBe('inprogress');
    }
  });
});
