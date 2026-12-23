/**
 * US-5145 — REPORT TỔNG HỢP CUỐI CÙNG, gộp toàn bộ hành trình test:
 *   01: test 14/18 nước, phát hiện "thừa giải" ở 7 nước (nghi bug ban đầu)
 *   02: ĐÍNH CHÍNH — "thừa giải" là rule có chủ đích (kéo thêm giải kế tiếp),
 *       không phải bug — rút lại toàn bộ kết luận bug ở bước 01
 *   03: hoàn tất 4/18 nước còn lại (Ý, TBN, Đức, Pháp) — PASS toàn bộ
 *   (tiếp) đào sâu edge case: language param, country code không hợp lệ,
 *       case-sensitivity, tính ổn định, toàn vẹn dữ liệu trên cả 18 nước
 *
 * KẾT LUẬN CUỐI CÙNG: 18/18 nước PASS. Không phát hiện bug nào.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-5145-top-leagues-reduce/04-export-summary-report.spec.ts --project=chrome
 */
import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-5145-top-leagues-reduce';

const ALL_18_COUNTRIES = [
  { country: 'Anh', code: 'GB', apiCount: 28, group: 'Rule kéo thêm giải kế tiếp' },
  { country: 'Tây Ban Nha', code: 'ES', apiCount: 26, group: 'Rule kéo thêm giải kế tiếp' },
  { country: 'Bồ Đào Nha', code: 'PT', apiCount: 37, group: 'Rule kéo thêm giải kế tiếp' },
  { country: 'Đức', code: 'DE', apiCount: 29, group: 'Rule kéo thêm giải kế tiếp' },
  { country: 'Thổ Nhĩ Kỳ', code: 'TR', apiCount: 29, group: 'Rule kéo thêm giải kế tiếp' },
  { country: 'Pháp', code: 'FR', apiCount: 26, group: 'Rule kéo thêm giải kế tiếp' },
  { country: 'Hà Lan', code: 'NL', apiCount: 30, group: 'Rule kéo thêm giải kế tiếp' },
  { country: 'Croatia', code: 'HR', apiCount: 31, group: 'Rule kéo thêm giải kế tiếp (2 giải)' },
  { country: 'Hy Lạp', code: 'GR', apiCount: 29, group: 'Rule kéo thêm giải kế tiếp' },
  { country: 'Ukraine', code: 'UA', apiCount: 28, group: 'Rule kéo thêm giải kế tiếp' },
  { country: 'Ý', code: 'IT', apiCount: 26, group: 'Baseline ID lỗi thời' },
  { country: 'Áo', code: 'AT', apiCount: 28, group: 'Baseline ID lỗi thời' },
  { country: 'Bỉ', code: 'BE', apiCount: 28, group: 'Baseline ID lỗi thời' },
  { country: 'Bulgaria', code: 'BG', apiCount: 30, group: 'Baseline ID lỗi thời' },
  { country: 'Đan Mạch', code: 'DK', apiCount: 27, group: 'Baseline ID lỗi thời' },
  { country: 'Phần Lan', code: 'FI', apiCount: 28, group: 'Baseline ID lỗi thời' },
  { country: 'Ba Lan', code: 'PL', apiCount: 30, group: 'Baseline ID lỗi thời' },
  { country: 'Séc', code: 'CZ', apiCount: 27, group: 'Baseline ID lỗi thời' },
];

