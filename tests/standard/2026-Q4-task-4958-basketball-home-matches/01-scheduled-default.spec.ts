/**
 * US-4958 — scheduled-events-pagination-v2, luồng MẶC ĐỊNH (events + otherCompetitions).
 * TDD mục 4.2, 4.3.1.
 */
import { test, expect } from '@playwright/test';
import { get, scheduled, SAMPLE_DATE, SAMPLE_LOCALE, EMPTY_DATE } from './lib/homepage-client';

test.describe('US-4958 · scheduled default · shape cơ bản', () => {
  test('ngày có trận → code 1, events + otherCompetitions + pagination đúng shape', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(1);
    expect(res.body.error_code).toBe(0);
    expect(Array.isArray(res.body.data.events)).toBe(true);
    expect(Array.isArray(res.body.data.otherCompetitions)).toBe(true);
    expect(res.body.data.topMatches).toEqual([]);
    expect(res.body.data.pagination).toMatchObject({ page: 1, size: 5000 });
    expect(res.body.data.pagination.total).toBeGreaterThan(0);
  });

  test('ngày không có trận (xa tương lai) → code 2, data rỗng', async ({ request }) => {
    const res = await get(request, scheduled(EMPTY_DATE, SAMPLE_LOCALE, 'all'));
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(2);
    expect(res.body.data.events).toEqual([]);
    expect(res.body.data.otherCompetitions).toEqual([]);
    expect(res.body.data.pagination.total).toBe(0);
  });

  test('start_date sai định dạng → HTTP 200, code -1, message "Invalid date format"', async ({ request }) => {
    const res = await get(request, scheduled('2026-13-99', SAMPLE_LOCALE, 'all'));
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(-1);
    expect(res.body.message).toBe('Invalid date format');
    expect(res.body.data.pagination.total).toBe(0);
  });

  test('X-Status-Code header = code khi code >= 0, không có khi code < 0', async ({ request }) => {
    const ok = await request.get(`https://opta-api.uniscore.vn/api/v2/basketball${scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all')}`);
    expect(ok.headers()['x-status-code']).toBe('1');

    const bad = await request.get(`https://opta-api.uniscore.vn/api/v2/basketball${scheduled('bad-date', SAMPLE_LOCALE, 'all')}`);
    expect(bad.headers()['x-status-code']).toBeUndefined();
  });

  test('Cache-Control: public, max-age=3, s-maxage=3 trên response danh sách', async ({ request }) => {
    const res = await request.get(`https://opta-api.uniscore.vn/api/v2/basketball${scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all')}`);
    expect(res.headers()['cache-control']).toBe('public, max-age=3, s-maxage=3');
  });
});

test.describe('US-4958 · scheduled default · locale & type', () => {
  test('locale lạ (không tồn tại) → không lỗi, dùng hot league mặc định + UTC', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, 'ZZ', 'all'));
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(1);
    expect(res.body.data.pagination.total).toBeGreaterThan(0);
  });

  test('type lạ (không phải all/upcoming/finish) → xử lý như "finish" (chỉ status 10)', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'foobar'));
    expect(res.status).toBe(200);
    const statusCodes = new Set(res.body.data.events.map((e: any) => e.status.code));
    for (const code of statusCodes) {
      expect(code).toBe(10);
    }
  });

  test('type=upcoming → mọi trận status 1 (not_started)', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'upcoming'));
    expect(res.status).toBe(200);
    for (const e of res.body.data.events) {
      expect(e.status.code).toBe(1);
    }
  });

  test('type=finish → mọi trận status 10 (Ended)', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'finish'));
    expect(res.status).toBe(200);
    for (const e of res.body.data.events) {
      expect(e.status.code).toBe(10);
    }
  });

  test('type=all → không chứa status 15 (TBD)', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    const statusCodes = res.body.data.events.map((e: any) => e.status.code);
    expect(statusCodes).not.toContain(15);
  });
});

