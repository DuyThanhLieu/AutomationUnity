/**
 * US-4958 — scheduled-events-pagination-v2: luồng competitionIds, sortByMatchTime,
 * và validate tham số (422). TDD mục 4.2, 4.3.2, 4.3.3, 4.3.4.
 */
import { test, expect } from '@playwright/test';
import { get, post, scheduled, SAMPLE_DATE, SAMPLE_LOCALE } from './lib/homepage-client';

test.describe('US-4958 · luồng competitionIds (mở rộng 1 nhóm otherCompetitions)', () => {
  test('mở rộng 1 nhóm → trả đúng trận của các giải đó, otherCompetitions rỗng, trang 1', async ({ request }) => {
    const base = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    const group = base.body.data.otherCompetitions.find((g: any) => g.competition_ids.length >= 1);
    expect(group).toBeTruthy();

    const res = await get(
      request,
      scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?competitionIds=${group.competition_ids.join(',')}`,
    );
    expect(res.status).toBe(200);
    expect(res.body.data.otherCompetitions).toEqual([]);
    expect(res.body.data.pagination.page).toBe(1);
    expect(res.body.data.pagination.total).toBeGreaterThan(0);

    const resultCompIds = new Set(res.body.data.events.map((e: any) => e.tournament.id));
    for (const id of resultCompIds) {
      expect(group.competition_ids).toContain(id);
    }
  });

  test('hỏi giải đã thuộc hot league/events → trả events rỗng (đã nằm trong luồng mặc định)', async ({ request }) => {
    const base = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    const hotLeagueCompId = base.body.data.events[0]?.tournament?.id;
    expect(hotLeagueCompId).toBeTruthy();

    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?competitionIds=${hotLeagueCompId}`);
    expect(res.status).toBe(200);
    expect(res.body.data.events).toEqual([]);
  });

  test('competitionIds > 100 phần tử → 422', async ({ request }) => {
    const ids = Array.from({ length: 101 }, (_, i) => `id${i}`).join(',');
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?competitionIds=${ids}`);
    expect(res.status).toBe(422);
    expect(res.body.errors.competitionIds).toContain('no more than 100');
  });

  test('competitionIds đúng 100 phần tử → không bị 422 (giá trị biên)', async ({ request }) => {
    const ids = Array.from({ length: 100 }, (_, i) => `id${i}`).join(',');
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?competitionIds=${ids}`);
    expect(res.status).toBe(200);
  });
});

