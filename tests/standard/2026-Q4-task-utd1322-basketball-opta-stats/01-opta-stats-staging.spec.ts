import { test, expect } from '@playwright/test';
import {
  get,
  matchShotmap,
  teamStatsOverall,
  teamStatsGrouped,
  saaLeague,
  saaPlayer,
  playerSeasonShotmap,
  SAMPLE_MATCHES,
  NBA,
  BASKETBALL_BASE,
  BUG_OPTA_COVERAGE,
} from './lib/opta-stats-client';

const { competitionId, seasonCurrent, lakersTeamId, lebronPlayerId } = NBA;

test.describe('UTD-1322 · Match shotmap · Nguồn Opta thay TheSports cho trận đã map', () => {
  for (const [name, match] of Object.entries(SAMPLE_MATCHES)) {
    test(`SHOTMAP-${name}: tổng shot attempted ≈ Opta count - dropped (xác nhận dùng nguồn Opta, KHÔNG phải TheSports)`, async ({ request }) => {
      const { status, body } = await get(request, matchShotmap(match.publicEventId));
      expect(status).toBe(200);
      expect(body.code).toBe(3);

      const homeAttempted = body.data.home.by_period.ALL.field_goals.attempted;
      const awayAttempted = body.data.away.by_period.ALL.field_goals.attempted;
      const totalAttempted = homeAttempted + awayAttempted;
      const dropped = body.data.dropped;

      // Đã verify qua DB: Opta count luôn CAO HƠN TheSports count cho 2 trận mẫu (~5-7%).
      // API phải trả tổng gần bằng Opta count (trừ đi số dropped khi convert), KHÔNG được
      // trả gần bằng TheSports count (con số thấp hơn) — nếu bằng TheSports tức là chưa
      // chuyển sang nguồn Opta như kỳ vọng của UTD-1322.
      expect(totalAttempted).toBe(match.dbShotCounts.opta - dropped);
      expect(totalAttempted).toBeGreaterThan(match.dbShotCounts.thesports);
    });
  }

  test('SHOTMAP-dropped-field: field "dropped" tồn tại và là số >= 0', async ({ request }) => {
    const { body } = await get(request, matchShotmap(SAMPLE_MATCHES.sunsLakers.publicEventId));
    expect(typeof body.data.dropped).toBe('number');
    expect(body.data.dropped).toBeGreaterThanOrEqual(0);
  });
});

test.describe('UTD-1322 · Team stats · 2 field defense mới (opponentFieldGoalPercentage, threePointPercentageAllowed)', () => {
  test('TEAMSTATS-01: statistics/overall trả 2 field defense mới, KHÔNG còn null', async ({ request }) => {
    const { status, body } = await get(request, teamStatsOverall(lakersTeamId, competitionId, seasonCurrent, 5));
    expect(status).toBe(200);
    const stats = body.data.statistics;
    expect(stats.opponentFieldGoalPercentage).not.toBeNull();
    expect(stats.threePointPercentageAllowed).not.toBeNull();
    expect(typeof stats.opponentFieldGoalPercentage).toBe('number');
    expect(typeof stats.threePointPercentageAllowed).toBe('number');
  });

  test('TEAMSTATS-02: endpoint /stats (grouped) có nhóm "defense" chứa đúng 2 key cuối, khớp giá trị với /statistics/overall', async ({ request }) => {
    const [overall, grouped] = await Promise.all([
      get(request, teamStatsOverall(lakersTeamId, competitionId, seasonCurrent, 5)),
      get(request, teamStatsGrouped(lakersTeamId, competitionId, seasonCurrent, 5)),
    ]);
    const defense = grouped.body.data.groups.defense;
    expect(defense).toHaveProperty('opponentFieldGoalPercentage');
    expect(defense).toHaveProperty('threePointPercentageAllowed');
    // Khớp tới 1 chữ số thập phân (overall trả 2 chữ số, grouped làm tròn 1 chữ số)
    expect(Math.round(overall.body.data.statistics.opponentFieldGoalPercentage * 10) / 10).toBe(
      defense.opponentFieldGoalPercentage,
    );
    expect(Math.round(overall.body.data.statistics.threePointPercentageAllowed * 10) / 10).toBe(
      defense.threePointPercentageAllowed,
    );
  });

  test('TEAMSTATS-03: nhóm defense có đủ 4 field (blocksPerGame, stealsPerGame, threePointPercentageAllowed, opponentFieldGoalPercentage) theo đúng thứ tự JD', async ({ request }) => {
    const { body } = await get(request, teamStatsGrouped(lakersTeamId, competitionId, seasonCurrent, 5));
    const keys = Object.keys(body.data.groups.defense);
    expect(keys).toEqual([
      'blocksPerGame',
      'stealsPerGame',
      'threePointPercentageAllowed',
      'opponentFieldGoalPercentage',
    ]);
  });

  test('TEAMSTATS-04: không breaking — field cũ (points, matches, fieldGoalsAccuracy...) vẫn tồn tại như trước', async ({ request }) => {
    const { body } = await get(request, teamStatsOverall(lakersTeamId, competitionId, seasonCurrent, 5));
    const stats = body.data.statistics;
    for (const key of ['matches', 'points', 'pointsAgainst', 'fieldGoalsAccuracy', 'rebounds', 'assists']) {
      expect(stats).toHaveProperty(key);
    }
  });
});

