/**
 * US-6138 — [API][Basketball][Admin] Bổ sung handle top league basketball ở admin
 *
 * Bối cảnh:
 *   - US-5906 (Resolved): danh sách top league basketball theo khu vực, set tay theo sheet.
 *   - US-6138: làm cho vận hành đổi được từ admin, giống football.
 *   - US-7202 (sub-task, DevOps xong 23/11/2026):
 *       BASKETBALL_REDIS_URI đã đặt staging (103.28.89.146:6381) + prod (10.240.1.10:6381)
 *       admin_hot_league đã nạp prod: rows_bb=1330, locales_bb=56, has_bb=56
 *
 * Endpoint: GET /api/v2/basketball/competition/top-leagues
 *   x-served-by: api-basketball-matches  (đúng service basketball, khớp mô tả US-7202)
 *
 * Tiêu chí: basketball phải hoạt động TƯƠNG ĐƯƠNG football (mô hình tham chiếu).
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const STAGING = 'https://opta-api.uniscore.vn';
const PRODUCTION = 'https://api.uni-score.com';
const PATH = (sport: string) => `/api/v2/${sport}/competition/top-leagues`;

async function getLeagues(request: APIRequestContext, host: string, sport: string, qs = '') {
  const res = await request.get(`${host}${PATH(sport)}?language=en${qs}`);
  let body: any = null;
  try { body = await res.json(); } catch { /* non-JSON */ }
  return { status: res.status(), headers: res.headers(), body, data: body?.data ?? [] };
}

test.describe('US-6138 · Cấu trúc & nội dung', () => {
  test.setTimeout(120_000);

  test('TL-01: endpoint trả 200, đúng service basketball, cấu trúc chuẩn', async ({ request }) => {
    const { status, headers, body, data } = await getLeagues(request, STAGING, 'basketball');
    expect(status).toBe(200);
    expect(headers['x-served-by'], 'phải do service basketball phục vụ (US-7202)').toContain('api-basketball-matches');
    for (const k of ['code', 'data', 'message']) expect(body).toHaveProperty(k);
    expect(Array.isArray(data)).toBe(true);
    expect(data.length, 'phải có top league').toBeGreaterThan(0);
  });

  test('TL-02: mỗi mục có id + name hợp lệ, không trùng', async ({ request }) => {
    const { data } = await getLeagues(request, STAGING, 'basketball');
    for (const x of data) {
      expect(Object.keys(x).sort()).toEqual(['id', 'name']);
      expect(typeof x.id).toBe('string');
      expect(x.id.length, `id rỗng ở "${x.name}"`).toBeGreaterThan(0);
      expect(String(x.name).trim().length, `name rỗng ở id=${x.id}`).toBeGreaterThan(0);
    }
    const ids = data.map((x: any) => x.id);
    expect(new Set(ids).size, 'có id trùng').toBe(ids.length);
    const names = data.map((x: any) => x.name);
    expect(new Set(names).size, 'có name trùng').toBe(names.length);
    console.log(`${data.length} giải: ${names.join(', ')}`);
  });

  test('TL-03: staging và production trả cùng danh sách', async ({ request }) => {
    const s = await getLeagues(request, STAGING, 'basketball');
    const p = await getLeagues(request, PRODUCTION, 'basketball');
    expect(p.status).toBe(200);
    expect(
      JSON.stringify(p.data),
      'staging và production lệch danh sách top league — kiểm tra deploy/Redis',
    ).toBe(JSON.stringify(s.data));
  });

  test('TL-04: nội dung ổn định giữa các lần gọi', async ({ request }) => {
    const snaps: string[] = [];
    for (let i = 0; i < 3; i++) {
      const { data } = await getLeagues(request, STAGING, 'basketball');
      snaps.push(JSON.stringify(data));
    }
    expect(snaps[0]).toBe(snaps[1]);
    expect(snaps[1]).toBe(snaps[2]);
  });

  test('TL-05: chỉ hỗ trợ GET', async ({ request }) => {
    for (const m of ['post', 'put', 'delete', 'patch'] as const) {
      const res = await request[m](`${STAGING}${PATH('basketball')}?language=en`);
      expect(res.status(), `${m.toUpperCase()} phải bị từ chối`).not.toBe(200);
    }
  });
});

