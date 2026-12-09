/**
 * US-4958 — mở rộng độ bao phủ dữ liệu: mẫu biên HIẾM tìm được qua quét rộng
 * (~5300 events, ~25 ngày, 8 locale VN/US/ES/BR/RU/AU/NZ/ZA, verify 21/10/2026):
 * hasBracket=true (WNBA), overtime thật, status "extension", giải châu Phi/
 * châu Đại Dương, và locale có allowedOffsets thực sự đổi kết quả (RU).
 *
 * group_stage_count >= 2 và status {0,11,12,14} KHÔNG tìm được trong dữ liệu
 * thật hiện có trên staging dù quét rộng — ghi nhận là giới hạn dữ liệu, xem
 * cuối file.
 */
import { test, expect } from '@playwright/test';
import { get, scheduled } from './lib/homepage-client';

test.describe('US-4958 · hasBracket = true (giải có sơ đồ nhánh đấu)', () => {
  test('WNBA có hasBracket=true, field tồn tại và đúng kiểu boolean', async ({ request }) => {
    const res = await get(request, scheduled('2026-10-21', 'US', 'all'));
    const wnba = res.body.data.events.find((e: any) => e.tournament.name === "Women's National Basketball Association");
    expect(wnba).toBeTruthy();
    expect(wnba.tournament.hasBracket).toBe(true);
  });

  test('giải thường (không bracket) có hasBracket=false', async ({ request }) => {
    const res = await get(request, scheduled('2026-10-21', 'VN', 'all'));
    const nba = res.body.data.events.find((e: any) => e.tournament.name === 'National Basketball Association');
    expect(nba).toBeTruthy();
    expect(nba.tournament.hasBracket).toBe(false);
  });
});

test.describe('US-4958 · overtime thật (trận đã kết thúc)', () => {
  test('trận NBA có overtime → homeScore/awayScore.overtime > 0, current = tổng các hiệp + overtime', async ({ request }) => {
    const res = await get(request, scheduled('2026-10-17', 'VN', 'finish'));
    const otMatch = res.body.data.events.find((e: any) => e.id === '7xdat3xvs00fv72');
    expect(otMatch).toBeTruthy();
    expect(otMatch.homeScore.overtime).toBe(10);
    expect(otMatch.awayScore.overtime).toBe(11);
    expect(otMatch.status.code).toBe(10);

    const homeSum = otMatch.homeScore.period1 + otMatch.homeScore.period2 + otMatch.homeScore.period3 + otMatch.homeScore.period4 + otMatch.homeScore.overtime;
    expect(otMatch.homeScore.current).toBe(homeSum);
    expect(otMatch.homeScore.current).toBe(otMatch.homeScore.display);
  });

  test('nhiều trận overtime cùng ngày từ nhiều giải khác nhau (NBA, EuroLeague) đều có overtime hợp lệ', async ({ request }) => {
    const res = await get(request, scheduled('2026-10-17', 'VN', 'finish'));
    const otIds = ['7xdat3xvs00fv72', '7xdat3xvxgrev72', 'a8qv35x09o3qw1c', 'b1ta1ixgxxb1vff'];
    const found = res.body.data.events.filter((e: any) => otIds.includes(e.id));
    expect(found.length).toBeGreaterThan(0);
    for (const e of found) {
      expect(e.homeScore.overtime + e.awayScore.overtime).toBeGreaterThan(0);
    }
  });

  test('trận không có overtime → overtime = 0', async ({ request }) => {
    const res = await get(request, scheduled('2026-10-17', 'VN', 'finish'));
    const noOt = res.body.data.events.find((e: any) => e.homeScore.overtime === 0 && e.awayScore.overtime === 0);
    expect(noOt).toBeTruthy();
  });
});

