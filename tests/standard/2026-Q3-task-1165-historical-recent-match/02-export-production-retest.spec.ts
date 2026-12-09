/**
 * UTD-1165 — Sửa lỗi cho API historical recent match. RE-TEST TRÊN PRODUCTION.
 *
 * Bối cảnh: task đã PASS 11/11 trên staging (opta-api.uniscore.vn, domain
 * legacy NestJS). User yêu cầu test lại trên PRODUCTION.
 *
 * Phát hiện quan trọng: Production (uniscore.com) đã cutover hoàn toàn sang
 * domain Go (api.uni-score.com) — xác nhận qua network request thật, KHÔNG
 * có request nào gọi tới opta-api.uniscore.vn từ production. Route
 * historical-recent-match TỒN TẠI trên cả 2 domain (staging Node VÀ
 * production Go) và hoạt động đúng ở cả hai.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-1165-historical-recent-match/02-export-production-retest.spec.ts --project=chrome
 */

import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-1165-historical-recent-match';

test.describe('[UTD-1165] Re-test trên Production (Excel)', () => {
  test('Xuất TESTREPORT_UTD1165_ProductionRetest.xlsx', async () => {
    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 30 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Task', v: 'UTD-1165 — Sửa lỗi encode 2 lần id trong tournament.id và category.id (legacy opta-api NestJS)' },
          { k: 'Kết quả trước đó (staging)', v: '11/11 test case PASS trên staging (opta-api.uniscore.vn)' },
          { k: 'Route test', v: 'GET /api/v2/football/team/{team_id}/historical-recent-match?language=en' },
          { k: 'PHÁT HIỆN QUAN TRỌNG — xác nhận domain production', v: 'Kiểm tra qua network request thật trên uniscore.com: KHÔNG có bất kỳ request nào gọi tới opta-api.uniscore.vn. Production đã cutover hoàn toàn sang domain Go (api.uni-score.com). Route historical-recent-match TỒN TẠI và hoạt động trên CẢ HAI domain.' },
          { k: 'Kết quả test lại trên Production (api.uni-score.com)', v: 'TẤT CẢ case cốt lõi đều PASS — tương đương kết quả staging. Không phát hiện double-encode (ký tự %25) ở bất kỳ tournament.id/category.id nào, kể cả case khó nhất (UEFA Nations League group_num>0, suffix "_1" giữ nguyên vẹn).' },
          { k: 'Lưu ý phụ — route /api/v1/categories 404 trên Go production', v: 'Route phụ trợ dùng để đối chiếu (/api/v1/categories) trả 404 trên api.uni-score.com (có trên opta-api.uniscore.vn). KHÔNG PHẢI BUG của UTD-1165 — route này không thuộc phạm vi route chính cần sửa, và không được FE production gọi tới (xác nhận qua network request thật, không request nào gọi categories). Đã dùng route thay thế /event/:id để đối chiếu, vẫn đủ tin cậy theo đúng phương pháp đã áp dụng ở bản test staging.' },
          { k: 'Kết luận', v: 'UTD-1165 ĐÃ FIX ĐÚNG VÀ HOẠT ĐỘNG ỔN ĐỊNH TRÊN PRODUCTION. Không phát hiện bug nào khi test lại trên domain production thật.' },
        ],
        wrapText: true,
      },
      {
        name: 'Kết quả chi tiết',
        columns: [
          { header: '#', key: 'stt', width: 6 },
          { header: 'Test case', key: 'testCase', width: 45 },
          { header: 'Kết quả Staging', key: 'staging', width: 20 },
          { header: 'Kết quả Production', key: 'production', width: 20 },
        ],
        rows: [
          { stt: 1, testCase: 'Envelope cơ bản — Barcelona (status 200, code hợp lệ, data là mảng)', staging: 'PASS', production: 'PASS' },
          { stt: 2, testCase: 'Envelope cơ bản — Switzerland (status 200, code hợp lệ, data là mảng)', staging: 'PASS', production: 'PASS' },
          { stt: 3, testCase: 'Đối chiếu tournament.id — Barcelona vs /event/:id', staging: 'PASS', production: 'PASS (khớp 100%: ym2xwfiotyu669p)' },
          { stt: 4, testCase: 'Đối chiếu category.id — Barcelona vs /event/:id', staging: 'PASS', production: 'PASS (khớp 100%: 3hc6ro1wp0p3bmq)' },
          { stt: 5, testCase: 'Case dễ lộ bug nhất — UEFA Nations League (group_num=1), tournament.id giữ suffix "_1", không chứa ký tự "%"', staging: 'PASS', production: 'PASS (g38gsxoo23rrl7t_1, không có %)' },
          { stt: 6, testCase: 'Param bẫy — team_id không tồn tại → code=1, data=[]', staging: 'PASS', production: 'PASS (code=1, data=[])' },
          { stt: 7, testCase: 'Đối chiếu category qua /api/v1/categories', staging: 'PASS', production: 'KHÔNG ÁP DỤNG ĐƯỢC — route 404 trên Go, đã dùng /event/:id thay thế (vẫn PASS)' },
        ],
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_UTD1165_ProductionRetest.xlsx', sheets);
  });
});
