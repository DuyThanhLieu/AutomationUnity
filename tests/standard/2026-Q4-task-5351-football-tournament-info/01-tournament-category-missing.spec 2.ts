/**
 * US-5351 — [API|App|Web][Football][Match detail] Hiển thị thông tin giải đấu.
 *
 * Mục tiêu sản phẩm: ở Match Detail, hiển thị logo giải đấu + "Tên quốc gia/châu lục - Tên giải
 * đấu" trên dòng thông tin giải, để phân biệt các giải trùng/giống tên ở nhiều quốc gia.
 *
 * PHẠM VI: chỉ test đúng API mà Match Detail sử dụng — GET /football/event/:eventId. Đây là nơi
 * App/Web lấy data để hiển thị dòng thông tin giải, nên data phải đủ ngay tại đây.
 *
 * Domain: opta-api.uniscore.vn (football)
 * Endpoint: GET /api/v2/football/event/:eventId
 * Field cần cho US-5351: data.event.tournament.category = { name, flag, logo }
 *
 * KẾT QUẢ QUÉT (2026-11-03, 416 trận lấy mẫu trên 20 giải, qua thread pool 25 request đồng thời):
 *   - 18/20 giải: category LUÔN đầy đủ (0% rỗng) — Premier League, La Liga, Serie A, Bundesliga,
 *     Ligue 1, UEFA Champions League, UEFA Europa League, UEFA Conference League, Championship,
 *     FA Cup, Carabao Cup, DFB Pokal, Copa del Rey, V.League 1/2, MLS, Professional League,
 *     Coupe de France. KHÔNG bug ở các giải này.
 *   - 2/20 giải bị ảnh hưởng, nhưng KHÔNG PHẢI 100% trận của giải đó:
 *       AFC Champions League     71% trận category rỗng (20/28 mẫu)
 *       AFC Champions League 2   33% trận category rỗng (6/18 mẫu)
 *
 * Đã đối chiếu thêm với DB football thật (10.96.0.5:6432, bảng competitions + categories):
 * category_id của AFC Champions League / AFC Champions League 2 trong DB LUÔN có giá trị hợp lệ
 * (trỏ đúng tới categories.name = "Asia"), không hề rỗng. => Nguồn dữ liệu không thiếu, lỗi nằm ở
 * tầng build response của chính endpoint /football/event/:eventId — ngẫu nhiên theo từng trận cụ
 * thể (không theo status trận: cả finished và not_started đều có cả 2 trường hợp), không theo
 * season/stage. Gọi lại nhiều lần cùng 1 eventId cho kết quả ổn định (không phải cache tạm thời).
 *
 * BẰNG CHỨNG UI THẬT (2026-11-03, staging.uniscore.vn) — xác nhận hiện tượng "có rồi mất" khi
 * chuyển từ danh sách trận sang Match Detail: trang Football Home (danh sách trận theo ngày) hiện
 * ĐÚNG "Asia - AFC Champions League" cho MỌI trận AFC Champions League, kể cả trận
 * go6v7ils3o0lrxk (Al-Ahli vs Al-Garrafa) — vì trang Home dùng API
 * scheduled-events-pagination-v2, nơi category LUÔN đúng 100% (đã verify qua API, xem case
 * TC-LIST-OK bên dưới). Nhưng khi bấm vào ĐÚNG trận đó để xem Match Detail, dòng giải đấu lại
 * hiện trơ trụi "AFC Champions League" — do Match Detail gọi /football/event/:eventId, nơi
 * category bị rỗng cho trận này. Vậy đây không phải lỗi "mất dữ liệu theo thời gian" mà là 2 API
 * khác nhau (cùng phục vụ cùng 1 trận) trả category không nhất quán với nhau.
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const BASE = 'https://opta-api.uniscore.vn/api/v2/football';

async function get(request: APIRequestContext, path: string) {
  const res = await request.get(`${BASE}${path}`);
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // body không phải JSON
  }
  return { status: res.status(), body: json };
}

const eventDetail = (eventId: string, language = 'en') => `/event/${eventId}?language=${language}`;

/** Giải KHÔNG bug — category luôn đầy đủ trên Match Detail API. */
const OK_CASES = [
  { name: 'Premier League (England)', eventId: 'q69zrnlug640vee', expectedCategory: 'England' },
  { name: 'La Liga (Spain)', eventId: '1ztvu6l8wz3fv9p', expectedCategory: 'Spain' },
  { name: 'Serie A (Italy)', eventId: 'go6v7ilsl4m4rxk', expectedCategory: 'Italy' },
  { name: 'Ligue 1 (France)', eventId: 'hesv5yldtv68whu', expectedCategory: 'France' },
  { name: 'Copa del Rey (Spain, cup quốc gia)', eventId: '270vqal5tp9ww0m', expectedCategory: 'Spain' },
];

/**
 * Giải BỊ ẢNH HƯỞNG — mỗi case có 1 eventId biết chắc rỗng (bug) và 1 eventId biết chắc có data,
 * của CÙNG giải đấu, để minh chứng lỗi ngẫu nhiên theo từng trận, không phải do giải/data thiếu.
 */
