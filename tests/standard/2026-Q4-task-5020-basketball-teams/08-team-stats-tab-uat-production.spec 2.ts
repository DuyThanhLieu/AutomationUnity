/**
 * US-4793 — UAT trên production. GET /teams/:teamId/unique-tournament/:competitionId/
 * season/:seasonId/stats — tab "Stats" trong Team Detail (5 nhóm: summary/offense/
 * rebounds/defense/other).
 *
 * Đã PASS 12/12 trên staging (opta-api.uniscore.vn, xem 06-team-stats-tab.spec.ts),
 * bao gồm bug ST-09 (team matches=0 → fieldGoalPercentage có giá trị dù made/attempted
 * null) đã được dev fix và verify lại trên staging 02/11/2026.
 *
 * DOMAIN PRODUCTION: api.uni-score.com (khác domain staging opta-api.uniscore.vn).
 * Verify thủ công (2026-11-05):
 *   - Mẫu chính (teamId bm0nxicar4zs3t6, Jira US-4793) → data khớp ĐÚNG số liệu đã
 *     đối chiếu DB trong report 02/11 (FG Made/game 41.7, Attempted/game 90.3, FG% 46.2).
 *   - ST-09 (teamId o6jamaxc1ons3t6, G League matches=0) → fieldGoalPercentage: null,
 *     NHẤT QUÁN với made/attempted (null) — bug ĐÃ FIX, không tái hiện trên production.
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const PROD_BASE = 'https://api.uni-score.com/api/v2/basketball';

async function get(request: APIRequestContext, path: string) {
  const res = await request.get(`${PROD_BASE}${path}`);
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // body không phải JSON
  }
  return { status: res.status(), body: json };
}

const teamStats = (teamId: string, competitionId: string, seasonId: string, scope?: number, language?: string) => {
  const params = new URLSearchParams();
  if (scope !== undefined) params.set('scope', String(scope));
  if (language) params.set('language', language);
  const qs = params.toString();
  return `/teams/${teamId}/unique-tournament/${competitionId}/season/${seasonId}/stats${qs ? `?${qs}` : ''}`;
};

const GROUPS = ['summary', 'offense', 'rebounds', 'defense', 'other'];

/** Mẫu trong comment Jira US-4793 (truong nv, 2026-10-29) — tồn tại trên cả staging/production. */
const SAMPLE = {
  teamId: 'bm0nxicar4zs3t6',
  competitionId: '70asdo2eb4t7tmm',
  seasonId: 'c9dxsqza051r5s2',
};

/** ST-09 — team matches=0 (NBA G League), case bug cũ đã fix trên staging. */
const ZERO_MATCHES = {
  teamId: 'o6jamaxc1ons3t6',
  competitionId: '1z88sr8a72gntsd',
  seasonId: 'no03wn1afebsah5',
  scope: 5,
};

/** Koshigaya Alphas (B.League, mùa không có seasonal stats). */
const KOSHIGAYA = {
  teamId: 'n97ak0xc570sjyf',
  competitionId: 'ym2xwf8a2kt669p',
  seasonNoScope: '2wogs0baog2r1xj',
};

test.describe('US-4793 · UAT production · team stats tab · response cơ bản', () => {
  test('ST-01 [PROD]: mẫu Jira (scope=5) → 200, đủ 5 nhóm', async ({ request }) => {
    const { status, body } = await get(request, teamStats(SAMPLE.teamId, SAMPLE.competitionId, SAMPLE.seasonId, 5, 'en-GB'));
    expect(status).toBe(200);
    expect(body.data.team_id).toBe(SAMPLE.teamId);
    expect(body.data.scope).toBe(5);
    for (const g of GROUPS) {
      expect(body.data.groups).toHaveProperty(g);
    }
  });

  test('ST-02 [PROD]: thiếu scope → 400, field "scope"', async ({ request }) => {
    const { status, body } = await get(request, teamStats(SAMPLE.teamId, SAMPLE.competitionId, SAMPLE.seasonId, undefined, 'en-GB'));
    expect(status).toBe(400);
    expect(body.errors?.[0]?.field).toBe('scope');
  });

  test('ST-03 [PROD]: teamId không hợp lệ → 400, field "team_ref_id"', async ({ request }) => {
    const { status, body } = await get(request, teamStats('INVALID_TEAM_ID', SAMPLE.competitionId, SAMPLE.seasonId, 5, 'en-GB'));
    expect(status).toBe(400);
    expect(body.errors?.[0]?.field).toBe('team_ref_id');
  });

  test('ST-04 [PROD]: scope không có data → code=2, data=null', async ({ request }) => {
    const { status, body } = await get(request, teamStats(SAMPLE.teamId, SAMPLE.competitionId, SAMPLE.seasonId, 10, 'en-GB'));
    expect(status).toBe(200);
    expect(body.code).toBe(2);
    expect(body.data).toBeNull();
  });

  test('ST-08 [PROD]: Koshigaya Alphas (giải nhỏ) → code=2, data=null', async ({ request }) => {
    const { status, body } = await get(request, teamStats(KOSHIGAYA.teamId, KOSHIGAYA.competitionId, KOSHIGAYA.seasonNoScope, 5, 'en-GB'));
    expect(status).toBe(200);
    expect(body.code).toBe(2);
    expect(body.data).toBeNull();
  });
});

