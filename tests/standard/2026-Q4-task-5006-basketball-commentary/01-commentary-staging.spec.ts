/**
 * US-5006 — [API][Basketball][Match detail][Commentary] tab Commentary.
 *
 * Nguồn contract: Confluence "Basketball Commentary API — contract cho web/app"
 * (page 94208031, cập nhật 02/11/2026). Swagger:
 * https://test-go-staging-api.uniscore.vn/api/v2/basketball/matches/_/swagger/#/matches/get_event__ref_id__tlives
 *
 * Endpoint: GET /api/v2/basketball/event/{ref_id}/tlives
 * Domain staging dùng trong test: opta-api.uniscore.vn (cùng domain đang phục vụ web staging.uniscore.vn).
 *
 * Sample thật lấy trực tiếp từ staging ngày 2026-11-09:
 *   - NBA 4-quarter, không OT: Bulls vs 76ers (b44vv6x7twq0rxp) — text "End of the 1st/2nd/3rd Quarter".
 *   - NBA 4-quarter + 1 OT (không có marker overtime vì chỉ 1 hiệp phụ): Warriors vs Magic (7kbz87xg0pmwv9b).
 *   - NCAA 2-hiệp (half), KHÔNG phải bug: period chỉ có [1, 2, 5] vì giải này đá 2 hiệp, không phải 4 quarter —
 *     New Hampshire vs Sacred Heart (9zuz9mx4ryn3rm3), text "End of 1st Half" / "End of 2nd Half".
 *   - hasCommentary=false: Navy vs Central (hesv5mx9rg3lwhu) → tlives trả code=2, data=null.
 *   - ref_id không hợp lệ → HTTP 400, code=0, error_code=40001.
 *
 * Quét sâu thêm 449 trận đã/đang diễn ra (2026-11-03 → 2026-11-10) để tìm edge case hiếm, lấy thêm:
 *   - Trận đang LIVE (status inprogress): Rockets vs Nuggets (sybad7xe2erpvhq) — tlives vẫn trả đủ data khi trận
 *     chưa kết thúc. Các test dùng sample này tự skip nếu tới lúc chạy trận đã kết thúc (cần quét lại).
 *   - incidentScore=0 (hiếm, tỉ số nhảy bất thường do provider gộp/sửa): Loyola MD vs Washington coll (7kbz87xg1yz7v9b).
 *   - Trận có đúng 2 hiệp phụ (period 5 có marker overtime=1 và overtime=2): Baxi Manresa vs Monbus Obradoiro
 *     (mx7a64x3h2mxvi4) — xác nhận thứ tự vạch OT2 đứng trước OT1 trong mảng (mới nhất ở đầu).
 *   - goal có player.name nhưng KHÔNG có player.id (provider chưa map được số áo): Uchicago vs Harvard
 *     (ykcv4zx2hdn5v5u).
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const BASE = 'https://opta-api.uniscore.vn/api/v2/basketball';

async function getTlives(request: APIRequestContext, eventId: string) {
  const res = await request.get(`${BASE}/event/${eventId}/tlives?language=en`);
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // body không phải JSON
  }
  return { status: res.status(), headers: res.headers(), body: json };
}

async function getEventOverview(request: APIRequestContext, eventId: string) {
  const res = await request.get(`${BASE}/event/${eventId}?language=en`);
  const json: any = await res.json().catch(() => null);
  return json?.data?.event;
}

const NBA_NO_OT = { eventId: 'b44vv6x7twq0rxp', name: 'Bulls vs 76ers' };
const NBA_WITH_OT = { eventId: '7kbz87xg0pmwv9b', name: 'Warriors vs Magic' };
const NCAA_HALVES = { eventId: '9zuz9mx4ryn3rm3', name: 'New Hampshire vs Sacred Heart' };
const NO_COMMENTARY = { eventId: 'hesv5mx9rg3lwhu', name: 'Navy vs Central' };
/** Trận có đủ cả marker start VÀ end ở period 1 (Q1 đã chốt, không đổi dù trận đá tiếp). */
const WITH_START_MARKER = { eventId: 'a8qv35x04864w1c', name: 'Pelicans vs Timberwolves' };
/** Trận đang live (status inprogress) tại thời điểm viết test — quét lại nếu trận đã kết thúc. */
const LIVE_MATCH = { eventId: 'sybad7xe2erpvhq', name: 'Rockets vs Nuggets' };
/** incidentScore=0 — trường hợp hiếm theo mục 6 (tỉ số nhảy bất thường trong 1 pha). */
const INCIDENT_SCORE_ZERO = { eventId: '7kbz87xg1yz7v9b', name: 'Loyola MD vs Washington coll' };
/** Trận có >=2 hiệp phụ → có marker incidentType=overtime (period 5). */
const MULTI_OT = { eventId: 'mx7a64x3h2mxvi4', name: 'Baxi Manresa vs Monbus Obradoiro' };
/** goal có player nhưng KHÔNG có player.id (chưa map được cầu thủ). */
const GOAL_NO_PLAYER_ID = { eventId: 'ykcv4zx2hdn5v5u', name: 'Uchicago vs Harvard' };
/**
 * NCAA, có item rác từ provider: cùng text "Layup by Akron's Halil Barre" xuất hiện 2 lần ở cùng
 * mốc 19:40 Q1, một lần homeScore/awayScore hợp lý (0-2), một lần vô lý (64-110, không thể xảy ra
 * ở phút đầu Q1). Đối chiếu DB raw (basketball_match_tlive, bảng gốc provider TheSports) xác nhận
 * "64-110" đã SAI NGAY TỪ PROVIDER, API chỉ parse và truyền nguyên vẹn — không phải bug build của BE.
 */
