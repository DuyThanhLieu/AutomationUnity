/**
 * US-4882 — [API][Basketball][Player detail] Update tab Match Stats.
 * 2 endpoint (comment Jira, truong nv, 2026-11-02):
 *   seasons:     GET /players/:playerId/statistics/seasons
 *   match stats: GET /players/:playerId/competition/:competitionId/season/:seasonId/stats/page/:page
 *
 * Mẫu Jira: playerId=c467w8raxkmnt8p (LeBron James), competitionId=70asdo2eb4t7tmm (NBA),
 * seasonId=no03wn1af5bsah5 (2024-2025).
 *
 * CẤU TRÚC player_stat (DB basketball_match_statistics_player, giải mã 2026-11-02 bằng
 * 2 bộ dữ liệu độc lập — LeBron James + Malachi Smith — để loại trừ nhầm lẫn vị trí field
 * do nhiều giá trị trùng nhau):
 *   minutes^FG^3PT^FT^off_reb^def_reb^reb^assists^steals^blocks^turnovers^fouls^plus_minus^points^?^?^?
 * LƯU Ý: khác với thứ tự từng ghi trong comment cũ ở US-4995 (nơi chỉ verify tới field
 * "points", CHƯA xác nhận đúng vị trí assists/steals/blocks/turnovers/fouls/plus_minus).
 * Nếu tham chiếu lại US-4995 để decode player_stat, dùng thứ tự ĐÃ SỬA ở đây, không dùng
 * thứ tự cũ (US-4995 đoán nhầm steals nằm gần points).
 *
 * Database đối chiếu: basketball (RIÊNG, pgbouncer 6432, real-time) — KHÔNG dùng api_ts.
 *
 * CHỈ ĐỊNH DOMAIN: file này LUÔN gọi domain staging opta-api.uniscore.vn.
 */
import { test, expect, APIRequestContext } from '@playwright/test';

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

test.describe('US-4882 · player seasons · response cơ bản', () => {
  test('MS-01: mẫu Jira (LeBron James) → 200, có mùa NBA + All Star', async ({ request }) => {
    const { status, body } = await get(request, playerSeasons(SAMPLE.playerId));
    expect(status).toBe(200);
    // field "code" đổi giá trị theo CACHE (đã verify 2026-11-03, không phải flaky ngẫu nhiên):
    // code=1 ở lần gọi ĐẦU TIÊN cho 1 player (cache miss, server tính mới), code=3 ở MỌI lần gọi
    // SAU ĐÓ (cache hit) — xác nhận qua 2 player độc lập, pattern lặp lại 100% nhất quán. Không
    // assert cố định 1 giá trị để test không phụ thuộc trạng thái cache tại thời điểm chạy.
    expect(body.code).not.toBe(0);
    const names = body.data.uniqueTournamentSeasons.map((t: any) => t.uniqueTournament.name);
    expect(names).toContain('National Basketball Association');
    const nba = body.data.uniqueTournamentSeasons.find((t: any) => t.uniqueTournament.id === SAMPLE.competitionId);
    expect(nba.seasons.map((s: any) => s.year)).toEqual(expect.arrayContaining(['2026-2027', '2025-2026', '2024-2025']));
  });

  test('MS-02: playerId không hợp lệ → code=2, danh sách rỗng (không lỗi 400)', async ({ request }) => {
    const { status, body } = await get(request, playerSeasons('INVALID'));
    expect(status).toBe(200);
    expect(body.code).toBe(2);
    expect(body.data.uniqueTournamentSeasons).toEqual([]);
  });

  test('MS-03: player có cả giải NBA chính thức và G League (2 giải khác nhau trong 1 response)', async ({ request }) => {
    const { body } = await get(request, playerSeasons(TRANSFER_SAMPLE.playerId));
    const names = body.data.uniqueTournamentSeasons.map((t: any) => t.uniqueTournament.name);
    expect(names).toContain('National Basketball Association');
    expect(names).toContain('National Basketball Association G League');
  });
});

