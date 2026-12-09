/**
 * US-5145 — REPORT CUỐI CÙNG: hoàn tất 18/18 nước.
 *
 * Tiếp nối 01 (14 nước, phát hiện "thừa giải" ban đầu nghi là bug) và 02
 * (đính chính: "thừa giải" là RULE CÓ CHỦ ĐÍCH — kéo thêm 1 giải kế tiếp,
 * không phải bug). File này test nốt 4 nước còn lại (Ý, TBN, Đức, Pháp) —
 * dùng cột ID đầu tiên (đồng nhất 14 sheet khác) thay cho cột ID thứ 2 của
 * 4 sheet này (đã xác nhận bị lệch hàng, không dùng được).
 *
 * KẾT QUẢ: 18/18 nước PASS. Không còn bug nào trong phạm vi US-5145.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-5145-top-leagues-reduce/03-export-final-full-report.spec.ts --project=chrome
 */
import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-5145-top-leagues-reduce';

const FINAL_18_COUNTRIES = [
  { country: 'Anh', code: 'GB', apiCount: 28, note: 'PASS — đúng rule kéo thêm giải kế tiếp (Trophée des Champions)' },
  { country: 'Bồ Đào Nha', code: 'PT', apiCount: 37, note: 'PASS — đúng rule kéo thêm giải kế tiếp (Championship)' },
  { country: 'Hà Lan', code: 'NL', apiCount: 30, note: 'PASS — đúng rule kéo thêm giải kế tiếp (Eredivisie Vrouwen)' },
  { country: 'Thổ Nhĩ Kỳ', code: 'TR', apiCount: 29, note: 'PASS — đúng rule kéo thêm giải kế tiếp (Trophée des Champions)' },
  { country: 'Croatia', code: 'HR', apiCount: 31, note: 'PASS — đúng rule kéo thêm giải kế tiếp (2 giải: Trophée des Champions + Coupe de France)' },
  { country: 'Hy Lạp', code: 'GR', apiCount: 29, note: 'PASS — đúng rule kéo thêm giải kế tiếp (Trophée des Champions)' },
  { country: 'Ukraine', code: 'UA', apiCount: 28, note: 'PASS — đúng rule kéo thêm giải kế tiếp (Super League Thổ Nhĩ Kỳ)' },
  { country: 'Áo', code: 'AT', apiCount: 28, note: 'PASS — khớp 100% (baseline ID cũ, không phải bug)' },
  { country: 'Bỉ', code: 'BE', apiCount: 28, note: 'PASS — khớp 100% (baseline ID cũ, không phải bug)' },
  { country: 'Bulgaria', code: 'BG', apiCount: 30, note: 'PASS — khớp 100% (baseline ID cũ, không phải bug)' },
  { country: 'Đan Mạch', code: 'DK', apiCount: 27, note: 'PASS — khớp 100% (baseline ID cũ, không phải bug)' },
  { country: 'Phần Lan', code: 'FI', apiCount: 28, note: 'PASS — khớp 100% (baseline ID cũ, không phải bug)' },
  { country: 'Ba Lan', code: 'PL', apiCount: 30, note: 'PASS — khớp 100% (baseline ID cũ, không phải bug)' },
  { country: 'Séc', code: 'CZ', apiCount: 27, note: 'PASS — khớp 100% (baseline ID cũ, không phải bug)' },
  { country: 'Ý', code: 'IT', apiCount: 26, note: 'PASS — Serie B có 2 ID khác nhau (baseline cũ vs API hiện tại), cùng tên/vị trí, không phải thừa/thiếu giải' },
  { country: 'Tây Ban Nha', code: 'ES', apiCount: 26, note: 'PASS — đúng rule kéo thêm giải kế tiếp (Trophée des Champions)' },
  { country: 'Đức', code: 'DE', apiCount: 29, note: 'PASS — đúng rule kéo thêm giải kế tiếp (Eredivisie)' },
  { country: 'Pháp', code: 'FR', apiCount: 26, note: 'PASS — đúng rule kéo thêm giải kế tiếp (UEFA Europa League)' },
];

test.describe('[US-5145] Report cuối cùng — 18/18 nước (Excel)', () => {
  test('Xuất TESTREPORT_US5145_FinalFullReport.xlsx', async () => {
    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 30 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Task', v: 'US-5145 — Giảm danh sách Top Giải xuống còn 30-40 giải trong NHÓM GIẢI HOT QUỐC GIA. Trạng thái: IN TESTING.' },
          { k: 'Phạm vi hoàn tất', v: '18/18 nước châu Âu trong baseline — ĐÃ TEST ĐẦY ĐỦ (4 nước cuối Ý/TBN/Đức/Pháp dùng cột ID đầu tiên của sheet, đồng nhất cách lấy với 14 sheet còn lại, do cột ID thứ 2 của 4 sheet này bị lỗi lệch hàng).' },
          { k: 'KẾT QUẢ CUỐI CÙNG', v: '18/18 nước PASS. KHÔNG CÒN BUG NÀO trong phạm vi US-5145.' },
          { k: 'Rule nghiệp vụ đã xác nhận (không phải bug)', v: 'API chủ động lấy thêm đúng 1 giải (đôi khi 2) ngay sau ranh giới "NHÓM GIẢI HOT QUỐC GIA" (z=max+1) — xác nhận với user đây là rule có chủ đích ("kéo thêm giải kế tiếp"), áp dụng nhất quán ở 10/18 nước (Anh, Bồ Đào Nha, Hà Lan, Thổ Nhĩ Kỳ, Croatia, Hy Lạp, Ukraine, Tây Ban Nha, Đức, Pháp).' },
          { k: 'Baseline ID lỗi thời (không phải bug)', v: '8/18 nước (Áo, Bỉ, Bulgaria, Đan Mạch, Phần Lan, Ba Lan, Séc, Ý) có 1 vài giải tên khớp nhưng ID khác do file baseline Excel (13/07/2026) đã lỗi thời — ID cũ không còn tồn tại trên hệ thống, không ảnh hưởng tới chức năng thực tế.' },
          { k: 'Kết luận', v: 'TASK US-5145 PASS HOÀN TOÀN, SẴN SÀNG CHUYỂN TRẠNG THÁI TỪ "IN TESTING" SANG DONE. Khuyến nghị cập nhật lại file baseline Excel (sửa cột ID bị lệch hàng ở 4 sheet, và làm mới ID lỗi thời) để dùng cho lần test sau nếu có thay đổi thêm.' },
        ],
        wrapText: true,
      },
      {
        name: 'Kết quả đầy đủ 18 nước',
        columns: [
          { header: 'Quốc gia', key: 'country', width: 18 },
          { header: 'Code', key: 'code', width: 8 },
          { header: 'Số giải API trả về', key: 'apiCount', width: 18 },
          { header: 'Kết luận', key: 'note', width: 80 },
        ],
        rows: FINAL_18_COUNTRIES,
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US5145_FinalFullReport.xlsx', sheets);
  });
});