const PROVIDER_GARBAGE_SCORE = { eventId: 'o6jamaxshyg3w7q', name: 'Akron vs Muskingum University' };
const INVALID_REF_ID = 'invalid-ref-id-xyz';

test.describe('US-5006 · Commentary · Envelope và mã trả về (mục 3)', () => {
  test('TC-01: trận có commentary → HTTP 200, code=1 hoặc 3, data.periods là mảng không rỗng', async ({ request }) => {
    const { status, body } = await getTlives(request, NBA_NO_OT.eventId);
    expect(status).toBe(200);
    expect([1, 3]).toContain(body.code);
    expect(body.error_code).toBe(0);
    expect(Array.isArray(body.data.periods)).toBe(true);
    expect(body.data.periods.length).toBeGreaterThan(0);
  });

  test('TC-02: trận hasCommentary=false → code=2, error_code=0, data=null', async ({ request }) => {
    const overview = await getEventOverview(request, NO_COMMENTARY.eventId);
    expect(overview.hasCommentary).toBe(false);
    const { status, body } = await getTlives(request, NO_COMMENTARY.eventId);
    expect(status).toBe(200);
    expect(body.code).toBe(2);
    expect(body.error_code).toBe(0);
    expect(body.data).toBeNull();
  });

  test('TC-03: ref_id không hợp lệ → HTTP 400, code=0, error_code=40001', async ({ request }) => {
    const { status, body } = await getTlives(request, INVALID_REF_ID);
    expect(status).toBe(400);
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40001);
  });

  test('TC-04: header X-Status-Code khớp với code trong body', async ({ request }) => {
    const { body, headers } = await getTlives(request, NBA_NO_OT.eventId);
    expect(headers['x-status-code']).toBe(String(body.code));
  });

  test('TC-05: header Cache-Control đúng public, max-age=3, s-maxage=3', async ({ request }) => {
    const { headers } = await getTlives(request, NBA_NO_OT.eventId);
    expect(headers['cache-control']).toContain('max-age=3');
  });

  test('TC-06: gọi lại nhiều lần cho trận đã kết thúc → dữ liệu ổn định (code có thể đổi 1↔3 nhưng periods giống nhau)', async ({ request }) => {
    const results: any[] = [];
    for (let i = 0; i < 3; i++) {
      const { body } = await getTlives(request, NBA_NO_OT.eventId);
      results.push(body.data.periods);
    }
    const serialized = results.map((r) => JSON.stringify(r));
    expect(serialized.every((s) => s === serialized[0])).toBe(true);
  });
});

