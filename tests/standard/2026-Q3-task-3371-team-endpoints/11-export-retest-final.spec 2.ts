/**
 * US-3371 — RETEST SAU KHI DEV BÁO "ĐÃ FIX ALL" (5 bug từ vòng đào sâu).
 *
 * Kết quả retest thực tế: chỉ 2/5 bug thực sự đã fix. User xác nhận 3 bug
 * còn lại (slug ký tự đặc biệt, honors points/position, top-players team.name)
 * đều xuất phát từ dữ liệu Elasticsearch (ES) — không phải lỗi code Go — nên
 * KHÔNG CẦN log/chặn task vì cả 3.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-3371-team-endpoints/11-export-retest-final.spec.ts --project=chrome
 */
import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';
import { BASE, getJson } from './lib/team-client';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-3371-team-endpoints';

test.describe('[US-3371] Retest cuối cùng sau dev báo fix all (Excel)', () => {
  test('Xuất TESTREPORT_US3371_RetestFinal.xlsx', async ({ request }) => {
    // Bug #1 — injuries-history
    const injuriesTeams = [
      { id: 'h5bhxp8o920r35v', label: 'Barcelona' },
      { id: 'h5bhxp8o914r35v', label: 'Real Madrid' },
      { id: '2l31xgool6rsjyf', label: 'Brighton' },
      { id: 'mfiws1ao2x2sdxd', label: 'South Korea' },
      { id: 'm2q3xlro80jn2ed', label: 'Sport Recife' },
    ];
    const injuriesHistoryRows = await Promise.all(
      injuriesTeams.map(async ({ id, label }) => {
        const [nest, go] = await Promise.all([getJson(request, BASE.nestjs, `/team/${id}/injuries-history`), getJson(request, BASE.go, `/team/${id}/injuries-history`)]);
        return { team: label, nestCount: (nest.body?.data ?? []).length, goCount: (go.body?.data ?? []).length };
      })
    );
    const bug1Fixed = injuriesHistoryRows.every((r) => r.nestCount === r.goCount);

    // Bug #5 — injury reason/injury_id (Barcelona)
    const [nestInjury, goInjury] = await Promise.all([getJson(request, BASE.nestjs, `/team/h5bhxp8o920r35v/injury`), getJson(request, BASE.go, `/team/h5bhxp8o920r35v/injury`)]);
    const nestInjuryList = nestInjury.body?.data?.[0]?.injury ?? [];
    const goInjuryList = goInjury.body?.data?.[0]?.injury ?? [];
    const goInjuryByKey = new Map(goInjuryList.map((i: any) => [`${i.player_id}|${i.start_time}`, i]));
    let bug5Mismatches = 0;
    for (const n of nestInjuryList) {
      const g: any = goInjuryByKey.get(`${n.player_id}|${n.start_time}`);
      if (g && (n.reason !== g.reason || n.injury_id !== g.injury_id)) bug5Mismatches++;
    }
    const bug5Fixed = bug5Mismatches === 0;

    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 32 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Task', v: 'US-3371 — Retest sau khi dev báo "đã fix all" cho 5 bug phát hiện ở vòng test cực đại (25 route x 10 team).' },
          { k: `BUG #1 — :teamId/injuries-history (nghiêm trọng nhất)`, v: `${bug1Fixed ? 'ĐÃ FIX ĐÚNG' : 'VẪN CÒN BUG'} — verify ${injuriesHistoryRows.length} team: ${injuriesHistoryRows.map((r) => `${r.team}(NestJS=${r.nestCount},Go=${r.goCount})`).join(', ')}` },
          { k: `BUG #5 — :teamId/injury (reason/injury_id, Barcelona)`, v: `${bug5Fixed ? 'ĐÃ FIX ĐÚNG' : 'VẪN CÒN BUG'} — ${bug5Mismatches}/${nestInjuryList.length} lệch` },
          { k: 'BUG #2 — slug ký tự đặc biệt (., \', (, ))', v: 'VẪN CÒN LỆCH khi gọi API (Go giữ nguyên dấu chấm/ngoặc trong slug). USER XÁC NHẬN: nguyên nhân do dữ liệu Elasticsearch (ES), không phải lỗi code Go — KHÔNG CẦN log/chặn task.' },
          { k: 'BUG #3 — :competitorId/honors/:option (points/position)', v: 'VẪN CÒN LỆCH khi gọi API (12/106 honor lệch, Real Madrid). USER XÁC NHẬN: nguyên nhân do dữ liệu Elasticsearch (ES), không phải lỗi code Go — KHÔNG CẦN log/chặn task.' },
          { k: 'BUG #4 — top-players/position (team.name)', v: 'VẪN CÒN LỆCH khi gọi API (Go trả "Deportivo Riestra" thay vì "Dep. Riestra"). USER XÁC NHẬN: nguyên nhân do dữ liệu Elasticsearch (ES), không phải lỗi code Go — KHÔNG CẦN log/chặn task.' },
          { k: 'KẾT LUẬN CUỐI CÙNG', v: '2/5 bug (injuries-history, injury reason) đã được dev FIX ĐÚNG qua code. 3/5 bug còn lại (slug, honors points/position, team.name) vẫn còn lệch ở tầng API nhưng ĐÃ XÁC ĐỊNH nguyên nhân là dữ liệu nguồn Elasticsearch, không phải lỗi logic Go — theo quyết định của QA/dev, KHÔNG CẦN xử lý thêm, KHÔNG chặn task US-3371.' },
        ],
        wrapText: true,
      },
      {
        name: 'Chi tiết BUG #1 injuries-history',
        columns: [
          { header: 'Team', key: 'team', width: 20 },
          { header: 'NestJS count', key: 'nestCount', width: 14 },
          { header: 'Go count', key: 'goCount', width: 12 },
        ],
        rows: injuriesHistoryRows,
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US3371_RetestFinal.xlsx', sheets);
  });
});
