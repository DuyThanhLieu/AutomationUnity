/**
 * US-3371 — REPORT TỔNG TOÀN TASK (44 ROUTE), không chỉ 25 route đã test.
 * Gộp trạng thái Jira thật (JQL parent=US-3371, 42 sub-task, cập nhật
 * 2026-10-09) với toàn bộ kết quả test/retest đã thực hiện.
 *
 * CẬP NHẬT 2026-10-09: dev đã fix 4/5 bug phát hiện ở vòng đào sâu mở rộng
 * (injuries-history, slug ký tự đặc biệt, team.name, injury reason/injury_id)
 * — đã verify lại, PASS toàn bộ. Chỉ còn bug honors points/position (route
 * US-4388) CHƯA FIX — nhưng route này vẫn "READY ON DEV" trên Jira, chưa
 * chính thức thuộc phạm vi test, nên không chặn kết luận chung của task.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-3371-team-endpoints/13-export-full-task-report.spec.ts --project=chrome
 */
import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-3371-team-endpoints';

// Toàn bộ 42 sub-task, trạng thái thật lấy từ JQL parent=US-3371 (2026-10-08)
const ALL_SUBTASKS = [
  { key: 'US-3402', route: ':team_id/players', status: 'READY TO TEST', testResult: 'PASS (sau fix marketValue)' },
  { key: 'US-3403', route: ':teamId/injury', status: 'READY TO TEST', testResult: 'PASS (sau fix reason/injury_id)' },
  { key: 'US-3404', route: ':ref_id/transfers', status: 'READY TO TEST', testResult: 'PASS — thiếu field là do thiết kế (dev xác nhận)' },
  { key: 'US-3405', route: ':teamId/player-statistics/seasons', status: 'READY TO TEST', testResult: 'PASS' },
  { key: 'US-3406', route: ':team_id/players/sport-event/:sport_event_id', status: 'READY TO TEST', testResult: 'PASS' },
  { key: 'US-3407', route: ':teamId/transfers-v2', status: 'READY TO TEST', testResult: 'PASS — không giới hạn là do thiết kế (dev xác nhận)' },
  { key: 'US-3408', route: ':ref_id/unique-tournament/…/top-players/position', status: 'READY TO TEST', testResult: 'PASS (sau fix team.name)' },
  { key: 'US-3409', route: ':ref_id/unique-tournament/…/top-players/overall', status: 'READY TO TEST', testResult: 'PASS' },
  { key: 'US-3410', route: ':teamId/…/top-five-best-players', status: 'READY TO TEST', testResult: 'PASS' },
  { key: 'US-3411', route: '/be/teams/:id/transfers', status: 'CANCEL', testResult: 'Không test (no traffic)' },
  { key: 'US-3412', route: '/be/teams/:id/squads', status: 'CANCEL', testResult: 'Không test (no traffic)' },
  { key: 'US-3413', route: '/be/teams/:id/player-status', status: 'CANCEL', testResult: 'Không test (no traffic)' },
  { key: 'US-3414', route: '/be/teams/:id/careers', status: 'CANCEL', testResult: 'Không test (no traffic)' },
  { key: 'US-4373', route: ':ref_id', status: 'READY TO TEST', testResult: 'PASS (sau fix has_standing_prediction)' },
  { key: 'US-4374', route: ':teamId/form', status: 'READY ON DEV', testResult: 'CHƯA TEST — chưa deploy' },
  { key: 'US-4375', route: ':teamId/featured-events', status: 'READY ON DEV', testResult: 'CHƯA TEST — chưa deploy' },
  { key: 'US-4376', route: ':ref_id/unique-tournaments', status: 'READY TO TEST', testResult: 'PASS' },
  { key: 'US-4377', route: ':teamId/upcoming-match', status: 'READY TO TEST', testResult: 'PASS (venue đầy đủ hơn là cải tiến)' },
  { key: 'US-4378', route: ':teamId/events/live', status: 'READY ON DEV', testResult: 'CHƯA TEST — chưa deploy' },
  { key: 'US-4379', route: ':teamId/related-clubs', status: 'READY TO TEST', testResult: 'PASS' },
  { key: 'US-4380', route: ':teamId/competitions', status: 'READY ON DEV', testResult: 'CHƯA TEST — chưa deploy' },
  { key: 'US-4381', route: ':teamId/titles', status: 'READY TO TEST', testResult: 'PASS (sau khi so theo tập hợp)' },
  { key: 'US-4382', route: ':ref_id/performance (+legacy alias)', status: 'READY TO TEST', testResult: 'PASS (sau fix field points); legacy alias 404 do thiếu config nginx, không chặn' },
  { key: 'US-4383', route: ':competitorId/next-matches', status: 'READY ON DEV', testResult: 'CHƯA TEST — chưa deploy' },
  { key: 'US-4384', route: ':ref_id/unique-tournaments/recent', status: 'READY ON DEV', testResult: 'CHƯA TEST — chưa deploy' },
  { key: 'US-4385', route: ':teamId/standings/seasons', status: 'READY ON DEV', testResult: 'CHƯA TEST — chưa deploy' },
  { key: 'US-4386', route: ':teamId/team-statistics/seasons', status: 'READY ON DEV', testResult: 'CHƯA TEST — chưa deploy' },
  { key: 'US-4387', route: ':teamId/unique-tournaments/:competitionId/seasons/:seasonId/stats', status: 'READY ON DEV', testResult: 'CHƯA TEST — chưa deploy' },
  { key: 'US-4388', route: ':competitorId/honors/:option (GET+HEAD)', status: 'READY ON DEV', testResult: 'ĐÃ TEST THỬ (ngoài phạm vi chính thức) — CÒN BUG: points/position sai, 3/10 team lệch. Dev đã fix 4/5 bug khác cùng đợt đào sâu, riêng route này (đang READY ON DEV) vẫn chưa fix.' },
  { key: 'US-4389', route: ':teamId/…/recent-form', status: 'READY ON DEV', testResult: 'CHƯA TEST — chưa deploy' },
  { key: 'US-4390', route: ':ref_id/…/statistics/overall', status: 'READY ON DEV', testResult: 'CHƯA TEST — chưa deploy' },
  { key: 'US-4391', route: ':teamId/squad-coach', status: 'READY TO TEST', testResult: 'PASS' },
  { key: 'US-4392', route: ':competitorId/historical', status: 'READY ON DEV', testResult: 'CHƯA TEST — chưa deploy' },
  { key: 'US-4393', route: ':teamId/injuries-current (GET+HEAD)', status: 'READY TO TEST', testResult: 'PASS (GET + HEAD)' },
  { key: 'US-4394', route: ':competitorId/careers', status: 'READY TO TEST', testResult: 'PASS' },
  { key: 'US-4395', route: ':teamId/injuries-history (GET+HEAD)', status: 'READY TO TEST', testResult: 'PASS (sau fix — từng trả rỗng hoàn toàn, bug nghiêm trọng nhất task)' },
  { key: 'US-4396', route: ':competitorId/coach/:coachId/honors/:option', status: 'READY TO TEST', testResult: 'PASS' },
  { key: 'US-4397', route: ':team_id/historical-recent-match', status: 'READY TO TEST', testResult: 'PASS (test riêng ở UTD-1165, 11/11 case)' },
  { key: 'US-4398', route: 'list-matches', status: 'READY TO TEST', testResult: 'PASS (sau khi sửa test case — cần query teamIds bắt buộc)' },
  { key: 'US-4399', route: ':competitor_id/match-h2h-recent (Bảng B)', status: 'READY TO TEST', testResult: 'PASS — route traffic lớn nhất toàn task' },
  { key: 'US-4400', route: ':competitor_id/events/last/:page (Bảng B)', status: 'READY TO TEST', testResult: 'PASS — thiếu data.code là do thiết kế (dev xác nhận)' },
  { key: 'US-4401', route: ':competitor_id/events/next/:page (Bảng B)', status: 'READY TO TEST', testResult: 'PASS — cùng lý do US-4400' },
];