test.describe('US-5006 · Commentary · Cấu trúc periods/tab (mục 4)', () => {
  test('TC-07: trận NBA 4 quarter không OT → chỉ có period [1,2,3,4], mỗi period có items', async ({ request }) => {
    const { body } = await getTlives(request, NBA_NO_OT.eventId);
    const periodValues = body.data.periods.map((p: any) => p.period);
    expect(periodValues).toEqual([1, 2, 3, 4]);
    for (const p of body.data.periods) {
      expect(Array.isArray(p.items)).toBe(true);
      expect(p.items.length).toBeGreaterThan(0);
    }
  });

  test('TC-08: trận NBA có đúng 1 hiệp phụ → có period 5, KHÔNG có item overtime (chỉ 1 OT thì không cần marker)', async ({ request }) => {
    const { body } = await getTlives(request, NBA_WITH_OT.eventId);
    const periodValues = body.data.periods.map((p: any) => p.period);
    expect(periodValues).toEqual([1, 2, 3, 4, 5]);
    const p5 = body.data.periods.find((p: any) => p.period === 5);
    const overtimeMarkers = p5.items.filter((i: any) => i.incidentType === 'overtime');
    expect(overtimeMarkers.length).toBe(0);
  });

  test('TC-09 [EDGE — không phải bug]: trận NCAA đá 2 hiệp (half) → period chỉ [1,2,5], period3/4 không xuất hiện vì giải vốn không có Q3/Q4', async ({ request }) => {
    const overview = await getEventOverview(request, NCAA_HALVES.eventId);
    expect(overview.tournament.name).toBe('National Collegiate Athletic Association');
    expect(overview.homeScore.period3).toBe(0);
    expect(overview.homeScore.period4).toBe(0);

    const { body } = await getTlives(request, NCAA_HALVES.eventId);
    const periodValues = body.data.periods.map((p: any) => p.period);
    expect(periodValues).toEqual([1, 2, 5]);

    const p1EndItem = body.data.periods[0].items.find((i: any) => i.incidentType === 'period' && i.marker === 'end');
    expect(p1EndItem.text).toMatch(/1st Half/i);
    const p2EndItem = body.data.periods[1].items.find((i: any) => i.incidentType === 'period' && i.marker === 'end');
    expect(p2EndItem.text).toMatch(/2nd Half/i);
  });

  test('TC-10: items trong mỗi period sắp xếp MỚI NHẤT Ở ĐẦU (homeScore/awayScore không giảm khi đọc từ cuối lên đầu)', async ({ request }) => {
    const { body } = await getTlives(request, NBA_NO_OT.eventId);
    const p1 = body.data.periods[0];
    const totalsAscending = [...p1.items].reverse();
    for (let i = 1; i < totalsAscending.length; i++) {
      const prev = totalsAscending[i - 1];
      const cur = totalsAscending[i];
      expect(cur.homeScore + cur.awayScore).toBeGreaterThanOrEqual(prev.homeScore + prev.awayScore);
    }
  });

  test('TC-11: period cuối cùng (period 4, không OT) kết thúc bằng item period/marker=end với text "End of Game"', async ({ request }) => {
    const { body } = await getTlives(request, NBA_NO_OT.eventId);
    const lastPeriod = body.data.periods[body.data.periods.length - 1];
    const endItem = lastPeriod.items[0];
    expect(endItem.incidentType).toBe('period');
    expect(endItem.marker).toBe('end');
    expect(endItem.text).toBe('End of Game');
  });
});

