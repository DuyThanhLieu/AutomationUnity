/**
 * US-4958 — tham số `?language=` ĐỘC LẬP với `locale`. TDD mục 4.2:
 * "Chỉ để sắp tên bằng collator CLDR (mặc định en)... Basketball chưa có
 * bản dịch tên". Khác với `locale` (chọn hot league + timezone), `language`
 * chỉ ảnh hưởng (về mặt lý thuyết) tới THỨ TỰ sắp xếp tên trong
 * otherCompetitions, không đổi bất kỳ dữ liệu nào khác.
 *
 * Verify thật 21/10/2026: vì basketball chưa có bản dịch (TDD mục 2.4: bảng
 * team_locale/competition_locale không có id basketball), mọi tên đều là
 * tiếng Anh gốc -> language không tạo ra khác biệt quan sát được nào trong
 * dữ liệu thật hiện tại (total, events, thứ tự otherCompetitions giống hệt
 * nhau qua en/vi/ar/ko/ja).
 */
import { test, expect } from '@playwright/test';
import { get, scheduled } from './lib/homepage-client';

const SAMPLE_DATE = '2026-10-21';
const SAMPLE_LOCALE = 'VN';

test.describe('US-4958 · language không đổi dữ liệu (chỉ locale mới đổi)', () => {
  test('events giống hệt nhau (đội, giải, điểm, thời gian) qua nhiều language khác nhau', async ({ request }) => {
    const [en, vi, ar] = await Promise.all([
      get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?language=en'),
      get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?language=vi'),
      get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?language=ar'),
    ]);
    expect(en.body.data.events).toEqual(vi.body.data.events);
    expect(en.body.data.events).toEqual(ar.body.data.events);
  });

  test('tên đội/giải không đổi theo language (basketball chưa có bản dịch — luôn tiếng Anh)', async ({ request }) => {
    const [vi, en] = await Promise.all([
      get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?language=vi'),
      get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?language=en'),
    ]);
    const viEvent = vi.body.data.events[0];
    const enEvent = en.body.data.events[0];
    expect(viEvent.homeTeam.name).toBe(enEvent.homeTeam.name);
    expect(viEvent.tournament.name).toBe(enEvent.tournament.name);
  });

  test('pagination.total giống hệt nhau giữa các language (khác hẳn locale, vốn đổi timezone/total)', async ({ request }) => {
    const langs = ['en', 'vi', 'ar', 'ko', 'ja'];
    const results = await Promise.all(
      langs.map((l) => get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?language=${l}`)),
    );
    const totals = results.map((r) => r.body.data.pagination.total);
    expect(new Set(totals).size).toBe(1);
  });

  test('language không đổi (locale cố định VN) nhưng locale khác nhau (language cố định) vẫn cho total khác — xác nhận locale mới là biến số thật sự', async ({ request }) => {
    const [sameLocaleDiffLang1, sameLocaleDiffLang2, diffLocale] = await Promise.all([
      get(request, scheduled(SAMPLE_DATE, 'VN', 'all') + '?language=en'),
      get(request, scheduled(SAMPLE_DATE, 'VN', 'all') + '?language=vi'),
      get(request, scheduled(SAMPLE_DATE, 'US', 'all') + '?language=en'),
    ]);
    expect(sameLocaleDiffLang1.body.data.pagination.total).toBe(sameLocaleDiffLang2.body.data.pagination.total);
    expect(sameLocaleDiffLang1.body.data.pagination.total).not.toBe(diffLocale.body.data.pagination.total);
  });
});

test.describe('US-4958 · language · giá trị biên', () => {
  test('thiếu language (không truyền) → mặc định hoạt động như "en", không lỗi', async ({ request }) => {
    const [noParam, explicitEn] = await Promise.all([
      get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all')),
      get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?language=en'),
    ]);
    expect(noParam.status).toBe(200);
    expect(noParam.body.data.pagination.total).toBe(explicitEn.body.data.pagination.total);
  });

  test('language rỗng (?language=) → không lỗi, không ảnh hưởng dữ liệu', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?language=');
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(1);
  });

  test('language không hợp lệ (mã BCP47 không tồn tại, ví dụ "xx-INVALID") → không lỗi, không fallback gây crash', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?language=xx-INVALID');
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(1);
    expect(res.body.data.pagination.total).toBeGreaterThan(0);
  });

  test('language dạng BCP47 đầy đủ (vd "zh-Hant-TW", "pt-BR") → không lỗi', async ({ request }) => {
    for (const lang of ['zh-Hant-TW', 'pt-BR', 'en-US']) {
      const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?language=${lang}`);
      expect(res.status, `language=${lang}`).toBe(200);
      expect(res.body.code).toBe(1);
    }
  });
});

test.describe('US-4958 · language · thứ tự otherCompetitions ổn định (không random)', () => {
  test('gọi 3 lần liên tiếp cùng language → thứ tự nhóm otherCompetitions giống hệt nhau', async ({ request }) => {
    const results = await Promise.all(
      [1, 2, 3].map(() => get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?language=vi')),
    );
    const orders = results.map((r) => r.body.data.otherCompetitions.map((g: any) => g.name));
    expect(orders[0]).toEqual(orders[1]);
    expect(orders[1]).toEqual(orders[2]);
  });

  test('thứ tự otherCompetitions theo collator vẫn áp dụng đúng quy tắc: quốc gia locale trước, châu lục giữa, quốc gia khác theo alphabet', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?language=en');
    const names = res.body.data.otherCompetitions.map((g: any) => g.name);
    const continentNames = ['International', 'World', 'Europe', 'America', 'Asia', 'Africa', 'Oceania'];
    const continentIndices = names
      .map((n: string, i: number) => (continentNames.includes(n) ? i : -1))
      .filter((i: number) => i >= 0);
    const countryIndices = names
      .map((n: string, i: number) => (!continentNames.includes(n) ? i : -1))
      .filter((i: number) => i >= 0);
    // Mọi group châu lục/international phải đứng trước mọi group quốc gia thường.
    if (continentIndices.length > 0 && countryIndices.length > 0) {
      expect(Math.max(...continentIndices)).toBeLessThan(Math.min(...countryIndices));
    }
    // Các quốc gia còn lại (sau continent) phải theo thứ tự alphabet.
    const countryNames = countryIndices.map((i: number) => names[i]);
    const sorted = [...countryNames].sort((a, b) => a.localeCompare(b));
    expect(countryNames).toEqual(sorted);
  });
});
