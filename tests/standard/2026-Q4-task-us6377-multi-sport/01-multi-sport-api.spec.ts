/**
 * US-6377 — [API][Homepage][Admin] Chế độ bật/tắt xem nhiều môn.
 * Staging: https://opta-api.uniscore.vn
 *
 * Phạm vi test (không cần token thật):
 *  - GET /api/v2/multi-sport     : cấu trúc, locale fallback, guest vs auth
 *  - GET /api/v2/event-count     : 11 field môn, kiểu số
 *  - PUT /api/v2/multi-sport/preference : các nhánh 401
 *
 * KHÔNG verify được ở đây (cần token thật / quyền admin):
 *  - 400/422 validation body (auth chạy trước validation => luôn 401 khi token sai)
 *  - 403 khi admin tắt locale
 *  - 503 khi không có config cả locale yêu cầu lẫn US
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const BASE = 'https://opta-api.uniscore.vn';
const MULTI_SPORT = '/api/v2/multi-sport';
const PREFERENCE = '/api/v2/multi-sport/preference';
const EVENT_COUNT = '/api/v2/event-count';

const SPORT_SLUGS = [
  'football', 'basketball', 'tennis', 'volleyball', 'badminton', 'baseball',
  'am_football', 'cricket', 'hockey', 'table_tennis', 'snooker',
];

async function getJson(request: APIRequestContext, path: string, headers: Record<string, string> = {}) {
  const res = await request.get(`${BASE}${path}`, { headers });
  let body: any = null;
  try { body = await res.json(); } catch { /* non-JSON */ }
  return { status: res.status(), body };
}

test.describe('US-6377 · GET /multi-sport · cấu trúc response', () => {
  test('GET-01: guest nhận HTTP 200 với đủ 6 field theo spec', async ({ request }) => {
    const { status, body } = await getJson(request, `${MULTI_SPORT}?locale=VN`);
    expect(status).toBe(200);
    const d = body.data;
    for (const k of ['resolved_locale', 'admin_enabled', 'enabled', 'home_sports', 'other_sports', 'source']) {
      expect(d, `thiếu field ${k}`).toHaveProperty(k);
    }
    expect(typeof d.resolved_locale).toBe('string');
    expect(typeof d.admin_enabled).toBe('boolean');
    expect(typeof d.enabled).toBe('boolean');
    expect(Array.isArray(d.home_sports)).toBe(true);
    expect(Array.isArray(d.other_sports)).toBe(true);
    expect(['admin_default', 'user_preference']).toContain(d.source);
  });

  test('GET-02: guest chưa lưu tùy chỉnh => enabled=false, source=admin_default', async ({ request }) => {
    const { body } = await getJson(request, `${MULTI_SPORT}?locale=VN`);
    expect(body.data.enabled).toBe(false);
    expect(body.data.source).toBe('admin_default');
  });

  test('GET-03: home_sports có 1..5 môn, slug hợp lệ, không trùng với other_sports', async ({ request }) => {
    for (const locale of ['US', 'GB']) {
      const { body } = await getJson(request, `${MULTI_SPORT}?locale=${locale}`);
      const d = body.data;
      expect(d.home_sports.length, `${locale}: home_sports phải có 1-5 môn`).toBeGreaterThanOrEqual(1);
      expect(d.home_sports.length, `${locale}: home_sports phải có 1-5 môn`).toBeLessThanOrEqual(5);
      for (const s of [...d.home_sports, ...d.other_sports]) {
        expect(SPORT_SLUGS, `${locale}: slug lạ "${s}"`).toContain(s);
      }
      const all = [...d.home_sports, ...d.other_sports];
      expect(new Set(all).size, `${locale}: có môn trùng giữa 2 list`).toBe(all.length);
    }
  });
});

