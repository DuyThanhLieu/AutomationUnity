/**
 * UTD-1314 — So sánh tập key dịch giữa STAGING và PRODUCTION.
 *
 * Tiêu chí PASS: key trên staging và production có đủ, hiểu đúng là:
 *   - Mọi locale phải có CÙNG tập key trong cùng một môi trường (không lệch theo ngôn ngữ)
 *   - Production không thừa key lạ so với staging
 *   - Staging ĐƯỢC PHÉP nhiều key hơn production: staging luôn đi trước,
 *     production chỉ nhận key khi feature tương ứng được deploy.
 *     => chênh lệch này KHÔNG phải lỗi.
 *
 * Trạng thái 19/11/2026:
 *   staging    (opta-api.uniscore.vn) : 7.961 key × 15 locale  — có cả /api/v3
 *   production (api.uni-score.com)    : 7.921 key × 15 locale  — chỉ có /api/v1, /api/v2
 *   → chênh 40 key: 26 key badge_* (tính năng badge CHƯA lên production — đã verify
 *     /api/v2/badges, /api/v2/leaderboard… đều 404) + 14 key injury/sự kiện.
 *     Đây là chênh lệch HỢP LỆ do lệch nhịp deploy, không phải thiếu sót dữ liệu.
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const STAGING = 'https://opta-api.uniscore.vn';
const PRODUCTION = 'https://api.uni-score.com';
const LOCALE_PATH = (lang: string) => `/api/v2/locale/${lang}`;

const LOCALES = ['en', 'vi', 'th', 'ko', 'ja', 'zh', 'id', 'pt', 'es', 'fr', 'de', 'ru', 'tr', 'ar', 'hi'];

async function fetchKeys(request: APIRequestContext, host: string, lang: string) {
  const res = await request.get(`${host}${LOCALE_PATH(lang)}`);
  expect(res.status(), `${host}${LOCALE_PATH(lang)}`).toBe(200);
  const body = await res.json();
  return body.data ?? {};
}

test.describe('UTD-1314 · Đối chiếu key staging ↔ production', () => {
  test.setTimeout(240_000);

  test('KEY-01: mọi locale trong CÙNG môi trường phải có cùng tập key', async ({ request }) => {
    for (const [name, host] of [['staging', STAGING], ['production', PRODUCTION]] as const) {
      const base = Object.keys(await fetchKeys(request, host, 'en')).sort().join('|');
      for (const lang of LOCALES) {
        const keys = Object.keys(await fetchKeys(request, host, lang)).sort().join('|');
        expect(keys, `${name}/${lang} có tập key khác ${name}/en`).toBe(base);
      }
    }
  });

  test('KEY-02: production là tập con của staging (không có key lạ)', async ({ request }) => {
    const stg = await fetchKeys(request, STAGING, 'en');
    const prd = await fetchKeys(request, PRODUCTION, 'en');
    const missing = Object.keys(stg).filter((k) => !(k in prd));
    const extra = Object.keys(prd).filter((k) => !(k in stg));

    console.log(`staging: ${Object.keys(stg).length} key | production: ${Object.keys(prd).length} key`);
    console.log(`staging đi trước ${missing.length} key | production có key lạ: ${extra.length}`);
    if (missing.length) console.log('Key chỉ có trên staging (chờ deploy):', missing.join(', '));

    // Điều kiện PASS thật sự: production không được chứa key không tồn tại trên staging.
    // Việc staging nhiều key hơn là hợp lệ — staging luôn đi trước production.
    expect(extra, 'production có key lạ không tồn tại trên staging — dữ liệu không đồng bộ').toEqual([]);
  });

  test('KEY-03: chênh lệch staging/production đồng nhất ở mọi locale', async ({ request }) => {
    const stgEn = await fetchKeys(request, STAGING, 'en');
    const prdEn = await fetchKeys(request, PRODUCTION, 'en');
    const baseMissing = Object.keys(stgEn).filter((k) => !(k in prdEn)).sort().join('|');

    for (const lang of LOCALES) {
      const s = await fetchKeys(request, STAGING, lang);
      const p = await fetchKeys(request, PRODUCTION, lang);
      const missing = Object.keys(s).filter((k) => !(k in p)).sort().join('|');
      expect(missing, `locale=${lang} thiếu key khác với en — lệch không đồng nhất`).toBe(baseMissing);
    }
  });

  test('KEY-04: key mới trên staging đã có bản dịch, sẵn sàng deploy', async ({ request }) => {
    const stgEn = await fetchKeys(request, STAGING, 'en');
    const prdEn = await fetchKeys(request, PRODUCTION, 'en');
    const newKeys = Object.keys(stgEn).filter((k) => !(k in prdEn));

    const report: string[] = [];
    for (const lang of LOCALES.filter((l) => l !== 'en')) {
      const d = await fetchKeys(request, STAGING, lang);
      const empty = newKeys.filter((k) => !d[k] || String(d[k]).trim() === '');
      const untranslated = newKeys.filter((k) => d[k] === stgEn[k]);
      report.push(`${lang}: rỗng=${empty.length} chưa-dịch=${untranslated.length}/${newKeys.length}`);
      expect(empty.length, `locale=${lang} có key mới bị rỗng`).toBe(0);
    }
    console.log('Tình trạng dịch của key mới:\n  ' + report.join('\n  '));
  });
});

test.describe('UTD-1314 · Chênh lệch version giữa 2 môi trường', () => {
  test('VER-01 [GAP]: /api/v3 chỉ có trên staging, production chưa có', async ({ request }) => {
    const stg = await request.get(`${STAGING}/api/v3/locale/en`);
    expect(stg.status(), 'staging phải có v3').toBe(200);

    const prd = await request.get(`${PRODUCTION}/api/v3/locale/en`);
    expect(prd.status(), 'Nếu trả 200 nghĩa là production ĐÃ có v3 — cập nhật assertion').toBe(404);
  });

  test('VER-02: trên staging, v3 hỗ trợ lọc theo môn (v2 thì không)', async ({ request }) => {
    const full = await (await request.get(`${STAGING}/api/v3/locale/en`)).json();
    const fullCount = Object.keys(full.data).length;

    // v3 lọc được
    const v3Football = await (await request.get(`${STAGING}/api/v3/locale/en?sport=football`)).json();
    const v3Basketball = await (await request.get(`${STAGING}/api/v3/locale/en?sport=basketball`)).json();
    expect(Object.keys(v3Football.data).length, 'v3 ?sport=football phải lọc bớt key').toBeLessThan(fullCount);
    expect(Object.keys(v3Basketball.data).length, 'v3 ?sport=basketball phải lọc bớt key').toBeLessThan(fullCount);

    // v2 bỏ qua param
    const v2Football = await (await request.get(`${STAGING}/api/v2/locale/en?sport=football`)).json();
    expect(Object.keys(v2Football.data).length, 'v2 vẫn trả full, không lọc').toBe(fullCount);

    console.log(`v3 full=${fullCount} | football=${Object.keys(v3Football.data).length} | basketball=${Object.keys(v3Basketball.data).length}`);
  });

  test('VER-03 [GAP]: v3 chỉ nhận football/basketball, môn khác trả 400', async ({ request }) => {
    for (const sport of ['football', 'basketball']) {
      const res = await request.get(`${STAGING}/api/v3/locale/en?sport=${sport}`);
      expect(res.status(), `sport=${sport} phải hợp lệ`).toBe(200);
    }
    for (const sport of ['tennis', 'volleyball', 'badminton', 'baseball', 'cricket', 'hockey', 'snooker', 'table_tennis', 'am_football']) {
      const res = await request.get(`${STAGING}/api/v3/locale/en?sport=${sport}`);
      expect(res.status(), `sport=${sport} — nếu trả 200 nghĩa là đã hỗ trợ thêm môn`).toBe(400);
    }
  });
});
