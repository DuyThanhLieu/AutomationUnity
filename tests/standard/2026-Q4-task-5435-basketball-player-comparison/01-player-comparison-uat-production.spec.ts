/**
 * US-5435 — UAT trên production. [API][Basketball][Player detail] So sánh Player.
 * 4 endpoint (comment Jira, truong nv, 2026-11-04):
 *   comparison:        GET /players/:playerId/unique-tournament/:compId/season/:seasonId/statistics/comparison
 *   shotmap:            GET /players/:playerId/unique-tournament/:compId/season/:seasonId/shotmap
 *   heatmap:            GET /players/:playerId/unique-tournament/:compId/season/:seasonId/heatmap
 *   shot-action-areas:  GET /players/unique-tournament/:compId/season/:seasonId/shot-action-areas
 *
 * Đã PASS trên staging (opta-api.uniscore.vn, report Jira 2026-11-04) — 21 field
 * cố định cho statistics/comparison, quét 3 player (LeBron James, Tyrese Maxey,
 * Yagiz Aksu) 2 giải (NBA, Basketbol Super Ligi Thổ Nhĩ Kỳ), không key lạ.
 * KẾT LUẬN KHÔNG có bug.
 *
 * DOMAIN PRODUCTION: api.uni-score.com (khác domain staging opta-api.uniscore.vn).
 * Verify thủ công (2026-11-09): response cấu trúc/field giống hệt staging ở
 * cả 4 endpoint, quét lại đúng 3 player/2 giải — 21/21 field, không key lạ,
 * không thiếu field.
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const PROD_BASE = 'https://api.uni-score.com/api/v2/basketball';

async function get(request: APIRequestContext, path: string) {
  const res = await request.get(`${PROD_BASE}${path}`);
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // body không phải JSON — caller tự xử lý
  }
  return { status: res.status(), body: json };
}

const comparison = (playerId: string, competitionId: string, seasonId: string, scope?: number, language = 'en-GB') => {
  const params = new URLSearchParams({ language });
  if (scope !== undefined) params.set('scope', String(scope));
  return `/players/${playerId}/unique-tournament/${competitionId}/season/${seasonId}/statistics/comparison?${params.toString()}`;
};
const shotmap = (playerId: string, competitionId: string, seasonId: string, language = 'en-GB') =>
  `/players/${playerId}/unique-tournament/${competitionId}/season/${seasonId}/shotmap?language=${language}`;
const heatmap = (playerId: string, competitionId: string, seasonId: string, language = 'en-GB') =>
  `/players/${playerId}/unique-tournament/${competitionId}/season/${seasonId}/heatmap?language=${language}`;
const shotActionAreas = (competitionId: string, seasonId: string, language = 'en-GB') =>
  `/players/unique-tournament/${competitionId}/season/${seasonId}/shot-action-areas?language=${language}`;

/** Mẫu Jira — LeBron James, NBA, 2025-2026, scope=5 (regular season). */
const SAMPLE = {
  playerId: 'c467w8raxkmnt8p',
  competitionId: '70asdo2eb4t7tmm',
  seasonId: 'c9dxsqza051r5s2',
  scope: 5,
};

/** 21 field cố định của statistics/comparison (đối chiếu staging 2026-11-04). */
const EXPECTED_FIELDS = [
  'age', 'height', 'games_played', 'minutes_per_game', 'points', 'free_throws', 'two_pointers',
  'three_pointers', 'field_goals', 'rebounds', 'defensive_rebounds', 'offensive_rebounds',
  'assists', 'turnovers', 'steals', 'assist_to_turnover_ratio', 'blocks', 'personal_fouls',
  'plus_minus', 'double_doubles', 'triple_doubles',
];

