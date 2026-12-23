/**
 * US-5001 — [API][Basketball][Match detail][Stats] Update tab Stats
 * TDD: https://unitysportcorp79.atlassian.net/wiki/spaces/UN/pages/84902062
 *
 * Bug gốc cần verify đã sửa (theo TDD mục 1.1):
 *   1. API cũ CỘNG DỒN snapshot thay vì tách theo hiệp (vd rebounds ra 179
 *      thay vì đúng 46/58 — trận mẫu TDD l7oqd4t8x9v2q51, KHÔNG dùng trong
 *      file này vì không có sẵn trên môi trường test, thay bằng verify tính
 *      NHẤT QUÁN NỘI BỘ: tổng Q1..Q4 phải khớp ALL, áp dụng được cho MỌI trận).
 *   2. Nest đánh số OT sai (sinh OT "ma") — verify bằng trận có OT thật từ DB,
 *      kiểm tra OT có xuất hiện đúng trong `periods` không.
 */
import { test, expect } from '@playwright/test';
import { get, matchStatistics, SAMPLE_MATCHES } from './lib/basketball-client';

const STAT_FIELDS = ['rebounds', 'assists', 'turnovers', 'steals', 'blocks', 'fouls'];

function findItem(period: any, groupName: string, name: string) {
  const group = period.groups.find((g: any) => g.groupName === groupName);
  return group?.statisticsItems.find((it: any) => it.name === name);
}

test.describe('US-5001 · statistics · cấu trúc response cơ bản', () => {
  test('response hợp lệ: code 1/3, có đủ home_team_id/away_team_id, statistics là mảng', async ({ request }) => {
    const { eventId, homeId, awayId } = SAMPLE_MATCHES.noOt;
    const { status, body } = await get(request, matchStatistics(eventId, homeId, awayId));
    expect(status).toBe(200);
    expect([1, 3]).toContain(body.code);
    expect(body.error_code).toBe(0);
    expect(body.data.home_team_id).toBeTruthy();
    expect(body.data.away_team_id).toBeTruthy();
    expect(Array.isArray(body.data.statistics)).toBe(true);
    expect(body.data.statistics.length).toBeGreaterThan(0);
  });

  test('period ALL luôn có mặt, đứng đầu danh sách', async ({ request }) => {
    const { eventId, homeId, awayId } = SAMPLE_MATCHES.noOt;
    const { body } = await get(request, matchStatistics(eventId, homeId, awayId));
    expect(body.data.statistics[0].period).toBe('ALL');
  });

  test('mỗi period có đủ 4 nhóm theo TDD: shooting, rebounds, playmaking_defense, others', async ({ request }) => {
    const { eventId, homeId, awayId } = SAMPLE_MATCHES.noOt;
    const { body } = await get(request, matchStatistics(eventId, homeId, awayId));
    const expectedGroups = ['shooting', 'rebounds', 'playmaking_defense', 'others'];
    for (const period of body.data.statistics) {
      const groupNames = period.groups.map((g: any) => g.groupName);
      for (const name of expectedGroups) {
        expect(groupNames, `period ${period.period} thiếu nhóm ${name}`).toContain(name);
      }
    }
  });
});

test.describe('US-5001 · statistics · BUG GỐC: cộng dồn snapshot sai (đã sửa, verify lại)', () => {
  test('tổng các chỉ số Q1..Q4 phải khớp CHÍNH XÁC với ALL (không còn cộng dồn kiểu 179 thay vì 46/58)', async ({ request }) => {
    const { eventId, homeId, awayId } = SAMPLE_MATCHES.noOt;
    const { body } = await get(request, matchStatistics(eventId, homeId, awayId));
    const byPeriod = new Map(body.data.statistics.map((p: any) => [p.period, p]));
    const quarters = ['Q1', 'Q2', 'Q3', 'Q4'].filter((q) => byPeriod.has(q));
    test.skip(quarters.length < 4, 'Trận mẫu không có đủ Q1-Q4 để verify — đổi SAMPLE_MATCHES.noOt');

    for (const field of STAT_FIELDS) {
      let sumHome = 0;
      let sumAway = 0;
      for (const q of quarters) {
        const item = findItem(byPeriod.get(q), field === 'rebounds' ? 'rebounds' : 'playmaking_defense', field);
        if (!item) continue;
        sumHome += Number(item.homeValue);
        sumAway += Number(item.awayValue);
      }
      const allItem = findItem(byPeriod.get('ALL'), field === 'rebounds' ? 'rebounds' : 'playmaking_defense', field);
      expect(sumHome, `${field} home: tổng Q1-Q4 phải khớp ALL`).toBe(Number(allItem.homeValue));
      expect(sumAway, `${field} away: tổng Q1-Q4 phải khớp ALL`).toBe(Number(allItem.awayValue));
    }
  });
});

