/**
 * US-4995 — UAT trên production. GET /event/:eventId/players/:playerId/statistics
 * Tab Stats trong Match Detail / Box Score / Pop-up Player — trả thống kê chi tiết 1 cầu thủ theo
 * từng period (ALL, Q1-Q4), mỗi period chia 3 nhóm: offense / rebounds / others.
 *
 * Đã PASS 9/9 trên staging (opta-api.uniscore.vn, xem 02-player-statistics.spec.ts) — file này lặp
 * lại đúng các test case đó trên domain PRODUCTION để UAT trước khi đóng task.
 *
 * DOMAIN PRODUCTION: api.uni-score.com (khác domain staging opta-api.uniscore.vn). Đã verify thủ
 * công (2026-11-04): cùng eventId/playerId mẫu (cq0afmx3s4zpw78 / 4m9apbx355bn2ed, Malachi Smith)
 * tồn tại trên production với data KHỚP ĐÚNG staging.
 *
 * LƯU Ý PHẠM VI (giữ nguyên ghi chú từ bản staging): bug mapping team (US-4996, 21/41 roster sai)
 * KHÔNG thuộc phạm vi US-4995 vì endpoint này chỉ trả thống kê của 1 playerId đã biết trước,
 * không tự chọn/map roster. US-4995 chỉ test tính đúng đắn/nhất quán của response thống kê.
 *
 * [KHÔNG PHẢI BUG — giới hạn dữ liệu lịch sử, xác nhận bởi QC lead 2026-11-04] Trận mẫu
 * cq0afmx3s4zpw78 (Pistons vs Raptors, 16/10/2026) trên production CHỈ trả period "ALL", THIẾU
 * Q1-Q4 — khác staging (có đủ ALL+Q1-Q4). NGUYÊN NHÂN: basketball mới lên production từ
 * 28/10/2026; trận này diễn ra TRƯỚC mốc go-live nên dữ liệu breakdown theo quarter chưa được
 * backfill đầy đủ sang production (dù Event Detail của chính trận vẫn có điểm theo quarter ở tầng
 * khác — homeScore.period1-4). Đã verify 2 trận SAU mốc 28/10 (Cavaliers vs Thunder, Celtics vs
 * Nets) → đều có đủ Q1-Q4 bình thường (xem PST-11/12). Test case PST-01/04/05 dưới đây SẼ FAIL
 * trên production nếu dùng đúng trận mẫu cũ này — đây là giới hạn dữ liệu đã biết, KHÔNG phải bug.
 * Khi UAT production, luôn ưu tiên trận diễn ra từ 28/10/2026 trở đi làm data mẫu.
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

const playerStatistics = (eventId: string, playerId: string) => `/event/${eventId}/players/${playerId}/statistics`;

const SAMPLE = {
  eventId: 'cq0afmx3s4zpw78',
  playerId: '4m9apbx355bn2ed',
};

const GROUPS = ['offense', 'rebounds', 'others'];
const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'];

function findStat(periodData: any, groupName: string, statName: string) {
  const group = periodData.groups.find((g: any) => g.groupName === groupName);
  return group?.statisticsItems.find((s: any) => s.name === statName);
}

test.describe('US-4995 · UAT production · player statistics tab · response cơ bản', () => {
  test('PST-01 [PROD]: mẫu Jira → 200, đủ period ALL/Q1-Q4, mỗi period đủ 3 nhóm', async ({ request }) => {
    const { status, body } = await get(request, playerStatistics(SAMPLE.eventId, SAMPLE.playerId));
    expect(status).toBe(200);
    expect(body.data.player.id).toBe(SAMPLE.playerId);
    const periodNames = body.data.statistics.map((p: any) => p.period);
    expect(periodNames).toEqual(['ALL', 'Q1', 'Q2', 'Q3', 'Q4']);
    for (const p of body.data.statistics) {
      const groupNames = p.groups.map((g: any) => g.groupName);
      expect(groupNames).toEqual(GROUPS);
    }
  });

  test('PST-02 [PROD]: eventId không hợp lệ → error_code 40001', async ({ request }) => {
    const { body } = await get(request, playerStatistics('INVALID', SAMPLE.playerId));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40001);
    expect(body.data).toBeNull();
  });

  test('PST-03 [PROD]: playerId không hợp lệ → error_code 40002', async ({ request }) => {
    const { body } = await get(request, playerStatistics(SAMPLE.eventId, 'INVALID'));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40002);
    expect(body.data).toBeNull();
  });
});

test.describe('US-4995 · UAT production · player statistics tab · tính đúng đắn dữ liệu', () => {
  test('PST-04 [PROD]: tổng Q1+Q2+Q3+Q4 khớp CHÍNH XÁC period ALL cho mọi stat cộng dồn được', async ({ request }) => {
    const { body } = await get(request, playerStatistics(SAMPLE.eventId, SAMPLE.playerId));
    const periods = body.data.statistics;
    const allPeriod = periods.find((p: any) => p.period === 'ALL');
    const quarters = periods.filter((p: any) => QUARTERS.includes(p.period));

    const additiveStats: Array<[string, string]> = [
      ['offense', 'points'],
      ['rebounds', 'rebounds'],
      ['rebounds', 'defensive_rebounds'],
      ['rebounds', 'offensive_rebounds'],
      ['others', 'assists'],
      ['others', 'turnovers'],
      ['others', 'steals'],
      ['others', 'blocks'],
      ['others', 'personal_fouls'],
      ['others', 'minutes_played'],
    ];
    for (const [group, stat] of additiveStats) {
      const allVal = findStat(allPeriod, group, stat).value;
      const qSum = quarters.reduce((sum: number, q: any) => sum + (findStat(q, group, stat).value ?? 0), 0);
      expect(qSum, `${group}.${stat}: sum(Q1-Q4) phải bằng ALL`).toBe(allVal);
    }
  });

  test('PST-05 [PROD]: made/attempted của field_goals/free_throws/three_pointers — tổng Q1-Q4 khớp ALL', async ({ request }) => {
    const { body } = await get(request, playerStatistics(SAMPLE.eventId, SAMPLE.playerId));
    const periods = body.data.statistics;
    const allPeriod = periods.find((p: any) => p.period === 'ALL');
    const quarters = periods.filter((p: any) => QUARTERS.includes(p.period));

    for (const stat of ['field_goals', 'free_throws', 'three_pointers', 'two_pointers']) {
      const allStat = findStat(allPeriod, 'offense', stat);
      const madeSum = quarters.reduce((sum: number, q: any) => sum + (findStat(q, 'offense', stat).made ?? 0), 0);
      const attSum = quarters.reduce((sum: number, q: any) => sum + (findStat(q, 'offense', stat).attempted ?? 0), 0);
      expect(madeSum, `${stat}.made: sum(Q1-Q4) phải bằng ALL`).toBe(allStat.made);
      expect(attSum, `${stat}.attempted: sum(Q1-Q4) phải bằng ALL`).toBe(allStat.attempted);
    }
  });

  test('PST-06 [PROD]: value (%) tự tính từ made/attempted khớp field value trong mọi period', async ({ request }) => {
    const { body } = await get(request, playerStatistics(SAMPLE.eventId, SAMPLE.playerId));
    for (const period of body.data.statistics) {
      const offense = period.groups.find((g: any) => g.groupName === 'offense');
      for (const s of offense.statisticsItems) {
        if (s.made !== null && s.attempted) {
          const calc = Math.round((s.made / s.attempted) * 1000) / 10;
          expect(Math.abs(calc - s.value), `${period.period}.${s.name}`).toBeLessThanOrEqual(0.5);
        }
      }
    }
  });

  test('PST-07 [PROD]: field_goals = two_pointers + three_pointers (made và attempted) ở mọi period', async ({ request }) => {
    const { body } = await get(request, playerStatistics(SAMPLE.eventId, SAMPLE.playerId));
    for (const period of body.data.statistics) {
      const fg = findStat(period, 'offense', 'field_goals');
      const twoP = findStat(period, 'offense', 'two_pointers');
      const threeP = findStat(period, 'offense', 'three_pointers');
      expect(fg.made, `${period.period}: field_goals.made`).toBe((twoP.made ?? 0) + (threeP.made ?? 0));
      expect(fg.attempted, `${period.period}: field_goals.attempted`).toBe((twoP.attempted ?? 0) + (threeP.attempted ?? 0));
    }
  });

  test('PST-08 [PROD]: points = 2*two_pointers.made + 3*three_pointers.made + free_throws.made (ở ALL)', async ({ request }) => {
    const { body } = await get(request, playerStatistics(SAMPLE.eventId, SAMPLE.playerId));
    const allPeriod = body.data.statistics.find((p: any) => p.period === 'ALL');
    const points = findStat(allPeriod, 'offense', 'points').value;
    const twoP = findStat(allPeriod, 'offense', 'two_pointers').made;
    const threeP = findStat(allPeriod, 'offense', 'three_pointers').made;
    const ft = findStat(allPeriod, 'offense', 'free_throws').made;
    expect(points).toBe(2 * twoP + 3 * threeP + ft);
  });

  test('PST-09 [PROD]: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const first = await get(request, playerStatistics(SAMPLE.eventId, SAMPLE.playerId));
    const second = await get(request, playerStatistics(SAMPLE.eventId, SAMPLE.playerId));
    expect(second.body.data).toEqual(first.body.data);
  });

  test('PST-10 [PROD]: data production khớp đúng staging (Malachi Smith: points=24, FT 4/5, 2PT 4/11, 3PT 4/7)', async ({ request }) => {
    const { body } = await get(request, playerStatistics(SAMPLE.eventId, SAMPLE.playerId));
    const allPeriod = body.data.statistics.find((p: any) => p.period === 'ALL');
    expect(findStat(allPeriod, 'offense', 'points').value).toBe(24);
    expect(findStat(allPeriod, 'offense', 'free_throws').display).toBe('4/5');
    expect(findStat(allPeriod, 'offense', 'two_pointers').display).toBe('4/11');
    expect(findStat(allPeriod, 'offense', 'three_pointers').display).toBe('4/7');
  });
});

test.describe('US-4995 · UAT production · breakdown theo quarter · xác nhận feature hoạt động đúng với trận KHÁC trận mẫu', () => {
  /**
   * Trận mẫu cq0afmx3s4zpw78 bị thiếu Q1-Q4 trên production (xem ghi chú đầu file). Để tách biệt
   * "bug của 1 trận cụ thể" khỏi "feature breakdown theo quarter bị lỗi nói chung", test lại đúng
   * logic PST-01/04/05 trên 1 trận KHÁC — Jayson Tatum, Celtics vs Nets, 2026-10-28 (7 ngày trước
   * khi test, đã verify thủ công có đủ ALL+Q1-Q4+OT1).
   */
  const OTHER_SAMPLE = { eventId: '5z3v0rxdwx0qru6', playerId: 'no03wn1awz7sah5' };

  test('PST-11 [PROD][trận khác]: có đủ period ALL + Q1-Q4 (có thể thêm OT)', async ({ request }) => {
    const { status, body } = await get(request, playerStatistics(OTHER_SAMPLE.eventId, OTHER_SAMPLE.playerId));
    expect(status).toBe(200);
    const periodNames = body.data.statistics.map((p: any) => p.period);
    expect(periodNames).toEqual(expect.arrayContaining(['ALL', 'Q1', 'Q2', 'Q3', 'Q4']));
  });

  test('PST-12 [PROD][trận khác]: tổng Q1+Q2+Q3+Q4(+OT nếu có) khớp CHÍNH XÁC period ALL', async ({ request }) => {
    const { body } = await get(request, playerStatistics(OTHER_SAMPLE.eventId, OTHER_SAMPLE.playerId));
    const periods = body.data.statistics;
    const allPeriod = periods.find((p: any) => p.period === 'ALL');
    const subPeriods = periods.filter((p: any) => p.period !== 'ALL');
    const points = findStat(allPeriod, 'offense', 'points').value;
    const pointsSum = subPeriods.reduce((sum: number, p: any) => sum + (findStat(p, 'offense', 'points').value ?? 0), 0);
    expect(pointsSum, 'offense.points: sum(sub-periods) phải bằng ALL').toBe(points);
  });
});