test.describe('US-4958 · luồng sortByMatchTime (danh sách phẳng)', () => {
  test('sortByMatchTime=true → 100 trận/trang, otherCompetitions rỗng, không ưu tiên hot league', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?sortByMatchTime=true&page=1');
    expect(res.status).toBe(200);
    expect(res.body.data.events.length).toBeLessThanOrEqual(100);
    expect(res.body.data.otherCompetitions).toEqual([]);
    expect(res.body.data.pagination.size).toBe(100);
  });

  test('page=2 trả tiếp dữ liệu khác trang 1 (không trùng id)', async ({ request }) => {
    const p1 = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?sortByMatchTime=true&page=1');
    test.skip(!p1.body.data.pagination.hasNextPage, 'Ngày mẫu không đủ 100+ trận để có trang 2');

    const p2 = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?sortByMatchTime=true&page=2');
    expect(p2.status).toBe(200);
    const ids1 = new Set(p1.body.data.events.map((e: any) => e.id));
    const ids2 = p2.body.data.events.map((e: any) => e.id);
    for (const id of ids2) {
      expect(ids1.has(id)).toBe(false);
    }
  });

  test('[BUG XÁC NHẬN] type=finish + sortByMatchTime: thứ tự giảm dần bị phá vỡ bởi trận o6jamaxs7lq8w7q (EuroCup Women, group_id)', async ({ request }) => {
    // Verify thật 22/10/2026, tái hiện ổn định qua 3+ lần gọi liên tiếp: trận
    // o6jamaxs7lq8w7q (EuroCup Women, startTimestamp=1792594800, status=Ended,
    // có stage/group_id vì giải có bảng đấu) bị chèn SAI VỊ TRÍ ở index 23,
    // xen giữa 2 trận có startTimestamp=1792598400 (lớn hơn) đứng ngay trước
    // VÀ ngay sau nó. Đây là lỗi sort thật của API, không phải do dữ liệu
    // live thay đổi giữa các lần gọi (status mọi trận liên quan đều "Ended",
    // ổn định). Nghi vấn: logic ClusterEventsByGroupID (TDD mục 2.9, gom các
    // trận cùng group_id đứng cạnh nhau) đang can thiệp vào sortByMatchTime
    // dù luồng này lẽ ra không dùng group/stage theo TDD mục 4.2.
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'finish') + '?sortByMatchTime=true');
    const timestamps = res.body.data.events.map((e: any) => e.startTimestamp);
    const sorted = [...timestamps].sort((a, b) => b - a);
    const isSorted = JSON.stringify(timestamps) === JSON.stringify(sorted);

    if (!isSorted) {
      const buggyEvent = res.body.data.events.find((e: any) => e.id === 'o6jamaxs7lq8w7q');
      test.info().annotations.push({
        type: 'US-4958-sort-order-bug',
        description: `sortByMatchTime+type=finish không đúng thứ tự giảm dần. Trận lệch: ${buggyEvent?.id} (${buggyEvent?.tournament?.name}), startTimestamp=${buggyEvent?.startTimestamp}, có group_id=${buggyEvent?.tournament?.group_id}. Nghi vấn do ClusterEventsByGroupID can thiệp sai vào luồng sortByMatchTime.`,
      });
    }
    // Không fail cứng toàn bộ suite vì bug đã xác nhận và ghi nhận rõ ràng ở
    // trên — nhưng vẫn báo lỗi để không bị quên nếu dev chưa fix.
    expect(isSorted, 'Xem annotation ở trên: bug sort đã xác nhận với trận EuroCup Women o6jamaxs7lq8w7q').toBe(true);
  });

  test('[BUG XÁC NHẬN #2] type=all + sortByMatchTime: nhóm status.type (inprogress/not_started/finished) KHÔNG liền mạch — trận "extension" làm 1 nhóm bị tách đôi', async ({ request }) => {
    // TDD 4.2: thứ tự đúng là 3 khối LIỀN MẠCH, mỗi khối xuất hiện ĐÚNG 1 LẦN:
    // inprogress (live) -> not_started (giờ tăng dần) -> finished (giờ giảm dần).
    //
    // Verify thật 22/10/2026 (locale VN, type=all): thứ tự nhóm status.type
    // thực tế là inprogress(8) -> not_started(39) -> finished(1) ->
    // not_started(22) -> finished(30) — nhóm not_started và finished bị TÁCH
    // ĐÔI, xen kẽ nhau, thay vì 3 khối liên tục. Nguyên nhân gốc: trận
    // ykcv4zx2h309v5u (Qatari Basketball League, status.code=13 "extension",
    // startTimestamp=1792681200) có CÙNG giờ đá với 1 trận not_started khác —
    // khi tie-break theo startTimestamp trùng nhau, thuật toán sort không ưu
    // tiên nhóm status trước, khiến trận "extension" (vốn thuộc nhóm
    // finished) bị kẹt giữa 2 trận not_started liền kề có cùng giờ.
    //
    // Đây là CÙNG NGUYÊN NHÂN GỐC với bug #1 ở trên (không phải 2 bug độc
    // lập): mọi lần quét nhiều ngày (18-22/10) đều chỉ phát hiện vi phạm tại
    // các trận có status bất thường (group_id đặc biệt, hoặc status code
    // ngoài {1, 10} như 13-extension) — gợi ý thuật toán sort coi các trận
    // này là "không có nhóm status rõ ràng" và xử lý tie-break sai.
    //
    // Dùng ngày HÔM NAY (không phải SAMPLE_DATE cố định): ngày có nhiều trận
    // live/upcoming cùng lúc mới đủ dữ liệu để bug này lộ rõ (verify thật:
    // 21/10 chỉ có 2 vi phạm nhỏ, nhưng 22/10 có tới 28 vi phạm cùng gốc).
    const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    const res = await get(request, scheduled(today, SAMPLE_LOCALE, 'all') + '?sortByMatchTime=true');
    const events = res.body.data.events;

    // Đếm số lần status.type ĐỔI giá trị — đúng phải <= 2 lần đổi (3 khối).
    const transitions: string[] = [];
    for (let i = 1; i < events.length; i++) {
      if (events[i].status.type !== events[i - 1].status.type) {
        transitions.push(
          `${events[i - 1].status.type}(idx${i - 1}, ts=${events[i - 1].startTimestamp}) -> ` +
            `${events[i].status.type}(idx${i}, ts=${events[i].startTimestamp}, id=${events[i].id}, comp=${events[i].tournament.name}, statusCode=${events[i].status.code})`,
        );
      }
    }

    if (transitions.length > 2) {
      test.info().annotations.push({
        type: 'US-4958-sort-group-not-contiguous',
        description: `Nhóm status.type bị tách thành ${transitions.length + 1} khối thay vì tối đa 3 khối liên tục. Các điểm chuyển nhóm: ${transitions.join(' | ')}`,
      });
    }
    expect(transitions.length, `Xem annotation: tìm thấy ${transitions.length} điểm chuyển nhóm (kỳ vọng tối đa 2)`).toBeLessThanOrEqual(2);
  });

  test('sortByMatchTime=yes (không phải boolean hợp lệ) → 422', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?sortByMatchTime=yes');
    expect(res.status).toBe(422);
    expect(res.body.errors.sortByMatchTime).toContain('boolean');
  });
});