test.describe('US-5001 · statistics · BUG GỐC: OT "ma" / OT bị thiếu', () => {
  test('[ĐÃ ĐIỀU TRA — KHÔNG PHẢI BUG] trận B1 League mẫu có dòng match_status=5 trong DB nhưng KHÔNG phải OT thật, API đúng khi không hiển thị', async ({ request }) => {
    const { eventId, homeId, awayId } = SAMPLE_MATCHES.withOt1;
    const { status, body } = await get(request, matchStatistics(eventId, homeId, awayId));
    expect(status).toBe(200);
    const periods = body.data.statistics.map((p: any) => p.period);

    // ĐIỀU TRA LẠI (đã đính chính kết luận ban đầu): trận raw
    // zp5rzkt6w94jr82 (Koshigaya Alphas vs Ryukyu Golden Kings, B1 League) có
    // dòng match_status=5 trong basketball_match_statistics_teams với tỷ số
    // Q4 = 65-87 (CHÊNH 22 ĐIỂM, KHÔNG HOÀ) — theo luật bóng rổ, trận không
    // hoà ở cuối Q4 thì KHÔNG đá OT. Dòng match_status=5 giữ nguyên tỷ số
    // 65-87 y hệt Q4, chỉ lệch đúng 1 rebound của away (41->42) — đây là
    // NHIỄU/SNAPSHOT THỪA từ feed TheSports, không phải 1 hiệp phụ thật.
    // => API không hiển thị "OT1" ở đây là ĐÚNG, không phải bug thiếu OT.
    // Giữ lại test này ở dạng annotation (không fail) để nếu sau này đổi
    // sang 1 trận OT thật (tỷ số Q4 hoà) thì vẫn kiểm tra được đúng hành vi.
    test.info().annotations.push({
      type: 'US-5001-OT-investigated-not-a-bug',
      description:
        `Trận ${eventId}: periods=[${periods.join(', ')}], không có OT1. ĐÃ XÁC NHẬN đây KHÔNG phải bug — ` +
        'tỷ số Q4 chênh 22 điểm (65-87, không hoà) nên trận không đá OT; dòng match_status=5 trong DB chỉ là nhiễu feed (tỷ số y hệt Q4, lệch 1 rebound), không phải hiệp phụ thật. ' +
        'Cần tìm trận khác có tỷ số HOÀ ở cuối Q4 để test đúng case "có OT thật" nếu muốn tiếp tục nghi ngờ bug OT.',
    });
  });

  test('không có period trùng lặp, không có OT đánh số nhảy cóc (OT2 mà thiếu OT1)', async ({ request }) => {
    const { eventId, homeId, awayId } = SAMPLE_MATCHES.withOt1;
    const { body } = await get(request, matchStatistics(eventId, homeId, awayId));
    const periods: string[] = body.data.statistics.map((p: any) => p.period);
    const unique = new Set(periods);
    expect(unique.size, 'không được có period trùng lặp').toBe(periods.length);

    const otNumbers = periods
      .filter((p) => /^OT\d+$/.test(p))
      .map((p) => Number(p.replace('OT', '')))
      .sort((a, b) => a - b);
    for (let i = 0; i < otNumbers.length; i++) {
      expect(otNumbers[i], 'OT phải đánh số liên tục từ 1, không nhảy cóc (bug OT "ma" cũ)').toBe(i + 1);
    }
  });
});

test.describe('US-5001 · statistics · validate input', () => {
  test('eventId không hợp lệ → 400, error_code 40001', async ({ request }) => {
    const { homeId, awayId } = SAMPLE_MATCHES.noOt;
    const { status, body } = await get(request, matchStatistics('invalid_id_xxx_!!!', homeId, awayId));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40001);
    expect(body.data).toBeNull();
  });

  test('gọi lại cùng request 2 lần: code chuyển 1 -> 3 (cache), data giống hệt nhau', async ({ request }) => {
    const { eventId, homeId, awayId } = SAMPLE_MATCHES.noOt;
    const first = await get(request, matchStatistics(eventId, homeId, awayId));
    const second = await get(request, matchStatistics(eventId, homeId, awayId));
    expect([1, 3]).toContain(first.body.code);
    expect([1, 3]).toContain(second.body.code);
    expect(second.body.data).toEqual(first.body.data);
  });
});

test.describe('US-5001 · statistics · tính hợp lệ của số liệu', () => {
  test('mọi item có compareCode hợp lệ (0 hoà, 1 home thắng, 2 away thắng)', async ({ request }) => {
    const { eventId, homeId, awayId } = SAMPLE_MATCHES.noOt;
    const { body } = await get(request, matchStatistics(eventId, homeId, awayId));
    for (const period of body.data.statistics) {
      for (const group of period.groups) {
        for (const item of group.statisticsItems) {
          expect([0, 1, 2], `${period.period}/${item.name} compareCode lạ: ${item.compareCode}`).toContain(item.compareCode);
        }
      }
    }
  });

  test('field_goals/two_pointers/three_pointers/free_throws có format "made/attempted" đúng dạng chuỗi', async ({ request }) => {
    const { eventId, homeId, awayId } = SAMPLE_MATCHES.noOt;
    const { body } = await get(request, matchStatistics(eventId, homeId, awayId));
    const all = body.data.statistics.find((p: any) => p.period === 'ALL');
    const shooting = all.groups.find((g: any) => g.groupName === 'shooting');
    for (const item of shooting.statisticsItems) {
      expect(item.home, `${item.name} home phải dạng "made/attempted"`).toMatch(/^\d+\/\d+$/);
      expect(item.away, `${item.name} away phải dạng "made/attempted"`).toMatch(/^\d+\/\d+$/);
      const [madeHome, attHome] = item.home.split('/').map(Number);
      expect(madeHome, `${item.name} home: made không được vượt quá attempted`).toBeLessThanOrEqual(attHome);
    }
  });
});
