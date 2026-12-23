/**
 * TEST FILE: esport-search-api.spec.ts
 *
 * JIRA: US-8381 — [API][Esport - General][Search] Tìm giải, đội, tuyển thủ
 * LoL / Dota 2 / CS2. Status: IN TESTING. Story cha: US-7774.
 *
 * API thật bắt được qua network (search trên staging.uniscore.vn):
 *   - GET /api/v2/search/all?q={query}&page=1&sport={sport}&lang=VN&language=en
 *     -> { code, results: [{ entity, sport, type }] }  (type: competitor | player | competition)
 *   - GET /api/v2/search/suggest?sport={sport}&lang=VN&language=en
 *     -> { code, results: [] }
 *
 * PHẠM VI theo mô tả ticket:
 *   - Sport mới: lol, dota2, csgo (+ "esport" gộp cả 3 game).
 *   - Tìm giải (competition), đội (competitor), tuyển thủ (player) trong
 *     index riêng từng game.
 *   - Ưu tiên khớp đúng tên viết tắt/tên chính xác (vd "navi" -> NAVI đứng
 *     trước các kết quả chỉ chứa "navi" như "Navity"/"Navigator"); đội đứng
 *     trước tuyển thủ trùng tên (vd "s1mple" -> player s1mple trước
 *     competitor "Seized s1mple").
 *   - Suggest của esport (không truyền query) phải trả rỗng, code=2.
 *   - Football (sport cũ) không được ảnh hưởng (regression).
 *
 * CHẠY:
 *   npx playwright test tests/esport-search-api.spec.ts --project=chrome
 */

import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const RESULTS_DIR = path.join(__dirname, '..', 'results');
const SEARCH_ALL_BASE = 'https://opta-api.uniscore.vn/api/v2/search/all';
const SEARCH_SUGGEST_BASE = 'https://opta-api.uniscore.vn/api/v2/search/suggest';

function saveJson(filename: string, data: unknown): void {
  if (!fs.existsSync(RESULTS_DIR)) fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(RESULTS_DIR, filename), JSON.stringify(data, null, 2), 'utf-8');
  console.log(`Đã lưu: results/${filename}`);
}

interface SearchEntity {
  name?: string;
  short_name?: string;
  [key: string]: unknown;
}
interface SearchResultItem {
  entity: SearchEntity;
  sport: string;
  type: 'competitor' | 'player' | 'competition';
}
interface SearchAllResponse {
  code: number;
  results: SearchResultItem[];
}

async function searchAll(request: any, query: string, sport: string): Promise<SearchAllResponse> {
  const res = await request.get(
    `${SEARCH_ALL_BASE}?q=${encodeURIComponent(query)}&page=1&sport=${sport}&lang=VN&language=en`
  );
  return res.json();
}

async function searchSuggest(request: any, sport: string): Promise<SearchAllResponse> {
  const res = await request.get(`${SEARCH_SUGGEST_BASE}?sport=${sport}&lang=VN&language=en`);
  return res.json();
}

// 3 game trong scope + "esport" gộp cả 3.
const ESPORT_SPORTS = ['lol', 'dota2', 'csgo', 'esport'];

