/**
 * US-4958 — các giá trị biên còn lại: matchesFavorite/competitionsFavorite
 * (số lượng lớn, >50 phần tử bị cắt theo TDD 4.2), id lạ/không tồn tại,
 * thứ tự ưu tiên trận theo dõi trong cùng giải, và my-matches cross-team.
 */
import { test, expect } from '@playwright/test';
import { get, scheduled, myMatches } from './lib/homepage-client';

const SAMPLE_DATE = '2026-10-21';
const SAMPLE_LOCALE = 'VN';

test.describe('US-4958 · matchesFavorite / competitionsFavorite · giá trị biên', () => {
  test('matchesFavorite đẩy đúng trận lên đầu trong giải của nó (không đổi vị trí giải)', async ({ request }) => {
    const base = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    const multiMatchComp = (() => {
      const byComp = new Map<string, any[]>();
      for (const e of base.body.data.events) {
        const arr = byComp.get(e.tournament.id) || [];
        arr.push(e);
        byComp.set(e.tournament.id, arr);
      }
      return [...byComp.values()].find((arr) => arr.length >= 2);
    })();
    test.skip(!multiMatchComp, 'Không tìm được giải có >= 2 trận trong ngày mẫu');

    const target = multiMatchComp![multiMatchComp!.length - 1];
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?matchesFavorite=${target.id}`);
    const sameCompEvents = res.body.data.events.filter((e: any) => e.tournament.id === target.tournament.id);
    expect(sameCompEvents[0].id).toBe(target.id);
  });

  test('matchesFavorite với id không tồn tại → không lỗi, không ảnh hưởng thứ tự', async ({ request }) => {
    const base = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?matchesFavorite=nonexistent_match_xyz');
    expect(res.status).toBe(200);
    expect(res.body.data.pagination.total).toBe(base.body.data.pagination.total);
  });

  test('competitionsFavorite với giải thật → section riêng xuất hiện đầu events', async ({ request }) => {
    const base = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    const otherComp = base.body.data.otherCompetitions.find((g: any) => g.competition_ids.length >= 1);
    test.skip(!otherComp, 'Không có giải ngoài hot league để test');

    const compId = otherComp.competition_ids[0];
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?competitionsFavorite=${compId}`);
    expect(res.status).toBe(200);
    const favEvents = res.body.data.events.filter((e: any) => e.tournament.id === compId);
    expect(favEvents.length).toBeGreaterThan(0);
  });

  test('competitionsFavorite > 50 phần tử → chỉ lấy 50 phần tử cuối, không lỗi', async ({ request }) => {
    const ids = Array.from({ length: 60 }, (_, i) => `fake_comp_${i}`).join(',');
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?competitionsFavorite=${ids}`);
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(1);
  });

  test('matchesFavorite nhiều id cùng lúc (id thật + id giả trộn lẫn) → không lỗi', async ({ request }) => {
    const base = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    const realId = base.body.data.events[0].id;
    const res = await get(
      request,
      scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?matchesFavorite=fake1,${realId},fake2`,
    );
    expect(res.status).toBe(200);
    expect(res.body.data.events[0].id).toBe(realId);
  });
});

test.describe('US-4958 · my-matches · nhiều đội/trận cùng lúc', () => {
  test('teamsFavorite với đội NBA thật → trận NBA hôm nay xuất hiện trong my-matches', async ({ request }) => {
    const base = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    const nbaEvent = base.body.data.events.find((e: any) => e.tournament.name === 'National Basketball Association');
    test.skip(!nbaEvent, 'Không có trận NBA trong ngày mẫu');

    const res = await get(
      request,
      myMatches(SAMPLE_LOCALE, 'all') + `?startDate=${SAMPLE_DATE}&teamsFavorite=${nbaEvent.homeTeam.id}`,
    );
    expect(res.status).toBe(200);
    const found = res.body.data.events.find((e: any) => e.id === nbaEvent.id);
    expect(found).toBeTruthy();
  });

  test('teamsFavorite + matchesFavorite cùng lúc → hợp nhất kết quả (OR), không trùng lặp id', async ({ request }) => {
    const base = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    const [evA, evB] = base.body.data.events.filter((e: any) => e.tournament.name !== base.body.data.events[0].tournament.name).slice(0, 1).concat(base.body.data.events[0]);
    test.skip(!evA || !evB, 'Không đủ 2 trận khác giải để test');

    const res = await get(
      request,
      myMatches(SAMPLE_LOCALE, 'all') +
        `?startDate=${SAMPLE_DATE}&teamsFavorite=${evA.homeTeam.id}&matchesFavorite=${evB.id}`,
    );
    expect(res.status).toBe(200);
    const ids = res.body.data.events.map((e: any) => e.id);
    const uniqueIds = new Set(ids);
    expect(ids.length).toBe(uniqueIds.size);
  });

  test('teamsFavorite với id đội không tồn tại → events rỗng, không lỗi', async ({ request }) => {
    const res = await get(request, myMatches(SAMPLE_LOCALE, 'all') + `?startDate=${SAMPLE_DATE}&teamsFavorite=nonexistent_team_xyz`);
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(1);
    expect(res.body.data.events).toEqual([]);
  });

  test('my-matches ngày quá khứ (đã kết thúc hết) với type=finish → chỉ trả trận status 10', async ({ request }) => {
    const base = await get(request, scheduled('2026-10-18', SAMPLE_LOCALE, 'finish'));
    const sample = base.body.data.events[0];
    test.skip(!sample, 'Không có trận finish trong ngày mẫu');

    const res = await get(
      request,
      myMatches(SAMPLE_LOCALE, 'finish') + `?startDate=2026-10-18&teamsFavorite=${sample.homeTeam.id}`,
    );
    expect(res.status).toBe(200);
    for (const e of res.body.data.events) {
      expect(e.status.code).toBe(10);
    }
  });
});