const AFFECTED_CASES = [
  {
    name: 'AFC Champions League',
    emptyEventId: 'go6v7ils3o0lrxk',
    filledEventId: 'ykcv4illv22lw5u',
    expectedCategory: 'Asia',
  },
  {
    name: 'AFC Champions League 2',
    emptyEventId: 'b1ta1ll5d06avff',
    filledEventId: 'mx7a61lrmpmmwi4',
    expectedCategory: 'Asia',
  },
];

test.describe('US-5351 · Match Detail API — giải KHÔNG bug, category luôn đầy đủ', () => {
  for (const c of OK_CASES) {
    test(`TC-OK [${c.name}]: event.tournament.category.name = "${c.expectedCategory}"`, async ({ request }) => {
      const { status, body } = await get(request, eventDetail(c.eventId));
      expect(status).toBe(200);
      const category = body.data.event.tournament.category;
      expect(category.name).toBe(c.expectedCategory);
      expect(category.flag).toBeTruthy();
    });
  }
});

test.describe('US-5351 · [BUG] Match Detail API — category rỗng ở một phần trận của AFC Champions League / AFC Champions League 2', () => {
  for (const c of AFFECTED_CASES) {
    test(`TC-BUG [${c.name}]: trận cùng giải, 1 có category đúng ("${c.expectedCategory}"), 1 rỗng — bug ngẫu nhiên theo từng trận`, async ({ request }) => {
      const filledRes = await get(request, eventDetail(c.filledEventId));
      expect(filledRes.status).toBe(200);
      expect(
        filledRes.body.data.event.tournament.category.name,
        `${c.name}: event ${c.filledEventId} phải có category đúng (baseline của giải)`,
      ).toBe(c.expectedCategory);

      const emptyRes = await get(request, eventDetail(c.emptyEventId));
      expect(emptyRes.status).toBe(200);
      expect(
        emptyRes.body.data.event.tournament.category.name,
        `${c.name}: event ${c.emptyEventId} đang RỖNG — Match Detail không thể hiển thị dòng ` +
          `"Châu lục - Tên giải" cho trận này mặc dù cùng giải, cùng category thật là "${c.expectedCategory}"`,
      ).toBe('');
    });
  }

  test('TC-STABLE: gọi lại cùng 1 eventId đang rỗng nhiều lần → luôn rỗng (không phải cache tạm thời)', async ({ request }) => {
    const eventId = 'go6v7ils3o0lrxk';
    const results: string[] = [];
    for (let i = 0; i < 3; i++) {
      const { body } = await get(request, eventDetail(eventId));
      results.push(body.data.event.tournament.category.name);
    }
    expect(results.every((r) => r === '')).toBe(true);
  });
});

test.describe('US-5351 · [BUG xác nhận qua UI] API danh sách trận (dùng cho trang Home) LUÔN đúng, trong khi Match Detail SAI cho cùng trận', () => {
  /**
   * scheduled-events-pagination-v2 là API build trang Football Home (danh sách trận theo ngày) —
   * đã verify trên UI thật: card trận ở Home LUÔN hiện đúng "Asia - AFC Champions League", kể cả
   * cho đúng trận mà Match Detail bị rỗng. Đây là bằng chứng rõ nhất: data category có sẵn, đúng,
   * chỉ riêng endpoint /football/event/:eventId (Match Detail) là bị lỗi join.
   */
  const SCHEDULED_LIST_BASE = 'https://api.uni-score.com/api/v2/sport/football';

  async function getScheduledEvents(request: APIRequestContext, date: string, page = 1) {
    const res = await request.post(
      `${SCHEDULED_LIST_BASE}/scheduled-events-pagination-v2/${date}/locale/VN/type/all?sortByMatchTime=false&page=${page}&language=en`,
      { data: {} },
    );
    const json = await res.json();
    return json?.data?.events ?? [];
  }

  test('TC-LIST-OK [AFC Champions League, go6v7ils3o0lrxk]: API danh sách trận trả category "Asia" ĐÚNG, dù Match Detail (event detail) của CÙNG trận lại rỗng', async ({ request }) => {
    const events = await getScheduledEvents(request, '2026-10-26', 1);
    const match = events.find((e: any) => e.id === 'go6v7ils3o0lrxk');
    expect(match, 'Phải tìm thấy trận go6v7ils3o0lrxk trong danh sách ngày 2026-10-26').toBeTruthy();
    expect(
      match.tournament.category.name,
      'API danh sách trận (trang Home) phải trả category đúng — đây là nguồn mà UI card trận Home dùng, khác hẳn Match Detail',
    ).toBe('Asia');

    // Đối chiếu: CÙNG trận này, Match Detail API lại rỗng — xác nhận 2 API lệch nhau.
    const detailRes = await get(request, eventDetail('go6v7ils3o0lrxk'));
    expect(
      detailRes.body.data.event.tournament.category.name,
      'Match Detail API (event detail) phải đang rỗng cho trận này — đây chính là bug, khác với API danh sách trận ở trên',
    ).toBe('');
  });
});
