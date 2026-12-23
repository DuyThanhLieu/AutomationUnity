/**
 * UTD-1314 — [API] Viết service translate.
 *
 * Endpoint (tìm qua network capture từ staging.uniscore.vn):
 *   GET https://opta-api.uniscore.vn/api/v2/locale/{lang}
 *   Response header xác nhận service: x-served-by: uniscore-translation
 *
 * Yêu cầu trong spec và trạng thái thực tế (19/11/2026):
 *   1. Cập nhật thêm / update key liên tục          → ĐẠT (có bằng chứng snapshot khác nhau)
 *   2. Tách theo locale riêng cho từng môn           → CHƯA CÓ (mọi path đều trả full 336KB)
 *   3. Cutoff version (v2 camelCase, v3 snake_case)  → CHƯA CÓ (không có path/param version)
 *   4. Đủ nhẹ để app bật là có dịch sẵn              → ĐẠT (gzip, ~138ms)
 *   5. WEB: trả 304 nếu server không cập nhật        → CHƯA CÓ (không ETag/Last-Modified)
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const BASE = 'https://opta-api.uniscore.vn/api/v2';
const LOCALE = (lang: string) => `${BASE}/locale/${lang}`;

const LOCALES = ['en', 'vi', 'th', 'ko', 'ja', 'zh', 'id', 'pt', 'es', 'fr', 'de', 'ru', 'tr', 'ar', 'hi'];

async function getLocale(request: APIRequestContext, lang: string) {
  const res = await request.get(LOCALE(lang));
  let body: any = null;
  try { body = await res.json(); } catch { /* non-JSON */ }
  return { status: res.status(), headers: res.headers(), body, data: body?.data ?? {} };
}

test.describe('UTD-1314 · Cấu trúc & nội dung', () => {
  test.setTimeout(120_000);

  test('TR-01: endpoint trả 200, đúng service translate, cấu trúc chuẩn', async ({ request }) => {
    const { status, headers, body, data } = await getLocale(request, 'en');
    expect(status).toBe(200);
    expect(headers['x-served-by'], 'phải do service uniscore-translation phục vụ').toContain('uniscore-translation');
    for (const k of ['code', 'error_code', 'message', 'data']) expect(body).toHaveProperty(k);
    expect(Object.keys(data).length, 'phải có vài nghìn key dịch').toBeGreaterThan(6000);
  });

  test('TR-02: 15 locale đều hoạt động và có CÙNG tập key', async ({ request }) => {
    const en = await getLocale(request, 'en');
    const baseKeys = Object.keys(en.data).sort().join('|');
    for (const lang of LOCALES) {
      const r = await getLocale(request, lang);
      expect(r.status, `locale=${lang}`).toBe(200);
      expect(
        Object.keys(r.data).sort().join('|'),
        `locale=${lang} có tập key khác en (${Object.keys(r.data).length} vs ${Object.keys(en.data).length})`,
      ).toBe(baseKeys);
    }
  });

  test('TR-03: nội dung thực sự được dịch, không phải copy tiếng Anh', async ({ request }) => {
    const en = await getLocale(request, 'en');
    const keys = Object.keys(en.data);
    for (const lang of ['vi', 'th', 'ko', 'ja', 'zh']) {
      const d = (await getLocale(request, lang)).data;
      const sameAsEn = keys.filter((k) => d[k] === en.data[k]).length;
      const ratio = sameAsEn / keys.length;
      expect(ratio, `locale=${lang}: ${(ratio * 100).toFixed(1)}% key giống hệt EN — nghi chưa dịch`).toBeLessThan(0.15);
      const empty = keys.filter((k) => !d[k] || String(d[k]).trim() === '');
      expect(empty.length, `locale=${lang} có ${empty.length} key rỗng`).toBe(0);
    }
  });

  test('TR-04: locale không hợp lệ fallback EN, không lỗi 5xx', async ({ request }) => {
    for (const lang of ['xx', 'EN', 'En', 'vi-VN', 'en-US', 'null']) {
      const r = await getLocale(request, lang);
      expect(r.status, `locale=${lang}`).toBe(200);
      expect(Object.keys(r.data).length).toBeGreaterThan(6000);
    }
  });

  test('TR-05: chỉ hỗ trợ GET, method khác trả 405', async ({ request }) => {
    for (const method of ['post', 'put', 'delete'] as const) {
      const res = await request[method](LOCALE('en'));
      expect(res.status(), `${method.toUpperCase()} phải bị từ chối`).toBe(405);
    }
  });
});