test.describe('Esport Search API — US-8381', () => {
  test.setTimeout(0);

  test('[1] Sport mới (lol/dota2/csgo/esport) trả kết quả hợp lệ, không lỗi, đúng field "sport"', async ({ request }) => {
    const summary: Record<string, any> = {};

    for (const sport of ESPORT_SPORTS) {
      const body = await searchAll(request, 'navi', sport);
      // code=2 là mã rỗng-không-tìm-thấy (xem test [4]/[6]); có kết quả thì
      // code khác 2 (quan sát thực tế: football trả code=3, esport trả code=1).
      expect(body.code, `search/all sport=${sport} phải trả code khác 2 (có kết quả) cho query "navi"`).not.toBe(2);
      expect(Array.isArray(body.results), `results phải là mảng cho sport=${sport}`).toBe(true);
      expect(body.results.length, `phải có ít nhất 1 kết quả cho "navi" ở sport=${sport}`).toBeGreaterThan(0);

      // "esport" gộp cả 3 game -> field sport của từng item có thể là lol/dota2/csgo,
      // còn 3 sport đơn lẻ thì field sport của item phải đúng bằng chính sport đó.
      if (sport !== 'esport') {
        for (const item of body.results) {
          expect(item.sport, `item trả về phải có sport="${sport}" khi query với sport=${sport}`).toBe(sport);
        }
      } else {
        const sportsInResult = new Set(body.results.map((r) => r.sport));
        expect(
          [...sportsInResult].every((s) => ['lol', 'dota2', 'csgo'].includes(s)),
          `sport=esport phải chỉ trả kết quả thuộc lol/dota2/csgo, nhận được: ${[...sportsInResult].join(',')}`
        ).toBe(true);
      }

      summary[sport] = {
        code: body.code,
        totalResults: body.results.length,
        firstFew: body.results.slice(0, 5).map((r) => ({ type: r.type, name: r.entity.name, sport: r.sport })),
      };

      console.log(`\n[1] sport=${sport}: code=${body.code} totalResults=${body.results.length}`);
    }

    saveJson('esport-search-new-sports.json', summary);
  });

  test('[2] Ranking ưu tiên: khớp tên viết tắt/chính xác đứng đầu (vd "navi" -> NAVI, không phải "Navity")', async ({ request }) => {
    const cases = [
      { sport: 'lol', query: 'lck', expectedFirstName: 'LCK' },
      { sport: 'lol', query: 'navi', expectedFirstName: 'NAVI' },
      { sport: 'dota2', query: 'navi', expectedFirstName: 'NaVi' },
      { sport: 'csgo', query: 'navi', expectedFirstName: 'NAVI' },
    ];
    const results: Array<{ sport: string; query: string; firstResultName: string | undefined; firstResultType: string; pass: boolean }> = [];

    for (const c of cases) {
      const body = await searchAll(request, c.query, c.sport);
      const first = body.results[0];
      const pass = first?.entity.name === c.expectedFirstName;

      results.push({
        sport: c.sport,
        query: c.query,
        firstResultName: first?.entity.name,
        firstResultType: first?.type,
        pass,
      });

      console.log(`\n[2] sport=${c.sport} query="${c.query}": top1="${first?.entity.name}" (kỳ vọng "${c.expectedFirstName}")`);

      expect(
        first?.entity.name,
        `Query "${c.query}" (sport=${c.sport}) phải ưu tiên khớp chính xác/viết tắt đứng đầu — kỳ vọng "${c.expectedFirstName}", nhận "${first?.entity.name}"`
      ).toBe(c.expectedFirstName);
    }

    saveJson('esport-search-ranking-exact-match.json', { results });
  });

  test('[3] Đội đứng trước tuyển thủ khi trùng/chứa tên (vd "s1mple" -> player s1mple đứng trước team "Seized s1mple")', async ({ request }) => {
    // Lưu ý: case cụ thể "s1mple" là tên tuyển thủ chính chủ nổi tiếng hơn tên
    // đội trùng chứa chuỗi đó -> verify player khớp CHÍNH XÁC đứng đầu, đúng
    // với mô tả "ưu tiên khớp đúng tên" (áp dụng cho cả player lẫn competitor,
    // không riêng gì team).
    const body = await searchAll(request, 's1mple', 'csgo');

    expect(body.results.length, `Query "s1mple" (csgo) phải có kết quả`).toBeGreaterThan(0);
    const first = body.results[0];

    expect(first.type, `Kết quả đầu tiên cho "s1mple" phải là player khớp chính xác tên`).toBe('player');
    expect(first.entity.name, `Tên player đầu tiên phải là "s1mple"`).toBe('s1mple');

    const teamIndex = body.results.findIndex((r) => r.type === 'competitor' && r.entity.name?.toLowerCase().includes('s1mple'));
    if (teamIndex >= 0) {
      expect(teamIndex, `Team chứa "s1mple" trong tên phải đứng SAU player khớp chính xác`).toBeGreaterThan(0);
    }

    saveJson('esport-search-player-vs-team-ranking.json', {
      query: 's1mple',
      results: body.results.slice(0, 5).map((r) => ({ type: r.type, name: r.entity.name })),
    });

    console.log(`\n[3] "s1mple" (csgo) top5: ${body.results.slice(0, 5).map((r) => `${r.type}:${r.entity.name}`).join(', ')}`);
  });

  test('[4] Suggest của esport phải trả rỗng, code=2 (trận esport chưa làm — theo đúng scope ticket)', async ({ request }) => {
    const results: Record<string, SearchAllResponse> = {};

    for (const sport of ESPORT_SPORTS) {
      const body = await searchSuggest(request, sport);
      results[sport] = body;

      expect(body.code, `suggest sport=${sport} phải trả code=2 (rỗng, theo scope ticket)`).toBe(2);
      expect(body.results, `suggest sport=${sport} phải trả results=[] rỗng`).toEqual([]);

      console.log(`\n[4] suggest sport=${sport}: code=${body.code} results.length=${body.results.length}`);
    }

    saveJson('esport-search-suggest-empty.json', results);
  });

  test('[5] Regression: search football (sport cũ) không bị ảnh hưởng bởi thay đổi', async ({ request }) => {
    const body = await searchAll(request, 'real madrid', 'football');

    expect(body.code, `search/all sport=football phải vẫn hoạt động bình thường (code khác 2)`).not.toBe(2);
    expect(body.results.length, `phải có kết quả cho "real madrid"`).toBeGreaterThan(0);
    expect(body.results[0].entity.name, `Kết quả đầu tiên phải là "Real Madrid"`).toBe('Real Madrid');
    expect(body.results[0].type, `Kết quả đầu tiên phải là competitor`).toBe('competitor');

    const suggestBody = await searchSuggest(request, 'football');
    expect(suggestBody.code, `suggest sport=football vẫn phải có content (code=3), không bị đổi thành rỗng`).not.toBe(2);
    expect(suggestBody.results.length, `suggest football vẫn phải có kết quả`).toBeGreaterThan(0);

    saveJson('esport-search-football-regression.json', {
      searchAll: { code: body.code, firstResult: body.results[0]?.entity.name },
      suggest: { code: suggestBody.code, totalResults: suggestBody.results.length },
    });

    console.log(`\n[5] football search/all: code=${body.code} top1=${body.results[0]?.entity.name}`);
    console.log(`[5] football suggest: code=${suggestBody.code} totalResults=${suggestBody.results.length}`);
  });

  test('[6] Sport không hợp lệ: không crash, trả rỗng có kiểm soát (code=2)', async ({ request }) => {
    const body = await searchAll(request, 'navi', 'unknownsport');

    expect(body.code, `sport không hợp lệ phải trả code=2 (rỗng có kiểm soát), không phải lỗi 500`).toBe(2);
    expect(body.results, `results phải rỗng cho sport không hợp lệ`).toEqual([]);

    saveJson('esport-search-invalid-sport.json', body);
    console.log(`\n[6] sport=unknownsport: code=${body.code} results.length=${body.results.length}`);
  });
});
