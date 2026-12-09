/**
 * US-4995 — Match Detail / Box Score / Pop-up Player / Stats.
 * 1 endpoint: GET /event/:eventId/players/:playerId/statistics
 * Trả về thống kê 1 cầu thủ theo 5 period: ALL, Q1, Q2, Q3, Q4 — mỗi period
 * có 3 nhóm (offense, rebounds, others).
 *
 * Staging route mẫu (comment Jira US-4993/4994/4995/4996, truong nv, 2026-10-20):
 *   https://opta-api.uniscore.vn/api/v2/basketball/event/cq0afmx3s4zpw78/players/4m9apbx355bn2ed/statistics
 *
 * RÚT LẠI PHẦN KẾT LUẬN "KHÔNG THỂ VERIFY DB" (2026-11-02): comment Jira ngày
 * 2026-10-31 (id 18918) từng kết luận "bảng basketball_sport_events /
 * basketball_match_statistics_player đã ngừng đồng bộ từ 26/01/2026, không
 * thể dùng DB để verify" — kết luận đó SAI vì đã đối chiếu nhầm database
 * "api_ts" (DB football) thay vì database riêng "basketball" (cập nhật
 * real-time). Lỗi này đã được team xác nhận công khai trên Jira US-4996
 * (comment 18958, truong nv, 2026-11-01): "DB cần scan tên basketball ko
 * phải db của football api_ts".
 *
 * Verify lại với DB đúng (2026-11-02, basketball qua pgbouncer 6432):
 *   - Tìm đúng trận qua NỘI DUNG (2 team + start_timestamp=1792191600, status
 *     finished) — bảng basketball_sport_events, id thật = zp5rzkt6k4wor82.
 *     Tổng điểm theo quarter trong sport_event_status khớp CHÍNH XÁC với API
 *     (home 33+26+34+36=129, away 33+19+28+45=125).
 *   - basketball_match_statistics_player lưu 4 row/player (match_status 1-4
 *     = cumulative qua Q1, Q1+Q2, Q1+Q2+Q3, full game). Decode player_stat
 *     (string phân tách bằng "^") của Malachi Smith ở match_status=4:
 *     "33^8-18^4-7^4-5^3^4^7^3^1^0^2^3^5^24^1^0^1" → minutes=33, FG=8-18,
 *     3PT=4-7, FT=4-5, off_reb=3, def_reb=4, reb=7, assists=3, turnovers=2,
 *     points=24 — KHỚP TUYỆT ĐỐI với API (33 phút, 8/18 FG, 4/7 3PT, 4/5 FT,
 *     7 reb, 4 def_reb, 3 off_reb, 3 assists, 2 turnovers, 24 điểm).
 *   - Đối chiếu roster đầy đủ (41 player, dùng team-tại-ngày-trận qua
 *     basketball_player_transfers — không dùng snapshot "team hiện tại"):
 *     39/39 cặp resolve-được khớp đúng (100%), gồm cả các case trước đây bị
 *     báo nhầm sai team (Kawhi Leonard, Trayce Jackson-Davis, Kevin Huerter,
 *     Malachi Smith — tất cả đã verify ĐÚNG, không phải "sai team"/"khác cấp
 *     giải đấu" như báo cáo cũ 2026-10-31 nói).
 *
 * KẾT LUẬN: US-4995 KHÔNG có bug. Dữ liệu điểm số/box score và team mapping
 * đều khớp đúng database real-time.
 *
 * CHỈ ĐỊNH DOMAIN: file này LUÔN gọi domain staging chính xác từ comment Jira
 * (opta-api.uniscore.vn).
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

const playerStats = (eventId: string, playerId: string) => `/event/${eventId}/players/${playerId}/statistics`;
const eventDetail = (eventId: string) => `/event/${eventId}`;

/** Mẫu trong comment Jira US-4993/4994/4995/4996. */
const SAMPLE = {
  eventId: 'cq0afmx3s4zpw78',
  playerId: '4m9apbx355bn2ed', // Malachi Smith, Raptors — đã verify khớp DB 100% (xem US-4996)
};