test.describe('UTD-1314 · Hiệu năng (yêu cầu "đủ nhẹ")', () => {
  test('TR-06: bật gzip và phản hồi dưới 2 giây', async ({ request }) => {
    const t0 = Date.now();
    const res = await request.get(LOCALE('en'));
    const text = await res.text();
    const elapsed = Date.now() - t0;

    expect(res.status()).toBe(200);
    expect(res.headers()['content-encoding'], 'phải nén gzip để giảm tải cho app').toBe('gzip');
    expect(elapsed, `mất ${elapsed}ms — quá chậm cho màn khởi động app`).toBeLessThan(2000);
    console.log(`Kích thước sau giải nén: ${(text.length / 1024).toFixed(0)}KB, thời gian: ${elapsed}ms`);
  });

  test('TR-07: nội dung ổn định giữa các lần gọi', async ({ request }) => {
    const snaps: string[] = [];
    for (let i = 0; i < 3; i++) {
      const { data } = await getLocale(request, 'en');
      snaps.push(Object.keys(data).sort().join('|'));
    }
    expect(snaps[0]).toBe(snaps[1]);
    expect(snaps[1]).toBe(snaps[2]);
  });
});

test.describe('UTD-1314 · [THIẾU] Yêu cầu chưa được triển khai', () => {
  test.setTimeout(120_000);

  /**
   * Spec: "Về WEB thì có trả thêm trường 304 để khỏi trả response body nếu server không cập nhật."
   * Thực tế: không có ETag, không có Last-Modified, If-Modified-Since bị bỏ qua.
   */
  test('TR-GAP-01 [THIẾU]: chưa hỗ trợ 304 Not Modified', async ({ request }) => {
    const first = await request.get(LOCALE('en'));
    const h = first.headers();
    expect(h['etag'], 'nếu test này fail nghĩa là ĐÃ có ETag — cập nhật lại assertion').toBeUndefined();
    expect(h['last-modified'], 'nếu fail nghĩa là ĐÃ có Last-Modified').toBeUndefined();

    const second = await request.get(LOCALE('en'), {
      headers: { 'If-Modified-Since': 'Wed, 19 Nov 2036 00:00:00 GMT' },
    });
    expect(second.status(), 'nếu trả 304 nghĩa là đã làm xong — cập nhật lại assertion').toBe(200);
    const body = await second.text();
    expect(body.length, 'vẫn trả full body dù client báo đã có bản cache').toBeGreaterThan(100_000);
  });

  /**
   * Spec: "Có thể tách ra thành nhiều phần như locale riêng để giảm response size
   *        cho Basketball, Football, Tennis,..."
   * Thực tế: mọi biến thể path/query đều trả nguyên 336KB.
   */
  test('TR-GAP-02 [THIẾU]: chưa tách locale theo môn thể thao', async ({ request }) => {
    const full = await request.get(LOCALE('en'));
    const fullSize = (await full.text()).length;

    // path con theo môn: không tồn tại
    for (const sport of ['football', 'basketball', 'tennis']) {
      const res = await request.get(`${BASE}/locale/en/${sport}`);
      expect(res.status(), `/locale/en/${sport} — nếu trả 200 nghĩa là đã làm xong`).toBe(404);
    }

    // query param: bị bỏ qua, vẫn trả full
    for (const q of ['sport=football', 'scope=football']) {
      const res = await request.get(`${LOCALE('en')}?${q}`);
      const size = (await res.text()).length;
      expect(size, `?${q} vẫn trả full ${fullSize}B — chưa lọc theo môn`).toBe(fullSize);
    }
  });

  /**
   * Spec: "Có thể dễ dàng cutoff version ví dụ như v2 thì key dùng camelCase,
   *        v3 thì dùng snake_case."
   * Thực tế: không có cơ chế version; key hiện tại gần như toàn snake_case.
   */
  test('TR-GAP-03 [THIẾU]: chưa có cơ chế cutoff version', async ({ request }) => {
    for (const p of [`${BASE}/v3/locale/en`, `${BASE}/locale/v3/en`]) {
      const res = await request.get(p);
      expect(res.status(), `${p} — nếu trả 200 nghĩa là đã có version mới`).toBe(404);
    }

    const { data } = await getLocale(request, 'en');
    const keys = Object.keys(data);
    const snake = keys.filter((k) => k.includes('_')).length;
    const camel = keys.filter((k) => /[a-z][A-Z]/.test(k)).length;
    console.log(`Naming hiện tại: snake_case=${snake}, camelCase=${camel} / tổng ${keys.length}`);
    expect(snake, 'key hiện tại chủ yếu snake_case').toBeGreaterThan(camel * 10);
  });
});