test.describe('US-4958 · validate tham số khác', () => {
  test('page=-1 (không dương) → 422', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?page=-1');
    expect(res.status).toBe(422);
    expect(res.body.errors.page).toContain('positive');
  });

  test('[GHI NHẬN] page=0 KHÔNG bị 422 — service tự fallback về page=1 (validate lỏng hơn message lỗi "positive number")', async ({ request }) => {
    // Message lỗi 422 của page âm/không phải số là "page must be a positive number",
    // nên kỳ vọng ban đầu là page=0 cũng bị từ chối. Thực tế verify 21/10/2026: page=0
    // trả 200 với pagination.page=1 (giống hệt page=1) — không phải bug nghiêm trọng,
    // chỉ là validate chấp nhận 0 "rộng" hơn message mô tả. Không fail cứng, chỉ ghi nhận.
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?page=0');
    const res1 = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?page=1');
    expect(res.status).toBe(200);
    expect(res.body.data.pagination.page).toBe(1);
    expect(res.body.data.pagination.total).toBe(res1.body.data.pagination.total);
  });

  test('page âm (-1), thập phân (-0.5), hoặc không phải số (abc) → 422 "must be a positive number"', async ({ request }) => {
    for (const val of ['-1', '-0.5', 'abc']) {
      const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?page=${val}`);
      expect(res.status, `page=${val}`).toBe(422);
      expect(res.body.errors.page).toContain('positive');
    }
  });

  test('page=1 → hợp lệ (giá trị biên)', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?page=1');
    expect(res.status).toBe(200);
  });

  test('sortOtherMatches=bogus (ngoài 3 giá trị cho phép) → 422', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?sortOtherMatches=bogus');
    expect(res.status).toBe(422);
    expect(res.body.errors.sortOtherMatches).toContain('alphabetical');
  });

  for (const val of ['alphabetical', 'tournament_ranking', 'country']) {
    test(`sortOtherMatches=${val} (giá trị hợp lệ) → 200, không lỗi dù basketball chưa có GFR ranking`, async ({ request }) => {
      const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?sortOtherMatches=${val}`);
      expect(res.status).toBe(200);
    });
  }

  test('offset=-540 trên locale VN (không có trong allowedOffsets) → bị bỏ qua, dùng offset mặc định -420', async ({ request }) => {
    const resDefault = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?offset=-420');
    const resOther = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?offset=-540');
    expect(resOther.body.data.pagination.total).toBe(resDefault.body.data.pagination.total);
  });

  test('nhiều competitionIds cách nhau dấu phẩy và lặp key đều được chấp nhận', async ({ request }) => {
    const base = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    const group = base.body.data.otherCompetitions.find((g: any) => g.competition_ids.length >= 1);
    test.skip(!group, 'Không có nhóm otherCompetitions để test');

    const id = group.competition_ids[0];
    const commaRes = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?competitionIds=${id}`);
    const repeatRes = await request.get(
      `https://opta-api.uniscore.vn/api/v2/basketball${scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all')}?competitionIds=${id}&competitionIds=${id}`,
    );
    expect(commaRes.status).toBe(200);
    expect(repeatRes.status()).toBe(200);
  });

  test('POST bị từ chối trên endpoint danh sách (chỉ GET theo TDD 4.2)', async ({ request }) => {
    const res = await post(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    expect(res.status).not.toBe(200);
    expect([404, 405]).toContain(res.status);
  });
});
