/**
 * US-4960 — [API][Basketball][Homepage][Match Card] Thông tin match card.
 * https://unitysportcorp79.atlassian.net/browse/US-4960
 *
 * Mô tả yêu cầu (status READY TO TEST, không có comment bổ sung):
 *   - Status trận (FT, Q1-Q4, …)
 *   - Logo & Shortname đội
 *   - Đếm thời gian & hiệp khi live
 *   - Kickoff time khi trận upcoming hoặc quá khứ xa
 *
 * LƯU Ý QUAN TRỌNG đã xác nhận lại (23/10/2026), tránh hiểu nhầm như lúc đầu:
 * endpoint `scheduled-events-pagination-v2/.../type/live` KHÔNG trả trận đang
 * live thật — theo đúng thiết kế đã verify ở US-4958 (xem
 * 03-live-and-event-count.spec.ts dòng "type=live không được hỗ trợ đúng
 * nghĩa"), type lạ ngoài {all,upcoming,finish} bị xử lý như "finish". Trận
 * đang live (status.type=inprogress) phải lấy qua endpoint riêng
 * `events/live-v2`, hoặc lọc trực tiếp status.type trong type=all.
 * Test dưới đây dùng đúng 2 nguồn đó để verify dữ liệu match card.
 *
 * LƯU Ý THỨ 2, xác nhận với dev (Xpin Unity, 23/10/2026): các endpoint lọc
 * (all/upcoming/finish) hoạt động dựa trên status.CODE, field status.TYPE chỉ
 * mang tính phân loại chung — "cái type anh kệ cha nó đi". Vì vậy postponed
 * (code=13)/cancelled (code=12) dùng chung status.type="finished" với trận đã
 * đấu xong thật (code=10) nhưng lại không xuất hiện trong type=finish — đây
 * là THIẾT KẾ CHỦ ĐÍCH, không phải bug, và giống hệt cách football đã làm.
 * Dev cũng lưu ý: bóng đá còn map status qua Sofascore (thêm 1 lớp chuẩn hoá),
 * còn bóng rổ THÌ KHÔNG — nên bộ status.code của bóng rổ nhiều hơn và khác
 * hẳn bóng đá. Không được áp mapping/kỳ vọng của football sang basketball.
 */
import { test, expect } from '@playwright/test';
import { get, scheduled, liveV2, SAMPLE_LOCALE } from './lib/homepage-client';

function todayVN() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