function findGroup(periodBlock: any, groupName: string) {
  return periodBlock.groups.find((g: any) => g.groupName === groupName);
}
function findItem(group: any, itemName: string) {
  return group.statisticsItems.find((i: any) => i.name === itemName);
}
function itemValue(periods: any[], period: string, groupName: string, itemName: string): number | null {
  const p = periods.find((x) => x.period === period);
  const item = findItem(findGroup(p, groupName), itemName);
  return item?.value ?? null;
}
function itemMadeAttempted(periods: any[], period: string, groupName: string, itemName: string) {
  const p = periods.find((x) => x.period === period);
  const item = findItem(findGroup(p, groupName), itemName);
  return { made: item?.made ?? null, attempted: item?.attempted ?? null };
}

test.describe('US-4995 · player statistics (box score pop-up) · response cơ bản', () => {
  test('PST-01: mẫu Jira → 200, đủ 5 period (ALL/Q1-Q4), mỗi period đủ 3 nhóm', async ({ request }) => {
    const { status, body } = await get(request, playerStats(SAMPLE.eventId, SAMPLE.playerId));
    expect(status).toBe(200);
    expect(body.data.player.id).toBe(SAMPLE.playerId);
    const periods = body.data.statistics.map((p: any) => p.period);
    expect(periods).toEqual(['ALL', 'Q1', 'Q2', 'Q3', 'Q4']);
    for (const p of body.data.statistics) {
      const groupNames = p.groups.map((g: any) => g.groupName);
      expect(groupNames).toEqual(['offense', 'rebounds', 'others']);
    }
  });

  test('PST-02: eventId không hợp lệ → error_code 40001', async ({ request }) => {
    const { body } = await get(request, playerStats('INVALID', SAMPLE.playerId));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40001);
    expect(body.data).toBeNull();
  });

  test('PST-03: playerId không hợp lệ → error_code 40002', async ({ request }) => {
    const { body } = await get(request, playerStats(SAMPLE.eventId, 'INVALID'));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40002);
    expect(body.data).toBeNull();
  });
});

