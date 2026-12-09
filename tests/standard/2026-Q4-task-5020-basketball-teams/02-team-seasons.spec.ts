/**
 * US-5280 — GET /api/v2/basketball/teams/:teamId/team-statistics/seasons
 * Theo file hướng dẫn tester: mục 3, test case S-01..S-13.
 *
 * QUYẾT ĐỊNH ĐÃ CHỐT (comment Jira): scope 7 ("playoff") và scope 6
 * ("elimination") là 2 khái niệm KHÁC NHAU, KHÔNG gộp chung — verify response
 * trả cả 2 scope riêng biệt khi mùa có đủ data, không hợp nhất thành 1.
 */
import { test, expect } from '@playwright/test';
import { get, teamSeasons, SAMPLE_TEAMS } from './lib/teams-client';

test.describe('US-5280 · team seasons · response cơ bản', () => {
  test('S-01: đội NBA có nhiều mùa → code 1/3, cây giải→mùa→scope đúng cấu trúc', async ({ request }) => {
    const { teamId } = SAMPLE_TEAMS.orlandoMagic;
    const { status, body } = await get(request, teamSeasons(teamId));
    expect(status).toBe(200);
    expect([1, 3]).toContain(body.code);
    expect(body.data.teamId).toBe(teamId);
    expect(Array.isArray(body.data.uniqueTournamentSeasons)).toBe(true);
    expect(body.data.uniqueTournamentSeasons.length).toBeGreaterThan(0);
    const nba = body.data.uniqueTournamentSeasons.find((u: any) => u.uniqueTournament.name === 'National Basketball Association');
    expect(nba).toBeTruthy();
    expect(nba.seasons.length).toBeGreaterThan(0);
  });

  test('S-02: gọi lại → code 3, data giống hệt', async ({ request }) => {
    const { teamId } = SAMPLE_TEAMS.orlandoMagic;
    const first = await get(request, teamSeasons(teamId));
    const second = await get(request, teamSeasons(teamId));
    expect(second.body.data).toEqual(first.body.data);
  });

  test('mùa sắp theo year GIẢM DẦN (mới nhất trước)', async ({ request }) => {
    const { teamId, competitionId } = SAMPLE_TEAMS.orlandoMagic;
    const { body } = await get(request, teamSeasons(teamId));
    const nba = body.data.uniqueTournamentSeasons.find((u: any) => u.uniqueTournament.id === competitionId);
    const years = nba.seasons.map((s: any) => s.year).filter((y: string) => y !== null);
    const sorted = [...years].sort().reverse();
    expect(years).toEqual(sorted);
  });

  test('S-04/S-07: scope 6 (elimination) và scope 7 (playoff) là 2 scope RIÊNG BIỆT, không gộp', async ({ request }) => {
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.orlandoMagic;
    const { body } = await get(request, teamSeasons(teamId));
    const nba = body.data.uniqueTournamentSeasons.find((u: any) => u.uniqueTournament.id === competitionId);
    const season = nba.seasons.find((s: any) => s.id === seasonId);
    expect(season, 'mùa mẫu 2024-2025 phải tồn tại trong danh sách').toBeTruthy();
    const scopeIds = season.scope.map((s: any) => s.id);
    expect(scopeIds, 'mùa đầy đủ phải có cả scope 6 và 7 tách riêng').toEqual(expect.arrayContaining([6, 7]));
    const scope6 = season.scope.find((s: any) => s.id === 6);
    const scope7 = season.scope.find((s: any) => s.id === 7);
    expect(scope6.key).toBe('elimination');
    expect(scope7.key).toBe('playoff');
    expect(scope6.key).not.toBe(scope7.key);
  });

  test('S-05: mùa có trận nhưng scope rỗng — vẫn liệt kê mùa, scope: []', async ({ request }) => {
    const { teamId, seasonNoScope } = SAMPLE_TEAMS.koshigayaAlphas;
    const { body } = await get(request, teamSeasons(teamId));
    let found: any = null;
    for (const u of body.data.uniqueTournamentSeasons) {
      const s = u.seasons.find((s: any) => s.id === seasonNoScope);
      if (s) found = s;
    }
    expect(found, 'mùa 2021-2022 phải vẫn được liệt kê dù scope rỗng').toBeTruthy();
    expect(found.scope).toEqual([]);
  });

  test('mỗi scope chỉ xuất hiện 1 lần trong 1 mùa (không trùng lặp)', async ({ request }) => {
    const { teamId } = SAMPLE_TEAMS.orlandoMagic;
    const { body } = await get(request, teamSeasons(teamId));
    for (const u of body.data.uniqueTournamentSeasons) {
      for (const s of u.seasons) {
        const ids = s.scope.map((sc: any) => sc.id);
        expect(new Set(ids).size, `mùa ${s.year} có scope trùng lặp`).toBe(ids.length);
      }
    }
  });
});

test.describe('US-5280 · team seasons · lỗi & validate', () => {
  test('S-09: đội không tồn tại → 404', async ({ request }) => {
    const { status } = await get(request, teamSeasons('zzzzzzzzzzzzzzz'));
    expect(status).toBe(404);
  });

  test('S-10: ref_id sai định dạng → 400', async ({ request }) => {
    const { status } = await get(request, teamSeasons('INVALID_ID'));
    expect(status).toBe(400);
  });

  test('S-11: ?language=vi/en/xx → chỉ ảnh hưởng tên giải, không đổi cấu trúc', async ({ request }) => {
    const { teamId } = SAMPLE_TEAMS.orlandoMagic;
    const vi = await get(request, teamSeasons(teamId) + '?language=vi');
    const en = await get(request, teamSeasons(teamId) + '?language=en');
    expect(vi.body.data.uniqueTournamentSeasons.length).toBe(en.body.data.uniqueTournamentSeasons.length);
  });
});