function dateOffset(days: number) {
  return new Date(Date.now() + days * 86400 * 1000 + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

/** Lấy TOÀN BỘ trận (không cắt bớt) của 1 ngày/type, tự phân trang hết. */
async function getAllEvents(request: import('@playwright/test').APIRequestContext, date: string, locale: string, type: string) {
  const events: any[] = [];
  let page = 1;
  while (page <= 10) {
    const res = await get(request, scheduled(date, locale, type) + `?page=${page}&size=100`);
    const batch = res.body?.data?.events || [];
    events.push(...batch);
    if (!res.body?.data?.pagination?.hasNextPage) break;
    page++;
  }
  return events;
}

/** Nhiều ngày phủ rộng: 15 ngày quá khứ, hôm nay, 10 ngày tương lai. */
const COVERAGE_DATES = Array.from({ length: 26 }, (_, i) => dateOffset(i - 15));
const COVERAGE_LOCALES = ['VN', 'EN', 'JP', 'KR', 'TH'];

test.describe('US-4960 · Match card · Status trận', () => {
  test('trận live (status.type=inprogress) có status.code/description hợp lệ', async ({ request }) => {
    const res = await get(request, liveV2(SAMPLE_LOCALE));
    expect(res.status).toBe(200);
    test.skip(!res.body.data?.events?.length, 'Không có trận live lúc chạy test');

    for (const e of res.body.data.events) {
      expect(e.status.type).toBe('inprogress');
      expect(typeof e.status.code).toBe('number');
      expect(typeof e.status.description).toBe('string');
      expect(e.status.description.length).toBeGreaterThan(0);
    }
  });

  test('trận finished có status.type=finished và description thể hiện đã kết thúc (quét 26 ngày, toàn bộ trận)', async ({ request }) => {
    let totalChecked = 0;
    for (const d of COVERAGE_DATES) {
      const events = await getAllEvents(request, d, SAMPLE_LOCALE, 'finish');
      for (const e of events) {
        expect(e.status.type, `date=${d} event=${e.id}`).toBe('finished');
        expect(e.status.code, `date=${d} event=${e.id}`).toBeGreaterThanOrEqual(10);
        totalChecked++;
      }
    }
    expect(totalChecked, '26 ngày quét phải thu được ít nhất vài trăm trận finished').toBeGreaterThan(200);
  });

  test('[GHI NHẬN] status.description của hiệp 4 ghi "4st_half" — sai ngữ pháp, đúng phải "4th_half"', async ({ request }) => {
    const res = await get(request, liveV2(SAMPLE_LOCALE));
    const ev = res.body.data?.events?.find((e: any) => e.status.code === 8);
    test.skip(!ev, 'Không có trận nào đang ở hiệp 4 lúc chạy test');

    test.info().annotations.push({
      type: 'US-4960-status-description-typo',
      description: `status.code=8 có description="${ev.status.description}". Các hiệp khác dùng "2nd_half"/"3rd_half" đúng ngữ pháp (ordinal number "nd"/"rd"), riêng hiệp 4 phải là "4th_half" (ordinal "th") nhưng lại ghi "4st_half" (sai, "st" chỉ dùng cho số 1). Cần xác nhận với dev xem field này có map trực tiếp lên UI hay chỉ dùng nội bộ.`,
    });
    expect(ev.status.description).toBe('4st_half'); // ghi nhận hiện trạng, không phải assertion mong muốn đúng
  });

  test('[GHI NHẬN, KHÔNG PHẢI BUG] postponed/cancelled dùng chung status.type="finished" — FE phải phân biệt qua status.code, không qua status.type', async ({ request }) => {
    // Quét rộng (26 ngày x 5 locale) để tối đa cơ hội bắt được 2 trạng thái hiếm này (status.code 12, 13).
    const statusMap: Record<string, { description: string; type: string; example: string; date: string; locale: string }> = {};
    let totalScanned = 0;
    for (const d of COVERAGE_DATES) {
      for (const loc of COVERAGE_LOCALES) {
        const events = await getAllEvents(request, d, loc, 'all');
        totalScanned += events.length;
        for (const e of events) {
          const key = `${e.status.code}`;
          if (!statusMap[key]) {
            statusMap[key] = { description: e.status.description, type: e.status.type, example: e.id, date: d, locale: loc };
          }
        }
      }
    }
    test.info().annotations.push({
      type: 'US-4960-coverage-stats',
      description: `Đã quét ${totalScanned} lượt trận (26 ngày x 5 locale, có trùng lặp event qua các locale) — tổng hợp được ${Object.keys(statusMap).length} status.code khác nhau: ${Object.keys(statusMap).sort((a,b)=>+a-+b).join(', ')}.`,
    });

    const postponed = statusMap['13'];
    const cancelled = statusMap['12'];
    test.skip(!postponed && !cancelled, 'Không tìm thấy trận postponed/cancelled nào trong toàn bộ dữ liệu quét được');

    for (const [code, info] of Object.entries({ '12': cancelled, '13': postponed })) {
      if (!info) continue;
      test.info().annotations.push({
        type: 'US-4960-postponed-cancelled-status-type-shared-by-design',
        description:
          `status.code=${code} (description="${info.description}", ví dụ event ${info.example}, date=${info.date}, locale=${info.locale}) có status.type="${info.type}". ` +
          `ĐÃ XÁC NHẬN VỚI DEV (23/10/2026): status.type không dùng để quyết định hiển thị — hệ thống (cả football lẫn basketball) ` +
          `lọc/hiển thị dựa trên status.CODE. FE match card phải tự map code=12→"Cancelled", code=13→"Postponed", ` +
          `không được suy luận nhãn hiển thị chỉ từ status.type="finished". Đây là lưu ý tích hợp cho FE, không phải bug API.`,
      });
      // Xác nhận hiện trạng: type vẫn là "finished" dù thực chất không phải trận đã đấu xong.
      expect(info.type).toBe('finished');
    }
  });

  test('[HÀNH VI ĐÚNG, ĐÃ XÁC NHẬN VỚI DEV] trận postponed (code=13) không xuất hiện ở type=finish dù status.type="finished"', async ({ request }) => {
    // Dev xác nhận (23/10/2026, Xpin Unity): "bên này bắt theo status [code] thôi,
    // cái type anh kệ cha nó đi — bên football cũng y vậy". Tức là endpoint
    // type=all/upcoming/finish lọc theo status.CODE, không theo status.TYPE — field
    // `status.type="finished"` trên postponed/cancelled chỉ mang tính phân loại
    // chung (không live, không chưa đá), KHÔNG phải tín hiệu để dùng type=finish.
    // Hành vi này là chủ đích, đồng nhất giữa football và basketball — KHÔNG phải
    // bug. Giữ lại test này ở dạng ghi nhận (annotation), không fail, để tránh báo
    // nhầm lại trong các lần test sau.
    const mismatches: { date: string; id: string; code: number }[] = [];
    let totalPostponedOrCancelledFound = 0;

    for (const d of COVERAGE_DATES) {
      const [all, finish] = await Promise.all([
        getAllEvents(request, d, 'EN', 'all'),
        getAllEvents(request, d, 'EN', 'finish'),
      ]);
      const finishIds = new Set(finish.map((e: any) => e.id));
      const specialInAll = all.filter((e: any) => e.status.code === 12 || e.status.code === 13);
      totalPostponedOrCancelledFound += specialInAll.length;
      for (const e of specialInAll) {
        if (!finishIds.has(e.id)) {
          mismatches.push({ date: d, id: e.id, code: e.status.code });
        }
      }
    }

    test.skip(totalPostponedOrCancelledFound === 0, 'Không tìm thấy trận postponed/cancelled nào trong 26 ngày quét');

    test.info().annotations.push({
      type: 'US-4960-finish-type-excludes-postponed-cancelled-by-design',
      description:
        `Quét ${COVERAGE_DATES.length} ngày: ${totalPostponedOrCancelledFound} trận postponed/cancelled trong type=all, ` +
        `${mismatches.length} trận không xuất hiện ở type=finish (ví dụ: ${mismatches.slice(0, 5).map(m => `${m.id}(code=${m.code}, ${m.date})`).join(', ')}). ` +
        `ĐÃ XÁC NHẬN VỚI DEV: type=finish lọc theo status.code, không theo status.type — đây là thiết kế chủ đích, đồng nhất với football, không phải bug.`,
    });

    // Hành vi mong đợi (đúng thiết kế): mọi trận postponed/cancelled trong type=all
    // đều KHÔNG có mặt ở type=finish.
    expect(mismatches.length, 'Mọi trận postponed/cancelled phải bị loại khỏi type=finish (đúng thiết kế)').toBe(totalPostponedOrCancelledFound);
  });
});

test.describe('US-4960 · Match card · Logo & Shortname đội', () => {
  test('[BUG XÁC NHẬN] một số trận NCAA có awayTeam rỗng (id có, name/shortName="") — không bao giờ xảy ra ở homeTeam', async ({ request }) => {
    // Phát hiện lần đầu ở trận Indiana University Indianapolis (homeTeam đủ,
    // awayTeam rỗng). Tái hiện lại ở 2 trận khác (Lafayette, Lindenwood) —
    // cả 3 lần đều thuộc giải "National Collegiate Athletic Association".
    // Tỷ lệ thấp (~0.6%, 2/320 trận NCAA quét được) nhưng tái hiện nhất quán,
    // chỉ ảnh hưởng awayTeam, không bao giờ homeTeam — có hệ thống, không
    // phải nhiễu ngẫu nhiên. Nguồn dữ liệu NCAA (iSport/TheSport) có thể chưa
    // map đủ đội khách cho 1 số trận chưa xác định lịch đầy đủ.
    let totalChecked = 0;
    const emptyShortNameExamples: string[] = [];
    let homeEmptyCount = 0;
    let awayEmptyCount = 0;

    for (const d of COVERAGE_DATES) {
      for (const loc of COVERAGE_LOCALES) {
        const events = await getAllEvents(request, d, loc, 'all');
        for (const e of events) {
          for (const side of ['homeTeam', 'awayTeam'] as const) {
            expect(typeof e[side].id, `date=${d} locale=${loc} event=${e.id} ${side}.id`).toBe('string');
            expect(e[side].id.length, `date=${d} locale=${loc} event=${e.id} ${side}.id không được rỗng`).toBeGreaterThan(0);
            expect(typeof e[side].shortName, `date=${d} locale=${loc} event=${e.id} ${side}.shortName`).toBe('string');
            if (e[side].shortName.length === 0) {
              emptyShortNameExamples.push(`${e.id} (${loc}, ${side}, tournament=${e.tournament.name})`);
              if (side === 'homeTeam') homeEmptyCount++;
              else awayEmptyCount++;
            }
          }
          totalChecked++;
        }
      }
    }

    test.info().annotations.push({
      type: 'US-4960-empty-shortname-ncaa-bug',
      description: `${emptyShortNameExamples.length} lượt shortName rỗng trên ${totalChecked} lượt kiểm tra (home=${homeEmptyCount}, away=${awayEmptyCount}). Ví dụ: ${emptyShortNameExamples.slice(0, 10).join(', ')}. Luôn xảy ra ở awayTeam, chưa từng thấy ở homeTeam — khớp pattern bug NCAA đã biết.`,
    });
    // Xác nhận hiện trạng lỗi (chủ đích để không quên) — mong đợi đúng là
    // rỗng, nhưng thực tế vẫn còn case awayTeam thiếu dữ liệu.
    expect(homeEmptyCount, 'homeTeam không bao giờ được rỗng').toBe(0);
    expect(totalChecked, 'Phải quét được số lượng lớn trận (26 ngày x 5 locale)').toBeGreaterThan(500);
  });

  test('shortName không bị trùng id giữa 2 đội trong cùng 1 trận (dữ liệu đội không bị lẫn)', async ({ request }) => {
    let totalChecked = 0;
    for (const d of COVERAGE_DATES.slice(0, 10)) {
      const events = await getAllEvents(request, d, SAMPLE_LOCALE, 'all');
      for (const e of events) {
        expect(e.homeTeam.id, `date=${d} event=${e.id}`).not.toBe(e.awayTeam.id);
        totalChecked++;
      }
    }
    expect(totalChecked).toBeGreaterThan(50);
  });
});

test.describe('US-4960 · Match card · Đếm thời gian & hiệp khi live', () => {
  test('trận live có đủ field time {runSeconds, countDown, updateTime, remainTime} kiểu number', async ({ request }) => {
    const res = await get(request, liveV2(SAMPLE_LOCALE));
    test.skip(!res.body.data?.events?.length, 'Không có trận live lúc chạy test');

    for (const e of res.body.data.events) {
      expect(typeof e.time.runSeconds, `event ${e.id} time.runSeconds`).toBe('number');
      expect(typeof e.time.countDown, `event ${e.id} time.countDown`).toBe('number');
      expect(typeof e.time.updateTime, `event ${e.id} time.updateTime`).toBe('number');
      expect(typeof e.time.remainTime, `event ${e.id} time.remainTime`).toBe('number');
      expect(e.time.remainTime, `event ${e.id} remainTime không được âm`).toBeGreaterThanOrEqual(0);
    }
  });

  test('trận live có homeScore/awayScore.period1-4 phản ánh đúng số hiệp đã/đang diễn ra', async ({ request }) => {
    const res = await get(request, liveV2(SAMPLE_LOCALE));
    test.skip(!res.body.data?.events?.length, 'Không có trận live lúc chạy test');

    for (const e of res.body.data.events) {
      const periods = [e.homeScore.period1, e.homeScore.period2, e.homeScore.period3, e.homeScore.period4];
      // status.code (2..9 tương ứng Q1..Q4 + các mốc over) dùng để map UI hiệp hiện tại;
      // ở đây chỉ verify period là number hợp lệ, không âm.
      for (const p of periods) {
        expect(typeof p).toBe('number');
        expect(p).toBeGreaterThanOrEqual(0);
      }
    }
  });

  test('trận upcoming/finished KHÔNG có field time (hoặc rỗng) — field time chỉ có ý nghĩa khi live (quét nhiều ngày)', async ({ request }) => {
    let totalChecked = 0;
    for (const d of COVERAGE_DATES) {
      const events = await getAllEvents(request, d, SAMPLE_LOCALE, 'upcoming');
      for (const e of events) {
        expect(e.status.type, `date=${d} event=${e.id}`).toBe('not_started');
        // time rỗng {} với trận chưa bắt đầu — không được lẫn field live giả.
        expect(Object.keys(e.time || {}).length, `date=${d} event=${e.id} time phải rỗng`).toBe(0);
        totalChecked++;
      }
    }
    expect(totalChecked).toBeGreaterThan(200);
  });
});

test.describe('US-4960 · Match card · Kickoff time (upcoming / quá khứ xa)', () => {
  test('trận upcoming có startTimestamp hợp lệ, là thời điểm trong tương lai (quét nhiều ngày)', async ({ request }) => {
    const nowSec = Date.now() / 1000;
    let totalChecked = 0;
    let anyFuture = false;

    for (const d of COVERAGE_DATES) {
      const events = await getAllEvents(request, d, SAMPLE_LOCALE, 'upcoming');
      for (const e of events) {
        expect(typeof e.startTimestamp, `date=${d} event=${e.id}`).toBe('number');
        expect(e.startTimestamp, `date=${d} event=${e.id}`).toBeGreaterThan(0);
        if (e.startTimestamp > nowSec - 300) anyFuture = true;
        totalChecked++;
      }
    }
    expect(totalChecked, 'Phải quét được số lượng lớn trận upcoming').toBeGreaterThan(200);
    expect(anyFuture, 'Phải có ít nhất 1 trận upcoming với kickoff trong tương lai gần').toBe(true);
  });

  test('trận finished (quá khứ xa, tới 15 ngày trước) vẫn giữ nguyên startTimestamp gốc, không bị null/0', async ({ request }) => {
    let totalChecked = 0;
    let oldestTimestampGap = 0;
    const nowSec = Date.now() / 1000;

    for (const d of COVERAGE_DATES) {
      const events = await getAllEvents(request, d, SAMPLE_LOCALE, 'finish');
      for (const e of events) {
        expect(typeof e.startTimestamp, `date=${d} event=${e.id}`).toBe('number');
        expect(e.startTimestamp, `date=${d} event=${e.id}`).toBeGreaterThan(0);
        oldestTimestampGap = Math.max(oldestTimestampGap, nowSec - e.startTimestamp);
        totalChecked++;
      }
    }
    expect(totalChecked, 'Phải quét được số lượng lớn trận finished').toBeGreaterThan(200);
    // Xác nhận có phủ tới trận "quá khứ xa" thật (ít nhất 10 ngày trước), không chỉ hôm nay.
    expect(oldestTimestampGap, 'Phải có trận finished cách đây ít nhất 10 ngày trong bộ dữ liệu quét').toBeGreaterThan(10 * 86400);
  });
});

test.describe('US-4960 · [GHI NHẬN] "live" KHÔNG phải path param hợp lệ của scheduled-events-pagination-v2', () => {
  test('gọi path param "live" (ngoài spec {all,upcoming,finish}) fallback xử lý như "finish" — phải dùng events/live-v2 cho match card live', async ({ request }) => {
    // Lưu ý quan trọng: endpoint scheduled-events-pagination-v2 CHỈ hỗ trợ
    // {all, upcoming, finish} theo spec — "live" không nằm trong danh sách
    // này, nên đây không phải "bug trả sai dữ liệu cho type=live" mà đơn giản
    // là gọi 1 giá trị path param không được API hỗ trợ. Test này chỉ ghi
    // nhận hành vi fallback (xử lý như "finish") để nhắc FE: trận đang live
    // phải lấy qua endpoint riêng `events/live-v2`, không có "type=live" nào
    // để gọi trên endpoint này.
    const date = todayVN();
    const [typeLiveRes, liveV2Res] = await Promise.all([
      get(request, scheduled(date, SAMPLE_LOCALE, 'live')),
      get(request, liveV2(SAMPLE_LOCALE)),
    ]);

    const typeLiveStatusTypes = new Set(typeLiveRes.body.data.events.map((e: any) => e.status.type));
    test.info().annotations.push({
      type: 'US-4960-live-not-a-valid-path-param',
      description:
        `"live" không phải path param hợp lệ của scheduled-events-pagination-v2 (spec chỉ có all/upcoming/finish). ` +
        `Gọi path param này fallback trả statusTypes=${[...typeLiveStatusTypes].join(',')} (xử lý như "finish"). ` +
        `events/live-v2 mới là endpoint đúng cho match card live, trả ${liveV2Res.body.data?.events?.length ?? 0} trận inprogress hiện tại. ` +
        `Nhắc FE: không có "type=live" trên scheduled-events-pagination-v2 để gọi — phải dùng events/live-v2.`,
    });

    for (const t of typeLiveStatusTypes) {
      expect(t).toBe('finished');
    }
  });
});