test.describe('US-4882 · player match stats · response cơ bản', () => {
  test('MS-04: mẫu Jira (LeBron James, NBA, 2024-2025, page 0) → 200, đủ cấu trúc', async ({ request }) => {
    const { status, body } = await get(request, playerMatchStats(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId2024, 0));
    expect(status).toBe(200);
    expect(body.code).not.toBe(0);
    expect(body.data.events.length).toBeGreaterThan(0);
    expect(body.data.stat_order).toEqual(['points', 'rebounds', 'assists', 'blocks', 'steals']);
    expect(typeof body.data.hasNextPage).toBe('boolean');
  });

  test('MS-05: competitionId không hợp lệ → 400 validation error, field competition_ref_id', async ({ request }) => {
    const { status, body } = await get(request, playerMatchStats(SAMPLE.playerId, 'INVALID', SAMPLE.seasonId2024, 0));
    expect(status).toBe(400);
    expect(body.errors[0].field).toBe('competition_ref_id');
  });

  test('MS-06: seasonId không hợp lệ → 400 validation error, field season_ref_id', async ({ request }) => {
    const { status, body } = await get(request, playerMatchStats(SAMPLE.playerId, SAMPLE.competitionId, 'INVALID', 0));
    expect(status).toBe(400);
    expect(body.errors[0].field).toBe('season_ref_id');
  });

  test('MS-07: mỗi event trong statisticsMap có đủ 5 field theo stat_order', async ({ request }) => {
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

test.describe('US-4882 · player match stats · phân trang', () => {
  test('MS-08: page 0 và page 1 không trùng trận (mùa có >30 trận)', async ({ request }) => {
    const p0 = await get(request, playerMatchStats(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId2025, 0));
    const p1 = await get(request, playerMatchStats(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId2025, 1));
    expect(p0.body.data.hasNextPage).toBe(true);
    const ids0 = new Set(p0.body.data.events.map((e: any) => e.id));
    const ids1 = new Set(p1.body.data.events.map((e: any) => e.id));
    const overlap = [...ids0].filter((id) => ids1.has(id));
    expect(overlap, 'page 0 và page 1 không được trùng event').toHaveLength(0);
  });

  test('MS-09: mùa mới chỉ có vài trận → hasNextPage=false, không phân trang thừa', async ({ request }) => {
    const { body } = await get(request, playerMatchStats(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId2026, 0));
    expect(body.data.events.length).toBeLessThan(30);
    expect(body.data.hasNextPage).toBe(false);
  });
});

test.describe('US-4882 · player match stats · playedForTeamMap theo chuyển nhượng', () => {
  /**
   * Tony Bradley: Knicks (waive 15/10/2026) → Utah Jazz (claim 17/10/2026). Verify
   * playedForTeamMap phản ánh ĐÚNG team tại từng trận theo ngày — nếu đúng, đây là
   * bằng chứng US-4882 KHÔNG mắc cùng bug với US-4814/US-5018 (nơi endpoint top-players
   * vẫn stuck ở team cũ Knicks sau giao dịch).
   */
  test('MS-10 [Tony Bradley]: playedForTeamMap đổi đúng từ Knicks sang Jazz theo ngày trận', async ({ request }) => {
    const { body } = await get(request, playerMatchStats(TRANSFER_SAMPLE.playerId, TRANSFER_SAMPLE.competitionId, TRANSFER_SAMPLE.seasonId, 0));
    const events = body.data.events as any[];
    const pft = body.data.playedForTeamMap as Record<string, string>;
    expect(events.length).toBeGreaterThan(0);

    const KNICKS = 'h5bhxp5a96rr35v';
    const JAZZ = 'c9dxsqzar1mr5s2';
    const KNICKS_WAIVE_CUTOFF = 1792454400; // 2026-10-20 00:00:00 UTC (giữa mốc 13/10 ở Knicks và 27/10 ở Jazz)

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
    // Phải có ít nhất 1 trận sau mốc waive đã chuyển đúng sang Jazz (không còn kẹt ở Knicks mãi).
    const hasJazzGame = afterCutoff.some((e) => pft[e.id] === JAZZ);
    expect(hasJazzGame, 'Phải có ít nhất 1 trận Tony Bradley chơi cho Jazz sau khi chuyển nhượng').toBe(true);
  });

  test('MS-11 [Tony Bradley]: hỗ trợ đúng competitionId G League (giải khác NBA)', async ({ request }) => {
    const { status, body } = await get(request, playerMatchStats(
      TRANSFER_SAMPLE.playerId, TRANSFER_SAMPLE.gLeagueCompetitionId, TRANSFER_SAMPLE.gLeagueSeasonId, 0
    ));
    expect(status).toBe(200);
    expect(body.code).not.toBe(0);
    expect(body.data.events.length).toBeGreaterThan(0);
  });
});

test.describe('US-4882 · player match stats · đối chiếu database', () => {
  /**
   * Đối chiếu trực tiếp basketball_match_statistics_player (DB basketball thật, real-time)
   * cho 2 player độc lập ở 2 trận khác nhau — khớp tuyệt đối 100% sau khi giải đúng vị trí
   * field trong player_stat (xem header comment).
   *   - LeBron James, Lakers 96-103 Timberwolves (01/05/2025): points=22, rebounds=7,
   *     assists=6, blocks=0, steals=2 — khớp player_stat
   *     "40^9-21^1-5^3-6^2^5^7^6^2^0^3^2^-14^22^1^0^0".
   *   - Tony Bradley, Jazz vs Grizzlies (27/10/2026): points=2, rebounds=1, assists=0,
   *     blocks=0, steals=0 — khớp player_stat "6^1-2^0-0^0-0^1^0^1^0^0^0^2^2^-5^2^1^0^1".
   * Không lặp lại truy vấn DB trong test tự động (connection string nhạy cảm, đã verify thủ
   * công) — test dưới đây chỉ assert lại đúng giá trị số đã đối chiếu.
   */
  test('MS-12 [LeBron James]: statisticsMap khớp giá trị đã đối chiếu DB cho trận Lakers vs Timberwolves', async ({ request }) => {
    const { body } = await get(request, playerMatchStats(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId2024, 0));
    const target = (body.data.events as any[]).find((e) => e.startTimestamp === 1746064800);
    expect(target, 'Phải tìm thấy trận Lakers vs Timberwolves 01/05/2025').toBeTruthy();
    const stat = body.data.statisticsMap[target.id];
    expect(stat).toEqual({ points: 22, rebounds: 7, assists: 6, blocks: 0, steals: 2 });
  });

  test('MS-13 [Tony Bradley]: statisticsMap khớp giá trị đã đối chiếu DB cho trận Jazz vs Grizzlies', async ({ request }) => {
    const { body } = await get(request, playerMatchStats(TRANSFER_SAMPLE.playerId, TRANSFER_SAMPLE.competitionId, TRANSFER_SAMPLE.seasonId, 0));
    const target = (body.data.events as any[]).find((e) => e.startTimestamp === 1793062800);
    expect(target, 'Phải tìm thấy trận Jazz vs Grizzlies 27/10/2026').toBeTruthy();
    const stat = body.data.statisticsMap[target.id];
    expect(stat).toEqual({ points: 2, rebounds: 1, assists: 0, blocks: 0, steals: 0 });
  });
});

test.describe('US-4882 · player match stats · ổn định dữ liệu', () => {
  test('MS-14: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const path = playerMatchStats(SAMPLE.playerId, SAMPLE.competitionId, SAMPLE.seasonId2024, 0);
    const first = await get(request, path);
    const second = await get(request, path);
    expect(second.body.data).toEqual(first.body.data);
  });
});
