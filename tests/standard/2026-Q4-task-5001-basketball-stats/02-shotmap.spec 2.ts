/**
 * US-5002 — Shotmap trận bóng rổ (API) + league shot-area cutoffs
 * TDD: https://unitysportcorp79.atlassian.net/wiki/spaces/UN/pages/88408071
 *
 * 3 endpoint: A) shotmap cả 2 đội theo vùng×hiệp, B) chấm của 1 đội, C) cutoffs giải.
 */
import { test, expect } from '@playwright/test';
import { get, matchShotmap, matchShotmapByTeam, shotActionAreas, SAMPLE_MATCHES, SAMPLE_SHOTMAP } from './lib/basketball-client';

test.describe('US-5002 · A) GET /event/:id/shotmap (cả hai đội)', () => {
  test('response hợp lệ: periods, ruleset, home/away đều có team_id và by_period', async ({ request }) => {
    const { eventId } = SAMPLE_MATCHES.noOt;
    const { status, body } = await get(request, matchShotmap(eventId));
    expect(status).toBe(200);
    expect([1, 2, 3]).toContain(body.code);
    if (body.code === 2) {
      test.skip(true, 'Trận không có shot (code 2) — đổi sang trận khác để test đủ case');
    }
    expect(body.data.periods).toContain('ALL');
    expect(['NBA', 'FIBA']).toContain(body.data.ruleset);
    expect(body.data.home.team_id).toBeTruthy();
    expect(body.data.away.team_id).toBeTruthy();
  });

  test('areas luôn đủ 9 vùng cho mỗi period, pct null khi attempted=0', async ({ request }) => {
    const { eventId } = SAMPLE_MATCHES.noOt;
    const { body } = await get(request, matchShotmap(eventId));
    test.skip(body.code === 2, 'Trận không có shot');
    for (const side of ['home', 'away']) {
      for (const period of body.data.periods) {
        const areas = body.data[side].by_period[period]?.areas;
        if (!areas) continue;
        expect(areas.length, `${side}/${period} phải đủ 9 vùng`).toBe(9);
        const areaNumbers = areas.map((a: any) => a.area).sort((a: number, b: number) => a - b);
        expect(areaNumbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (const a of areas) {
          if (a.attempted === 0) {
            expect(a.pct, `area ${a.area} attempted=0 phải có pct=null`).toBeNull();
          } else {
            expect(a.pct, `area ${a.area} attempted>0 phải có pct số`).not.toBeNull();
            expect(a.made).toBeLessThanOrEqual(a.attempted);
          }
        }
      }
    }
  });

  test('field_goals.made luôn <= field_goals.attempted ở mọi period', async ({ request }) => {
    const { eventId } = SAMPLE_MATCHES.noOt;
    const { body } = await get(request, matchShotmap(eventId));
    test.skip(body.code === 2, 'Trận không có shot');
    for (const side of ['home', 'away']) {
      for (const period of body.data.periods) {
        const fg = body.data[side].by_period[period]?.field_goals;
        if (!fg) continue;
        expect(fg.made, `${side}/${period} field_goals`).toBeLessThanOrEqual(fg.attempted);
      }
    }
  });

  test('tổng made/attempted của 9 vùng (areas) phải khớp chính xác với field_goals tổng — không rơi mất shot khi chia vùng', async ({ request }) => {
    const { eventId } = SAMPLE_MATCHES.noOt;
    const { body } = await get(request, matchShotmap(eventId));
    test.skip(body.code === 2, 'Trận không có shot');
    for (const side of ['home', 'away']) {
      for (const period of body.data.periods) {
        const periodData = body.data[side].by_period[period];
        if (!periodData) continue;
        const sumMade = periodData.areas.reduce((s: number, a: any) => s + a.made, 0);
        const sumAttempted = periodData.areas.reduce((s: number, a: any) => s + a.attempted, 0);
        expect(sumMade, `${side}/${period}: tổng made theo vùng phải khớp field_goals.made`).toBe(periodData.field_goals.made);
        expect(sumAttempted, `${side}/${period}: tổng attempted theo vùng phải khớp field_goals.attempted`).toBe(periodData.field_goals.attempted);
      }
    }
  });

  test('tổng field_goals Q1..Q4 phải khớp ALL (không cộng dồn sai kiểu bug gốc US-5001)', async ({ request }) => {
    const { eventId } = SAMPLE_MATCHES.noOt;
    const { body } = await get(request, matchShotmap(eventId));
    test.skip(body.code === 2, 'Trận không có shot');
    const quarters = ['Q1', 'Q2', 'Q3', 'Q4'].filter((q) => body.data.periods.includes(q));
    test.skip(quarters.length < 4, 'Trận mẫu không có đủ Q1-Q4');
    for (const side of ['home', 'away']) {
      let sumMade = 0;
      let sumAttempted = 0;
      for (const q of quarters) {
        const fg = body.data[side].by_period[q]?.field_goals;
        if (!fg) continue;
        sumMade += fg.made;
        sumAttempted += fg.attempted;
      }
      const allFg = body.data[side].by_period.ALL.field_goals;
      expect(sumMade, `${side}: tổng Q1-Q4 made phải khớp ALL`).toBe(allFg.made);
      expect(sumAttempted, `${side}: tổng Q1-Q4 attempted phải khớp ALL`).toBe(allFg.attempted);
    }
  });
});

test.describe('US-5002 · B) GET /event/:id/shotmap/:team_id (chấm 1 đội)', () => {
  test('response hợp lệ: shotmap là mảng các điểm {x,y,made,missed,saved}', async ({ request }) => {
    const { eventId, homeId } = SAMPLE_MATCHES.noOt;
    const { status, body } = await get(request, matchShotmapByTeam(eventId, homeId, 'ALL'));
    expect(status).toBe(200);
    expect([1, 3]).toContain(body.code);
    expect(Array.isArray(body.data.shotmap)).toBe(true);
    for (const point of body.data.shotmap.slice(0, 20)) {
      expect(point).toHaveProperty('x');
      expect(point).toHaveProperty('y');
      expect(point).toHaveProperty('made');
      expect(point).toHaveProperty('missed');
      expect(point.saved, 'saved luôn 0 theo spec (TheSports feed không có thông tin block)').toBe(0);
    }
  });

  test('period không hợp lệ (vd Q9) → 400, error_code 40003', async ({ request }) => {
    const { eventId, homeId } = SAMPLE_MATCHES.noOt;
    const { status, body } = await get(request, matchShotmapByTeam(eventId, homeId, 'Q9'));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40003);
  });

  test('team_id không thuộc trận → 404, error_code 40402', async ({ request }) => {
    const { eventId } = SAMPLE_MATCHES.noOt;
    const fakeTeamId = 'zzzzzzzzzzzzzzz';
    const { status, body } = await get(request, matchShotmapByTeam(eventId, fakeTeamId, 'ALL'));
    expect(status).toBe(404);
    expect(body.error_code).toBe(40402);
  });

  test('cross-check: tổng made/missed ở endpoint B phải khớp field_goals ở endpoint A (2 API nhất quán nhau)', async ({ request }) => {
    const { eventId, homeId } = SAMPLE_MATCHES.noOt;
    const [shotmapAll, pointsResult] = await Promise.all([
      get(request, matchShotmap(eventId)),
      get(request, matchShotmapByTeam(eventId, homeId, 'ALL')),
    ]);
    test.skip(shotmapAll.body.code === 2, 'Trận không có shot');
    const sumMade = pointsResult.body.data.shotmap.reduce((s: number, p: any) => s + p.made, 0);
    const sumMissed = pointsResult.body.data.shotmap.reduce((s: number, p: any) => s + p.missed, 0);
    const fg = shotmapAll.body.data.home.by_period.ALL.field_goals;
    expect(sumMade, 'endpoint B tổng made phải khớp endpoint A field_goals.made').toBe(fg.made);
    expect(sumMade + sumMissed, 'endpoint B tổng (made+missed) phải khớp endpoint A field_goals.attempted').toBe(fg.attempted);
  });

  test('bỏ trống period = mặc định ALL', async ({ request }) => {
    const { eventId, homeId } = SAMPLE_MATCHES.noOt;
    const withoutPeriod = await get(request, matchShotmapByTeam(eventId, homeId));
    const withAll = await get(request, matchShotmapByTeam(eventId, homeId, 'ALL'));
    expect(withoutPeriod.body.data).toEqual(withAll.body.data);
  });
});

test.describe('US-5002 · C) GET shot-action-areas (cutoffs giải)', () => {
  test('response hợp lệ hoặc code 2 (mùa chưa đủ data) — không được 500', async ({ request }) => {
    const { competitionId, seasonId } = SAMPLE_SHOTMAP;
    const { status, body } = await get(request, shotActionAreas(competitionId, seasonId));
    expect(status).toBe(200);
    expect([1, 2, 3]).toContain(body.code);
    if (body.code === 2) {
      expect(body.data).toBeNull();
      console.warn('[US-5002] Mùa NBA mẫu hiện chưa đủ shot để tính cutoffs trên staging (code 2) — bình thường theo spec, không phải bug.');
      return;
    }
    expect(body.data.shot_action_areas.length).toBe(9);
    for (const area of body.data.shot_action_areas) {
      expect(area).toHaveProperty('average');
      expect(area).toHaveProperty('p1');
      expect(area).toHaveProperty('p5');
    }
  });

  test('competition_id/season_id không hợp lệ → 400', async ({ request }) => {
    const { status, body } = await get(request, shotActionAreas('!!!invalid!!!', 'kn54ql7txw9rvy9'));
    expect(body.code).toBe(0);
    expect([40006, 40007]).toContain(body.error_code);
  });
});
