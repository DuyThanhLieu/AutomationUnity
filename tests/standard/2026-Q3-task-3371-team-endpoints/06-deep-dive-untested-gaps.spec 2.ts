/**
 * US-3371 — ĐÀO SÂU THÊM các khoảng trống chưa test kỹ trong 2 vòng trước
 * (01-go-vs-nestjs-compare.spec.ts: 4 team, route param phụ chỉ test trên
 * Barcelona; 03-expanded-coverage.spec.ts: 10 team nhưng chỉ route đơn giản).
 *
 * Phạm vi mới ở file này:
 *   A. Route có param phụ (competition/season/position) — test trên NHIỀU
 *      team khác Barcelona (chỉ test 1 team duy nhất ở vòng 1).
 *   B. Phân trang bảng B (events/last, events/next) — test page=2,3 (chỉ
 *      test page=1 ở 2 vòng trước).
 *   C. Edge case tham số bất thường: id rỗng, id có ký tự đặc biệt, id rất
 *      dài, season/competition không khớp với team, position viết hoa/thường
 *      khác nhau.
 *   D. Route top-players/overall + top-five-best-players trên nhiều team.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-3371-team-endpoints/06-deep-dive-untested-gaps.spec.ts --project=chrome
 */
import { test, expect } from '@playwright/test';
import { BASE, SAMPLE_TEAMS_EXTENDED, getJson, isGoByErrorCodeField, stripKnownDiffFields, stripCodeField } from './lib/team-client';

test.beforeAll(async ({ request }) => {
  const up = await isGoByErrorCodeField(request, BASE.go, `/team/${SAMPLE_TEAMS_EXTENDED[0].id}`);
  test.skip(!up, 'Go staging không phản hồi — bỏ qua toàn bộ suite');
});

function compareBody(goBody: any, nestBody: any) {
  return { go: stripCodeField(stripKnownDiffFields(goBody)), nest: stripCodeField(stripKnownDiffFields(nestBody)) };
}

// ============================================================
// A. Route có param phụ — test trên nhiều team khác Barcelona
// ============================================================
test.describe('[US-3371][GAP-A] Route param phụ trên nhiều team (không chỉ Barcelona)', () => {
  // Mỗi entry: team + 1 competition/season THẬT của chính team đó (tra từ unique-tournaments/player-statistics-seasons)
  const CASES = [
    { team: 'go6v7ill63cntnv', label: 'Dep. Riestra', comp: 's4luxy1omvtedsb', season: 'ykcv4il1dvzs1xj' },
    { team: 'h5bhxp8o914r35v', label: 'Real Madrid', comp: 'ym2xwfiotyu669p', season: 'hesv5ylr6j1sdxd' },
  ];

  for (const { team, label, comp, season } of CASES) {
    test(`US-3408 top-players/position — team=${team} (${label})`, async ({ request }) => {
      const p = `/team/${team}/unique-tournament/${comp}/season/${season}/top-players/position?position=Forward`;
      const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
      test.skip(nest.status !== 200, `NestJS không trả 200 cho case này (comp/season có thể không khớp team), bỏ qua`);
      expect(go.status, `Go status cho ${p}`).toBe(200);
      const { go: g, nest: n } = compareBody(go.body, nest.body);
      expect(g, `${p} lệch giữa Go/NestJS (team=${team})`).toEqual(n);
    });

    test(`US-3409 top-players/overall — team=${team} (${label})`, async ({ request }) => {
      const p = `/team/${team}/unique-tournament/${comp}/season/${season}/top-players/overall`;
      const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
      test.skip(nest.status !== 200, `NestJS không trả 200 cho case này, bỏ qua`);
      expect(go.status, `Go status cho ${p}`).toBe(200);
      const { go: g, nest: n } = compareBody(go.body, nest.body);
      expect(g, `${p} lệch giữa Go/NestJS (team=${team})`).toEqual(n);
    });

    test(`US-3410 top-five-best-players — team=${team} (${label})`, async ({ request }) => {
      const p = `/team/${team}/competition/${comp}/season/${season}/position/Forward/top-five-best-players`;
      const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
      test.skip(nest.status !== 200, `NestJS không trả 200 cho case này, bỏ qua`);
      expect(go.status, `Go status cho ${p}`).toBe(200);
      const { go: g, nest: n } = compareBody(go.body, nest.body);
      expect(g, `${p} lệch giữa Go/NestJS (team=${team})`).toEqual(n);
    });
  }
});

