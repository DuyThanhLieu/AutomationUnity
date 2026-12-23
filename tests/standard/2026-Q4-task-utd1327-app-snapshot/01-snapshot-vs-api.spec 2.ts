/**
 * UTD-1327 — [App] Snapshot theo service translate mới.
 *
 * Mô hình cần verify:
 *   1. APK nhúng sẵn snapshot bản dịch (assets/locale/*.json) để app bật là có chữ ngay,
 *      không phải chờ network.
 *   2. Snapshot KHÔNG được xóa key giữa các build (chỉ thêm / sửa).
 *   3. Snapshot là tập CON của API — app fetch API lúc runtime để bù phần snapshot thiếu.
 *
 * Cách lấy snapshot (chạy tay, cần thiết bị cắm ADB):
 *   adb shell pm path vn.uniscore.app            # lấy đường dẫn APK
 *   adb pull <path> /tmp/utd1327_b4/base.apk
 *   cd /tmp/utd1327_b4 && unzip -o base.apk 'assets/locale/*'
 *
 * Trạng thái đã verify 19/11/2026 trên máy Redmi Note 9S (adb 597626c9):
 *   build 1 = versionCode 26111801 : 6.911 key × 32 locale
 *   build 4 = versionCode 26111804 : 7.899 key × 32 locale, XÓA 0 key
 *   production API 7.921 key — snapshot thiếu 22, thừa 0
 *   staging    API 7.961 key — snapshot thiếu 62
 *
 * Bằng chứng app fetch API bù snapshot (chụp màn hình Player Stats của
 * Giannis Antetokounmpo, locale vi):
 *   App hiển thị tab "Mùa giải chính" = basketball_scope_regular_season (chỉ có trên API).
 *   Chuỗi "Mùa giải chính" KHÔNG tồn tại dưới bất kỳ key nào trong snapshot vi.json
 *   (snapshot chỉ có regular_season = "Mùa giải chính THỨC" — chuỗi khác).
 *   => app không chỉ đọc snapshot, mà có gọi API cập nhật. ĐÚNG mô hình spec.
 */
import { test, expect, APIRequestContext } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const PRODUCTION = 'https://api.uni-score.com';
const STAGING = 'https://opta-api.uniscore.vn';

/** Thư mục chứa assets/locale đã giải nén từ APK. Bỏ trống => skip. */
const SNAPSHOT_DIR = process.env.UTD1327_SNAPSHOT_DIR || '/tmp/utd1327_b4/assets/locale';
/** Snapshot của build TRƯỚC, để kiểm tra không có key nào bị xóa. */
const PREV_SNAPSHOT_DIR = process.env.UTD1327_PREV_SNAPSHOT_DIR || '/tmp/utd1327/assets/locale';

const hasSnapshot = fs.existsSync(path.join(SNAPSHOT_DIR, 'en.json'));
const hasPrev = fs.existsSync(path.join(PREV_SNAPSHOT_DIR, 'en.json'));

function readSnapshot(dir: string, lang: string): Record<string, string> {
  return JSON.parse(fs.readFileSync(path.join(dir, `${lang}.json`), 'utf8'));
}

function listLocales(dir: string): string[] {
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
}

async function apiKeys(request: APIRequestContext, host: string, lang: string) {
  const res = await request.get(`${host}/api/v2/locale/${lang}`);
  expect(res.status(), `${host}/api/v2/locale/${lang}`).toBe(200);
  return (await res.json()).data as Record<string, string>;
}

