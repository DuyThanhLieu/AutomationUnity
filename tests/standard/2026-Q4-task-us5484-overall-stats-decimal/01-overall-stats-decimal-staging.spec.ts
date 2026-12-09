import { test, expect } from '@playwright/test';

const BASE = 'https://opta-api.uniscore.vn/api/v2/basketball';

/** US-5484 comment (12/11/2026): "Thông số Overall Stats cần hiển thị 1 chữ số thập phân
 *  tương tự figma và app". Verify qua trận mẫu Raptors vs Knicks (7kbz87xg0p5wv9b, đã kết thúc
 *  sau OT, 2026-11-15) — xác nhận API hiện tại trả homeValue/awayValue là SỐ NGUYÊN đã làm tròn,
 *  không có phần thập phân, dù tỉ lệ chính xác có thập phân rõ ràng (vd free_throws home
 *  11/19 = 57.9%, API trả 58). Đây là bug ở tầng API/BE — web chỉ hiển thị đúng giá trị
 *  API trả, không có cách nào tự thêm thập phân nếu API không cung cấp. */
const MATCH = {
  eventId: '7kbz87xg0p5wv9b',
  homeTeamId: '2es0s31all3ntnv',
  awayTeamId: 'h5bhxp5a96rr35v',
};

test.describe('US-5484 · [BUG - BE, KHÔNG PHẢI FE/Web] Overall Stats field % thiếu 1 chữ số thập phân — BE trả số đã làm tròn nguyên, Web hiển thị đúng y nguyên giá trị BE trả', () => {
  test('DECIMAL-01: field_goals/two_pointers/three_pointers/free_throws đều trả homeValue/awayValue dạng số nguyên, mất phần thập phân', async ({ request }) => {
    const res = await request.get(
      `${BASE}/event/${MATCH.eventId}/home/${MATCH.homeTeamId}/away/${MATCH.awayTeamId}/statistics?language=en`,
    );
    expect(res.status()).toBe(200);
    const body = await res.json();
    const allPeriod = body.data.statistics.find((p: any) => p.period === 'ALL');
    const shooting = allPeriod.groups.find((g: any) => g.groupName === 'shooting');

    const violations: any[] = [];
    for (const item of shooting.statisticsItems) {
      const [homeMade, homeAtt] = item.home.split('/').map(Number);
      const [awayMade, awayAtt] = item.away.split('/').map(Number);
      const homeExact = Math.round((homeMade / homeAtt) * 1000) / 10; // 1 chữ số thập phân
      const awayExact = Math.round((awayMade / awayAtt) * 1000) / 10;

      // Ghi nhận: homeValue/awayValue hiện tại LUÔN là số nguyên (Number.isInteger === true).
      // Đây chính là bug — field này phải có 1 chữ số thập phân theo yêu cầu Jira.
      if (Number.isInteger(item.homeValue) && item.homeValue !== homeExact) {
        violations.push({ name: item.name, side: 'home', apiValue: item.homeValue, expected: homeExact });
      }
      if (Number.isInteger(item.awayValue) && item.awayValue !== awayExact) {
        violations.push({ name: item.name, side: 'away', apiValue: item.awayValue, expected: awayExact });
      }
    }

    console.log('DECIMAL-01 violations (field thiếu thập phân):', JSON.stringify(violations, null, 2));
    // Test này FAIL có chủ đích — phản ánh đúng bug đang tồn tại. Sẽ PASS khi BE trả đủ
    // 1 chữ số thập phân cho các field homeValue/awayValue nhóm shooting.
    expect(violations.length).toBe(0);
  });

  test('DECIMAL-02: [Bằng chứng cụ thể] free_throws home 11/19 phải là 57.9%, API hiện trả 58 (nguyên)', async ({ request }) => {
    const res = await request.get(
      `${BASE}/event/${MATCH.eventId}/home/${MATCH.homeTeamId}/away/${MATCH.awayTeamId}/statistics?language=en`,
    );
    const body = await res.json();
    const allPeriod = body.data.statistics.find((p: any) => p.period === 'ALL');
    const shooting = allPeriod.groups.find((g: any) => g.groupName === 'shooting');
    const freeThrows = shooting.statisticsItems.find((i: any) => i.name === 'free_throws');

    expect(freeThrows.home).toBe('11/19');
    console.log('free_throws homeValue hiện tại:', freeThrows.homeValue, '— kỳ vọng theo Jira: 57.9');
    expect(freeThrows.homeValue).toBe(57.9);
  });
});
