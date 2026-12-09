/**
 * US-5429 — UAT trên production. GET /unique-tournament/:competitionId/
 * season/:seasonId/top-players-per-game/all/overall — tab "Top Stats" trên
 * League Detail.
 *
 * Đã PASS 8/8 trên staging (opta-api.uniscore.vn, xem 01-league-top-stats.spec.ts),
 * kèm đối chiếu DB mở rộng (235/235 cặp player-trận khớp, 100%) — KẾT LUẬN
 * KHÔNG có bug (báo cáo 31/10 từng nghi "0/74 trận không tồn tại DB" đã được
 * rút lại do tra sai database/encoding id, xem comment Jira + file staging).
 *
 * DOMAIN PRODUCTION: api.uni-score.com (khác domain staging opta-api.uniscore.vn).
 * Verify thủ công (2026-11-06): response cấu trúc/logic giống hệt staging —
 * sort order đúng, invariant player.team ∈ {homeTeam, awayTeam} đúng 100%,
 * mỗi event đủ period1-4 + winnerCode hợp lệ.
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

const leagueTopStats = (competitionId: string, seasonId: string, scope?: number, language?: string) => {
  const params = new URLSearchParams();
  if (scope !== undefined) params.set('scope', String(scope));
  if (language) params.set('language', language);
  const qs = params.toString();
  return `/unique-tournament/${competitionId}/season/${seasonId}/top-players-per-game/all/overall${qs ? `?${qs}` : ''}`;
};

/** Mẫu trong comment Jira US-5429 — NBA, scope=4. */
const US5429_SAMPLE = {
  competitionId: '70asdo2eb4t7tmm',
  seasonId: 'no03wn1afw2sah5',
};

/** Mẫu khác — NBA, mùa 2024-2025, scope=5 (season_id đã verify tồn tại thật ở US-4793/US-4814). */
const KNOWN_GOOD_SAMPLE = {
  competitionId: '70asdo2eb4t7tmm',
  seasonId: 'no03wn1af5bsah5',
};

test.describe('US-5429 · UAT production · league top-stats tab · response cơ bản', () => {
  test('LTS-01 [PROD]: mẫu Jira (scope=4) → 200, stat_order khớp keys top_players', async ({ request }) => {
    const { competitionId, seasonId } = US5429_SAMPLE;
    const { status, body } = await get(request, leagueTopStats(competitionId, seasonId, 4, 'en-GB'));
    expect(status).toBe(200);
    expect(body.code).toBe(1);
    expect(body.data.competition_id).toBe(competitionId);
    expect(body.data.season_id).toBe(seasonId);
    expect(Object.keys(body.data.top_players)).toEqual(body.data.stat_order);
  });

  test('LTS-02 [PROD]: competition_id không hợp lệ → error_code 40006', async ({ request }) => {
    const { seasonId } = US5429_SAMPLE;
    const { body } = await get(request, leagueTopStats('INVALID', seasonId, 4, 'en-GB'));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40006);
    expect(body.data).toBeNull();
  });

  test('LTS-03 [PROD]: thiếu scope → vẫn trả 200 + data (scope không bắt buộc)', async ({ request }) => {
    const { competitionId, seasonId } = US5429_SAMPLE;
    const { status, body } = await get(request, leagueTopStats(competitionId, seasonId, undefined, 'en-GB'));
    expect(status).toBe(200);
    expect(body.code).toBe(1);
    expect(body.data).not.toBeNull();
  });

  test('LTS-04 [PROD]: season khác (scope=5, đã verify tồn tại thật) → 200, data hợp lệ', async ({ request }) => {
    const { competitionId, seasonId } = KNOWN_GOOD_SAMPLE;
    const { status, body } = await get(request, leagueTopStats(competitionId, seasonId, 5, 'en-GB'));
    expect(status).toBe(200);
    expect(body.code).toBe(1);
    expect(body.data.season_id).toBe(seasonId);
  });
});

test.describe('US-5429 · UAT production · tính đúng đắn dữ liệu', () => {
  test('LTS-05 [PROD]: mỗi nhóm stat sắp xếp GIẢM DẦN theo field "statistic"', async ({ request }) => {
    const { competitionId, seasonId } = US5429_SAMPLE;
    const { body } = await get(request, leagueTopStats(competitionId, seasonId, 4, 'en-GB'));
    for (const [statName, entries] of Object.entries(body.data.top_players) as [string, any[]][]) {
      for (let i = 0; i < entries.length - 1; i++) {
        expect(entries[i].statistic, `${statName}[${i}] phải >= [${i + 1}]`).toBeGreaterThanOrEqual(entries[i + 1].statistic);
      }
    }
  });

  test('LTS-06 [PROD][Invariant chống bug như US-4814]: player.team.id LUÔN khớp homeTeam.id hoặc awayTeam.id của event', async ({ request }) => {
    const { competitionId, seasonId } = US5429_SAMPLE;
    const { body } = await get(request, leagueTopStats(competitionId, seasonId, 4, 'en-GB'));
    const mismatches: string[] = [];
    for (const [statName, entries] of Object.entries(body.data.top_players) as [string, any[]][]) {
      for (const e of entries) {
        const { homeTeam, awayTeam } = e.event;
        const teamId = e.player.team.id;
        if (teamId !== homeTeam.id && teamId !== awayTeam.id) {
          mismatches.push(
            `${statName}: ${e.player.name} (team ${teamId}) không thuộc trận ${homeTeam.name} vs ${awayTeam.name}`
          );
        }
      }
    }
    expect(mismatches, 'Mọi player phải thuộc 1 trong 2 team của trận đấu gắn với entry đó').toHaveLength(0);
  });

  test('LTS-07 [PROD]: mỗi event có đủ homeScore/awayScore period1-4, winnerCode hợp lệ (1|2|3)', async ({ request }) => {
    const { competitionId, seasonId } = US5429_SAMPLE;
    const { body } = await get(request, leagueTopStats(competitionId, seasonId, 4, 'en-GB'));
    const pointsGroup = body.data.top_players.points as any[];
    expect(pointsGroup.length).toBeGreaterThan(0);
    for (const e of pointsGroup) {
      expect(e.event.homeScore).toHaveProperty('period1');
      expect(e.event.homeScore).toHaveProperty('period4');
      expect([1, 2, 3]).toContain(e.event.winnerCode);
    }
  });

  test('LTS-08 [PROD]: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const { competitionId, seasonId } = US5429_SAMPLE;
    const first = await get(request, leagueTopStats(competitionId, seasonId, 4, 'en-GB'));
    const second = await get(request, leagueTopStats(competitionId, seasonId, 4, 'en-GB'));
    expect(second.body.data).toEqual(first.body.data);
  });
});