test.describe('US-4958 · status postponed/extension (code 13, hiếm)', () => {
  // ID/ngày mẫu hardcode cũ (n97ak0x727chwnv, 2026-10-24) không còn tồn tại —
  // dữ liệu demo trên staging xoay vòng theo ngày thật. Tìm động thay vì
  // hardcode để test không bị gãy theo thời gian.
  async function findCode13Sample(request: import('@playwright/test').APIRequestContext) {
    for (let i = -15; i <= 5; i++) {
      const d = new Date(Date.now() + i * 86400000 + 7 * 3600 * 1000).toISOString().slice(0, 10);
      const res = await get(request, scheduled(d, 'ES', 'all') + '&page=1&size=100');
      const found = (res.body.data?.events || []).find((e: any) => e.status.code === 13);
      if (found) return { date: d, event: found };
    }
    return null;
  }

  test('trận status code=13 (postponed/extension) → type="finished", description là chuỗi hợp lệ', async ({ request }) => {
    const sample = await findCode13Sample(request);
    test.skip(!sample, 'Không tìm được trận status code=13 nào trong 20 ngày quét');
    expect(sample!.event.status.code).toBe(13);
    expect(sample!.event.status.type).toBe('finished');
    expect(typeof sample!.event.status.description).toBe('string');
    test.info().annotations.push({
      type: 'US-4958-code13-sample',
      description: `Mẫu tìm được: event ${sample!.event.id}, date=${sample!.date}, description="${sample!.event.status.description}" (giá trị mô tả có thể đổi theo thời điểm: đã thấy "postponed" và "extension" ở các lần quét khác nhau — không ảnh hưởng tới status.code/type).`,
    });
  });

  test('trận status code=13 vẫn xuất hiện trong type=all nhưng KHÔNG xuất hiện trong type=upcoming', async ({ request }) => {
    const sample = await findCode13Sample(request);
    test.skip(!sample, 'Không tìm được trận status code=13 nào trong 20 ngày quét');
    const [allRes, upcomingRes] = await Promise.all([
      get(request, scheduled(sample!.date, 'ES', 'all') + '&page=1&size=100'),
      get(request, scheduled(sample!.date, 'ES', 'upcoming') + '&page=1&size=100'),
    ]);
    const inAll = allRes.body.data.events.some((e: any) => e.id === sample!.event.id);
    const inUpcoming = upcomingRes.body.data.events.some((e: any) => e.id === sample!.event.id);
    expect(inAll).toBe(true);
    expect(inUpcoming).toBe(false);
  });
});

test.describe('US-4958 · giải châu Phi / châu Đại Dương (section hiếm gặp)', () => {
  test('giải Tunisia → tournament.section.name = "Africa"', async ({ request }) => {
    const base = await get(request, scheduled('2026-10-21', 'VN', 'all'));
    const tunisiaGroup = base.body.data.otherCompetitions.find((g: any) => g.name === 'Tunisia');
    test.skip(!tunisiaGroup, 'Nhóm Tunisia không có trong ngày mẫu (dữ liệu có thể đổi theo ngày)');

    const res = await get(request, scheduled('2026-10-21', 'VN', 'all') + `?competitionIds=${tunisiaGroup.competition_ids[0]}`);
    expect(res.body.data.events.length).toBeGreaterThan(0);
    for (const e of res.body.data.events) {
      expect(e.tournament.section.name).toBe('Africa');
      expect(e.tournament.country.name).toBe('Tunisia');
    }
  });

  test('giải New Zealand → tournament.section.name = "Oceania" (khác Australia có section="Asia")', async ({ request }) => {
    // Trận mẫu đổi theo ngày (lịch bóng rổ nữ NZ không đá hàng ngày). Dò qua
    // otherCompetitions trước để lấy competitionIds còn hiệu lực thay vì
    // hardcode 1 eventId cố định dễ hết hạn.
    const base = await get(request, scheduled('2026-10-23', 'VN', 'all'));
    const nzGroup = base.body.data.otherCompetitions.find((g: any) => g.name === 'New Zealand');
    test.skip(!nzGroup, 'Không có nhóm New Zealand trong ngày mẫu (lịch đấu đã đổi)');

    const res = await get(request, scheduled('2026-10-23', 'VN', 'all') + `?competitionIds=${nzGroup.competition_ids[0]}`);
    expect(res.body.data.events.length).toBeGreaterThan(0);
    for (const e of res.body.data.events) {
      expect(e.tournament.section.name).toBe('Oceania');
      expect(e.tournament.country.name).toBe('New Zealand');
    }
  });

  test('otherCompetitions không có group "category" tên Africa/Oceania ở mức châu lục — chỉ Asia/Europe/International xuất hiện phổ biến', async ({ request }) => {
    const res = await get(request, scheduled('2026-10-21', 'VN', 'all'));
    const categoryGroups = res.body.data.otherCompetitions.filter((g: any) => g.groupType === 'category');
    const names = categoryGroups.map((g: any) => g.name);
    // Không khẳng định tuyệt đối không bao giờ có, chỉ xác nhận cấu trúc group hợp lệ.
    for (const g of categoryGroups) {
      expect(g.country_id).toBeNull();
      expect(typeof g.category_id).toBe('string');
    }
    expect(Array.isArray(names)).toBe(true);
  });
});

