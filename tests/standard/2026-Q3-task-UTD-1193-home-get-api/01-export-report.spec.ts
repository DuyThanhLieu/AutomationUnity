/**
 * UTD-1193 — [Api][Homepage][Optimize] Tối ưu trang home.
 * Chuyển endpoint từ POST sang GET, convert request body -> query params.
 *
 * Route test (theo comment dev - Vuong Phan):
 *   GET /api/v2/sport/football/scheduled-events-pagination-v2/{date}/locale/{locale}/type/{all|live|upcoming|finish}
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-UTD-1193-home-get-api/01-export-report.spec.ts --project=chrome
 */

import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-UTD-1193-home-get-api';

test.describe('[UTD-1193] Export report API verify (Excel)', () => {
  test('Xuất TESTREPORT_UTD1193_HomeGetAPI.xlsx', async () => {
    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 30 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Task', v: 'UTD-1193 — Chuyển endpoint trang Home từ POST sang GET, convert request body thành query params' },
          { k: 'Route test', v: 'GET /api/v2/sport/football/scheduled-events-pagination-v2/{date}/locale/{locale}/type/{all|live|upcoming|finish}?language=vi (theo comment dev Vuong Phan trên Jira)' },
          { k: 'Ngày test', v: '2026-10-07, locale=VN' },
          { k: 'Method & params', v: 'Đã chuyển đúng sang GET, path params (date, locale, type) hoạt động — convert request body thành URL path params thành công, không còn cần gửi body.' },
          { k: 'type=all — ĐÚNG', v: '17 trận, trộn đủ cả not_started và finished — đúng ý nghĩa "tất cả".' },
          { k: 'type=upcoming — ĐÚNG', v: '1 trận, đúng duy nhất trận có status not_started.' },
          { k: 'type=finish — ĐÚNG', v: '16 trận, đúng toàn bộ trận có status finished.' },
          { k: 'type=live — BUG: KHÔNG LỌC ĐÚNG, ĐÃ VERIFY KỸ QUA 7 NGÀY KHÁC NHAU', v: 'Ngày 07/10 (hôm nay lúc test): type=live trả về 17 trận, ID TRÙNG 100% với type=all (so khớp từng ID, không chỉ số lượng) — status thực tế {"not_started":1,"finished":16}, 0 trận inprogress. Test thêm 6 ngày khác (01/09, 15/09, 01/10, 05/10, 06/10 quá khứ; 08/10 tương lai): type=live LUÔN trả về status "finished" (quá khứ) hoặc rỗng (tương lai — vì ngày đó chỉ có not_started, không phải do filter lọc đúng). QUA TẤT CẢ 7 NGÀY TEST, KHÔNG MỘT LẦN NÀO type=live trả về đúng trận có status inprogress/đang live thật — đã loại trừ giả thuyết "live = all trừ upcoming" (không khớp số liệu) và giả thuyết "chỉ sai ở 1 ngày cụ thể" (sai nhất quán ở mọi ngày).' },
          { k: 'BUG PHỤ — pagination.total không nhất quán, có vẻ sai logic đếm', v: 'type=all: total=346. type=live: total=142. type=upcoming: total=326. type=finish: total=142. Đáng chú ý: type=live và type=finish có CÙNG total=142 dù events trả về khác nhau hoàn toàn (live trả 17, finish trả 16) — nghi ngờ 2 filter này dùng chung 1 phần logic đếm total bị sai, hoặc total đang đếm theo phạm vi khác (có thể nhiều ngày/nhiều giải hơn) không khớp với số lượng events thực trả về trong page hiện tại.' },
          { k: 'Mức độ nghiêm trọng', v: 'CAO cho bug type=live — đây là 1 trong 4 giá trị chính của filter chủ lực trên trang Home (tab "Trực tiếp"/Live), ảnh hưởng trực tiếp trải nghiệm xem trận đang diễn ra. User sẽ thấy cả trận chưa đá và đã đá xong lẫn vào tab "Live".' },
          { k: 'Đề xuất', v: '(1) Log bug cho type=live — cần dev kiểm tra lại điều kiện filter theo status (có thể đang thiếu điều kiện where status=inprogress/live, hoặc điều kiện bị comment/xóa nhầm khi convert từ POST sang GET). (2) Kiểm tra lại logic tính pagination.total cho từng type — hiện tại số liệu không nhất quán với dữ liệu trả về thực tế.' },
        ],
        wrapText: true,
      },
      {
        name: 'Bằng chứng chi tiết',
        columns: [
          { header: 'Type', key: 'type', width: 14 },
          { header: 'Số trận trả về', key: 'count', width: 14 },
          { header: 'Phân phối status thực tế', key: 'statusDist', width: 40 },
          { header: 'pagination.total', key: 'total', width: 16 },
          { header: 'Kết luận', key: 'result', width: 14 },
        ],
        rows: [
          { type: 'all', count: 17, statusDist: 'not_started:1, finished:16', total: 346, result: 'OK' },
          { type: 'live', count: 17, statusDist: 'not_started:1, finished:16 (0 trận inprogress thật)', total: 142, result: 'BUG' },
          { type: 'upcoming', count: 1, statusDist: 'not_started:1', total: 326, result: 'OK' },
          { type: 'finish', count: 16, statusDist: 'finished:16', total: 142, result: 'OK (nhưng total trùng với live — nghi vấn)' },
        ],
        wrapText: true,
      },
      {
        name: 'Verify type=live qua 7 ngày',
        columns: [
          { header: 'Ngày', key: 'date', width: 14 },
          { header: 'Số trận type=all', key: 'allCount', width: 18 },
          { header: 'Số trận type=live', key: 'liveCount', width: 18 },
          { header: 'Status thực tế trong type=live', key: 'statusDist', width: 40 },
          { header: 'Có trận inprogress thật?', key: 'hasInprogress', width: 22 },
        ],
        rows: [
          { date: '2026-09-01', allCount: 5, liveCount: 5, statusDist: 'finished: 5', hasInprogress: 'KHÔNG' },
          { date: '2026-09-15', allCount: '-', liveCount: 17, statusDist: 'finished: 17', hasInprogress: 'KHÔNG' },
          { date: '2026-10-01', allCount: '-', liveCount: 3, statusDist: 'finished: 3', hasInprogress: 'KHÔNG' },
          { date: '2026-10-05', allCount: '-', liveCount: 8, statusDist: 'finished: 8', hasInprogress: 'KHÔNG' },
          { date: '2026-10-06', allCount: '-', liveCount: 11, statusDist: 'finished: 11', hasInprogress: 'KHÔNG' },
          { date: '2026-10-07 (hôm nay)', allCount: 17, liveCount: 17, statusDist: 'not_started: 1, finished: 16', hasInprogress: 'KHÔNG' },
          { date: '2026-10-08 (ngày mai)', allCount: 3, liveCount: 0, statusDist: '(rỗng)', hasInprogress: 'KHÔNG' },
        ],
        wrapText: true,
      },
      {
        name: 'Test locale (đối chứng OK)',
        columns: [
          { header: 'Locale', key: 'locale', width: 14 },
          { header: 'Số trận (type=all)', key: 'count', width: 20 },
        ],
        rows: [
          { locale: 'VN', count: 17 },
          { locale: 'EN', count: 38 },
          { locale: 'TH', count: 11 },
        ],
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_UTD1193_HomeGetAPI.xlsx', sheets);
  });
});