/** Player mở rộng để kiểm tra tính nhất quán field giữa các giải. */
const EXTRA_PLAYERS = [
  { name: 'Tyrese Maxey (NBA)', playerId: 'b1ta1ix0mz4rbib', competitionId: '70asdo2eb4t7tmm', seasonId: 'c9dxsqza051r5s2', scope: 5 },
  { name: 'Yagiz Aksu (Besiktas, Thổ Nhĩ Kỳ)', playerId: '5z3v0rx5m9bnq93', competitionId: 'aa804s0ubxpp4sj', seasonId: 'h5bhxp5alpcr35v', scope: undefined },
];

test.describe('US-5435 · UAT production · statistics/comparison · response cơ bản', () => {
  test('PC-01 [PROD]: mẫu Jira (LeBron James) → 200, đủ 21 field cố định, không key lạ', async ({ request }) => {
    const { status, body } = await get(request, comparison(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId, SAMPLE.scope));
    expect(status).toBe(200);
    expect(body.code).not.toBe(0);
    expect(body.data.player.id).toBe(SAMPLE.playerId);
    expect(body.data.season.scope).toBe(SAMPLE.scope);

    const fields = Object.values(body.data.statistics as Record<string, any>).flatMap((g) => Object.keys(g));
    const unexpected = fields.filter((f) => !EXPECTED_FIELDS.includes(f));
    const missing = EXPECTED_FIELDS.filter((f) => !fields.includes(f));
    expect(unexpected, 'Không được có field lạ ngoài 21 field cố định').toEqual([]);
    expect(missing, 'Phải đủ 21 field cố định').toEqual([]);
  });

  test('PC-02 [PROD]: mỗi field có đủ {value, total, percent}', async ({ request }) => {
    const { body } = await get(request, comparison(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId, SAMPLE.scope));
    for (const [groupName, stats] of Object.entries(body.data.statistics) as [string, any][]) {
      for (const [fieldName, entry] of Object.entries(stats) as [string, any][]) {
        expect(entry, `${groupName}.${fieldName} phải có field value`).toHaveProperty('value');
        expect(entry, `${groupName}.${fieldName} phải có field total`).toHaveProperty('total');
        expect(entry, `${groupName}.${fieldName} phải có field percent`).toHaveProperty('percent');
      }
    }
  });

  test('PC-03 [PROD]: playerId không hợp lệ → 400 validation error, field ref_id', async ({ request }) => {
    const { status, body } = await get(request, comparison('INVALID', SAMPLE.competitionId, SAMPLE.seasonId, SAMPLE.scope));
    expect(status).toBe(400);
    expect(body.errors[0].field).toBe('ref_id');
  });

  test('PC-04 [PROD]: competitionId không hợp lệ → 400 validation error, field competition_ref_id', async ({ request }) => {
    const { status, body } = await get(request, comparison(SAMPLE.playerId, 'INVALID', SAMPLE.seasonId, SAMPLE.scope));
    expect(status).toBe(400);
    expect(body.errors[0].field).toBe('competition_ref_id');
  });

  test('PC-05 [PROD]: seasonId không hợp lệ → 400 validation error, field season_ref_id', async ({ request }) => {
    const { status, body } = await get(request, comparison(SAMPLE.playerId, SAMPLE.competitionId, 'INVALID', SAMPLE.scope));
    expect(status).toBe(400);
    expect(body.errors[0].field).toBe('season_ref_id');
  });
});

test.describe('US-5435 · UAT production · statistics/comparison · tính nhất quán field giữa giải khác nhau', () => {
  for (const p of EXTRA_PLAYERS) {
    test(`PC-06 [PROD][${p.name}]: đủ 21 field cố định, không key lạ`, async ({ request }) => {
      const { status, body } = await get(request, comparison(p.playerId, p.competitionId, p.seasonId, p.scope));
      expect(status).toBe(200);
      expect(body.code).not.toBe(0);

      const fields = Object.values(body.data.statistics as Record<string, any>).flatMap((g) => Object.keys(g));
      const unexpected = fields.filter((f) => !EXPECTED_FIELDS.includes(f));
      const missing = EXPECTED_FIELDS.filter((f) => !fields.includes(f));
      expect(unexpected, `${p.name}: không được có field lạ`).toEqual([]);
      expect(missing, `${p.name}: phải đủ 21 field cố định`).toEqual([]);
    });
  }
});

