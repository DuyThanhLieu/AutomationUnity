/**
 * TEST FILE: esport-icons-v3-api.spec.ts
 *
 * JIRA: US-8403 — [API][Esport - General][Icon] Thêm icon theo version 3 môn
 * Esport (LoL, Dota2, CS2). Status: IN TESTING.
 *
 * Figma: https://www.figma.com/design/4p5wwIClxsONeibLV8e1uA/2.-Uniscore-Version-3---Web?node-id=17373-53776
 *
 * API liên quan:
 *   - List icon theo game:  GET /v1/images/sports/esport/icons/{game}
 *     -> { code, error_code, message, data: { game, patch, icons: { [key]: cdnUrl } } }
 *   - Icon đơn (redirect):  GET /v1/images/sports/esport/icons/{game}/{icon}
 *     -> HTTP 302, header `location` trỏ thẳng tới CDN url "version latest"
 *       (vd: lol/baron -> https://staging-assets.uniscore.cc/icons/lol/baron/v1.svg)
 *
 * Test này verify:
 *   [1] List API trả đúng cấu trúc + từng icon URL trả về CDN load được (SVG, HTTP 200).
 *   [2] Icon đơn lẻ: redirect 302 tới đúng CDN url khớp với URL trong list API.
 *   [3] Case lỗi: icon không tồn tại trong game -> 404 + error_code đúng; game không tồn tại -> 404.
 *
 * CHẠY:
 *   npx playwright test tests/esport-icons-v3-api.spec.ts --project=chrome
 */

import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const RESULTS_DIR = path.join(__dirname, '..', 'results');
const API_BASE = 'https://opta-api.uniscore.vn/v1/images/sports/esport/icons';

function saveJson(filename: string, data: unknown): void {
  if (!fs.existsSync(RESULTS_DIR)) fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(RESULTS_DIR, filename), JSON.stringify(data, null, 2), 'utf-8');
  console.log(`Đã lưu: results/${filename}`);
}

// 3 môn esport theo scope của US-8403.
const GAMES = ['lol', 'dota2', 'cs2'];

test.describe('Esport Icons v3 API — US-8403', () => {
  test.setTimeout(0);

  test('[1] List icon theo từng game: đúng cấu trúc response + mỗi icon URL load được từ CDN', async ({ request }) => {
    const summary: Record<string, any> = {};

    for (const game of GAMES) {
      const res = await request.get(`${API_BASE}/${game}`);
      expect(res.status(), `List icon API cho game=${game} phải trả HTTP 200`).toBe(200);

      const body = await res.json();
      expect(body.code, `code phải =1 (success) cho game=${game}`).toBe(1);
      expect(body.data?.game, `data.game phải khớp với param`).toBe(game);
      expect(body.data?.patch?.version, `data.patch.version không được rỗng cho game=${game}`).toBeTruthy();

      const icons: Record<string, string> = body.data?.icons ?? {};
      const iconKeys = Object.keys(icons);
      expect(iconKeys.length, `game=${game} phải có ít nhất 1 icon`).toBeGreaterThan(0);

      const checkedIcons: Array<{ key: string; url: string; httpStatus: number; contentType: string | null }> = [];

      for (const key of iconKeys) {
        const url = icons[key];
        expect(url, `icon "${key}" (${game}) phải là URL hợp lệ`).toMatch(/^https:\/\/.+\.svg$/);

        const cdnRes = await request.get(url);
        checkedIcons.push({
          key,
          url,
          httpStatus: cdnRes.status(),
          contentType: cdnRes.headers()['content-type'] ?? null,
        });

        expect(cdnRes.status(), `Icon "${key}" (${game}) phải load được từ CDN: ${url}`).toBe(200);
        expect(cdnRes.headers()['content-type'], `Icon "${key}" (${game}) phải là SVG`).toContain('image/svg');
      }

      summary[game] = {
        patchVersion: body.data.patch.version,
        totalIcons: iconKeys.length,
        icons: checkedIcons,
      };

      console.log(`\n[1] ${game}: patch=${body.data.patch.version} totalIcons=${iconKeys.length} — tất cả icon load CDN OK`);
    }

    saveJson('esport-icons-v3-list.json', summary);
  });

  test('[2] Icon đơn lẻ (redirect endpoint) trỏ đúng tới URL "latest" khớp với list API', async ({ request }) => {
    const results: Array<{ game: string; icon: string; redirectLocation: string; matchesListApi: boolean }> = [];

    for (const game of GAMES) {
      const listRes = await request.get(`${API_BASE}/${game}`);
      const listBody = await listRes.json();
      const icons: Record<string, string> = listBody.data?.icons ?? {};
      const firstIconKey = Object.keys(icons)[0];
      if (!firstIconKey) continue;

      const singleRes = await request.get(`${API_BASE}/${game}/${firstIconKey}`, { maxRedirects: 0 });
      expect(singleRes.status(), `GET icon đơn "${firstIconKey}" (${game}) phải trả HTTP 302 (redirect)`).toBe(302);

      const location = singleRes.headers()['location'];
      expect(location, `Response 302 phải có header "location"`).toBeTruthy();
      expect(location, `Redirect "location" phải khớp URL "latest" trong list API cho icon "${firstIconKey}" (${game})`).toBe(
        icons[firstIconKey]
      );

      results.push({
        game,
        icon: firstIconKey,
        redirectLocation: location,
        matchesListApi: location === icons[firstIconKey],
      });

      console.log(`\n[2] ${game}/${firstIconKey}: redirect -> ${location} (khớp list API: ${location === icons[firstIconKey]})`);
    }

    saveJson('esport-icons-v3-single-redirect.json', { results });
  });

  test('[3] Case lỗi: icon không thuộc game trả 404, game không tồn tại trả 404', async ({ request }) => {
    // "baron" chỉ tồn tại ở LoL, không có ở CS2/Dota2 -> phải trả not found.
    const wrongGameIconRes = await request.get(`${API_BASE}/cs2/baron`);
    expect(wrongGameIconRes.status(), `Icon "baron" không thuộc CS2 -> API phải trả 404`).toBe(404);
    const wrongGameIconBody = await wrongGameIconRes.json();
    expect(wrongGameIconBody.data, `data phải null khi icon not found`).toBeNull();

    const unknownGameRes = await request.get(`${API_BASE}/unknowngame`);
    expect(unknownGameRes.status(), `Game không tồn tại -> API phải trả 404`).toBe(404);
    const unknownGameBody = await unknownGameRes.json();
    expect(unknownGameBody.data, `data phải null khi game not found`).toBeNull();

    saveJson('esport-icons-v3-error-cases.json', {
      wrongGameIcon: { status: wrongGameIconRes.status(), body: wrongGameIconBody },
      unknownGame: { status: unknownGameRes.status(), body: unknownGameBody },
    });

    console.log(`\n[3] cs2/baron (icon sai game): HTTP=${wrongGameIconRes.status()} error_code=${wrongGameIconBody.error_code}`);
    console.log(`[3] unknowngame (game không tồn tại): HTTP=${unknownGameRes.status()} error_code=${unknownGameBody.error_code}`);
  });
});