test.describe('US-4793 · UAT production · tính đúng đắn dữ liệu', () => {
  test('ST-05 [PROD]: field goal % tự tính khớp made/attempted (mẫu Jira)', async ({ request }) => {
    const { body } = await get(request, teamStats(SAMPLE.teamId, SAMPLE.competitionId, SAMPLE.seasonId, 5, 'en-GB'));
    const off = body.data.groups.offense;
    const calc = Math.round((off.fieldGoalsMadePerGame / off.fieldGoalsAttemptedPerGame) * 1000) / 10;
    expect(Math.abs(calc - off.fieldGoalPercentage)).toBeLessThanOrEqual(0.5);
  });

  test('ST-06 [PROD]: rebounds total = defensive + offensive', async ({ request }) => {
    const { body } = await get(request, teamStats(SAMPLE.teamId, SAMPLE.competitionId, SAMPLE.seasonId, 5, 'en-GB'));
    const reb = body.data.groups.rebounds;
    const calc = Math.round((reb.defensiveReboundsPerGame + reb.offensiveReboundsPerGame) * 10) / 10;
    expect(Math.abs(calc - reb.totalReboundsPerGame)).toBeLessThanOrEqual(0.2);
  });

  test('ST-07 [PROD]: data production khớp đúng số liệu đã đối chiếu DB (report 02/11)', async ({ request }) => {
    const { body } = await get(request, teamStats(SAMPLE.teamId, SAMPLE.competitionId, SAMPLE.seasonId, 5, 'en-GB'));
    const off = body.data.groups.offense;
    expect(off.fieldGoalsMadePerGame).toBeCloseTo(41.7, 0);
    expect(off.fieldGoalsAttemptedPerGame).toBeCloseTo(90.3, 0);
    expect(off.fieldGoalPercentage).toBeCloseTo(46.2, 0);
  });

  test('ST-10 [PROD]: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const first = await get(request, teamStats(SAMPLE.teamId, SAMPLE.competitionId, SAMPLE.seasonId, 5, 'en-GB'));
    const second = await get(request, teamStats(SAMPLE.teamId, SAMPLE.competitionId, SAMPLE.seasonId, 5, 'en-GB'));
    expect(second.body.data).toEqual(first.body.data);
  });
});

test.describe('US-4793 · UAT production · bug ST-09 đã fix', () => {
  test('ST-09 [PROD]: team matches=0 (G League) → fieldGoalPercentage NULL nhất quán với made/attempted (bug đã fix)', async ({ request }) => {
    const { status, body } = await get(
      request,
      teamStats(ZERO_MATCHES.teamId, ZERO_MATCHES.competitionId, ZERO_MATCHES.seasonId, ZERO_MATCHES.scope, 'en-GB')
    );
    expect(status).toBe(200);
    const off = body.data.groups.offense;
    expect(off.fieldGoalsMadePerGame).toBeNull();
    expect(off.fieldGoalsAttemptedPerGame).toBeNull();
    expect(off.fieldGoalPercentage, 'fieldGoalPercentage phải null, nhất quán với made/attempted — nếu FAIL thì bug ST-09 đã quay lại trên production').toBeNull();
  });
});
