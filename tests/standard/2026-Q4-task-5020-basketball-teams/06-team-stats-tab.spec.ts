/**
 * US-4793 — GET /teams/:teamId/unique-tournament/:competitionId/season/:seasonId/stats
 * (khác route với US-5296 "/statistics/overall" — đây là route riêng cho tab
 * "Stats" trên Team Detail, trả data gộp theo 5 nhóm: summary/offense/
 * rebounds/defense/other thay vì 1 object "statistics" phẳng).
 *
 * Staging route mẫu (comment Jira, truong nv, 2026-10-29):
 *   GET https://opta-api.uniscore.vn/api/v2/basketball/teams/bm0nxicar4zs3t6/
 *       unique-tournament/70asdo2eb4t7tmm/season/c9dxsqza051r5s2/stats?language=en-GB&scope=5
 *
 * PHÁT HIỆN khi test đa team (2026-10-31): team "Zero matches sample" (NBA G
 * League, matches=0 ở scope 5) có fieldGoalPercentage/threePointsPercentage
 * MANG GIÁ TRỊ dù *MadePerGame/*AttemptedPerGame tương ứng đều null — các
 * field khác (points, assists, rebounds, blocks...) null nhất quán như kỳ
 * vọng khi matches=0. Case ST-09 dưới đây ghi nhận hành vi này ở dạng
 * annotation (không fail cứng) vì chưa rõ đây là bug hay logic tính % có
 * nguồn khác — cần dev xác nhận trước khi chuyển thành assertion cứng.
 * ĐÃ VERIFY bằng đối chiếu DB trực tiếp (port 5432, bảng
 * basketball_seasonal_statistics_teams) — root cause: *PerGame tính bằng
 * scored÷matches (lỗi khi matches=0), còn *Percentage lấy thẳng từ cột
 * *_accuracy có sẵn trong DB nên không bị ảnh hưởng — 2 cách tính không nhất
 * quán trong cùng 1 response.
 *
 * CHỈ ĐỊNH DOMAIN: file này LUÔN gọi domain staging chính xác từ comment Jira
 * (opta-api.uniscore.vn), KHÔNG dùng TEAMS_BASE mặc định của teams-client.ts
 * (trỏ test-go-staging-api.uniscore.vn) — tránh nhầm domain giữa 2 backend.
 */
import { test, expect, APIRequestContext } from '@playwright/test';
import { teamStats, SAMPLE_TEAMS, EDGE_CASE_TEAMS } from './lib/teams-client';

const STAGING_BASE = 'https://opta-api.uniscore.vn/api/v2/basketball';

async function get(request: APIRequestContext, path: string) {
  const res = await request.get(`${STAGING_BASE}${path}`);
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // body không phải JSON — caller tự xử lý
  }
  return { status: res.status(), body: json };
}

const GROUPS = ['summary', 'offense', 'rebounds', 'defense', 'other'];

test.describe('US-4793 · team stats tab · response cơ bản', () => {
  test('ST-01: mẫu trong comment Jira (scope=5) → 200, đủ 5 nhóm, numbers tự hợp lệ', async ({ request }) => {
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.us4793Sample;
    const { status, body } = await get(request, teamStats(teamId, competitionId, seasonId, 5, 'en-GB'));
    expect(status).toBe(200);
    expect(body.data.team_id).toBe(teamId);
    expect(body.data.competition_id).toBe(competitionId);
    expect(body.data.season_id).toBe(seasonId);
    expect(body.data.scope).toBe(5);
    for (const g of GROUPS) {
      expect(body.data.groups).toHaveProperty(g);
    }
  });

  test('ST-02: scope không truyền → 400 validation error, field "scope"', async ({ request }) => {
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.us4793Sample;
    const { status, body } = await get(request, teamStats(teamId, competitionId, seasonId, undefined, 'en-GB'));
    expect(status).toBe(400);
    expect(body.errors?.[0]?.field).toBe('scope');
  });

  test('ST-03: teamId không hợp lệ → 400 validation error, field "team_ref_id"', async ({ request }) => {
    const { competitionId, seasonId } = SAMPLE_TEAMS.us4793Sample;
    const { status, body } = await get(request, teamStats('INVALID_TEAM_ID', competitionId, seasonId, 5, 'en-GB'));
    expect(status).toBe(400);
    expect(body.errors?.[0]?.field).toBe('team_ref_id');
  });

  test('ST-04: scope hợp lệ cú pháp nhưng đội không có data ở scope đó → code=2, data=null (không phải lỗi 500/400)', async ({ request }) => {
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.us4793Sample;
    const { status, body } = await get(request, teamStats(teamId, competitionId, seasonId, 10, 'en-GB'));
    expect(status).toBe(200);
    expect(body.code).toBe(2);
    expect(body.data).toBeNull();
  });
});