test.describe('US-5435 · UAT production · shotmap', () => {
  test('PC-07 [PROD]: mẫu Jira → 200, đủ games/field_goals, 9 khu vực area 1-9', async ({ request }) => {
    const { status, body } = await get(request, shotmap(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId));
    expect(status).toBe(200);
    expect(body.code).not.toBe(0);
    expect(body.data.player_id).toBe(SAMPLE.playerId);
    expect(typeof body.data.games).toBe('number');
    expect(body.data.field_goals).toHaveProperty('made');
    expect(body.data.field_goals).toHaveProperty('attempted');
    expect(body.data.field_goals).toHaveProperty('pct');

    const areaNums = body.data.areas.map((a: any) => a.area).sort((a: number, b: number) => a - b);
    expect(areaNums).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const a of body.data.areas) {
      expect(a.made).toBeLessThanOrEqual(a.attempted);
    }
  });

  test('PC-08 [PROD]: field_goals.made/attempted = tổng made/attempted của 9 khu vực', async ({ request }) => {
    const { body } = await get(request, shotmap(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId));
    const sumMade = body.data.areas.reduce((s: number, a: any) => s + a.made, 0);
    const sumAttempted = body.data.areas.reduce((s: number, a: any) => s + a.attempted, 0);
    expect(sumMade).toBe(body.data.field_goals.made);
    expect(sumAttempted).toBe(body.data.field_goals.attempted);
  });
});

test.describe('US-5435 · UAT production · heatmap', () => {
  test('PC-09 [PROD]: mẫu Jira → 200, shot_action[] đủ {x, y, made, missed}', async ({ request }) => {
    const { status, body } = await get(request, heatmap(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId));
    expect(status).toBe(200);
    expect(body.code).not.toBe(0);
    expect(body.data.shot_action.length).toBeGreaterThan(0);
    for (const s of body.data.shot_action) {
      expect(typeof s.x).toBe('number');
      expect(typeof s.y).toBe('number');
      expect(typeof s.made).toBe('number');
      expect(typeof s.missed).toBe('number');
    }
  });

  test('PC-10 [PROD]: tổng made trong heatmap khớp tổng made trong shotmap (cùng player/season)', async ({ request }) => {
    const { body: hm } = await get(request, heatmap(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId));
    const { body: sm } = await get(request, shotmap(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId));
    const totalMadeHeatmap = hm.data.shot_action.reduce((s: number, a: any) => s + a.made, 0);
    expect(totalMadeHeatmap).toBe(sm.data.field_goals.made);
  });
});

test.describe('US-5435 · UAT production · shot-action-areas', () => {
  test('PC-11 [PROD]: mẫu Jira → 200, đủ 9 khu vực, mỗi khu vực có average + p1-p5 tăng dần', async ({ request }) => {
    const { status, body } = await get(request, shotActionAreas(SAMPLE.competitionId, SAMPLE.seasonId));
    expect(status).toBe(200);
    expect(body.code).not.toBe(0);

    const areaNums = body.data.shot_action_areas.map((a: any) => a.area).sort((a: number, b: number) => a - b);
    expect(areaNums).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);

    for (const a of body.data.shot_action_areas) {
      expect(typeof a.average).toBe('number');
      expect(a.p1).toBeLessThanOrEqual(a.p2);
      expect(a.p2).toBeLessThanOrEqual(a.p3);
      expect(a.p3).toBeLessThanOrEqual(a.p4);
      expect(a.p4).toBeLessThanOrEqual(a.p5);
    }
  });
});

test.describe('US-5435 · UAT production · ổn định dữ liệu', () => {
  test('PC-12 [PROD]: gọi lại statistics/comparison cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const path = comparison(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId, SAMPLE.scope);
    const first = await get(request, path);
    const second = await get(request, path);
    expect(second.body.data).toEqual(first.body.data);
  });
});