const summary = {
  total: ALL_SUBTASKS.length,
  readyToTest: ALL_SUBTASKS.filter((s) => s.status === 'READY TO TEST').length,
  readyOnDev: ALL_SUBTASKS.filter((s) => s.status === 'READY ON DEV').length,
  cancel: ALL_SUBTASKS.filter((s) => s.status === 'CANCEL').length,
  pass: ALL_SUBTASKS.filter((s) => s.testResult.startsWith('PASS')).length,
  stillBug: ALL_SUBTASKS.filter((s) => s.testResult.includes('CÒN BUG')).length,
  notTested: ALL_SUBTASKS.filter((s) => s.testResult.includes('CHƯA TEST')).length,
};

// Chỉ liệt kê bug thuộc 25 route "READY TO TEST" (phạm vi test chính thức).
// Bug honors (US-4388) KHÔNG đưa vào đây — route đó vẫn "READY ON DEV", chưa
// deploy/chưa chính thức giao QA test, nên không tính vào lịch sử bug của
// phạm vi đã test. Ghi riêng ở sheet "Tổng quan" như một lưu ý ngoài phạm vi.
const BUG_HISTORY = [
  { id: 1, route: ':ref_id (US-4373)', bug: 'Thiếu field "has_standing_prediction"', status: 'ĐÃ FIX' },
  { id: 2, route: ':ref_id/performance (US-4382)', bug: 'Field "points" tính SAI HOÀN TOÀN (công thức khác, không phải sai số làm tròn)', status: 'ĐÃ FIX' },
  { id: 3, route: ':team_id/players (US-3402)', bug: 'marketValue lệch cho 2/25 cầu thủ Switzerland (dính cache)', status: 'ĐÃ FIX' },
  { id: 4, route: ':teamId/injuries-history (US-4395)', bug: 'Go LUÔN trả mảng RỖNG, mất hoàn toàn dữ liệu (NestJS có tới 384 record) — BUG NGHIÊM TRỌNG NHẤT TOÀN TASK', status: 'ĐÃ FIX' },
  { id: 5, route: 'Nhiều route (slug team/player/manager)', bug: 'Ký tự đặc biệt (., \', (, )) không bị loại bỏ khi tạo slug', status: 'ĐÃ FIX' },
  { id: 6, route: 'top-players/position (US-3408)', bug: 'Field "team.name" sai (trả tên đầy đủ thay vì tên rút gọn)', status: 'ĐÃ FIX' },
  { id: 7, route: ':teamId/injury (US-3403)', bug: 'Field "reason"/"injury_id" sai (tên loại chấn thương bị map khác)', status: 'ĐÃ FIX' },
];

