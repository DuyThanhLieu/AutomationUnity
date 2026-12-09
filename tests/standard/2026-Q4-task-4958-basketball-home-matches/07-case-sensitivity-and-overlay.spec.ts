/**
 * US-4958 — case-sensitivity của path param `type`/`locale`, giải quốc tế
 * (không có quốc gia), và đối chiếu overlay live giữa `scheduled` và `live-v2`.
 * Verify thật trên staging 21/10/2026.
 */
import { test, expect } from '@playwright/test';
import { get, scheduled, liveV2 } from './lib/homepage-client';

const SAMPLE_DATE = '2026-10-21';

test.describe('US-4958 · case-sensitivity của path param', () => {
  test('[GHI NHẬN] type="ALL" (viết hoa) KHÔNG được coi là "all" — xử lý như type lạ → giống "finish"', async ({ request }) => {
    // path param so khớp phân biệt hoa/thường. "ALL" != "all" nên rơi vào nhánh
    // "type khác" của TDD 4.2 (-> Status 10, giống finish). Verify: total và
    // status codes của type=ALL khớp 100% với type=finish, khác hẳn type=all.
    const [upper, finish, lower] = await Promise.all([
      get(request, scheduled(SAMPLE_DATE, 'VN', 'ALL')),
      get(request, scheduled(SAMPLE_DATE, 'VN', 'finish')),
      get(request, scheduled(SAMPLE_DATE, 'VN', 'all')),
    ]);
    expect(upper.body.data.pagination.total).toBe(finish.body.data.pagination.total);
    expect(upper.body.data.pagination.total).not.toBe(lower.body.data.pagination.total);

    const upperCodes = new Set(upper.body.data.events.map((e: any) => e.status.code));
    expect([...upperCodes]).toEqual([10]);
  });

  test('locale viết thường "vn" hoạt động như "VN" (không phân biệt hoa thường, hoặc không validate)', async ({ request }) => {
    const [lower, upper] = await Promise.all([
      get(request, scheduled(SAMPLE_DATE, 'vn', 'all')),
      get(request, scheduled(SAMPLE_DATE, 'VN', 'all')),
    ]);
    expect(lower.status).toBe(200);
    expect(lower.body.data.pagination.total).toBe(upper.body.data.pagination.total);
  });
});

test.describe('US-4958 · giải quốc tế (không có quốc gia)', () => {
  test('giải không có quốc gia (category = quốc gia rỗng) → category trùng section (châu lục)', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, 'VN', 'all'));
    const intlEvents = res.body.data.events.filter((e: any) => e.tournament.country.id === '');
    test.skip(intlEvents.length === 0, 'Không có giải quốc tế trong ngày mẫu');

    for (const e of intlEvents) {
      expect(e.tournament.category.id).toBe(e.tournament.section.id);
      expect(e.tournament.country.name).toBe('');
    }
  });
});

test.describe('US-4958 · đối chiếu overlay live giữa scheduled và live-v2', () => {
  test('trận đang live: status/điểm số trong scheduled khớp chính xác với live-v2 (overlay Redis)', async ({ request }) => {
    // Trận live có thể thuộc giải NGOÀI hot league của locale (ví dụ Philippines
    // UAAP Women's đã gặp ở file 07 test #2 dưới đây) nên không nằm sẵn trong
    // `events` mặc định — phải mở rộng qua competitionIds giống cách FE thật
    // sự làm khi muốn xem trận của giải đó, thay vì giả định mọi trận live đều
    // ở events mặc định.
    const liveRes = await get(request, liveV2('VN'));
    test.skip(liveRes.body.data.events.length === 0, 'Không có trận live lúc chạy test');

    const liveEvent = liveRes.body.data.events[0];
    // Dùng đúng ngày của trận live (theo startTimestamp, giờ VN) thay vì ngày
    // cố định — trận live luôn thuộc "hôm nay" tại thời điểm chạy, không phải
    // SAMPLE_DATE hardcode (vốn chỉ dùng cho các test đối chiếu số liệu tĩnh).
    const liveDate = new Date(liveEvent.startTimestamp * 1000 + 7 * 3600 * 1000).toISOString().slice(0, 10);
    const baseRes = await get(request, scheduled(liveDate, 'VN', 'all'));
    let matched = baseRes.body.data.events.find((e: any) => e.id === liveEvent.id);
    if (!matched) {
      const expandRes = await get(
        request,
        scheduled(liveDate, 'VN', 'all') + `?competitionIds=${liveEvent.tournament.id}`,
      );
      matched = expandRes.body.data.events.find((e: any) => e.id === liveEvent.id);
    }
    expect(matched).toBeTruthy();
    expect(matched.status.code).toBe(liveEvent.status.code);
    expect(matched.homeScore.current).toBe(liveEvent.homeScore.current);
    expect(matched.awayScore.current).toBe(liveEvent.awayScore.current);
  });

  test('trận đang live được index trong ngày: nằm ở events (giải hot league) HOẶC được đếm trong otherCompetitions (giải khác)', async ({ request }) => {
    // Quan sát thật 21/10/2026: 1 trận NBA (hot league VN) -> nằm trong `events`.
    // 1 trận Philippines UAAP Women's (NGOÀI hot league VN) -> không có trong
    // `events`, chỉ được đếm ở otherCompetitions (group "Philippines",
    // match_live_count: 1). Đây là đúng thiết kế TDD 4.2 (otherCompetitions chỉ
    // đếm, không chứa trận), không phải bug.
    const liveRes = await get(request, liveV2('VN'));
    test.skip(liveRes.body.data.events.length === 0, 'Không có trận live lúc chạy test');

    // Mỗi trận live có thể thuộc ngày khác nhau theo giờ VN (ví dụ trận bắt đầu
    // gần nửa đêm) — tra đúng ngày của TỪNG trận thay vì gộp chung 1 ngày cố định.
    for (const liveEvent of liveRes.body.data.events) {
      const liveDate = new Date(liveEvent.startTimestamp * 1000 + 7 * 3600 * 1000).toISOString().slice(0, 10);
      const [baseRes, expandRes] = await Promise.all([
        get(request, scheduled(liveDate, 'VN', 'all')),
        get(request, scheduled(liveDate, 'VN', 'all') + `?competitionIds=${liveEvent.tournament.id}`),
      ]);
      const inHotLeague = baseRes.body.data.events.some((e: any) => e.id === liveEvent.id);
      const inExpanded = expandRes.body.data.events.some((e: any) => e.id === liveEvent.id);
      // Trận live phải truy xuất được bằng MỘT trong hai cách: đã ở events mặc
      // định (hot league), hoặc lấy được qua competitionIds (giải khác).
      expect(inHotLeague || inExpanded, `event ${liveEvent.id} (${liveEvent.tournament.name}) phải nằm trong index ngày ${liveDate}`).toBe(true);
    }
  });
});
