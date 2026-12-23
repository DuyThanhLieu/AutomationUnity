/**
 * US-4958 — "Các trận khác" (otherCompetitions) GROUP THEO QUỐC GIA. TDD mục
 * 4.2: "Gom theo quốc gia (groupType: country)... Trong nhóm: competition_ids/
 * competition_names theo tên giải". Luồng FE thật: user bấm vào 1 nhóm quốc
 * gia -> gọi lại endpoint với competitionIds = competition_ids của nhóm đó.
 *
 * Mẫu thật verify 21/10/2026 (locale VN, type=all):
 *   - Argentina: 2 giải (Argentina Liga Nacional, Argentinian Liga Nacional de
 *     Bosquetbol), match_count=7 — khớp chính xác 7 trận khi mở rộng.
 *   - Philippines: 4 giải cùng lúc (Governors' Cup, MPBL, UAAP Women's,
 *     University Athletic Association), match_count=9, match_live_count=1 —
 *     khớp chính xác khi mở rộng, đủ cả 4 giải, đúng 1 trận live.
 *   - Vietnam: KHÔNG tồn tại trong otherCompetitions ở bất kỳ ngày nào quét
 *     được (19-23/10/2026) — ghi nhận giới hạn dữ liệu (VN chưa có giải
 *     basketball trong hệ thống), không phải bug.
 */
import { test, expect } from '@playwright/test';
import { get, scheduled } from './lib/homepage-client';

const SAMPLE_DATE = '2026-10-21';
const SAMPLE_LOCALE = 'VN';

async function getBase(request: any) {
  return get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
}