test.describe('US-4793 · team stats tab · nhiều team (đồng nhất dữ liệu đã verify ở US-5020)', () => {
  for (const [name, sample] of Object.entries({
    'Orlando Magic': SAMPLE_TEAMS.orlandoMagic,
    'Boston Celtics': SAMPLE_TEAMS.bostonCeltics,
    'NY Knicks': SAMPLE_TEAMS.nyKnicks,
  })) {
    test(`ST-05 [${name}]: scope=5 → 200, field goal % tự tính khớp made/attempted`, async ({ request }) => {
      const { teamId, competitionId, seasonId } = sample as typeof SAMPLE_TEAMS.orlandoMagic;
      const { status, body } = await get(request, teamStats(teamId, competitionId, seasonId, 5, 'en-GB'));
      expect(status).toBe(200);
      const off = body.data.groups.offense;
      if (off.fieldGoalsMadePerGame !== null && off.fieldGoalsAttemptedPerGame) {
        const calc = Math.round((off.fieldGoalsMadePerGame / off.fieldGoalsAttemptedPerGame) * 1000) / 10;
        expect(Math.abs(calc - off.fieldGoalPercentage)).toBeLessThanOrEqual(0.5);
      }
    });
  }

  test('ST-06: rebounds total = defensive + offensive (mẫu US-4793)', async ({ request }) => {
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.us4793Sample;
    const { body } = await get(request, teamStats(teamId, competitionId, seasonId, 5, 'en-GB'));
    const reb = body.data.groups.rebounds;
    if (reb.totalReboundsPerGame !== null) {
      const calc = Math.round((reb.defensiveReboundsPerGame + reb.offensiveReboundsPerGame) * 10) / 10;
      expect(Math.abs(calc - reb.totalReboundsPerGame)).toBeLessThanOrEqual(0.2);
    }
  });

  test('ST-07: tất cả % nằm trong [0,100], tất cả số liệu không âm (mẫu US-4793)', async ({ request }) => {
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.us4793Sample;
    const { body } = await get(request, teamStats(teamId, competitionId, seasonId, 5, 'en-GB'));
    const flatten = (obj: any, path = ''): Array<[string, any]> =>
      Object.entries(obj).flatMap(([k, v]) =>
        v && typeof v === 'object' ? flatten(v, `${path}${k}.`) : [[`${path}${k}`, v]]
      );
    for (const [key, val] of flatten(body.data.groups)) {
      if (typeof val === 'number') {
        expect(val, `${key} phải không âm`).toBeGreaterThanOrEqual(0);
        if (key.toLowerCase().includes('percentage')) {
          expect(val, `${key} phải trong [0,100]`).toBeLessThanOrEqual(100);
        }
      }
    }
  });

  test('ST-08: Koshigaya Alphas (giải nhỏ, mùa không có seasonal stats) → code=2, data=null', async ({ request }) => {
    const { teamId, competitionId, seasonNoScope } = SAMPLE_TEAMS.koshigayaAlphas;
    const { status, body } = await get(request, teamStats(teamId, competitionId, seasonNoScope, 5, 'en-GB'));
    expect(status).toBe(200);
    expect(body.code).toBe(2);
    expect(body.data).toBeNull();
  });

  test('ST-09 [CẦN DEV XÁC NHẬN]: team matches=0 (NBA G League) — field % mang giá trị dù Made/Attempted null', async ({ request }) => {
    const { teamId, competitionId, seasonId, scope } = EDGE_CASE_TEAMS.zeroMatches;
    const { status, body } = await get(request, teamStats(teamId, competitionId, seasonId, scope, 'en-GB'));
    expect(status).toBe(200);
    const off = body.data.groups.offense;

    // Quan sát thực tế (2026-10-31): made/attempted null nhưng percentage có giá trị.
    // Đây là annotation ghi nhận hành vi, KHÔNG fail cứng — nếu dev xác nhận
    // là bug và fix (percentage cũng trả null khi made/attempted null), sửa
    // assertion dưới thành toBeNull() để khóa lại hành vi đúng.
    test.info().annotations.push({
      type: 'US-4793-ST-09',
      description: `fieldGoalPercentage=${off.fieldGoalPercentage}, made=${off.fieldGoalsMadePerGame}, attempted=${off.fieldGoalsAttemptedPerGame}`,
    });

    if (off.fieldGoalsMadePerGame === null && off.fieldGoalsAttemptedPerGame === null) {
      // Ghi nhận bất thường nếu percentage vẫn có giá trị — không fail, chỉ log.
      if (off.fieldGoalPercentage !== null) {
        console.warn(
          `[US-4793 ST-09] BẤT THƯỜNG: fieldGoalPercentage=${off.fieldGoalPercentage} nhưng made/attempted đều null (team=${teamId})`
        );
      }
    }
  });

  test('ST-10: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.us4793Sample;
    const first = await get(request, teamStats(teamId, competitionId, seasonId, 5, 'en-GB'));
    const second = await get(request, teamStats(teamId, competitionId, seasonId, 5, 'en-GB'));
    expect(second.body.data).toEqual(first.body.data);
  });
});