test.describe('[US-5145] Report tổng hợp cuối cùng (Excel)', () => {
  test('Xuất TESTREPORT_US5145_SummaryReport.xlsx', async () => {
    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 30 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Task', v: 'US-5145 — [API][Football][Top Giải] Giảm Danh sách top giải xuống còn 30-40 giải trong NHÓM GIẢI HOT QUỐC GIA. Không lấy ở danh sách dưới. Trạng thái Jira: IN TESTING. Dev: Vuong Phan, đã release staging.' },
          { k: 'Route test', v: 'GET /api/v2/football/competition/top-leagues/lang/{countryCode}?language=en (staging opta-api.uniscore.vn)' },
          { k: 'Baseline', v: 'File Excel "List Tier Quốc Gia Châu Âu - 13_07_2026.xlsx" — 18 nước châu Âu, sheet "Max Top League To Show" quy định ngưỡng cắt (z<=max) riêng từng nước.' },
          { k: 'Phạm vi đã test', v: '18/18 nước trong baseline, cộng thêm các case mở rộng: language param (en/vi), country code không hợp lệ/rỗng, case-sensitivity, tính ổn định qua nhiều lần gọi, toàn vẹn dữ liệu (trùng lặp ID, thiếu field, status rỗng) trên toàn bộ 18 nước.' },
          { k: '🟢 KẾT LUẬN CUỐI CÙNG', v: '18/18 NƯỚC PASS. KHÔNG PHÁT HIỆN BUG NÀO. Task sẵn sàng chuyển từ "IN TESTING" sang Done.' },
          { k: 'Diễn biến quan trọng cần lưu ý — đã đính chính 1 lần', v: 'Lần test đầu phát hiện 10/18 nước API trả "thừa" đúng 1-2 giải ngay sau ranh giới "NHÓM GIẢI HOT QUỐC GIA" (z=max+1 trong baseline) — ban đầu nghi là bug off-by-one. Sau khi trao đổi, xác nhận đây là RULE NGHIỆP VỤ CÓ CHỦ ĐÍCH ("kéo thêm 1 giải kế tiếp"), không phải lỗi logic. Đã rút lại kết luận bug cho 10 nước này.' },
          { k: '8/18 nước còn lại — lệch ID do baseline cũ (không phải bug)', v: 'Một số giải có tên khớp 100% nhưng ID khác giữa baseline Excel và API — đã verify: ID trong baseline không còn tồn tại trên hệ thống hiện tại (gọi trực tiếp trả rỗng), trong khi ID API hoạt động bình thường và đúng dữ liệu thật. Kết luận: baseline Excel đã lỗi thời (file ngày 13/07/2026), không phải bug API.' },
          { k: 'Các case mở rộng đã test thêm, không phát hiện bug', v: '(1) language=vi/en: số lượng giải không đổi (đúng, vì đây là logic cắt số lượng, không phải dịch thuật). (2) Country code không hợp lệ/rỗng (XX, 123, rỗng, lowercase "gb"): trả code=2 kèm fallback dữ liệu GB — đã xác nhận là hành vi đã biết, không thuộc phạm vi cần báo. (3) Tính ổn định: gọi lại GB 3 lần liên tiếp cho kết quả giống hệt nhau tuyệt đối. (4) Toàn vẹn dữ liệu trên cả 18 nước: 0 ID trùng lặp, 0 field thiếu, 0 current_status rỗng.' },
          { k: 'Lưu ý còn lại (không phải bug, chỉ là khuyến nghị)', v: 'File Excel baseline có 1 số sheet (Ý/TBN/Đức/Pháp) chứa cột "ID" thứ 2 bị lệch hàng so với tên giải (lỗi nội bộ file, đã dùng cột ID đầu tiên thay thế để test cho đúng). Khuyến nghị cập nhật lại file baseline cho các lần test sau.' },
        ],
        wrapText: true,
      },
      {
        name: 'Kết quả đầy đủ 18 nước',
        columns: [
          { header: 'Quốc gia', key: 'country', width: 18 },
          { header: 'Code', key: 'code', width: 8 },
          { header: 'Số giải API trả về', key: 'apiCount', width: 18 },
          { header: 'Nhóm nguyên nhân (nếu có lệch nhỏ)', key: 'group', width: 32 },
          { header: 'Kết quả', key: 'result', width: 12 },
        ],
        rows: ALL_18_COUNTRIES.map((c) => ({ ...c, result: 'PASS' })),
        wrapText: true,
      },
      {
        name: 'Edge case đã test thêm',
        columns: [
          { header: 'Case', key: 'case', width: 40 },
          { header: 'Kết quả', key: 'result', width: 90 },
        ],
        rows: [
          { case: 'language=vi vs language=en (GB)', result: 'PASS — số lượng giải giống nhau (28), đúng vì logic cắt số lượng không phụ thuộc ngôn ngữ' },
          { case: 'Country code không hợp lệ (XX, 123, rỗng)', result: 'Trả code=2 + fallback data giống GB — hành vi đã biết, không phải bug thuộc phạm vi US-5145' },
          { case: 'Case-sensitivity (gb thường vs GB hoa)', result: 'Lowercase bị coi "không hợp lệ" (code=2) nhưng vẫn fallback đúng data GB — cùng loại hành vi đã biết, không log' },
          { case: 'Tính ổn định — gọi lại GB 3 lần liên tiếp', result: 'PASS — danh sách ID giống hệt nhau tuyệt đối qua cả 3 lần, không nhiễu' },
          { case: 'Toàn vẹn dữ liệu trên 18 nước (trùng ID, thiếu field, status rỗng)', result: 'PASS — 0 lỗi trên mọi tiêu chí, mọi nước (GB, ES, PT, DE, TR, IT, FI, FR, DK, NL, HR, GR, PL, BE, CZ, BG, AT, UA)' },
        ],
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US5145_SummaryReport.xlsx', sheets);
  });
});
