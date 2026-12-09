/**
 * US-6377 — Bao phủ ĐA LOCALE.
 *
 * Trạng thái staging tại 2026-11-19:
 *   Có config riêng : BR, GB, DE, US, VN
 *   Fallback US     : ES, PT, IT, FR, ID, IN, TR, MY, BN, HR, NL, PL, GR, AE,
 *                     KR, TH, CN, JP, PH, SG, RU, UA, SA, OTH
 *
 * Spec này KHÔNG hardcode "locale X phải fallback" (admin có thể thêm config bất cứ lúc nào —
 * VN đã được thêm ngay trong lúc test ngày 19/11). Thay vào đó kiểm tra các bất biến:
 *   - resolved_locale ∈ { locale gửi lên, 'US' }
 *   - locale fallback phải trả config GIỐNG HỆT US
 *   - locale có config riêng vẫn phải thoả mọi ràng buộc dữ liệu (1-5 môn, không trùng, slug hợp lệ)
 *   - PUT ghi/đọc độc lập theo từng locale
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const BASE = 'https://opta-api.uniscore.vn';
const MULTI_SPORT = '/api/v2/multi-sport';
const PREFERENCE = '/api/v2/multi-sport/preference';

const TOKEN = process.env.US6377_TOKEN || '';
const USER_ID = process.env.US6377_USER_ID || '';

/** Nhóm locale ưu tiên trong admin dropdown (có cờ). */
const PRIORITY_LOCALES = [
  'BR', 'GB', 'DE', 'ES', 'PT', 'IT', 'FR', 'ID', 'IN', 'TR', 'MY', 'BN', 'HR',
  'NL', 'PL', 'GR', 'AE', 'KR', 'TH', 'CN', 'JP', 'PH', 'SG', 'RU', 'UA', 'US', 'VN', 'SA', 'OTH',
];

const ALL_SPORTS = [
  'football', 'basketball', 'tennis', 'volleyball', 'badminton', 'baseball',
  'am_football', 'cricket', 'hockey', 'table_tennis', 'snooker',
];

async function getConfig(request: APIRequestContext, locale: string, auth = false) {
  const headers = auth ? { 'access-token': TOKEN, 'user-id': USER_ID } : {};
  const res = await request.get(`${BASE}${MULTI_SPORT}?locale=${locale}`, { headers });
  return { status: res.status(), body: await res.json() };
}