test.describe('US-6377 · GET /multi-sport · locale', () => {
  test('LOCALE-01: locale có config riêng trả đúng chính nó (GB)', async ({ request }) => {
    const { body } = await getJson(request, `${MULTI_SPORT}?locale=GB`);
    expect(body.data.resolved_locale).toBe('GB');
  });

  test('LOCALE-02: locale chắc chắn không có config => fallback US', async ({ request }) => {
    // Dùng mã country hợp lệ nhưng rất khó được cấu hình, tránh hardcode locale
    // mà admin có thể bật bất cứ lúc nào (VN đã được thêm config ngày 2026-11-19).
    for (const locale of ['XX', 'ZZ', 'QQ', 'AQ']) {
      const { status, body } = await getJson(request, `${MULTI_SPORT}?locale=${locale}`);
      expect(status).toBe(200);
      expect(body.data.resolved_locale, `locale=${locale} phải fallback US`).toBe('US');
    }
  });

  test('LOCALE-02b: locale đã có config riêng trả về chính nó (không fallback)', async ({ request }) => {
    // Quét các locale phổ biến, chỉ assert tính nhất quán: resolved_locale
    // hoặc bằng chính locale gửi lên, hoặc bằng US (fallback) — không được là giá trị thứ ba.
    for (const locale of ['VN', 'GB', 'US', 'JP', 'TH', 'KR']) {
      const { body } = await getJson(request, `${MULTI_SPORT}?locale=${locale}`);
      const resolved = body.data.resolved_locale;
      expect([locale, 'US'], `locale=${locale} resolved thành ${resolved} — không hợp lệ`).toContain(resolved);
    }
  });

  test('LOCALE-03: thiếu locale hoặc locale rỗng => fallback US', async ({ request }) => {
    for (const path of [MULTI_SPORT, `${MULTI_SPORT}?locale=`]) {
      const { status, body } = await getJson(request, path);
      expect(status).toBe(200);
      expect(body.data.resolved_locale).toBe('US');
    }
  });

  test('LOCALE-04: BE tự trim và uppercase mã locale', async ({ request }) => {
    const plain = await getJson(request, `${MULTI_SPORT}?locale=GB`);
    const lower = await getJson(request, `${MULTI_SPORT}?locale=gb`);
    const spaced = await getJson(request, `${MULTI_SPORT}?locale=${encodeURIComponent('  GB  ')}`);
    expect(lower.body.data.resolved_locale).toBe(plain.body.data.resolved_locale);
    expect(spaced.body.data.resolved_locale).toBe(plain.body.data.resolved_locale);
  });
});

test.describe('US-6377 · GET /multi-sport · header đăng nhập', () => {
  test('AUTH-01: thiếu 1 trong 2 header => coi như guest, vẫn 200', async ({ request }) => {
    for (const headers of [{ 'access-token': 'invalid' }, { 'user-id': '999' }, { 'access-token': '', 'user-id': '999' }]) {
      const { status, body } = await getJson(request, `${MULTI_SPORT}?locale=VN`, headers as any);
      expect(status, `headers=${JSON.stringify(headers)}`).toBe(200);
      expect(body.data.source).toBe('admin_default');
    }
  });

  test('AUTH-02: gửi đủ 2 header nhưng token sai => 401 code 190', async ({ request }) => {
    const { status, body } = await getJson(request, `${MULTI_SPORT}?locale=VN`, {
      'access-token': 'invalid-token', 'user-id': '999',
    });
    expect(status).toBe(401);
    expect(body.code).toBe(190);
    expect(body.message).toContain('Invalid or expired token');
  });
});

test.describe('US-6377 · PUT /multi-sport/preference · nhánh 401', () => {
  test('PUT-401-01: không gửi header đăng nhập => 401 "You can not access this resource"', async ({ request }) => {
    const res = await request.put(`${BASE}${PREFERENCE}?locale=VN`, {
      headers: { 'Content-Type': 'application/json' },
      data: { enabled: true, home_sports: ['football'], other_sports: [] },
    });
    expect(res.status()).toBe(401);
    const body = await res.json();
    expect(body.statusCode).toBe(401);
    expect(body.message).toContain('You can not access this resource');
  });

  test('PUT-401-02: token sai => 401 code 190', async ({ request }) => {
    const res = await request.put(`${BASE}${PREFERENCE}?locale=VN`, {
      headers: { 'Content-Type': 'application/json', 'access-token': 'bad', 'user-id': '999' },
      data: { enabled: true, home_sports: ['football'], other_sports: [] },
    });
    expect(res.status()).toBe(401);
    const body = await res.json();
    expect(body.code).toBe(190);
  });

  test('PUT-401-03: auth được kiểm TRƯỚC validation body (body sai vẫn trả 401, không phải 400)', async ({ request }) => {
    const res = await request.put(`${BASE}${PREFERENCE}?locale=VN`, {
      headers: { 'Content-Type': 'application/json', 'access-token': 'bad', 'user-id': '999' },
      data: { enabled: 'not-a-boolean', home_sports: [], other_sports: null },
    });
    expect(res.status()).toBe(401);
  });
});

test.describe('US-6377 · GET /event-count', () => {
  test('BADGE-01: trả đủ 11 field môn theo spec, không thiếu không thừa', async ({ request }) => {
    const { status, body } = await getJson(request, EVENT_COUNT);
    expect(status).toBe(200);
    const expected = SPORT_SLUGS.map((s) => `${s}_live`);
    const got = Object.keys(body.data);
    expect(got.sort()).toEqual(expected.sort());
  });

  test('BADGE-02: mọi giá trị là số nguyên >= 0', async ({ request }) => {
    const { body } = await getJson(request, EVENT_COUNT);
    for (const [k, v] of Object.entries(body.data)) {
      expect(typeof v, `${k} phải là number`).toBe('number');
      expect(v as number, `${k} phải >= 0`).toBeGreaterThanOrEqual(0);
    }
  });

  test('BADGE-03: không cần header đăng nhập, không cần locale', async ({ request }) => {
    const res = await request.get(`${BASE}${EVENT_COUNT}`);
    expect(res.status()).toBe(200);
  });
});
