/**
 * US-4882 — UAT trên production. [API][Basketball][Player detail] Update tab
 * Match Stats.
 *
 * Đã PASS 14/14 trên staging (opta-api.uniscore.vn, xem 01-player-match-stats.spec.ts).
 * KẾT LUẬN KHÔNG có bug — bao gồm playedForTeamMap (đúng, KHÔNG dính bug như
 * US-4814/US-5018 ở endpoint top-players).
 *
 * DOMAIN PRODUCTION: api.uni-score.com (khác domain staging opta-api.uniscore.vn).
 * Verify thủ công (2026-11-06): response cấu trúc/logic/số liệu giống hệt
 * staging, bao gồm cả statisticsMap đối chiếu DB (LeBron James + Tony Bradley)
 * và playedForTeamMap chuyển đúng Knicks→Jazz theo ngày trận.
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

const playerSeasons = (playerId: string, language = 'en-GB') =>
  `/players/${playerId}/statistics/seasons?language=${language}`;
const playerMatchStats = (playerId: string, competitionId: string, seasonId: string, page = 0, language = 'en-GB') =>
  `/players/${playerId}/competition/${competitionId}/season/${seasonId}/stats/page/${page}?language=${language}`;

/** Mẫu Jira — LeBron James, NBA. */
const SAMPLE = {
  playerId: 'c467w8raxkmnt8p',
  competitionId: '70asdo2eb4t7tmm',
  seasonId2024: 'no03wn1af5bsah5', // 2024-2025
  seasonId2025: 'c9dxsqza051r5s2', // 2025-2026
  seasonId2026: 'no03wn1afw2sah5', // 2026-2027 (hiện tại)
};

/** Tony Bradley — player đổi team giữa mùa (Knicks → Jazz, 17/10/2026), dùng để test playedForTeamMap. */
const TRANSFER_SAMPLE = {
  playerId: '1z88sr8a045ntsd',
  competitionId: '70asdo2eb4t7tmm',
  seasonId: 'no03wn1afw2sah5',
  gLeagueCompetitionId: '1z88sr8a72gntsd',
  gLeagueSeasonId: 'no03wn1afebsah5',
};

test.describe('US-4882 · UAT production · player seasons · response cơ bản', () => {
  test('MS-01 [PROD]: mẫu Jira (LeBron James) → 200, có mùa NBA + All Star', async ({ request }) => {
    const { status, body } = await get(request, playerSeasons(SAMPLE.playerId));
    expect(status).toBe(200);
    expect(body.code).not.toBe(0);
    const names = body.data.uniqueTournamentSeasons.map((t: any) => t.uniqueTournament.name);
    expect(names).toContain('National Basketball Association');
    const nba = body.data.uniqueTournamentSeasons.find((t: any) => t.uniqueTournament.id === SAMPLE.competitionId);
    expect(nba.seasons.map((s: any) => s.year)).toEqual(expect.arrayContaining(['2026-2027', '2025-2026', '2024-2025']));
  });

  test('MS-02 [PROD]: playerId không hợp lệ → code=2, danh sách rỗng (không lỗi 400)', async ({ request }) => {
    const { status, body } = await get(request, playerSeasons('INVALID'));
    expect(status).toBe(200);
    expect(body.code).toBe(2);
    expect(body.data.uniqueTournamentSeasons).toEqual([]);
  });

  test('MS-03 [PROD]: player có cả giải NBA chính thức và G League (2 giải khác nhau trong 1 response)', async ({ request }) => {
    const { body } = await get(request, playerSeasons(TRANSFER_SAMPLE.playerId));
    const names = body.data.uniqueTournamentSeasons.map((t: any) => t.uniqueTournament.name);
    expect(names).toContain('National Basketball Association');
    expect(names).toContain('National Basketball Association G League');
  });
});

test.describe('US-4882 · UAT production · player match stats · response cơ bản', () => {
  test('MS-04 [PROD]: mẫu Jira (LeBron James, NBA, 2024-2025, page 0) → 200, đủ cấu trúc', async ({ request }) => {
    const { status, body } = await get(request, playerMatchStats(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId2024, 0));
    expect(status).toBe(200);
    expect(body.code).not.toBe(0);
    expect(body.data.events.length).toBeGreaterThan(0);
    expect(body.data.stat_order).toEqual(['points', 'rebounds', 'assists', 'blocks', 'steals']);
    expect(typeof body.data.hasNextPage).toBe('boolean');
  });

  test('MS-05 [PROD]: competitionId không hợp lệ → 400 validation error, field competition_ref_id', async ({ request }) => {
    const { status, body } = await get(request, playerMatchStats(SAMPLE.playerId, 'INVALID', SAMPLE.seasonId2024, 0));
    expect(status).toBe(400);
    expect(body.errors[0].field).toBe('competition_ref_id');
  });

  test('MS-06 [PROD]: seasonId không hợp lệ → 400 validation error, field season_ref_id', async ({ request }) => {
    const { status, body } = await get(request, playerMatchStats(SAMPLE.playerId, SAMPLE.competitionId, 'INVALID', 0));
    expect(status).toBe(400);
    expect(body.errors[0].field).toBe('season_ref_id');
  });

  test('MS-07 [PROD]: mỗi event trong statisticsMap có đủ 5 field theo stat_order', async ({ request }) => {
    const { body } = await get(request, playerMatchStats(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId2024, 0));
    const events = body.data.events;
    const sm = body.data.statisticsMap;
    expect(events.length).toBeGreaterThan(0);
    for (const e of events) {
      const stat = sm[e.id];
      expect(stat, `event ${e.id} phải có entry trong statisticsMap`).toBeTruthy();
      for (const key of body.data.stat_order) {
        expect(typeof stat[key]).toBe('number');
      }
    }
  });
});