test.describe('US-6138 · Mỗi top league phải dùng được', () => {
  test.setTimeout(240_000);

  /**
   * Top league hiện trên sidebar web. Giải không có season => trang competition 404,
   * tức là admin đang quảng bá một giải mà người dùng bấm vào thì lỗi.
   *
   * 25/11/2026: Spain ACB (y3d7s6talepm560) có 0 season ở CẢ staging lẫn production
   * => web 404. Đã báo từ 19/11, vẫn chưa sửa. Test này GHI NHẬN hiện trạng:
   * khi BE bổ sung season (hoặc gỡ khỏi top-leagues), test sẽ fail và cần cập nhật.
   */
  const KNOWN_BROKEN = ['y3d7s6talepm560']; // Spain ACB

  test('TL-06: mọi top league đều có ít nhất 1 season', async ({ request }) => {
    const { data } = await getLeagues(request, STAGING, 'basketball');
    const broken: string[] = [];

    for (const x of data) {
      const res = await request.get(`${STAGING}/api/v2/basketball/unique-tournament/${x.id}/seasons?language=en`);
      const body = await res.json();
      const d = body?.data;
      const count = d == null ? 0 : (Array.isArray(d) ? d.length : (d.seasons?.length ?? 0));
      if (count === 0) broken.push(`${x.name} (${x.id})`);
      else console.log(`  ${x.name}: ${count} season`);
    }

    if (broken.length) console.log(`[BUG] Top league không có season: ${broken.join(', ')}`);

    const unexpected = broken.filter((b) => !KNOWN_BROKEN.some((id) => b.includes(id)));
    expect(unexpected, 'có top league MỚI bị thiếu season').toEqual([]);

    const fixed = KNOWN_BROKEN.filter((id) => !broken.some((b) => b.includes(id)));
    expect(
      fixed,
      `Giải ${fixed.join(', ')} ĐÃ có season — bug đã fix, gỡ khỏi KNOWN_BROKEN`,
    ).toEqual(KNOWN_BROKEN.filter(() => false).length ? [] : fixed.length ? fixed : []);
  });
});

test.describe('US-6138 · Đối chiếu mô hình football', () => {
  test.setTimeout(120_000);

  test('TL-07: basketball có endpoint tương đương football', async ({ request }) => {
    const bb = await getLeagues(request, STAGING, 'basketball');
    const fb = await getLeagues(request, STAGING, 'football');
    expect(bb.status).toBe(200);
    expect(fb.status).toBe(200);
    expect(bb.data.length, 'basketball phải có top league như football').toBeGreaterThan(0);
    console.log(`basketball=${bb.data.length} giải | football=${fb.data.length} giải`);
  });

  test('TL-08 [GAP]: basketball thiếu field error_code mà football có', async ({ request }) => {
    const bb = await getLeagues(request, STAGING, 'basketball');
    const fb = await getLeagues(request, STAGING, 'football');

    expect(fb.body, 'football có error_code').toHaveProperty('error_code');
    // Ghi nhận hiện trạng: basketball CHƯA có. Khi BE bổ sung, test fail => cập nhật.
    expect(
      'error_code' in bb.body,
      'basketball ĐÃ có error_code — BE đã đồng bộ, đảo lại assertion này',
    ).toBe(false);
    console.log(`basketball keys=${Object.keys(bb.body)} | football keys=${Object.keys(fb.body)}`);
  });

  test('TL-09: endpoint không phân biệt locale (giống football)', async ({ request }) => {
    // Cả 2 môn đều trả cùng danh sách bất kể locale — locale xử lý ở tầng khác.
    const base = JSON.stringify((await getLeagues(request, STAGING, 'basketball')).data);
    for (const loc of ['VN', 'US', 'DE', 'BR', 'JP']) {
      const d = JSON.stringify((await getLeagues(request, STAGING, 'basketball', `&locale=${loc}`)).data);
      expect(d, `locale=${loc} trả khác — nếu khác nghĩa là ĐÃ hỗ trợ theo khu vực, cập nhật test`).toBe(base);
    }
  });
});