test.describe('US-6377 · Đa locale · bất biến dữ liệu', () => {
  test.setTimeout(120_000);

  test('ML-01: mọi locale trả 200 và resolved_locale hợp lệ', async ({ request }) => {
    for (const locale of PRIORITY_LOCALES) {
      const { status, body } = await getConfig(request, locale);
      expect(status, `locale=${locale}`).toBe(200);
      const resolved = body.data.resolved_locale;
      expect([locale, 'US'], `locale=${locale} resolved thành "${resolved}" — phải là chính nó hoặc US`)
        .toContain(resolved);
    }
  });

  test('ML-02: locale fallback trả config giống hệt US', async ({ request }) => {
    const us = (await getConfig(request, 'US')).body.data;
    let fallbackCount = 0;
    for (const locale of PRIORITY_LOCALES) {
      const d = (await getConfig(request, locale)).body.data;
      if (d.resolved_locale !== 'US' || locale === 'US') continue;
      fallbackCount++;
      expect(d.home_sports, `${locale} fallback US nhưng home_sports khác US`).toEqual(us.home_sports);
      expect(d.other_sports, `${locale} fallback US nhưng other_sports khác US`).toEqual(us.other_sports);
      expect(d.admin_enabled, `${locale} fallback US nhưng admin_enabled khác US`).toBe(us.admin_enabled);
    }
    expect(fallbackCount, 'phải có ít nhất 1 locale fallback để kiểm chứng').toBeGreaterThan(0);
    console.log(`Đã kiểm ${fallbackCount} locale fallback US`);
  });

  test('ML-03: mọi locale đều thoả ràng buộc dữ liệu (1-5 môn home, slug hợp lệ, không trùng)', async ({ request }) => {
    const withOwnConfig: string[] = [];
    for (const locale of PRIORITY_LOCALES) {
      const d = (await getConfig(request, locale)).body.data;
      if (d.resolved_locale === locale) withOwnConfig.push(locale);

      expect(d.home_sports.length, `${locale}: home_sports phải 1-5 môn`).toBeGreaterThanOrEqual(1);
      expect(d.home_sports.length, `${locale}: home_sports phải 1-5 môn`).toBeLessThanOrEqual(5);

      const all = [...d.home_sports, ...d.other_sports];
      expect(new Set(all).size, `${locale}: có môn trùng giữa home và other`).toBe(all.length);
      for (const s of all) {
        expect(ALL_SPORTS, `${locale}: slug lạ "${s}"`).toContain(s);
      }
      expect(typeof d.admin_enabled, `${locale}: admin_enabled phải boolean`).toBe('boolean');
      expect(['admin_default', 'user_preference'], `${locale}: source không hợp lệ`).toContain(d.source);
    }
    console.log('Locale có config riêng:', withOwnConfig.join(', '));
  });

  test('ML-04: guest ở mọi locale luôn nhận source=admin_default, enabled=false', async ({ request }) => {
    for (const locale of PRIORITY_LOCALES) {
      const d = (await getConfig(request, locale)).body.data;
      expect(d.source, `${locale}: guest phải nhận admin_default`).toBe('admin_default');
      expect(d.enabled, `${locale}: guest phải có enabled=false`).toBe(false);
    }
  });
});