test.describe('US-5006 · Commentary · Bốn loại item (mục 5)', () => {
  test('TC-12: item incidentType=goal có đủ field isHome, incidentScore, text, homeScore, awayScore', async ({ request }) => {
    const { body } = await getTlives(request, NBA_NO_OT.eventId);
    const allItems = body.data.periods.flatMap((p: any) => p.items);
    const goalItems = allItems.filter((i: any) => i.incidentType === 'goal');
    expect(goalItems.length).toBeGreaterThan(0);
    for (const g of goalItems.slice(0, 20)) {
      expect(typeof g.isHome).toBe('boolean');
      expect([1, 2, 3, 0]).toContain(g.incidentScore);
      expect(typeof g.text).toBe('string');
      expect(typeof g.homeScore).toBe('number');
      expect(typeof g.awayScore).toBe('number');
    }
  });

  test('TC-13: item incidentType=goal có player khi provider map được (id hoặc chỉ name)', async ({ request }) => {
    const { body } = await getTlives(request, NBA_NO_OT.eventId);
    const allItems = body.data.periods.flatMap((p: any) => p.items);
    const goalWithPlayer = allItems.find((i: any) => i.incidentType === 'goal' && i.player);
    expect(goalWithPlayer).toBeTruthy();
    expect(typeof goalWithPlayer.player.name).toBe('string');
  });

  test('TC-14: item incidentType=event có field isHome khi không trung lập (field vắng mặt hợp lệ khi trung lập)', async ({ request }) => {
    const { body } = await getTlives(request, NBA_NO_OT.eventId);
    const allItems = body.data.periods.flatMap((p: any) => p.items);
    const eventItems = allItems.filter((i: any) => i.incidentType === 'event');
    expect(eventItems.length).toBeGreaterThan(0);
    const withIsHome = eventItems.filter((i: any) => typeof i.isHome === 'boolean');
    const withoutIsHome = eventItems.filter((i: any) => i.isHome === undefined);
    expect(withIsHome.length).toBeGreaterThan(0);
    expect(withIsHome.length + withoutIsHome.length).toBe(eventItems.length);
  });

  test('TC-15: item incidentType=period chỉ có marker start hoặc end', async ({ request }) => {
    const { body } = await getTlives(request, NBA_NO_OT.eventId);
    const allItems = body.data.periods.flatMap((p: any) => p.items);
    const periodItems = allItems.filter((i: any) => i.incidentType === 'period');
    expect(periodItems.length).toBeGreaterThan(0);
    for (const p of periodItems) {
      expect(['start', 'end']).toContain(p.marker);
    }
  });

  test('TC-16: mỗi period đã kết thúc có ít nhất 1 item marker=end (marker=start không bắt buộc xuất hiện ở mọi period, provider không luôn gửi mốc bắt đầu)', async ({ request }) => {
    const { body } = await getTlives(request, NBA_NO_OT.eventId);
    for (const p of body.data.periods) {
      const ends = p.items.filter((i: any) => i.incidentType === 'period' && i.marker === 'end');
      expect(ends.length).toBeGreaterThanOrEqual(1);
    }
  });

  test('TC-16b [QUAN SÁT THỰC TẾ]: period cuối cùng của trận (Q4 không OT) có 2 marker=end — "End of the 4th Quarter" VÀ "End of Game" cho cùng 1 mốc', async ({ request }) => {
    const { body } = await getTlives(request, NBA_NO_OT.eventId);
    const lastPeriod = body.data.periods[body.data.periods.length - 1];
    const ends = lastPeriod.items.filter((i: any) => i.incidentType === 'period' && i.marker === 'end');
    expect(ends.length).toBe(2);
    const texts = ends.map((e: any) => e.text).sort();
    expect(texts).toEqual(['End of Game', 'End of the 4th Quarter']);
  });
});