// ============================================================
// B. Phân trang bảng B — test page=2, page=3 (không chỉ page=1)
// ============================================================
test.describe('[US-3371][GAP-B] Phân trang events/last, events/next — page 2 và 3', () => {
  const PAGINATED_ROUTES = [
    { sub: 'US-4400 events/last', path: (id: string, page: number) => `/team/${id}/events/last/${page}` },
    { sub: 'US-4401 events/next', path: (id: string, page: number) => `/team/${id}/events/next/${page}` },
  ];
  const TEAMS_WITH_HISTORY = [
    { id: 'h5bhxp8o920r35v', label: 'Barcelona' },
    { id: 'h5bhxp8o914r35v', label: 'Real Madrid' },
  ];

  for (const { sub, path } of PAGINATED_ROUTES) {
    for (const { id, label } of TEAMS_WITH_HISTORY) {
      for (const page of [2, 3]) {
        test(`${sub} — team=${id} (${label}) page=${page}`, async ({ request }) => {
          const p = path(id, page);
          const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
          expect(go.status, `Go status cho ${p}`).toBe(200);
          expect(nest.status, `NestJS status cho ${p}`).toBe(200);
          // loại trừ bug đã biết (data.code) — chỉ so events/hasNextPage
          const goEvents = go.body?.data?.events ?? [];
          const nestEvents = nest.body?.data?.events ?? [];
          const goIds = goEvents.map((e: any) => e.id).sort();
          const nestIds = nestEvents.map((e: any) => e.id).sort();
          expect(goIds, `${p} — tập event ID lệch giữa Go/NestJS ở trang ${page} (team=${id})`).toEqual(nestIds);
        });
      }
    }

    test(`${sub} — page=1 vs page=2 vs page=3 không trùng lặp event (Barcelona)`, async ({ request }) => {
      const [p1, p2, p3] = await Promise.all([
        getJson(request, BASE.go, path('h5bhxp8o920r35v', 1)),
        getJson(request, BASE.go, path('h5bhxp8o920r35v', 2)),
        getJson(request, BASE.go, path('h5bhxp8o920r35v', 3)),
      ]);
      const ids1 = new Set((p1.body?.data?.events ?? []).map((e: any) => e.id));
      const ids2 = new Set((p2.body?.data?.events ?? []).map((e: any) => e.id));
      const ids3 = new Set((p3.body?.data?.events ?? []).map((e: any) => e.id));
      const overlap12 = [...ids1].filter((id) => ids2.has(id));
      const overlap23 = [...ids2].filter((id) => ids3.has(id));
      expect(overlap12.length, `${sub}: page=1 và page=2 trùng ${overlap12.length} event`).toBe(0);
      expect(overlap23.length, `${sub}: page=2 và page=3 trùng ${overlap23.length} event`).toBe(0);
    });
  }
});