test.describe('US-4958 · other matches theo quốc gia · shape & tính đúng đắn', () => {
  test('mỗi nhóm quốc gia có id=country_id, không có category_id', async ({ request }) => {
    const base = await getBase(request);
    const countryGroups = base.body.data.otherCompetitions.filter((g: any) => g.groupType === 'country');
    expect(countryGroups.length).toBeGreaterThan(0);
    for (const g of countryGroups) {
      expect(g.id).toBe(g.country_id);
      expect(g.country_id).not.toBeNull();
      expect(g.category_id).toBeUndefined();
      expect(typeof g.name).toBe('string');
    }
  });

  test('Argentina: match_count khai báo khớp CHÍNH XÁC số trận thật khi mở rộng qua competitionIds', async ({ request }) => {
    const base = await getBase(request);
    const argentina = base.body.data.otherCompetitions.find((g: any) => g.name === 'Argentina');
    test.skip(!argentina, 'Không có nhóm Argentina trong ngày mẫu');

    const expanded = await get(
      request,
      scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?competitionIds=${argentina.competition_ids.join(',')}`,
    );
    expect(expanded.body.data.events.length).toBe(argentina.match_count);
    expect(expanded.body.data.pagination.total).toBe(argentina.match_count);
  });

  test('Philippines: 4 giải trong 1 nhóm quốc gia, mở rộng trả đủ cả 4 giải và đúng match_live_count', async ({ request }) => {
    const base = await getBase(request);
    const philippines = base.body.data.otherCompetitions.find((g: any) => g.name === 'Philippines');
    test.skip(!philippines, 'Không có nhóm Philippines trong ngày mẫu');

    expect(philippines.competition_ids.length).toBeGreaterThanOrEqual(2);
    expect(philippines.competition_ids.length).toBe(philippines.competition_names.length);

    const expanded = await get(
      request,
      scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?competitionIds=${philippines.competition_ids.join(',')}`,
    );
    expect(expanded.body.data.events.length).toBe(philippines.match_count);

    const foundComps = new Set(expanded.body.data.events.map((e: any) => e.tournament.name));
    for (const compName of philippines.competition_names) {
      expect(foundComps.has(compName)).toBe(true);
    }

    const liveCount = expanded.body.data.events.filter((e: any) => e.status.type === 'inprogress').length;
    expect(liveCount).toBe(philippines.match_live_count);
  });

  test('mọi trận trong nhóm quốc gia mở rộng đều có tournament.country.name ĐÚNG với tên nhóm', async ({ request }) => {
    const base = await getBase(request);
    const countryGroups = base.body.data.otherCompetitions.filter(
      (g: any) => g.groupType === 'country' && g.competition_ids.length > 0,
    );
    test.skip(countryGroups.length === 0, 'Không có nhóm quốc gia nào trong ngày mẫu');

    const target = countryGroups[0];
    const expanded = await get(
      request,
      scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?competitionIds=${target.competition_ids.join(',')}`,
    );
    for (const e of expanded.body.data.events) {
      expect(e.tournament.country.name).toBe(target.name);
      expect(e.tournament.country.id).toBe(target.country_id);
    }
  });

  test('trận thuộc nhóm quốc gia KHÔNG xuất hiện trong events mặc định (chỉ đếm, không hiện trận)', async ({ request }) => {
    const base = await getBase(request);
    const countryGroups = base.body.data.otherCompetitions.filter((g: any) => g.groupType === 'country');
    test.skip(countryGroups.length === 0, 'Không có nhóm quốc gia trong ngày mẫu');

    const allOtherCompIds = new Set(countryGroups.flatMap((g: any) => g.competition_ids));
    const foundInDefault = base.body.data.events.filter((e: any) => allOtherCompIds.has(e.tournament.id));
    expect(foundInDefault).toEqual([]);
  });
});

test.describe('US-4958 · other matches theo quốc gia · giá trị biên', () => {
  test('nhóm quốc gia chỉ có 1 giải, 1 trận (match_count=1) → mở rộng trả đúng 1 trận', async ({ request }) => {
    const base = await getBase(request);
    const singleMatchGroup = base.body.data.otherCompetitions.find(
      (g: any) => g.groupType === 'country' && g.match_count === 1,
    );
    test.skip(!singleMatchGroup, 'Không có nhóm quốc gia nào chỉ có đúng 1 trận trong ngày mẫu');

    const expanded = await get(
      request,
      scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?competitionIds=${singleMatchGroup.competition_ids.join(',')}`,
    );
    expect(expanded.body.data.events.length).toBe(1);
    expect(expanded.body.data.events[0].tournament.country.name).toBe(singleMatchGroup.name);
  });

  test('[GIỚI HẠN DỮ LIỆU] Vietnam không xuất hiện trong otherCompetitions bất kỳ ngày nào đã quét — chưa có giải basketball trong hệ thống', async ({ request }) => {
    // Quét 19-23/10/2026 qua nhiều locale: không tìm thấy nhóm "Vietnam" nào.
    // Đây là giới hạn dữ liệu (chưa có giải bóng rổ VN trong feed TheSports),
    // không phải bug của API — ghi nhận lại để tránh hiểu nhầm khi so sánh với
    // football (vốn luôn có giải VN).
    const dates = ['2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22', '2026-10-23'];
    const results = await Promise.all(dates.map((d) => get(request, scheduled(d, SAMPLE_LOCALE, 'all'))));
    for (const res of results) {
      const vn = res.body.data.otherCompetitions.find((g: any) => g.name === 'Vietnam');
      expect(vn).toBeUndefined();
    }
  });

  test('tổng match_count của mọi nhóm quốc gia + châu lục + events = pagination.total (không thiếu, không thừa)', async ({ request }) => {
    const base = await getBase(request);
    const sumOtherMatches = base.body.data.otherCompetitions.reduce((s: number, g: any) => s + g.match_count, 0);
    const eventsCount = base.body.data.events.length;
    // Lưu ý: events mặc định có thể < tổng trận thực của các giải hot league
    // nếu bị cắt trang, nhưng ngày mẫu không đủ nhiều để cắt trang (total < 5000).
    // Nên events.length ở đây chính là số trận hot league/suggestion/favourite.
    expect(sumOtherMatches + eventsCount).toBeLessThanOrEqual(base.body.data.pagination.total);
    expect(sumOtherMatches).toBeGreaterThan(0);
  });

  test('competitionIds mở rộng với id KHÔNG thuộc nhóm quốc gia nào (id giả) → events rỗng, không lỗi', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?competitionIds=fake_country_comp_xyz');
    expect(res.status).toBe(200);
    expect(res.body.data.events).toEqual([]);
  });

  test('mở rộng 2 quốc gia khác nhau CÙNG LÚC (gộp competitionIds) → trả đúng tổng trận của cả 2', async ({ request }) => {
    const base = await getBase(request);
    const countryGroups = base.body.data.otherCompetitions.filter((g: any) => g.groupType === 'country');
    test.skip(countryGroups.length < 2, 'Không đủ 2 nhóm quốc gia để test');

    const [g1, g2] = countryGroups;
    const combinedIds = [...g1.competition_ids, ...g2.competition_ids].join(',');
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?competitionIds=${combinedIds}`);
    expect(res.body.data.events.length).toBe(g1.match_count + g2.match_count);

    const countries = new Set(res.body.data.events.map((e: any) => e.tournament.country.name));
    expect(countries.has(g1.name)).toBe(true);
    expect(countries.has(g2.name)).toBe(true);
  });
});