test.describe('US-6377 · Đa locale · PUT preference theo từng locale', () => {
  test.skip(!TOKEN || !USER_ID, 'Cần US6377_TOKEN và US6377_USER_ID');
  test.setTimeout(120_000);

  // chỉ test trên locale có config riêng, mỗi locale lưu preference độc lập
  const TARGETS = ['US', 'GB', 'VN'];
  const originals: Record<string, any> = {};

  test.beforeAll(async ({ request }) => {
    for (const loc of TARGETS) {
      originals[loc] = (await getConfig(request, loc, true)).body.data;
    }
  });

  test.afterAll(async ({ request }) => {
    for (const loc of TARGETS) {
      const o = originals[loc];
      if (!o) continue;
      await request.put(`${BASE}${PREFERENCE}?locale=${loc}`, {
        headers: { 'Content-Type': 'application/json', 'access-token': TOKEN, 'user-id': USER_ID },
        data: { enabled: o.enabled, home_sports: o.home_sports, other_sports: o.other_sports },
      });
    }
  });

  /**
   * [BUG] Phát hiện 2026-11-19: preference KHÔNG lưu tách theo locale.
   *
   * Spec mô tả endpoint nhận `?locale=` cho cả GET lẫn PUT, hàm ý mỗi locale giữ
   * một tùy chỉnh riêng. Thực tế BE lưu CHUNG một preference cho user, bất kể locale:
   *
   *   PUT /preference?locale=VN  home=[volleyball, tennis]
   *   -> GET ?locale=VN : [volleyball, tennis]
   *   -> GET ?locale=US : [volleyball, tennis]   ← bị đổi theo, lẽ ra giữ nguyên
   *   -> GET ?locale=GB : [tennis]               ← đổi theo, lọc bớt môn không khả dụng ở GB
   *   -> GET ?locale=DE : [tennis]               ← đổi theo
   *
   * Hệ quả: user đổi thứ tự môn khi đang ở VN thì cấu hình lúc truy cập từ US/GB/DE
   * cũng bị ghi đè. Với locale có danh sách môn hẹp hơn, các môn không khả dụng bị
   * cắt bỏ âm thầm (VN 2 môn -> GB còn 1 môn).
   *
   * Test này GHI NHẬN hiện trạng (expect bị lẫn). Khi BE tách preference theo locale,
   * test sẽ fail và cần đảo lại assertion.
   */
  test('ML-PUT-01 [BUG]: preference bị dùng chung cho mọi locale, không tách riêng', async ({ request }) => {
    const readHome = async (loc: string) => (await getConfig(request, loc, true)).body.data.home_sports;

    // ghi preference ở US
    const usHome = ['football', 'basketball'];
    const usData = (await getConfig(request, 'US')).body.data;
    const usAvailable = [...usData.home_sports, ...usData.other_sports];
    const putUs = await request.put(`${BASE}${PREFERENCE}?locale=US`, {
      headers: { 'Content-Type': 'application/json', 'access-token': TOKEN, 'user-id': USER_ID },
      data: { enabled: true, home_sports: usHome, other_sports: usAvailable.filter((s) => !usHome.includes(s)) },
    });
    expect(putUs.status()).toBe(200);
    expect(await readHome('US')).toEqual(usHome);

    // ghi preference KHÁC ở GB
    const gbHome = ['football', 'basketball', 'badminton'];
    const gbData = (await getConfig(request, 'GB')).body.data;
    const gbAvailable = [...gbData.home_sports, ...gbData.other_sports];
    const putGb = await request.put(`${BASE}${PREFERENCE}?locale=GB`, {
      headers: { 'Content-Type': 'application/json', 'access-token': TOKEN, 'user-id': USER_ID },
      data: { enabled: true, home_sports: gbHome, other_sports: gbAvailable.filter((s) => !gbHome.includes(s)) },
    });
    expect(putGb.status()).toBe(200);

    // BUG: US bị ghi đè theo GB thay vì giữ ['football','basketball']
    const usAfter = await readHome('US');
    expect(
      usAfter,
      'Nếu test này fail nghĩa là BE ĐÃ tách preference theo locale — cập nhật lại assertion',
    ).toEqual(gbHome);
    console.log(`[BUG] PUT GB=${JSON.stringify(gbHome)} làm US đổi từ ${JSON.stringify(usHome)} thành ${JSON.stringify(usAfter)}`);
  });

  test('ML-PUT-03: gửi môn không khả dụng ở locale đó => 422 (vd volleyball ở GB)', async ({ request }) => {
    const gb = (await getConfig(request, 'GB')).body.data;
    const available = [...gb.home_sports, ...gb.other_sports];
    const notAvailable = ALL_SPORTS.find((s) => !available.includes(s));
    expect(notAvailable, 'GB phải có ít nhất 1 môn không khả dụng để test').toBeTruthy();

    const res = await request.put(`${BASE}${PREFERENCE}?locale=GB`, {
      headers: { 'Content-Type': 'application/json', 'access-token': TOKEN, 'user-id': USER_ID },
      data: { enabled: true, home_sports: ['football'], other_sports: [notAvailable!] },
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors.other_sports).toContain(`"${notAvailable}" is not an available sport`);
  });

  test('ML-PUT-02: locale fallback dùng chung preference với US', async ({ request }) => {
    // ghi preference cho US
    const home = ['basketball', 'tennis'];
    await request.put(`${BASE}${PREFERENCE}?locale=US`, {
      headers: { 'Content-Type': 'application/json', 'access-token': TOKEN, 'user-id': USER_ID },
      data: { enabled: true, home_sports: home, other_sports: ALL_SPORTS.filter((s) => !home.includes(s)) },
    });

    // một locale fallback phải thấy đúng preference đó (vì resolved_locale = US)
    const fb = (await getConfig(request, 'JP', true)).body.data;
    expect(fb.resolved_locale).toBe('US');
    expect(fb.home_sports, 'locale fallback phải dùng chung preference của US').toEqual(home);
  });
});
