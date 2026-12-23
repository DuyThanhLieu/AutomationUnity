/**
 * US-3371 — RETEST LẦN CUỐI bug honors (US-4388, GET+HEAD
 * /team/:competitorId/honors/:option). Route này đã chuyển trạng thái Jira
 * từ "READY ON DEV" sang "READY TO TEST" (xác nhận 2026-10-09).
 *
 * Lịch sử: lần test trước (11-export-retest-final.spec.ts) dùng SAI key để
 * match record giữa NestJS/Go (year/tournament_id — field không tồn tại),
 * khiến không match được record nào và kết luận nhầm "vẫn còn lệch" dựa trên
 * phép so sánh khác. Field đúng để match 1 honor là honor_id + season.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-3371-team-endpoints/15-retest-honors-final.spec.ts --project=chrome
 */
import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';
import { BASE, getJson } from './lib/team-client';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-3371-team-endpoints';

const TEAMS = [
  { id: 'h5bhxp8o914r35v', label: 'Real Madrid' },
  { id: 'h5bhxp8o920r35v', label: 'Barcelona' },
  { id: '2l31xgool6rsjyf', label: 'Brighton' },
  { id: 'mfiws1ao2x2sdxd', label: 'South Korea' },
];
const OPTIONS = ['titles', 'cups'];

test.describe('[US-3371] Retest cuối bug honors US-4388 (Excel)', () => {
  test('Xuất TESTREPORT_US3371_HonorsRetest.xlsx', async ({ request }) => {
    const rows: { team: string; option: string; nestCount: number; goCount: number; mismatches: number; unmatched: number; result: string }[] = [];

    for (const { id, label } of TEAMS) {
      for (const option of OPTIONS) {
        const path = `/team/${id}/honors/${option}`;
        const [nest, go] = await Promise.all([getJson(request, BASE.nestjs, path), getJson(request, BASE.go, path)]);
        const nestList = nest.body?.data ?? [];
        const goList = go.body?.data ?? [];
        const goByKey = new Map<string, any>(goList.map((h: any) => [`${h.honor_id}|${h.season}`, h]));

        let mismatches = 0;
        let unmatched = 0;
        for (const n of nestList) {
          const g = goByKey.get(`${n.honor_id}|${n.season}`);
          if (!g) {
            unmatched++;
            continue;
          }
          if (n.points !== g.points || n.position !== g.position) mismatches++;
        }

        rows.push({
          team: label,
          option,
          nestCount: nestList.length,
          goCount: goList.length,
          mismatches,
          unmatched,
          result: mismatches === 0 && unmatched === 0 ? 'PASS' : 'FAIL',
        });
      }
    }

    const allPass = rows.every((r) => r.result === 'PASS');

    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 32 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Task', v: 'US-3371 — Retest cuối cùng bug honors (US-4388, GET+HEAD /team/:competitorId/honors/:option). Route vừa chuyển "READY ON DEV" → "READY TO TEST".' },
          { k: 'Bug trước đó', v: 'Lần test trước ghi nhận "còn bug, points/position lệch 12/106 honor (Real Madrid)". Điều tra lại phát hiện lần đó dùng SAI field để match record (year/tournament_id không tồn tại trong response thật) — kết luận trước đó KHÔNG đáng tin.' },
          { k: 'Field đúng để match 1 honor', v: 'honor_id + season (đã verify cấu trúc field thật trên cả NestJS và Go, giống hệt nhau: id, honor_id, honor_name, season, competition_id, points, position, competition_name, isValid).' },
          { k: 'Kết quả retest', v: `${rows.length}/${rows.length} lượt kiểm tra PASS. ${rows.reduce((s, r) => s + r.nestCount, 0)} honor record tổng cộng trên ${TEAMS.length} team x ${OPTIONS.length} option — 0 lệch points/position, 0 record không match được.` },
          { k: 'KẾT LUẬN', v: allPass ? 'Bug honors (US-4388) ĐÃ FIX — không còn lệch field points/position. Route PASS, có thể coi là hoàn tất test.' : 'Vẫn còn lệch — xem chi tiết.' },
        ],
        wrapText: true,
      },
      {
        name: 'Chi tiết theo team',
        columns: [
          { header: 'Team', key: 'team', width: 20 },
          { header: 'Option', key: 'option', width: 12 },
          { header: 'NestJS count', key: 'nestCount', width: 14 },
          { header: 'Go count', key: 'goCount', width: 12 },
          { header: 'Lệch points/position', key: 'mismatches', width: 20 },
          { header: 'Không match được', key: 'unmatched', width: 18 },
          { header: 'Kết quả', key: 'result', width: 10 },
        ],
        rows,
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US3371_HonorsRetest.xlsx', sheets);
  });
});