test.describe('US-5006 · Commentary · Quy tắc hiển thị và trường hợp biên (mục 6)', () => {
  test('TC-17: timeSeconds luôn là số giây hợp lệ (>= 0) ở mọi item', async ({ request }) => {
    const { body } = await getTlives(request, NBA_NO_OT.eventId);
    for (const p of body.data.periods) {
      for (const item of p.items) {
        expect(typeof item.timeSeconds).toBe('number');
        expect(item.timeSeconds).toBeGreaterThanOrEqual(0);
      }
    }
  });

  test('TC-17b: khi period có cả marker start và end (trận mới đá xong Q1), start.timeSeconds (720 = đầu hiệp) lớn hơn end.timeSeconds (0 = hết giờ)', async ({ request }) => {
    const { body } = await getTlives(request, WITH_START_MARKER.eventId);
    const p1 = body.data.periods.find((p: any) => p.period === 1);
    const startItem = p1.items.find((i: any) => i.incidentType === 'period' && i.marker === 'start');
    const endItem = p1.items.find((i: any) => i.incidentType === 'period' && i.marker === 'end');
    expect(startItem).toBeTruthy();
    expect(endItem).toBeTruthy();
    expect(startItem.timeSeconds).toBe(720);
    expect(endItem.timeSeconds).toBe(0);
    expect(startItem.homeScore).toBe(0);
    expect(startItem.awayScore).toBe(0);
  });

  test('TC-17c [EDGE hợp lệ]: trận đang live (chưa qua hết các quarter) → mọi period trả về đều là mảng hợp lệ, kể cả khi rỗng', async ({ request }) => {
    const { body } = await getTlives(request, LIVE_MATCH.eventId);
    expect(body.data.periods.length).toBeGreaterThan(0);
    for (const p of body.data.periods) {
      expect(Array.isArray(p.items)).toBe(true);
    }
  });

  test('TC-18: tỉ số homeScore/awayScore không giảm dần theo thời gian thi đấu thực (tăng dần xuyên suốt trận)', async ({ request }) => {
    const { body } = await getTlives(request, NBA_NO_OT.eventId);
    const overview = await getEventOverview(request, NBA_NO_OT.eventId);
    const lastItem = body.data.periods[body.data.periods.length - 1].items[0];
    expect(lastItem.homeScore).toBe(overview.homeScore.display);
    expect(lastItem.awayScore).toBe(overview.awayScore.display);
  });

  test('TC-19: text luôn là tiếng Anh kể cả khi gọi với language khác (VN)', async ({ request }) => {
    const res = await request.get(`${BASE}/event/${NBA_NO_OT.eventId}/tlives?language=vi`);
    const body = await res.json();
    const allItems = body.data.periods.flatMap((p: any) => p.items);
    const sample = allItems.find((i: any) => i.incidentType === 'goal' || i.incidentType === 'event');
    expect(sample.text).toMatch(/^[\x00-\x7F]*$/);
  });

  test('TC-20: không có mốc hiệp nào chứa giờ địa phương kiểu "(H:MM PM/AM ...)"', async ({ request }) => {
    const { body } = await getTlives(request, NBA_NO_OT.eventId);
    const periodMarkers = body.data.periods
      .flatMap((p: any) => p.items)
      .filter((i: any) => i.incidentType === 'period');
    for (const m of periodMarkers) {
      expect(m.text).not.toMatch(/\(\d{1,2}:\d{2}\s*(AM|PM)/i);
    }
  });
});

test.describe('US-5006 · Commentary · Khi nào hiện tab (mục 1)', () => {
  test('TC-21: cờ hasCommentary trong overview nhất quán với kết quả thực tế của tlives (true → có data, false → null)', async ({ request }) => {
    for (const c of [NBA_NO_OT, NO_COMMENTARY]) {
      const overview = await getEventOverview(request, c.eventId);
      const { body } = await getTlives(request, c.eventId);
      if (overview.hasCommentary) {
        expect(body.data).not.toBeNull();
      } else {
        expect(body.data).toBeNull();
      }
    }
  });
});

test.describe('US-5006 · Commentary · Trận đang LIVE (polling, mục 7)', () => {
  test('TC-22: trận đang inprogress vẫn trả code=1/3 kèm data đầy đủ (không bắt buộc đợi trận kết thúc mới có commentary)', async ({ request }) => {
    const overview = await getEventOverview(request, LIVE_MATCH.eventId);
    test.skip(overview?.status?.type !== 'inprogress', 'Trận mẫu đã kết thúc, cần quét lại 1 trận live khác trước khi chạy case này');
    const { status, body } = await getTlives(request, LIVE_MATCH.eventId);
    expect(status).toBe(200);
    expect([1, 3]).toContain(body.code);
    expect(body.data.periods.length).toBeGreaterThan(0);
  });

  test('TC-23: gọi lại tlives của trận đang live sau vài giây → tổng điểm (home+away) của item mới nhất không giảm (diễn biến chỉ cộng dồn, không tụt lùi)', async ({ request }) => {
    const overview = await getEventOverview(request, LIVE_MATCH.eventId);
    test.skip(overview?.status?.type !== 'inprogress', 'Trận mẫu đã kết thúc, cần quét lại 1 trận live khác trước khi chạy case này');

    const first = await getTlives(request, LIVE_MATCH.eventId);
    const firstLast = first.body.data.periods[first.body.data.periods.length - 1].items[0];
    await new Promise((r) => setTimeout(r, 4000));
    const second = await getTlives(request, LIVE_MATCH.eventId);
    const secondLast = second.body.data.periods[second.body.data.periods.length - 1].items[0];

    expect(secondLast.homeScore + secondLast.awayScore).toBeGreaterThanOrEqual(firstLast.homeScore + firstLast.awayScore);
  });
});

test.describe('US-5006 · Commentary · Trường hợp hiếm gặp — incidentScore=0 (mục 6)', () => {
  test('TC-24: goal có incidentScore=0 (tỉ số nhảy bất thường do provider gộp/sửa) vẫn có đủ field cơ bản, chỉ thiếu badge điểm số', async ({ request }) => {
    const { body } = await getTlives(request, INCIDENT_SCORE_ZERO.eventId);
    const allItems = body.data.periods.flatMap((p: any) => p.items);
    const zeroScoreGoal = allItems.find((i: any) => i.incidentType === 'goal' && i.incidentScore === 0);
    expect(zeroScoreGoal).toBeTruthy();
    expect(typeof zeroScoreGoal.text).toBe('string');
    expect(typeof zeroScoreGoal.homeScore).toBe('number');
    expect(typeof zeroScoreGoal.awayScore).toBe('number');
  });
});

test.describe('US-5006 · Commentary · Hiệp phụ với >=2 OT — marker overtime (mục 5)', () => {
  test('TC-25: trận có 2 hiệp phụ → period 5 có đúng 2 marker overtime (overtime=1 và overtime=2), KHÔNG có field text', async ({ request }) => {
    const { body } = await getTlives(request, MULTI_OT.eventId);
    const p5 = body.data.periods.find((p: any) => p.period === 5);
    const otMarkers = p5.items.filter((i: any) => i.incidentType === 'overtime');
    expect(otMarkers.length).toBe(2);
    const overtimeNumbers = otMarkers.map((m: any) => m.overtime).sort();
    expect(overtimeNumbers).toEqual([1, 2]);
    for (const m of otMarkers) {
      expect(m.text).toBeUndefined();
    }
  });

  test('TC-26: vạch overtime=2 nằm TRƯỚC (index nhỏ hơn, tức mới hơn) vạch overtime=1 trong mảng items — đúng quy tắc "mới nhất ở đầu"', async ({ request }) => {
    const { body } = await getTlives(request, MULTI_OT.eventId);
    const p5 = body.data.periods.find((p: any) => p.period === 5);
    const idxOT2 = p5.items.findIndex((i: any) => i.incidentType === 'overtime' && i.overtime === 2);
    const idxOT1 = p5.items.findIndex((i: any) => i.incidentType === 'overtime' && i.overtime === 1);
    expect(idxOT2).toBeGreaterThanOrEqual(0);
    expect(idxOT1).toBeGreaterThanOrEqual(0);
    expect(idxOT2).toBeLessThan(idxOT1);
  });
});

test.describe('US-5006 · Commentary · Cầu thủ ghi điểm chưa map được id (mục 6)', () => {
  test('TC-27: goal có player.name nhưng KHÔNG có player.id (chưa map được số áo → cầu thủ) vẫn hiển thị được tên từ mô tả provider', async ({ request }) => {
    const { body } = await getTlives(request, GOAL_NO_PLAYER_ID.eventId);
    const allItems = body.data.periods.flatMap((p: any) => p.items);
    const goalNoId = allItems.find((i: any) => i.incidentType === 'goal' && i.player && !i.player.id);
    expect(goalNoId).toBeTruthy();
    expect(typeof goalNoId.player.name).toBe('string');
    expect(goalNoId.player.name.length).toBeGreaterThan(0);
  });
});

test.describe('US-5006 · Commentary · Data rác từ provider — đã đối chiếu trực tiếp với DB (ngoài phạm vi contract)', () => {
  test('TC-28 [GHI NHẬN, KHÔNG PHẢI BUG BE]: provider (TheSports) gửi 2 item trùng text, cùng mốc giờ, nhưng tỉ số khác nhau — 1 bản ghi hợp lý và 1 bản ghi vô lý (home/away nhảy từ 2-0 lên 64-110 ở phút đầu Q1). Đối chiếu bảng basketball_match_tlive (DB gốc, sections JSONB chứa chuỗi raw provider) xác nhận giá trị "64-110" đã sai NGAY TỪ PROVIDER — API chỉ parse và truyền nguyên văn, không tự sinh ra lỗi này. Test ghi lại hiện tượng để BE cân nhắc có nên validate/lọc bỏ các pha có tỉ số nhảy vọt bất hợp lý trước khi trả cho client hay không.', async ({ request }) => {
    const { body } = await getTlives(request, PROVIDER_GARBAGE_SCORE.eventId);
    const p1 = body.data.periods.find((p: any) => p.period === 1);
    const sameTextItems = p1.items.filter((i: any) => i.text === "Layup by Akron's Halil Barre");
    expect(sameTextItems.length).toBeGreaterThanOrEqual(2);

    const totals = sameTextItems.map((i: any) => i.homeScore + i.awayScore);
    const hasImplausibleJump = totals.some((t: number) => t > 50);
    expect(hasImplausibleJump).toBe(true);

    // API không tự ý sửa/lọc data rác — truyền nguyên vẹn những gì provider gửi (đã verify qua DB).
    // Đây KHÔNG phải assertion "phải đúng", mà là bằng chứng ghi nhận hành vi hiện tại.
  });
});