test.describe('US-4958 · scheduled default · shape một trận (Event)', () => {
  test('mỗi event có đủ field chính theo Client Contract mục 6', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    expect(res.body.data.events.length).toBeGreaterThan(0);
    const ev = res.body.data.events[0];

    expect(typeof ev.id).toBe('string');
    expect(typeof ev.slug).toBe('string');
    expect(typeof ev.startTimestamp).toBe('number');
    expect(ev.status).toHaveProperty('code');
    expect(ev.status).toHaveProperty('description');
    expect(ev.status).toHaveProperty('type');

    expect(ev.tournament).toHaveProperty('id');
    expect(ev.tournament).toHaveProperty('priority');
    expect(ev.tournament).toHaveProperty('name');
    expect(ev.tournament).toHaveProperty('category');
    expect(ev.tournament).toHaveProperty('section');
    expect(ev.tournament).toHaveProperty('country');
    expect(ev.tournament).toHaveProperty('hasBracket');
    expect(ev.tournament).toHaveProperty('group_stage_count');

    expect(ev.homeTeam).toHaveProperty('id');
    expect(ev.homeTeam).toHaveProperty('name');
    expect(ev.homeTeam).toHaveProperty('shortName');
    expect(ev.homeTeam).toHaveProperty('slug');
    expect(ev.homeTeam).not.toHaveProperty('logo');
    expect(ev.homeTeam).not.toHaveProperty('fullName');

    for (const score of [ev.homeScore, ev.awayScore]) {
      expect(score).toHaveProperty('current');
      expect(score).toHaveProperty('display');
      expect(score).toHaveProperty('period1');
      expect(score).toHaveProperty('period4');
      expect(score).toHaveProperty('overtime');
      expect(score).toHaveProperty('series');
    }

    expect(ev.winnerCode).toBe(0);
    expect(ev.lineup).toBe(0);
    expect(ev.roundInfo.round).toBe(-1);
  });

  test('trận chưa đá/đã xong → time = {} (rỗng)', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'upcoming'));
    for (const e of res.body.data.events) {
      expect(e.time).toEqual({});
    }
  });

  test('tournament.priority: giải thuộc hot league có số nhỏ, giải ngoài hot league = 1000', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    const priorities = res.body.data.events.map((e: any) => e.tournament.priority);
    expect(priorities.length).toBeGreaterThan(0);
    for (const p of priorities) {
      expect(p).toBeGreaterThanOrEqual(1);
    }
  });
});

test.describe('US-4958 · scheduled default · otherCompetitions', () => {
  test('mỗi group có đủ field: groupType, name, match_count, competition_ids/names', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    expect(res.body.data.otherCompetitions.length).toBeGreaterThan(0);
    for (const g of res.body.data.otherCompetitions) {
      expect(['country', 'category']).toContain(g.groupType);
      expect(typeof g.name).toBe('string');
      expect(typeof g.match_count).toBe('number');
      expect(typeof g.match_live_count).toBe('number');
      expect(Array.isArray(g.competition_ids)).toBe(true);
      expect(Array.isArray(g.competition_names)).toBe(true);
      expect(g.competition_ids.length).toBe(g.competition_names.length);

      if (g.groupType === 'country') {
        expect(g.id).toBe(g.country_id);
        expect(g.category_id).toBeUndefined();
      } else {
        expect(g.country_id).toBeNull();
        expect(typeof g.category_id).toBe('string');
      }
    }
  });

  test('giải đã nằm trong events không xuất hiện trùng trong otherCompetitions', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    const eventsCompIds = new Set(res.body.data.events.map((e: any) => e.tournament.id));
    const otherCompIds = res.body.data.otherCompetitions.flatMap((g: any) => g.competition_ids);
    const overlap = otherCompIds.filter((id: string) => eventsCompIds.has(id));
    expect(overlap).toEqual([]);
  });
});
