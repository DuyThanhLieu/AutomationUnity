/**
 * UTD-1165 — "Sửa lỗi cho api historical recent match: Lỗi encode 2 lần id
 * trong tournament.id và category.id trong legacy opta-api".
 *
 * Mục tiêu: verify route GET /api/v2/football/team/:team_id/historical-recent-match
 * (legacy opta-api, NestJS) KHÔNG còn double-encode tournament.id/category.id.
 *
 * Cách verify: đối chiếu tournament.id/category.id trả về từ route này với ID
 * LẤY TỪ NGUỒN ĐỘC LẬP (route /api/v1/event/:id cho cùng trận, và route
 * /api/v1/categories cho category phổ biến) — nếu double-encode, 2 nguồn sẽ
 * KHÁC NHAU (id dài hơn / chứa "%25" / không khớp).
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-1165-historical-recent-match/ --project=chrome
 */
import { test, expect } from '@playwright/test';
import { SAMPLE_TEAMS, getHistoricalRecentMatch, getEventV1, getCategoriesV1, looksDoubleUrlEncoded } from './lib/historical-client';

test.describe('[UTD-1165] historical-recent-match — route trả 200 + envelope đúng', () => {
  for (const { teamId, label } of SAMPLE_TEAMS) {
    test(`team=${teamId} (${label}) — status 200, code 1|3, data là mảng`, async ({ request }) => {
      const { status, body } = await getHistoricalRecentMatch(request, teamId);
      expect(status).toBe(200);
      expect([1, 3]).toContain(body.code);
      expect(Array.isArray(body.data)).toBe(true);
    });
  }
});

test.describe('[UTD-1165] tournament.id / category.id — KHÔNG double-encode (đối chiếu nguồn độc lập)', () => {
  for (const { teamId, label } of SAMPLE_TEAMS) {
    test(`team=${teamId} (${label}) — mọi trận đối chiếu khớp route /event/:id`, async ({ request }) => {
      const { status, body } = await getHistoricalRecentMatch(request, teamId);
      expect(status).toBe(200);
      const matches = body.data ?? [];
      expect(matches.length, 'cần ít nhất 1 trận để test có ý nghĩa').toBeGreaterThan(0);

      for (const m of matches) {
        const tournamentId = m.tournament?.id;
        const categoryId = m.tournament?.category?.id;

        // Dấu hiệu double-encode rõ nhất: chuỗi chứa "%25" (= "%" đã encode) do
        // encodeURIComponent chạy 2 lần liên tiếp trên 1 id vốn đã có "%".
        expect(looksDoubleUrlEncoded(tournamentId), `tournament.id="${tournamentId}" trông như bị double-encode (match=${m.id})`).toBe(false);
        expect(looksDoubleUrlEncoded(categoryId), `category.id="${categoryId}" trông như bị double-encode (match=${m.id})`).toBe(false);

        // Đối chiếu với nguồn độc lập: route /api/v1/event/:id cho đúng trận này.
        const eventRes = await getEventV1(request, m.id);
        if (eventRes.status !== 200) continue; // 1 số match id cũ có thể không còn truy vấn được qua route khác, bỏ qua không fail
        const evTournament = eventRes.body?.data?.event?.tournament;
        if (!evTournament) continue;

        expect(tournamentId, `tournament.id lệch giữa historical-recent-match và /event/:id cho match=${m.id}`).toBe(evTournament.id);

        const evCategoryId = evTournament.category?.id;
        if (evCategoryId) {
          expect(categoryId, `category.id lệch giữa historical-recent-match và /event/:id cho match=${m.id}`).toBe(evCategoryId);
        }
      }
    });
  }

  test('category.id khớp với route /categories cho category phổ biến (Europe, International)', async ({ request }) => {
    const { body: catBody } = await getCategoriesV1(request);
    const cats = Array.isArray(catBody) ? catBody : (catBody?.data ?? []);
    const catById = new Map(cats.map((c: any) => [c.id, c]));

    let checked = 0;
    for (const { teamId } of SAMPLE_TEAMS) {
      const { body } = await getHistoricalRecentMatch(request, teamId);
      for (const m of body.data ?? []) {
        const catId = m.tournament?.category?.id;
        const catName = m.tournament?.category?.name;
        const found = catById.get(catId) as any;
        if (!found) continue; // category không nằm trong danh sách phổ biến (vd Tunisia) — bỏ qua, không fail
        checked++;
        expect(found.name, `category.id=${catId} trả tên khác giữa 2 route (match=${m.id})`).toBe(catName);
      }
    }
    expect(checked, 'cần ít nhất 1 category phổ biến để test có ý nghĩa').toBeGreaterThan(0);
  });
});

test.describe('[UTD-1165] Param bẫy — team_id không hợp lệ', () => {
  test('team_id không tồn tại — trả 200, code=1, data=[] (không 400/500, đúng theo TDD)', async ({ request }) => {
    const { status, body } = await getHistoricalRecentMatch(request, 'doesnotexist123');
    expect(status).toBe(200);
    expect(body.code).toBe(1);
    expect(body.data).toEqual([]);
  });
});

test.describe('[UTD-1165] tournament.id có group suffix (_N) — verify không bị encode lệch', () => {
  test('UEFA Nations League (group_num>0) — tournament.id giữ đúng suffix "_<group_num>"', async ({ request }) => {
    const { body } = await getHistoricalRecentMatch(request, '2es0s3kohj8ntnv'); // Netherlands
    const matches = (body.data ?? []).filter((m: any) => m.tournament?.group_num > 0);
    expect(matches.length, 'cần ít nhất 1 trận group stage để test có ý nghĩa').toBeGreaterThan(0);

    for (const m of matches) {
      const t = m.tournament;
      const expectedSuffix = `_${t.group_num}`;
      expect(t.id.endsWith(expectedSuffix), `tournament.id="${t.id}" phải kết thúc bằng "${expectedSuffix}" theo group_num=${t.group_num} (match=${m.id})`).toBe(true);
      // Double-encode điển hình sẽ làm suffix bị encode thành "_%32" hoặc tương tự thay vì "_2"
      expect(t.id).not.toMatch(/%/);
    }
  });
});