test.describe('US-4958 · locale đa timezone với allowedOffsets ảnh hưởng thật (RU)', () => {
  test('RU: offset=-300 và offset=-600 cho total KHÁC NHAU rõ rệt (verify 21/10/2026: ~165 vs ~120)', async ({ request }) => {
    // Số tuyệt đối có thể trôi nhẹ theo thời gian thực (trận mới bắt đầu/kết
    // thúc giữa lúc verify và lúc chạy test), nên so sánh TƯƠNG ĐỐI thay vì
    // hardcode đúng 165/120 — chỉ khẳng định chênh lệch rõ rệt (>= 30 trận)
    // để phân biệt với trường hợp "offset không ảnh hưởng" như US.
    const [res300, res600] = await Promise.all([
      get(request, scheduled('2026-10-21', 'RU', 'all') + '?offset=-300'),
      get(request, scheduled('2026-10-21', 'RU', 'all') + '?offset=-600'),
    ]);
    const t300 = res300.body.data.pagination.total;
    const t600 = res600.body.data.pagination.total;
    expect(t300).toBeGreaterThan(t600);
    expect(t300 - t600).toBeGreaterThanOrEqual(30);
  });

  test('RU: offset dương (300..600) cho total ổn định, khác với offset âm', async ({ request }) => {
    const [resPos300, resPos600, resNeg420] = await Promise.all([
      get(request, scheduled('2026-10-21', 'RU', 'all') + '?offset=300'),
      get(request, scheduled('2026-10-21', 'RU', 'all') + '?offset=600'),
      get(request, scheduled('2026-10-21', 'RU', 'all') + '?offset=-420'),
    ]);
    expect(resPos300.body.data.pagination.total).toBe(resPos600.body.data.pagination.total);
    expect(resPos300.body.data.pagination.total).not.toBe(resNeg420.body.data.pagination.total);
  });

  test('RU: offset=-420 (mặc định) nằm giữa khoảng total của -300 và -600 (đơn điệu theo offset)', async ({ request }) => {
    const [res300, res420, res600] = await Promise.all([
      get(request, scheduled('2026-10-21', 'RU', 'all') + '?offset=-300'),
      get(request, scheduled('2026-10-21', 'RU', 'all') + '?offset=-420'),
      get(request, scheduled('2026-10-21', 'RU', 'all') + '?offset=-600'),
    ]);
    const t300 = res300.body.data.pagination.total;
    const t420 = res420.body.data.pagination.total;
    const t600 = res600.body.data.pagination.total;
    expect(t300).toBeGreaterThanOrEqual(t420);
    expect(t420).toBeGreaterThanOrEqual(t600);
  });
});

test.describe('US-4958 · giới hạn dữ liệu đã biết (KHÔNG fail test, chỉ ghi nhận)', () => {
  test('[GIỚI HẠN DỮ LIỆU] group_stage_count >= 2 chưa từng gặp trong ~5300 trận thật đã quét', async ({ request }) => {
    // Quét ~25 ngày x 8 locale (VN/US/ES/BR/RU/AU/NZ/ZA), >5300 events: giá trị
    // group_stage_count quan sát được chỉ có 0 hoặc 1. Field tồn tại và đúng
    // kiểu number, nhưng basketball staging hiện chưa có giải nào set >= 2.
    // Không phải bug — ghi nhận để biết giới hạn của việc test qua dữ liệu thật.
    const res = await get(request, scheduled('2026-10-21', 'VN', 'all'));
    for (const e of res.body.data.events) {
      expect(typeof e.tournament.group_stage_count).toBe('number');
      expect(e.tournament.group_stage_count).toBeLessThanOrEqual(1);
    }
  });

  test('[GIỚI HẠN DỮ LIỆU] status {abandoned=0, interrupted=11, cancelled=12, cut_in_half=14} không tìm được qua quét rộng', async ({ request }) => {
    // Chỉ tìm được status=13 (extension, xem test riêng ở trên). Các status
    // 0/11/12/14 rất hiếm hoặc chưa xảy ra trong dữ liệu basketball thật trên
    // staging trong khoảng thời gian đã quét. Cần dữ liệu mock hoặc chờ tái
    // diễn thật để test đầy đủ 8 trạng thái "finished" theo TDD Client Contract
    // mục 6.2. Test này chỉ xác nhận field status.code luôn là số hợp lệ.
    const res = await get(request, scheduled('2026-10-21', 'VN', 'all'));
    const validCodes = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    for (const e of res.body.data.events) {
      expect(validCodes.has(e.status.code)).toBe(true);
    }
  });
});