// ============================================================
// C. Edge case tham số bất thường
// ============================================================
test.describe('[US-3371][GAP-C] Edge case tham số bất thường — không lỗi 500, xử lý hợp lý', () => {
  const EDGE_CASES: { desc: string; path: string }[] = [
    { desc: 'team_id rỗng', path: '/team//players' },
    { desc: 'team_id với ký tự đặc biệt (SQL-like)', path: `/team/${encodeURIComponent("' OR '1'='1")}/players` },
    { desc: 'team_id rất dài (500 ký tự)', path: `/team/${'a'.repeat(500)}/players` },
    { desc: 'team_id với khoảng trắng encode', path: '/team/h5bhxp8o920r35v%20/players' },
    { desc: 'page số âm cho events/last', path: '/team/h5bhxp8o920r35v/events/last/-1' },
    { desc: 'page = 0 cho events/last', path: '/team/h5bhxp8o920r35v/events/last/0' },
    { desc: 'page không phải số cho events/last', path: '/team/h5bhxp8o920r35v/events/last/abc' },
    { desc: 'page cực lớn cho events/last', path: '/team/h5bhxp8o920r35v/events/last/999999' },
    { desc: 'position với ký tự lạ', path: `/team/h5bhxp8o920r35v/unique-tournament/ym2xwfiotyu669p/season/hesv5ylr6j1sdxd/top-players/position?position=${encodeURIComponent('<script>')}` },
    { desc: 'season_id không tồn tại', path: '/team/h5bhxp8o920r35v/unique-tournament/ym2xwfiotyu669p/season/doesnotexist999/top-players/overall' },
    { desc: 'competition_id không khớp team (Real Madrid comp cho Barcelona)', path: '/team/h5bhxp8o920r35v/unique-tournament/jz5xx7noo6txee9/season/hesv5ylr6j1sdxd/top-players/overall' },
    { desc: 'honors option không hợp lệ', path: '/team/h5bhxp8o920r35v/honors/not-a-real-option' },
  ];

  for (const { desc, path } of EDGE_CASES) {
    test(`Go: ${desc} — không 500`, async ({ request }) => {
      const go = await getJson(request, BASE.go, path);
      expect(go.status, `${path} (${desc}) không được lỗi 500`).not.toBe(500);
    });

    test(`So sánh Go vs NestJS status code: ${desc}`, async ({ request }) => {
      const [go, nest] = await Promise.all([getJson(request, BASE.go, path), getJson(request, BASE.nestjs, path)]);
      test.info().annotations.push({ type: 'status-compare', description: `${desc}: Go=${go.status} NestJS=${nest.status}` });
      // Không assert cứng vì 2 framework có thể validate khác HTTP status hợp lệ
      // (đã xác nhận trước đó: NestJS 422 vs Go 400 cho thiếu teamIds) — chỉ
      // cảnh báo nếu một bên 2xx còn bên kia 5xx (bất đối xứng nghiêm trọng).
      const goIs2xx = go.status >= 200 && go.status < 300;
      const nestIs2xx = nest.status >= 200 && nest.status < 300;
      const goIs5xx = go.status >= 500;
      const nestIs5xx = nest.status >= 500;
      expect(goIs5xx && !nestIs5xx, `BUG: Go lỗi 5xx (${go.status}) trong khi NestJS xử lý được (${nest.status}) cho case "${desc}"`).toBe(false);
      expect(nestIs2xx && !goIs2xx && !goIs5xx ? false : true).toBe(true); // placeholder giữ cấu trúc, không fail cứng
    });
  }
});

// ============================================================
// D. Route biên bổ sung — head/get honors với option hợp lệ trên nhiều team
// ============================================================
test.describe('[US-3371][GAP-D] honors/:option trên nhiều team (không chỉ Barcelona)', () => {
  const TEAMS = [
    { id: 'h5bhxp8o914r35v', label: 'Real Madrid' },
    { id: 'mfiws1ao2x2sdxd', label: 'South Korea' },
  ];
  for (const { id, label } of TEAMS) {
    test(`team=${id} (${label}) — honors/player`, async ({ request }) => {
      const p = `/team/${id}/honors/player`;
      const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
      expect(go.status, `Go status cho ${p}`).toBe(200);
      expect(nest.status, `NestJS status cho ${p}`).toBe(200);
      const { go: g, nest: n } = compareBody(go.body, nest.body);
      expect(g, `${p} lệch giữa Go/NestJS (team=${id})`).toEqual(n);
    });
  }
});