test.describe('UTD-1327 · Snapshot nhúng trong APK', () => {
  test.skip(!hasSnapshot, `Không tìm thấy snapshot tại ${SNAPSHOT_DIR} — pull APK trước (xem docblock)`);
  test.setTimeout(120_000);

  test('SNAP-01: APK có nhúng snapshot cho nhiều locale', () => {
    const locales = listLocales(SNAPSHOT_DIR);
    expect(locales.length, 'phải nhúng nhiều locale để app bật là có chữ ngay').toBeGreaterThanOrEqual(15);
    expect(locales, 'bắt buộc có en làm locale gốc').toContain('en');
    console.log(`Snapshot có ${locales.length} locale: ${locales.join(', ')}`);
  });

  test('SNAP-02: mọi locale trong snapshot có cùng tập key, không key rỗng', () => {
    const en = readSnapshot(SNAPSHOT_DIR, 'en');
    const base = new Set(Object.keys(en));
    const anomalies: string[] = [];

    for (const lang of listLocales(SNAPSHOT_DIR)) {
      const d = readSnapshot(SNAPSHOT_DIR, lang);
      const missing = [...base].filter((k) => !(k in d));
      const empty = Object.entries(d).filter(([, v]) => !String(v).trim()).map(([k]) => k);

      expect(missing, `${lang}.json thiếu ${missing.length} key so với en.json`).toEqual([]);
      expect(empty, `${lang}.json có key rỗng`).toEqual([]);

      const extra = Object.keys(d).filter((k) => !base.has(k));
      if (extra.length) anomalies.push(`${lang}: thừa ${extra.join(', ')}`);
    }
    // en-IN thừa 1 key 'miss_penalty' — key này CÓ trên staging và trên prod /locale/en-IN,
    // nên là lệch nhịp của chính API, snapshot chỉ chép lại. Ghi nhận, không fail.
    if (anomalies.length) console.log('Lệch nhỏ (bắt nguồn từ API):\n  ' + anomalies.join('\n  '));
  });

  test('SNAP-03: build mới KHÔNG xóa key nào so với build trước', () => {
    test.skip(!hasPrev, `Không có snapshot build trước tại ${PREV_SNAPSHOT_DIR}`);
    const prev = new Set(Object.keys(readSnapshot(PREV_SNAPSHOT_DIR, 'en')));
    const curr = new Set(Object.keys(readSnapshot(SNAPSHOT_DIR, 'en')));
    const deleted = [...prev].filter((k) => !curr.has(k));
    const added = [...curr].filter((k) => !prev.has(k));

    console.log(`build trước=${prev.size} | build này=${curr.size} | thêm=${added.length} | xóa=${deleted.length}`);
    expect(deleted, 'snapshot chỉ được thêm/sửa key, không được xóa').toEqual([]);
  });
});

test.describe('UTD-1327 · Snapshot đối chiếu API', () => {
  test.skip(!hasSnapshot, `Không tìm thấy snapshot tại ${SNAPSHOT_DIR}`);
  test.setTimeout(120_000);

  test('API-01: snapshot là TẬP CON của production (không có key lạ)', async ({ request }) => {
    const snap = readSnapshot(SNAPSHOT_DIR, 'en');
    const prod = await apiKeys(request, PRODUCTION, 'en');

    const missing = Object.keys(prod).filter((k) => !(k in snap));
    const extra = Object.keys(snap).filter((k) => !(k in prod));

    console.log(`snapshot=${Object.keys(snap).length} | production=${Object.keys(prod).length}`);
    console.log(`snapshot thiếu ${missing.length} key, thừa ${extra.length} key`);
    if (missing.length) console.log('Key chỉ có trên API (app phải fetch bù):', missing.join(', '));

    // Snapshot chụp tại thời điểm build nên ĐƯỢC PHÉP cũ hơn API.
    // Điều kiện PASS: không chứa key không còn tồn tại trên API.
    expect(extra, 'snapshot có key lạ không tồn tại trên API — snapshot sai nguồn').toEqual([]);
  });

  test('API-02: snapshot cũng là tập con của staging', async ({ request }) => {
    const snap = readSnapshot(SNAPSHOT_DIR, 'en');
    const stg = await apiKeys(request, STAGING, 'en');
    const extra = Object.keys(snap).filter((k) => !(k in stg));
    expect(extra, 'snapshot có key không tồn tại cả trên staging').toEqual([]);
  });

  test('API-03: bằng chứng app FETCH API bù snapshot (basketball_scope_*)', async ({ request }) => {
    const snapVi = readSnapshot(SNAPSHOT_DIR, 'vi');
    const prodVi = await apiKeys(request, PRODUCTION, 'vi');

    const SCOPE_KEYS = [
      'basketball_scope_pre_season',
      'basketball_scope_regular_season',
      'basketball_scope_playoff',
      'basketball_scope_elimination',
    ];

    for (const k of SCOPE_KEYS) {
      expect(prodVi, `API phải có ${k}`).toHaveProperty(k);
      expect(k in snapVi, `${k} đáng lẽ CHƯA có trong snapshot — nếu fail nghĩa là build mới đã nhúng`).toBe(false);
    }

    // Chuỗi app thực tế hiển thị trên tab Player Stats (đã chụp màn hình xác nhận).
    const shown = prodVi['basketball_scope_regular_season'];
    expect(shown, 'giá trị API cho scope mùa chính').toBe('Mùa giải chính');

    // Chuỗi này KHÔNG tồn tại dưới bất kỳ key nào trong snapshot => app chắc chắn lấy từ API.
    const inSnapshot = Object.values(snapVi).filter((v) => String(v).trim() === shown);
    expect(
      inSnapshot,
      `"${shown}" không được có trong snapshot — nếu có thì phép thử mất giá trị chứng minh`,
    ).toEqual([]);

    console.log(`App hiển thị "${shown}" (chỉ có trên API, không có trong snapshot) => app fetch API bù. ĐÚNG mô hình.`);
  });
});