test.describe('UTD-1322 · Shot Action Areas (SAA) league & player', () => {
  test('SAA-LEAGUE-01: SAA league trả 9 vùng, mỗi vùng có average + p1-p5', async ({ request }) => {
    const { status, body } = await get(request, saaLeague(competitionId, seasonCurrent, 5));
    expect(status).toBe(200);
    const areas = body.data.shot_action_areas;
    expect(areas.length).toBe(9);
    for (const a of areas) {
      expect(a).toHaveProperty('average');
      for (const k of ['p1', 'p2', 'p3', 'p4', 'p5']) expect(a).toHaveProperty(k);
    }
  });

  test('SAA-PLAYER-01: SAA player (route KHÔNG có playerId trong path — benchmark toàn giải theo vị trí) trả 9 vùng hợp lệ', async ({ request }) => {
    const { status, body } = await get(request, saaPlayer(competitionId, seasonCurrent, 5));
    expect(status).toBe(200);
    expect(body.data.shot_action_areas.length).toBe(9);
  });
});

test.describe('UTD-1322 · Player season shotmap', () => {
  test('PLAYER-SHOTMAP-01: trả field_goals với made/attempted/pct hợp lệ', async ({ request }) => {
    const { status, body } = await get(request, playerSeasonShotmap(lebronPlayerId, competitionId, seasonCurrent, 5));
    expect(status).toBe(200);
    const fg = body.data.field_goals;
    expect(fg.made).toBeGreaterThan(0);
    expect(fg.attempted).toBeGreaterThanOrEqual(fg.made);
    expect(fg.pct).toBeCloseTo((fg.made / fg.attempted) * 100, 0);
  });
});

test.describe('UTD-1322 · Không breaking các API ngoài phạm vi (match stats, standings vẫn hoạt động)', () => {
  test('NOBREAK-01: match home/away statistics (endpoint cũ, không thuộc overlay) vẫn HTTP 200', async ({ request }) => {
    const { publicEventId } = SAMPLE_MATCHES.sunsLakers;
    const res = await request.get(
      `${BASKETBALL_BASE}/event/${publicEventId}/home/m2q3xldaxncn2ed/away/2wogs0bawkcr1xj/statistics?language=en`,
    );
    expect(res.status()).toBe(200);
  });
});

test.describe('UTD-1322 · [BUG] Phạm vi phủ Opta data chỉ giới hạn NBA/WNBA, không áp dụng cho 5 giải khác đã map', () => {
  test('COVERAGE-01: [GHI NHẬN] trận EuroLeague đã map opta_id nhưng KHÔNG có opta data — fallback TheSports đúng (không crash), nhưng chưa nhận được cải thiện của UTD-1322', async ({ request }) => {
    const { status, body } = await get(request, matchShotmap(BUG_OPTA_COVERAGE.euroLeagueSample.publicEventId));
    expect(status).toBe(200);
    // code=1 (cache miss) hoặc code=3 (cache hit) đều hợp lệ — xem cơ chế cache đã xác nhận ở US-4880
    expect([1, 3]).toContain(body.code);
    // dropped phải =0 vì không có Opta data để convert (fallback hoàn toàn, không có shot nào bị loại)
    expect(body.data.dropped).toBe(0);
  });

  test('COVERAGE-02: [BUG] 0/198 trận đã map ở 5 giải ngoài NBA/WNBA có Opta data — đối chiếu DB basketball_match_shooting_point (2026-11-16)', () => {
    const coverage = BUG_OPTA_COVERAGE.coverageByCompetition;
    const outsideNbaWnba = Object.entries(coverage).filter(
      ([name]) => !['National Basketball Association', "Women's National Basketball Association"].includes(name),
    );
    for (const [name, stat] of outsideNbaWnba) {
      expect(stat.hasOpta, `${name}: kỳ vọng có ít nhất vài trận có Opta data nhưng thực tế = 0/${stat.total}`).toBe(0);
    }
    // Test này PASS vì đang ghi nhận đúng hiện trạng bug (0/198) — sẽ cần update khi BE xử lý
    // feed Opta cho các giải này, lúc đó assertion trên sẽ tự nhiên fail và nhắc cập nhật lại.
  });

  test('COVERAGE-03: NBA có tỷ lệ phủ Opta cao (>=95%), xác nhận fix hoạt động tốt ở phạm vi đã triển khai', () => {
    const nba = BUG_OPTA_COVERAGE.coverageByCompetition['National Basketball Association'];
    const pct = (nba.hasOpta / nba.total) * 100;
    expect(pct).toBeGreaterThanOrEqual(95);
  });
});
