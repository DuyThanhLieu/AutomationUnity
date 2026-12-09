import { test, expect } from '@playwright/test';
import { get, scheduledEvents, TODAY } from './lib/other-matches-client';

test.describe('US-6647 · Fix chính: mảng "competitions" mới trong otherCompetitions', () => {
  for (const type of ['all', 'upcoming'] as const) {
    test(`COMP-${type}-01: mọi nhóm otherCompetitions có mảng competitions, tổng match_count/match_live_count của các giải con = số của nhóm`, async ({ request }) => {
      const { status, body } = await get(request, scheduledEvents(TODAY, type));
      expect(status).toBe(200);
      const groups = body.data.otherCompetitions;
      expect(Array.isArray(groups)).toBe(true);
      for (const g of groups) {
        expect(Array.isArray(g.competitions)).toBe(true);
        const totalMatches = g.competitions.reduce((sum: number, c: any) => sum + c.match_count, 0);
        const totalLive = g.competitions.reduce((sum: number, c: any) => sum + c.match_live_count, 0);
        expect(totalMatches).toBe(g.match_count);
        expect(totalLive).toBe(g.match_live_count);
      }
    });
  }

  test('COMP-02: mỗi competition trong mảng có đủ field id, name, match_count, match_live_count', async ({ request }) => {
    const { body } = await get(request, scheduledEvents(TODAY, 'all'));
    const groups = body.data.otherCompetitions;
    expect(groups.length).toBeGreaterThan(0);
    for (const g of groups) {
      for (const c of g.competitions) {
        expect(c).toHaveProperty('id');
        expect(c).toHaveProperty('name');
        expect(c).toHaveProperty('match_count');
        expect(c).toHaveProperty('match_live_count');
      }
    }
  });

  test('COMP-03: field cũ của nhóm (category_id, competition_ids, competition_names, country_id, groupType, id, match_count, match_live_count) vẫn giữ nguyên — không breaking client cũ', async ({ request }) => {
    const { body } = await get(request, scheduledEvents(TODAY, 'all'));
    const g = body.data.otherCompetitions[0];
    for (const key of [
      'category_id',
      'competition_ids',
      'competition_names',
      'country_id',
      'groupType',
      'id',
      'match_count',
      'match_live_count',
    ]) {
      expect(g).toHaveProperty(key);
    }
  });
});

test.describe('US-6647 · Mở 1 giải qua competitionIds (luồng cũ) — verify đúng match_count đã khai báo', () => {
  test('OPEN-01: mở toàn bộ giải con trong otherCompetitions, số trận trả về khớp match_count đã khai báo', async ({ request }) => {
    const { body } = await get(request, scheduledEvents(TODAY, 'all'));
    const groups = body.data.otherCompetitions;
    const allComps: { id: string; name: string; expected: number }[] = [];
    for (const g of groups) {
      for (const c of g.competitions) {
        if (c.match_count > 0) allComps.push({ id: c.id, name: c.name, expected: c.match_count });
      }
    }
    expect(allComps.length).toBeGreaterThan(0);

    const mismatches: any[] = [];
    for (const c of allComps) {
      const { body: compBody } = await get(
        request,
        scheduledEvents(TODAY, 'all', 1, { competitionIds: c.id }),
      );
      const actual = compBody.data.events.length;
      if (actual !== c.expected) {
        mismatches.push({ ...c, actual });
      }
    }
    console.log(`OPEN-01: đã test ${allComps.length} giải, ${mismatches.length} lệch`);
    if (mismatches.length) console.log('Chi tiết lệch:', JSON.stringify(mismatches));
    expect(mismatches.length).toBe(0);
  });

  test('OPEN-02: gộp nhiều competitionIds (comma-separated) trả đúng tổng số trận', async ({ request }) => {
    const { body } = await get(request, scheduledEvents(TODAY, 'all'));
    const groups = body.data.otherCompetitions;
    const comps = groups.flatMap((g: any) => g.competitions).filter((c: any) => c.match_count > 0);
    const [a, b] = comps;
    const { body: merged } = await get(
      request,
      scheduledEvents(TODAY, 'all', 1, { competitionIds: `${a.id},${b.id}` }),
    );
    expect(merged.data.events.length).toBe(a.match_count + b.match_count);
  });
});

test.describe('US-6647 · Input biên', () => {
  test('EDGE-01: competitionIds không tồn tại → rỗng an toàn, không lỗi HTTP', async ({ request }) => {
    const { status, body } = await get(request, scheduledEvents(TODAY, 'all', 1, { competitionIds: 'nonexistent999' }));
    expect(status).toBe(200);
    expect(body.data.events).toEqual([]);
  });

  test('EDGE-02: thiếu param competitionIds hoàn toàn → vẫn HTTP 200 (hành vi mặc định không đổi)', async ({ request }) => {
    const { status, body } = await get(request, scheduledEvents(TODAY, 'all'));
    expect(status).toBe(200);
    expect(body.code).toBe(1);
  });
});
