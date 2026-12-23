/**
 * US-4671 — ĐÍNH CHÍNH: dev xác nhận lỗi do DATA, không phải bug logic code.
 *
 * Report trước (01, 02) kết luận nguyên nhân là "trận bị kẹt status_id"
 * (dựa trên pattern đã thấy ở US-4766/US-4934). Dev báo lại đây là LỖI DATA
 * — verify lại sâu hơn và tìm ra nguyên nhân chính xác hơn: giải
 * "International Club Friendly" năm 2026 của Juventus bị nhà cung cấp dữ
 * liệu (Opta/TheSport) tạo thành 2 SEASON ID SONG SONG khác nhau cho cùng
 * 1 giải/năm, gây phân mảnh dữ liệu.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-4671-team-competition-sort/03-export-data-issue-correction.spec.ts --project=chrome
 */

import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-4671-team-competition-sort';

test.describe('[US-4671] Đính chính — lỗi do data (2 season ID song song)', () => {
  test('Xuất TESTREPORT_US4671_DataIssueCorrection.xlsx', async () => {
    const sheets: ExcelSheetSpec[] = [
      {
        name: 'ĐÍNH CHÍNH',
        columns: [
          { header: 'Mục', key: 'k', width: 32 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Phản hồi dev', v: 'Dev xác nhận bug Default Filter sai (Juventus hiển thị Serie A thay vì International Club Friendly) là LỖI DO DATA, không phải lỗi logic code sắp xếp.' },
          { k: 'Verify lại — tìm ra nguyên nhân chính xác', v: 'Giải "International Club Friendly" năm 2026 của Juventus có 2 SEASON ID KHÁC NHAU tồn tại song song: (1) n97akmlch92sjyf — season "chính thức" xuất hiện trong danh sách team-statistics/seasons, CÓ stats (6 trận) nhưng KHÔNG chứa trận gần nhất (Cremonese 02/10/2026). (2) k82rekhvz99repz — season CHỨA trận Cremonese 02/10 và toàn bộ 7 trận ICF năm 2026 thật sự, nhưng KHÔNG CÓ stats (query trả về {} rỗng) và KHÔNG xuất hiện trong danh sách season khả dụng.' },
          { k: 'Hệ quả', v: 'Vì hệ thống chỉ biết tới season n97akmlch92sjyf (có stats), nó không bao giờ "nhìn thấy" season k82rekhvz99repz (chứa trận mới nhất) khi tính "trận gần nhất" cho Default Filter. Trận Cremonese 02/10 — bằng chứng chính QA dùng để báo bug — vô hình với logic xác định Default, nên Default vẫn chọn Serie A (đúng theo dữ liệu nó thấy được, dù trên thực tế có trận ICF mới hơn).' },
          { k: 'So với kết luận TRƯỚC (đã rút lại)', v: 'Report trước (01, 02) cho rằng nguyên nhân là "trận bị kẹt status_id trong sport_events" (giống pattern US-4766/US-4934). Qua verify sâu hơn, nguyên nhân CHÍNH XÁC HƠN là: 2 season ID song song cho cùng 1 giải/năm — một vấn đề DATA ở tầng nguồn cấp dữ liệu (provider), không phải vấn đề status đồng bộ job nội bộ. Cả 2 đều là "lỗi data" nhưng khác cơ chế kỹ thuật cụ thể.' },
          { k: 'Phân loại', v: 'Đây là lỗi DATA ở nguồn cung cấp (Opta/TheSport tạo 2 season trùng lặp cho cùng giải/năm) — nằm ngoài phạm vi code của US-4671/US-4939. Đồng thuận với dev: không log bug code, cần báo đội data/vận hành để chuẩn hoá/gộp lại 2 season trùng lặp này (và kiểm tra xem có giải/năm nào khác bị tình trạng tương tự không).' },
          { k: 'Khuyến nghị kiểm tra thêm', v: 'Nên rà soát xem có bao nhiêu competition/season khác (ngoài International Club Friendly 2026 của Juventus) đang bị tình trạng 2 season ID song song tương tự — vì đây có thể là nguyên nhân chung cho nhiều case "Default Filter sai" đã phát hiện ở US-4671 (56 đội từng báo trước đó), không chỉ riêng Juventus.' },
        ],
        wrapText: true,
      },
      {
        name: 'Bằng chứng kỹ thuật',
        columns: [
          { header: 'Mục', key: 'k', width: 32 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Route liệt kê season', v: 'GET /api/v2/team/h5bhxp8ov4gr35v/team-statistics/seasons — trả về ICF 2026 = season_id "n97akmlch92sjyf"' },
          { k: 'Route match log thật', v: 'GET /api/v2/team/h5bhxp8ov4gr35v/events/last/{page} — 7 trận ICF năm 2026 (18/07 → 02/10) đều ghi season_id = "k82rekhvz99repz" (KHÁC season ở trên)' },
          { k: 'Verify season n97akmlch92sjyf có stats', v: 'GET .../unique-tournaments/jqcfxzpoopuzp9p/seasons/n97akmlch92sjyf/stats → {matches:6, goals:7, ...} — CÓ DATA nhưng thiếu trận Cremonese 02/10' },
          { k: 'Verify season k82rekhvz99repz có stats', v: 'GET .../unique-tournaments/jqcfxzpoopuzp9p/seasons/k82rekhvz99repz/stats → {} RỖNG — season chứa trận mới nhất nhưng không tính được stats' },
          { k: 'Kết luận', v: '2 season ID riêng biệt, không liên kết với nhau trong hệ thống — gây mất đồng bộ giữa "danh sách season khả dụng" và "match log thật".' },
        ],
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US4671_DataIssueCorrection.xlsx', sheets);
  });
});