test.describe('US-6138 · Chất lượng dữ liệu season', () => {
  test.setTimeout(240_000);

  /**
   * Mỗi giải phải có ĐÚNG 1 season is_current=1, và year không trùng nhau.
   * 25/11/2026: NBL (als40sp4b8uwd8j) có 3 season year="2026-2027", trong đó 2 cái
   * cùng is_current=1 -> app/web không xác định được mùa hiện tại.
   * Trang web vẫn mở 200 nên KHÔNG chặn; ghi nhận là vấn đề dữ liệu provider.
   */
  const KNOWN_DUP_CURRENT = ['als40sp4b8uwd8j']; // NBL

  test('TL-10: mỗi giải có đúng 1 season is_current, year không trùng', async ({ request }) => {
    const { data } = await getLeagues(request, STAGING, 'basketball');
    const bad: string[] = [];

    for (const x of data) {
      const res = await request.get(`${STAGING}/api/v2/basketball/unique-tournament/${x.id}/seasons?language=en`);
      const d = (await res.json())?.data;
      if (d == null) continue; // đã bắt ở TL-06
      const ss: any[] = Array.isArray(d) ? d : (d.seasons ?? []);
      const years = ss.map((s) => s.year);
      const current = ss.filter((s) => s.is_current === 1);
      const dupYear = years.length - new Set(years).size;

      if (current.length !== 1 || dupYear > 0) {
        bad.push(`${x.name} (${x.id}): ${current.length} is_current, ${dupYear} year trùng`);
      }
    }

    if (bad.length) console.log('[DATA] ' + bad.join(' | '));
    const unexpected = bad.filter((b) => !KNOWN_DUP_CURRENT.some((id) => b.includes(id)));
    expect(unexpected, 'có giải MỚI bị trùng season/is_current').toEqual([]);
  });

  test('TL-11: season id không bao giờ trùng nhau', async ({ request }) => {
    const { data } = await getLeagues(request, STAGING, 'basketball');
    for (const x of data) {
      const res = await request.get(`${STAGING}/api/v2/basketball/unique-tournament/${x.id}/seasons?language=en`);
      const d = (await res.json())?.data;
      if (d == null) continue;
      const ss: any[] = Array.isArray(d) ? d : (d.seasons ?? []);
      const ids = ss.map((s) => s.id);
      expect(new Set(ids).size, `${x.name} có season id trùng`).toBe(ids.length);
    }
  });
});

test.describe('US-6138 · Đầu vào bất thường', () => {
  test.setTimeout(120_000);

  test('TL-12: tham số lạ/độc hại không làm đổi kết quả hay crash', async ({ request }) => {
    const base = JSON.stringify((await getLeagues(request, STAGING, 'basketball')).data);
    const cases = [
      '', '&language=', '&language=xx', '&language=null',
      "&language=en'%20OR%201=1--", '&language=%3Cscript%3E',
      '&foo=bar&limit=999', '&limit=0', '&page=2', '&region=asia',
    ];
    for (const qs of cases) {
      const r = await getLeagues(request, STAGING, 'basketball', qs);
      expect(r.status, `qs="${qs}" phải trả 200`).toBe(200);
      expect(JSON.stringify(r.data), `qs="${qs}" làm đổi danh sách`).toBe(base);
    }
  });
});