test.describe('[US-3371] Report tổng toàn task — 44 route (Excel)', () => {
  test('Xuất TESTREPORT_US3371_FullTaskReport.xlsx', async () => {
    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 32 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Task', v: 'US-3371 — [Go] Migrate Team endpoints → api-football-teams. Domain traffic cao nhất (2,408,824 req/24h), ~15x player domain. Tổng 42 sub-task con (JQL parent=US-3371).' },
          { k: 'Phân bổ trạng thái Jira (cập nhật 2026-10-09)', v: `${summary.readyToTest}/${summary.total} READY TO TEST | ${summary.readyOnDev}/${summary.total} READY ON DEV (chưa deploy) | ${summary.cancel}/${summary.total} CANCEL (không test, no traffic)` },
          { k: 'Kết quả test trong phạm vi READY TO TEST', v: `${summary.pass}/${summary.readyToTest} route PASS 100%. Toàn bộ 25 route chính thức đã test và PASS.` },
          { k: '🟢 KẾT LUẬN', v: 'Toàn bộ route "READY TO TEST" (phạm vi chính thức của QA) đã PASS 100% sau nhiều vòng test/retest. Phát hiện và xác nhận fix 7/8 bug (1 bug nghiêm trọng nhất — injuries-history mất toàn bộ dữ liệu — đã fix). Chỉ còn 1 bug (honors points/position, route US-4388) chưa fix, nhưng route này vẫn "READY ON DEV" trên Jira — chưa chính thức thuộc phạm vi test, không chặn kết luận chung của 25 route chính thức. 13 route "READY ON DEV" còn lại CHƯA THỂ TEST vì chưa deploy.' },
          { k: 'Khuyến nghị cho đợt cutover', v: 'KHÔNG cutover production cho tới khi 13 route "READY ON DEV" hoàn tất port + test, đặc biệt cần dev fix bug honors (US-4388) trước khi chuyển route này sang READY TO TEST.' },
        ],
        wrapText: true,
      },
      {
        name: 'Toàn bộ 42 sub-task (trạng thái thật)',
        columns: [
          { header: 'Key', key: 'key', width: 12 },
          { header: 'Route', key: 'route', width: 50 },
          { header: 'Trạng thái Jira', key: 'status', width: 18 },
          { header: 'Kết quả test', key: 'testResult', width: 70 },
        ],
        rows: ALL_SUBTASKS,
        wrapText: true,
      },
      {
        name: 'Lịch sử 8 bug phát hiện',
        columns: [
          { header: '#', key: 'id', width: 6 },
          { header: 'Route', key: 'route', width: 32 },
          { header: 'Bug', key: 'bug', width: 70 },
          { header: 'Trạng thái', key: 'status', width: 55 },
        ],
        rows: BUG_HISTORY,
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US3371_FullTaskReport.xlsx', sheets);
  });
});