test.describe('US-4882 · UAT production · player match stats · phân trang', () => {
  test('MS-08 [PROD]: page 0 và page 1 không trùng trận (mùa có >30 trận)', async ({ request }) => {
    const p0 = await get(request, playerMatchStats(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId2025, 0));
    const p1 = await get(request, playerMatchStats(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId2025, 1));
    expect(p0.body.data.hasNextPage).toBe(true);
    const ids0 = new Set(p0.body.data.events.map((e: any) => e.id));
    const ids1 = new Set(p1.body.data.events.map((e: any) => e.id));
    const overlap = [...ids0].filter((id) => ids1.has(id));
    expect(overlap, 'page 0 và page 1 không được trùng event').toHaveLength(0);
  });

  test('MS-09 [PROD]: mùa mới chỉ có vài trận → hasNextPage=false, không phân trang thừa', async ({ request }) => {
    const { body } = await get(request, playerMatchStats(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId2026, 0));
    expect(body.data.events.length).toBeLessThan(30);
    expect(body.data.hasNextPage).toBe(false);
  });
});

test.describe('US-4882 · UAT production · player match stats · playedForTeamMap theo chuyển nhượng', () => {
  test('MS-10 [PROD][Tony Bradley]: playedForTeamMap đổi đúng từ Knicks sang Jazz theo ngày trận', async ({ request }) => {
    const { body } = await get(request, playerMatchStats(TRANSFER_SAMPLE.playerId, TRANSFER_SAMPLE.competitionId, TRANSFER_SAMPLE.seasonId, 0));
    const events = body.data.events as any[];
    const pft = body.data.playedForTeamMap as Record<string, string>;
    expect(events.length).toBeGreaterThan(0);

    const KNICKS = 'h5bhxp5a96rr35v';
    const JAZZ = 'c9dxsqzar1mr5s2';
    const KNICKS_WAIVE_CUTOFF = 1792454400; // 2026-10-20 00:00:00 UTC

    const sorted = [...events].sort((a, b) => a.startTimestamp - b.startTimestamp);
    const beforeCutoff = sorted.filter((e) => e.startTimestamp < KNICKS_WAIVE_CUTOFF);
    const afterCutoff = sorted.filter((e) => e.startTimestamp >= KNICKS_WAIVE_CUTOFF);

    expect(beforeCutoff.length, 'Phải có ít nhất 1 trận trước mốc waive để so sánh').toBeGreaterThan(0);
    for (const e of beforeCutoff) {
      expect(pft[e.id], `trận ${e.id} trước 15/10 phải là Knicks`).toBe(KNICKS);
    }
    for (const e of afterCutoff) {
      expect([KNICKS, JAZZ]).toContain(pft[e.id]);
    }
    const hasJazzGame = afterCutoff.some((e) => pft[e.id] === JAZZ);
    expect(hasJazzGame, 'Phải có ít nhất 1 trận Tony Bradley chơi cho Jazz sau khi chuyển nhượng').toBe(true);
  });

  test('MS-11 [PROD][Tony Bradley]: hỗ trợ đúng competitionId G League (giải khác NBA)', async ({ request }) => {
    const { status, body } = await get(request, playerMatchStats(
      TRANSFER_SAMPLE.playerId, TRANSFER_SAMPLE.gLeagueCompetitionId, TRANSFER_SAMPLE.gLeagueSeasonId, 0
    ));
    expect(status).toBe(200);
    expect(body.code).not.toBe(0);
    expect(body.data.events.length).toBeGreaterThan(0);
  });
});

test.describe('US-4882 · UAT production · player match stats · đối chiếu database', () => {
  test('MS-12 [PROD][LeBron James]: statisticsMap khớp giá trị đã đối chiếu DB cho trận Lakers vs Timberwolves', async ({ request }) => {
    const { body } = await get(request, playerMatchStats(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId2024, 0));
    const target = (body.data.events as any[]).find((e) => e.startTimestamp === 1746064800);
    expect(target, 'Phải tìm thấy trận Lakers vs Timberwolves 01/05/2025').toBeTruthy();
    const stat = body.data.statisticsMap[target.id];
    expect(stat).toEqual({ points: 22, rebounds: 7, assists: 6, blocks: 0, steals: 2 });
  });

  test('MS-13 [PROD][Tony Bradley]: statisticsMap khớp giá trị đã đối chiếu DB cho trận Jazz vs Grizzlies', async ({ request }) => {
    const { body } = await get(request, playerMatchStats(TRANSFER_SAMPLE.playerId, TRANSFER_SAMPLE.competitionId, TRANSFER_SAMPLE.seasonId, 0));
    const target = (body.data.events as any[]).find((e) => e.startTimestamp === 1793062800);
    expect(target, 'Phải tìm thấy trận Jazz vs Grizzlies 27/10/2026').toBeTruthy();
    const stat = body.data.statisticsMap[target.id];
    expect(stat).toEqual({ points: 2, rebounds: 1, assists: 0, blocks: 0, steals: 0 });
  });
});

test.describe('US-4882 · UAT production · player match stats · ổn định dữ liệu', () => {
  test('MS-14 [PROD]: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const path = playerMatchStats(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId2024, 0);
    const first = await get(request, path);
    const second = await get(request, path);
    expect(second.body.data).toEqual(first.body.data);
  });
});