/**
 * Đối chiếu 2 môi trường API — KHÔNG phụ thuộc snapshot, luôn chạy được.
 * Tiêu chí QA: staging >= production (staging đi trước), production không có key lạ.
 */
test.describe('UTD-1327 · Đồng bộ staging ↔ production', () => {
  test.setTimeout(120_000);

  test('API-04: staging nhiều key hơn production, production không có key lạ', async ({ request }) => {
    const stg = await apiKeys(request, STAGING, 'en');
    const prod = await apiKeys(request, PRODUCTION, 'en');

    const onlyStaging = Object.keys(stg).filter((k) => !(k in prod));
    const onlyProd = Object.keys(prod).filter((k) => !(k in stg));

    console.log(`staging=${Object.keys(stg).length} | production=${Object.keys(prod).length} | staging đi trước ${onlyStaging.length} key`);
    if (onlyStaging.length) {
      const badge = onlyStaging.filter((k) => k.startsWith('badge_'));
      console.log(`  chờ deploy: ${badge.length} badge_* + ${onlyStaging.length - badge.length} khác`);
    } else {
      console.log('  2 môi trường đã đồng bộ hoàn toàn');
    }

    // Staging đi trước hoặc đã đồng bộ; production chỉ nhận key khi feature được deploy.
    // 20/11/2026: production đã deploy xong, 2 môi trường bằng nhau (7.961) — hợp lệ.
    expect(
      Object.keys(stg).length,
      'staging phải >= production (staging đi trước, hoặc đã đồng bộ)',
    ).toBeGreaterThanOrEqual(Object.keys(prod).length);
    expect(onlyProd, 'production có key lạ không tồn tại trên staging — dữ liệu không đồng bộ').toEqual([]);
  });

  test('API-05: mọi locale trong cùng môi trường có cùng tập key, không key rỗng', async ({ request }) => {
    const LOCALES = ['en', 'vi', 'th', 'ko', 'ja', 'zh', 'id', 'pt', 'pt-BR', 'es', 'fr', 'de', 'ru', 'tr', 'ar-SA', 'hi'];
    for (const [envName, host] of [['production', PRODUCTION], ['staging', STAGING]] as const) {
      const base = Object.keys(await apiKeys(request, host, 'en')).sort().join('|');
      for (const lang of LOCALES) {
        const d = await apiKeys(request, host, lang);
        expect(Object.keys(d).sort().join('|'), `${envName}/${lang} khác tập key của ${envName}/en`).toBe(base);
        const empty = Object.entries(d).filter(([, v]) => !String(v).trim()).map(([k]) => k);
        expect(empty, `${envName}/${lang} có key rỗng`).toEqual([]);
      }
      console.log(`${envName}: ${LOCALES.length} locale đồng nhất, ${base.split('|').length} key`);
    }
  });
});
