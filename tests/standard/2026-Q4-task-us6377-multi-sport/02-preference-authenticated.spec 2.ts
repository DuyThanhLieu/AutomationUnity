/**
 * US-6377 — PUT /multi-sport/preference với token thật.
 * Bổ sung cho 01-multi-sport-api.spec.ts (phần không cần đăng nhập).
 *
 * TOKEN: đọc từ env US6377_TOKEN / US6377_USER_ID. Nếu thiếu, cả describe bị skip
 * (không hardcode token vào repo).
 *   US6377_TOKEN=<jwt> US6377_USER_ID=<id> npx playwright test tests/standard/2026-Q4-task-us6377-multi-sport/
 *
 * AN TOÀN: spec này GHI dữ liệu thật của user. beforeAll lưu trạng thái gốc,
 * afterAll khôi phục lại nguyên trạng.
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const BASE = 'https://opta-api.uniscore.vn';
const MULTI_SPORT = '/api/v2/multi-sport';
const PREFERENCE = '/api/v2/multi-sport/preference';

const TOKEN = process.env.US6377_TOKEN || '';
const USER_ID = process.env.US6377_USER_ID || '';

const ALL_SPORTS = [
  'football', 'basketball', 'tennis', 'volleyball', 'badminton', 'baseball',
  'am_football', 'cricket', 'hockey', 'table_tennis', 'snooker',
];

function authHeaders() {
  return { 'Content-Type': 'application/json', 'access-token': TOKEN, 'user-id': USER_ID };
}

async function putPreference(request: APIRequestContext, data: unknown, locale = 'VN') {
  const res = await request.put(`${BASE}${PREFERENCE}?locale=${locale}`, {
    headers: authHeaders(),
    data: data as any,
  });
  let body: any = null;
  try { body = await res.json(); } catch { /* non-JSON */ }
  return { status: res.status(), body };
}

async function getConfig(request: APIRequestContext, locale = 'VN') {
  const res = await request.get(`${BASE}${MULTI_SPORT}?locale=${locale}`, {
    headers: { 'access-token': TOKEN, 'user-id': USER_ID },
  });
  return { status: res.status(), body: await res.json() };
}

test.describe('US-6377 · PUT preference (cần token thật)', () => {
  test.skip(!TOKEN || !USER_ID, 'Cần US6377_TOKEN và US6377_USER_ID để chạy');

  let original: any = null;

  test.beforeAll(async ({ request }) => {
    const { body } = await getConfig(request);
    original = body.data;
  });

  test.afterAll(async ({ request }) => {
    if (!original) return;
    await putPreference(request, {
      enabled: original.enabled,
      home_sports: original.home_sports,
      other_sports: original.other_sports,
    });
  });

  test('PUT-OK-01: lưu thành công, giữ đúng thứ tự home_sports đã gửi', async ({ request }) => {
    const payload = {
      enabled: true,
      home_sports: ['tennis', 'football', 'basketball'],
      other_sports: ALL_SPORTS.filter((s) => !['tennis', 'football', 'basketball'].includes(s)),
    };
    const put = await putPreference(request, payload);
    expect(put.status).toBe(200);
    expect(put.body.data.source).toBe('user_preference');
    expect(put.body.data.home_sports).toEqual(payload.home_sports);

    // đọc lại phải thấy đúng dữ liệu vừa lưu
    const get = await getConfig(request);
    expect(get.body.data.source).toBe('user_preference');
    expect(get.body.data.enabled).toBe(true);
    expect(get.body.data.home_sports).toEqual(payload.home_sports);
  });

  test('PUT-OK-02: enabled=false vẫn giữ nguyên danh sách môn', async ({ request }) => {
    const homes = ['tennis', 'football', 'basketball'];
    await putPreference(request, {
      enabled: false,
      home_sports: homes,
      other_sports: ALL_SPORTS.filter((s) => !homes.includes(s)),
    });
    const get = await getConfig(request);
    expect(get.body.data.enabled).toBe(false);
    expect(get.body.data.home_sports).toEqual(homes);
  });

  test('PUT-OK-03: biên 1 môn và 5 môn đều hợp lệ', async ({ request }) => {
    const one = await putPreference(request, {
      enabled: true, home_sports: ['football'], other_sports: ALL_SPORTS.filter((s) => s !== 'football'),
    });
    expect(one.status).toBe(200);
    expect(one.body.data.home_sports).toEqual(['football']);

    const five = ['football', 'basketball', 'tennis', 'volleyball', 'badminton'];
    const res = await putPreference(request, {
      enabled: true, home_sports: five, other_sports: ALL_SPORTS.filter((s) => !five.includes(s)),
    });
    expect(res.status).toBe(200);
    expect(res.body.data.home_sports).toEqual(five);
  });

  test('PUT-OK-04: môn bị bỏ khỏi cả 2 list được BE tự bổ sung lại vào other_sports', async ({ request }) => {
    const res = await putPreference(request, { enabled: true, home_sports: ['football'], other_sports: [] });
    expect(res.status).toBe(200);
    const all = [...res.body.data.home_sports, ...res.body.data.other_sports];
    for (const s of ALL_SPORTS) {
      expect(all, `môn ${s} bị mất khỏi cả 2 list`).toContain(s);
    }
  });
});

test.describe('US-6377 · PUT preference · validation 422/400', () => {
  test.skip(!TOKEN || !USER_ID, 'Cần US6377_TOKEN và US6377_USER_ID để chạy');

  const cases422: Array<[string, unknown, string]> = [
    ['home_sports rỗng', { enabled: true, home_sports: [], other_sports: ['tennis'] }, 'home_sports'],
    ['home_sports 6 môn', { enabled: true, home_sports: ['football', 'basketball', 'tennis', 'badminton', 'baseball', 'cricket'], other_sports: [] }, 'home_sports'],
    ['trùng môn trong home_sports', { enabled: true, home_sports: ['football', 'football'], other_sports: [] }, 'home_sports'],
    ['trùng môn giữa 2 list', { enabled: true, home_sports: ['football'], other_sports: ['football'] }, 'other_sports'],
    ['môn không khả dụng', { enabled: true, home_sports: ['quidditch'], other_sports: [] }, 'home_sports'],
    ['thiếu enabled', { home_sports: ['football'], other_sports: [] }, 'enabled'],
    ['thiếu home_sports', { enabled: true, other_sports: [] }, 'home_sports'],
    ['thiếu other_sports', { enabled: true, home_sports: ['football'] }, 'other_sports'],
    ['null cả 3 field', { enabled: null, home_sports: null, other_sports: null }, 'enabled'],
    ['body rỗng {}', {}, 'enabled'],
  ];

  for (const [name, body, errorField] of cases422) {
    test(`422: ${name}`, async ({ request }) => {
      const { status, body: res } = await putPreference(request, body);
      expect(status).toBe(422);
      expect(res.errors, `phải báo lỗi ở field ${errorField}`).toHaveProperty(errorField);
    });
  }

  test('400: body không phải JSON object', async ({ request }) => {
    const res = await request.put(`${BASE}${PREFERENCE}?locale=VN`, {
      headers: authHeaders(),
      data: 'khong-phai-json' as any,
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.statusCode).toBe(400);
    expect(body.message).toContain('Body must be a JSON object');
  });

  test('400: field sai kiểu dữ liệu (enabled là string)', async ({ request }) => {
    const { status } = await putPreference(request, { enabled: 'yes', home_sports: ['football'], other_sports: [] });
    expect(status).toBe(400);
  });
});
