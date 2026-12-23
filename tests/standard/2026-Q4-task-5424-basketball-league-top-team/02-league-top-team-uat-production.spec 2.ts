/**
 * US-5424 — UAT trên production. GET /unique-tournament/:competitionId/
 * season/:seasonId/top-teams/overall — tab "Top Team" trên League Detail.
 *
 * Đã PASS 8/8 trên staging (opta-api.uniscore.vn, xem 01-league-top-team.spec.ts),
 * kèm đối chiếu DB sâu (season preseason 2026-2027: 30/30 team thật, không
 * trộn lẫn; season 2024-2025: số liệu "tròn" bất thường của Cavaliers/Grizzlies
 * đã verify khớp chính xác tuyệt đối với DB, không phải bug). KẾT LUẬN KHÔNG
 * có bug.
 *
 * DOMAIN PRODUCTION: api.uni-score.com (khác domain staging opta-api.uniscore.vn).
 * Verify thủ công (2026-11-06): response cấu trúc/logic giống hệt staging —
 * đúng 30/30 team NBA thật, sort đúng, field_goals = two_points + three_points,
 * accuracy tự tính khớp.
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

const leagueTopTeam = (competitionId: string, seasonId: string, scope?: number, language?: string) => {
  const params = new URLSearchParams();
  if (scope !== undefined) params.set('scope', String(scope));
  if (language) params.set('language', language);
  const qs = params.toString();
  return `/unique-tournament/${competitionId}/season/${seasonId}/top-teams/overall${qs ? `?${qs}` : ''}`;
};

const SAMPLE = {
  competitionId: '70asdo2eb4t7tmm',
  seasonId: 'no03wn1afw2sah5',
};

const NBA_30_TEAMS = [
  'Golden State Warriors', 'Minnesota Timberwolves', 'Miami Heat', 'Toronto Raptors', 'Milwaukee Bucks',
  'Atlanta Hawks', 'Los Angeles Lakers', 'New York Knicks', 'Phoenix Suns', 'Sacramento Kings',
  'Chicago Bulls', 'Denver Nuggets', 'Oklahoma City Thunder', 'San Antonio Spurs', 'Dallas Mavericks',
  'New Orleans Pelicans', 'Indiana Pacers', 'Washington Wizards', 'Memphis Grizzlies', 'Detroit Pistons',
  'Brooklyn Nets', 'Boston Celtics', 'Portland Trail Blazers', 'Orlando Magic', 'Charlotte Hornets',
  'Philadelphia 76ers', 'Utah Jazz', 'Los Angeles Clippers', 'Cleveland Cavaliers', 'Houston Rockets',
];

test.describe('US-5424 · UAT production · league top-team tab · response cơ bản', () => {
  test('LTT-01 [PROD]: mẫu Jira (scope=4) → 200, stat_order khớp keys top_teams, scopes[].key="pre_season"', async ({ request }) => {
    const { status, body } = await get(request, leagueTopTeam(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    expect(status).toBe(200);
    expect(body.code).toBe(1);
    expect(body.data.competition_id).toBe(SAMPLE.competitionId);
    expect(body.data.season_id).toBe(SAMPLE.seasonId);
    expect(Object.keys(body.data.top_teams)).toEqual(body.data.stat_order);
    expect(body.data.scopes.find((s: any) => s.id === 4)?.key).toBe('pre_season');
  });

  test('LTT-02 [PROD]: competition_id không hợp lệ → error_code 40006', async ({ request }) => {
    const { body } = await get(request, leagueTopTeam('INVALID', SAMPLE.seasonId, 4, 'en-GB'));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40006);
    expect(body.data).toBeNull();
  });

  test('LTT-03 [PROD]: thiếu scope → vẫn trả 200 + data (scope không bắt buộc)', async ({ request }) => {
    const { status, body } = await get(request, leagueTopTeam(SAMPLE.competitionId, SAMPLE.seasonId, undefined, 'en-GB'));
    expect(status).toBe(200);
    expect(body.code).toBe(1);
    expect(body.data).not.toBeNull();
  });
});

test.describe('US-5424 · UAT production · tính đúng đắn dữ liệu', () => {
  test('LTT-04 [PROD]: mỗi nhóm trong 34 nhóm stat sắp xếp GIẢM DẦN theo field "stat"', async ({ request }) => {
    const { body } = await get(request, leagueTopTeam(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    for (const [statName, teams] of Object.entries(body.data.top_teams) as [string, any[]][]) {
      for (let i = 0; i < teams.length - 1; i++) {
        expect(teams[i].stat, `${statName}[${i}] phải >= [${i + 1}]`).toBeGreaterThanOrEqual(teams[i + 1].stat);
      }
    }
  });

  test('LTT-05 [PROD]: field_goals_scored/total = two_points + three_points (cộng dồn) cho mọi team', async ({ request }) => {
    const { body } = await get(request, leagueTopTeam(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    for (const [statName, teams] of Object.entries(body.data.top_teams) as [string, any[]][]) {
      for (const t of teams) {
        const s = t.statistics;
        if ('two_points_scored' in s && 'three_points_scored' in s && 'field_goals_scored' in s) {
          expect(s.field_goals_scored, `${statName}/${t.team.name}`).toBe(s.two_points_scored + s.three_points_scored);
        }
        if ('two_points_total' in s && 'three_points_total' in s && 'field_goals_total' in s) {
          expect(s.field_goals_total, `${statName}/${t.team.name}`).toBe(s.two_points_total + s.three_points_total);
        }
      }
    }
  });

  test('LTT-06 [PROD]: *_accuracy tự tính từ scored/total khớp field accuracy (sai số ≤0.5)', async ({ request }) => {
    const { body } = await get(request, leagueTopTeam(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    const prefixes = ['two_points', 'three_points', 'field_goals', 'free_throws'];
    for (const teams of Object.values(body.data.top_teams) as any[][]) {
      for (const t of teams) {
        const s = t.statistics;
        for (const prefix of prefixes) {
          const scored = s[`${prefix}_scored`];
          const total = s[`${prefix}_total`];
          const acc = s[`${prefix}_accuracy`];
          if (scored !== undefined && total) {
            const calc = Math.round((scored / total) * 1000) / 10;
            expect(Math.abs(calc - acc), `${t.team.name}/${prefix}_accuracy`).toBeLessThanOrEqual(0.5);
          }
        }
      }
    }
  });

  test('LTT-07 [PROD][Invariant chống bug như US-4814/US-4996]: đúng 30 team NBA thật, không trùng, không lẫn team sai giải', async ({ request }) => {
    const { body } = await get(request, leagueTopTeam(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    const matchesGroup = body.data.top_teams.matches as any[];
    const names = matchesGroup.map((t: any) => t.team.name);
    expect(names.length).toBe(30);
    expect(new Set(names).size).toBe(30);
    for (const name of names) {
      expect(NBA_30_TEAMS, `${name} phải thuộc danh sách 30 team NBA thật`).toContain(name);
    }
  });

  test('LTT-08 [PROD]: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const first = await get(request, leagueTopTeam(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    const second = await get(request, leagueTopTeam(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    expect(second.body.data).toEqual(first.body.data);
  });
});