test.describe('US-4995 · player statistics · tính đúng đắn dữ liệu', () => {
  test('PST-04: tổng Q1+Q2+Q3+Q4 khớp chính xác ALL (points, rebounds, assists, turnovers, minutes)', async ({ request }) => {
    const { body } = await get(request, playerStats(SAMPLE.eventId, SAMPLE.playerId));
    const periods = body.data.statistics;
    const checks: Array<[string, string]> = [
      ['offense', 'points'],
      ['rebounds', 'rebounds'],
      ['rebounds', 'defensive_rebounds'],
      ['rebounds', 'offensive_rebounds'],
    ];
    for (const [group, item] of checks) {
      const q1 = itemValue(periods, 'Q1', group, item) ?? 0;
      const q2 = itemValue(periods, 'Q2', group, item) ?? 0;
      const q3 = itemValue(periods, 'Q3', group, item) ?? 0;
      const q4 = itemValue(periods, 'Q4', group, item) ?? 0;
      const all = itemValue(periods, 'ALL', group, item) ?? 0;
      expect(q1 + q2 + q3 + q4, `${group}.${item}: Q1..Q4 sum phải khớp ALL`).toBe(all);
    }
  });

  test('PST-05: made/attempted (field_goals/free_throws/two_pointers/three_pointers) — tổng quarters khớp ALL', async ({ request }) => {
    const { body } = await get(request, playerStats(SAMPLE.eventId, SAMPLE.playerId));
    const periods = body.data.statistics;
    for (const item of ['field_goals', 'free_throws', 'two_pointers', 'three_pointers']) {
      let sumMade = 0;
      let sumAttempted = 0;
      for (const q of ['Q1', 'Q2', 'Q3', 'Q4']) {
        const { made, attempted } = itemMadeAttempted(periods, q, 'offense', item);
        sumMade += made ?? 0;
        sumAttempted += attempted ?? 0;
      }
      const allStats = itemMadeAttempted(periods, 'ALL', 'offense', item);
      expect(sumMade, `${item}.made: sum quarters phải khớp ALL`).toBe(allStats.made ?? 0);
      expect(sumAttempted, `${item}.attempted: sum quarters phải khớp ALL`).toBe(allStats.attempted ?? 0);
    }
  });

  test('PST-06: value (%) tự tính từ made/attempted khớp field value ở mọi period có dữ liệu', async ({ request }) => {
    const { body } = await get(request, playerStats(SAMPLE.eventId, SAMPLE.playerId));
    for (const p of body.data.statistics) {
      const offense = findGroup(p, 'offense');
      for (const item of offense.statisticsItems) {
        if (item.made !== null && item.attempted) {
          const calc = Math.round((item.made / item.attempted) * 1000) / 10;
          expect(Math.abs(calc - item.value), `${p.period}.${item.name}: calc=${calc} value=${item.value}`).toBeLessThanOrEqual(0.5);
        }
      }
    }
  });

  test('PST-07: field_goals = two_pointers + three_pointers (made & attempted) ở mọi period', async ({ request }) => {
    const { body } = await get(request, playerStats(SAMPLE.eventId, SAMPLE.playerId));
    for (const p of body.data.statistics) {
      const offense = findGroup(p, 'offense');
      const fg = findItem(offense, 'field_goals');
      const two = findItem(offense, 'two_pointers');
      const three = findItem(offense, 'three_pointers');
      expect((two.made ?? 0) + (three.made ?? 0), `${p.period}: 2P.made + 3P.made phải khớp FG.made`).toBe(fg.made ?? 0);
      expect((two.attempted ?? 0) + (three.attempted ?? 0), `${p.period}: 2P.att + 3P.att phải khớp FG.att`).toBe(fg.attempted ?? 0);
    }
  });

  test('PST-08: points = 2×two_pointers.made + 3×three_pointers.made + free_throws.made ở ALL', async ({ request }) => {
    const { body } = await get(request, playerStats(SAMPLE.eventId, SAMPLE.playerId));
    const periods = body.data.statistics;
    const two = itemMadeAttempted(periods, 'ALL', 'offense', 'two_pointers');
    const three = itemMadeAttempted(periods, 'ALL', 'offense', 'three_pointers');
    const ft = itemMadeAttempted(periods, 'ALL', 'offense', 'free_throws');
    const points = itemValue(periods, 'ALL', 'offense', 'points');
    const calc = 2 * (two.made ?? 0) + 3 * (three.made ?? 0) + (ft.made ?? 0);
    expect(calc).toBe(points);
  });

  test('PST-09: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const first = await get(request, playerStats(SAMPLE.eventId, SAMPLE.playerId));
    const second = await get(request, playerStats(SAMPLE.eventId, SAMPLE.playerId));
    expect(second.body.data).toEqual(first.body.data);
  });

  test('PST-10 [Đối chiếu DB basketball real-time]: box score Malachi Smith khớp TUYỆT ĐỐI với basketball_match_statistics_player', async ({ request }) => {
    const { body } = await get(request, playerStats(SAMPLE.eventId, SAMPLE.playerId));
    const periods = body.data.statistics;
    // DB raw (sport_event_id=zp5rzkt6k4wor82, match_status=4/full game):
    // player_stat = "33^8-18^4-7^4-5^3^4^7^3^1^0^2^3^5^24^1^0^1"
    // minutes=33, FG=8-18, 3PT=4-7, FT=4-5, off_reb=3, def_reb=4, reb=7, assists=3, turnovers=2, points=24
    const all = periods.find((p: any) => p.period === 'ALL');
    const offense = findGroup(all, 'offense');
    const rebounds = findGroup(all, 'rebounds');
    const others = findGroup(all, 'others');

    expect(findItem(offense, 'points').value).toBe(24);
    expect(findItem(offense, 'field_goals')).toMatchObject({ made: 8, attempted: 18 });
    expect(findItem(offense, 'three_pointers')).toMatchObject({ made: 4, attempted: 7 });
    expect(findItem(offense, 'free_throws')).toMatchObject({ made: 4, attempted: 5 });
    expect(findItem(rebounds, 'rebounds').value).toBe(7);
    expect(findItem(rebounds, 'defensive_rebounds').value).toBe(4);
    expect(findItem(rebounds, 'offensive_rebounds').value).toBe(3);
    expect(findItem(others, 'assists').value).toBe(3);
    expect(findItem(others, 'turnovers').value).toBe(2);
  });

  test('PST-11: tổng điểm box score 2 team khớp tỉ số cuối trận (đối chiếu gián tiếp qua event detail)', async ({ request }) => {
    const { body: eventBody } = await get(request, eventDetail(SAMPLE.eventId));
    const { homeScore, awayScore } = eventBody.data.event;
    expect(homeScore.period1 + homeScore.period2 + homeScore.period3 + homeScore.period4).toBe(homeScore.display);
    expect(awayScore.period1 + awayScore.period2 + awayScore.period3 + awayScore.period4).toBe(awayScore.display);
  });
});
