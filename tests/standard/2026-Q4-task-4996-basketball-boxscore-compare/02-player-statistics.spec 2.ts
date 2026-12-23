/**
 * US-4995 — GET /event/:eventId/players/:playerId/statistics
 * Tab Stats trong Match Detail / Box Score / Pop-up Player — trả thống kê
 * chi tiết 1 cầu thủ theo từng period (ALL, Q1-Q4), mỗi period chia 3 nhóm:
 * offense / rebounds / others.
 *
 * Staging route mẫu (comment Jira US-4996, truong nv, 2026-10-20 — route dùng
 * chung cho cả US-4993/4994/4995/4996, cùng event/player mẫu):
 *   https://opta-api.uniscore.vn/api/v2/basketball/event/cq0afmx3s4zpw78/players/4m9apbx355bn2ed/statistics
 *
 * LƯU Ý QUAN TRỌNG: event/player mẫu này (Pistons vs Raptors, Malachi Smith)
 * đã xác nhận có BUG MAPPING TEAM nghiêm trọng qua đối chiếu DB ở US-4996
 * (21/41 = 51% roster box score bị gán sai team; Malachi Smith thực tế là
 * cầu thủ UConn Huskies/NCAA, không phải NBA Raptors). Bug đó thuộc phạm vi
 * US-4996 (danh sách roster), KHÔNG lặp lại ở US-4995 vì US-4995 chỉ trả
 * thống kê của 1 playerId đã biết trước — không tự chọn/map roster.
 * Phạm vi US-4995 CHỈ test tính đúng đắn/nhất quán của bản thân response
 * thống kê (tổng Q1-Q4 = ALL, made/attempted khớp value).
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

test.describe('US-4995 · player statistics tab · response cơ bản', () => {
  test('PST-01: mẫu Jira → 200, đủ period ALL/Q1-Q4, mỗi period đủ 3 nhóm', async ({ request }) => {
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

  test('PST-02: eventId không hợp lệ → error_code 40001', async ({ request }) => {
    const { body } = await get(request, playerStatistics('INVALID', SAMPLE.playerId));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40001);
    expect(body.data).toBeNull();
  });

  test('PST-03: playerId không hợp lệ → error_code 40002', async ({ request }) => {
    const { body } = await get(request, playerStatistics(SAMPLE.eventId, 'INVALID'));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40002);
    expect(body.data).toBeNull();
  });
});

test.describe('US-4995 · player statistics tab · tính đúng đắn dữ liệu', () => {
  test('PST-04: tổng Q1+Q2+Q3+Q4 khớp CHÍNH XÁC period ALL cho mọi stat cộng dồn được', async ({ request }) => {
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

  test('PST-05: made/attempted của field_goals/free_throws/three_pointers — tổng Q1-Q4 khớp ALL', async ({ request }) => {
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

  test('PST-06: value (%) tự tính từ made/attempted khớp field value trong mọi period', async ({ request }) => {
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

  test('PST-07: field_goals = two_pointers + three_pointers (made và attempted) ở mọi period', async ({ request }) => {
    const { body } = await get(request, playerStatistics(SAMPLE.eventId, SAMPLE.playerId));
    for (const period of body.data.statistics) {
      const fg = findStat(period, 'offense', 'field_goals');
      const twoP = findStat(period, 'offense', 'two_pointers');
      const threeP = findStat(period, 'offense', 'three_pointers');
      expect(fg.made, `${period.period}: field_goals.made`).toBe((twoP.made ?? 0) + (threeP.made ?? 0));
      expect(fg.attempted, `${period.period}: field_goals.attempted`).toBe((twoP.attempted ?? 0) + (threeP.attempted ?? 0));
    }
  });

  test('PST-08: points = 2*two_pointers.made + 3*three_pointers.made + free_throws.made (ở ALL)', async ({ request }) => {
    const { body } = await get(request, playerStatistics(SAMPLE.eventId, SAMPLE.playerId));
    const allPeriod = body.data.statistics.find((p: any) => p.period === 'ALL');
    const points = findStat(allPeriod, 'offense', 'points').value;
    const twoP = findStat(allPeriod, 'offense', 'two_pointers').made;
    const threeP = findStat(allPeriod, 'offense', 'three_pointers').made;
    const ft = findStat(allPeriod, 'offense', 'free_throws').made;
    expect(points).toBe(2 * twoP + 3 * threeP + ft);
  });

  test('PST-09: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const first = await get(request, playerStatistics(SAMPLE.eventId, SAMPLE.playerId));
    const second = await get(request, playerStatistics(SAMPLE.eventId, SAMPLE.playerId));
    expect(second.body.data).toEqual(first.body.data);
  });
});
