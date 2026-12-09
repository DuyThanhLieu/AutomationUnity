/**
 * US-5145 — ĐÍNH CHÍNH: "thừa 1-2 giải ngay sau ranh giới nhóm Hot" KHÔNG
 * PHẢI BUG.
 *
 * Report trước (01-export-report.spec.ts) kết luận SAI rằng 7/14 nước
 * (Anh, Bồ Đào Nha, Hà Lan, Thổ Nhĩ Kỳ, Croatia, Hy Lạp, Ukraine) có bug
 * off-by-one vì API trả thừa đúng giải đứng ngay sau ngưỡng max (z=max+1).
 *
 * User xác nhận: đây là RULE NGHIỆP VỤ CÓ CHỦ ĐÍCH — "kéo thêm 1 giải kế
 * tiếp" khi cắt danh sách Top Giải theo nhóm Hot Quốc gia, không phải lỗi
 * logic. Rút lại toàn bộ kết luận "BUG" ở report trước cho 7 nước này.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-5145-top-leagues-reduce/02-export-correction.spec.ts --project=chrome
 */
import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-5145-top-leagues-reduce';

const PREVIOUSLY_FLAGGED = [
  { country: 'Anh', code: 'GB', extra: 'Trophée des Champions (Pháp)' },
  { country: 'Bồ Đào Nha', code: 'PT', extra: 'Championship (Anh)' },
  { country: 'Hà Lan', code: 'NL', extra: 'Netherlands Eredivisie Vrouwen' },
  { country: 'Thổ Nhĩ Kỳ', code: 'TR', extra: 'Trophée des Champions (Pháp)' },
  { country: 'Croatia', code: 'HR', extra: 'Trophée des Champions + Coupe de France (Pháp, 2 giải)' },
  { country: 'Hy Lạp', code: 'GR', extra: 'Trophée des Champions (Pháp)' },
  { country: 'Ukraine', code: 'UA', extra: 'Super League (Thổ Nhĩ Kỳ)' },
];

test.describe('[US-5145] Đính chính — rule kéo thêm giải kế tiếp (Excel)', () => {
  test('Xuất TESTREPORT_US5145_Correction.xlsx', async () => {
    const sheets: ExcelSheetSpec[] = [
      {
        name: 'ĐÍNH CHÍNH',
        columns: [
          { header: 'Mục', key: 'k', width: 30 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Tóm tắt', v: 'Report trước (01-export-report) kết luận SAI rằng 7/14 nước có "bug off-by-one" vì API trả thừa 1-2 giải ngay sau ranh giới nhóm Hot. User xác nhận: đây là RULE NGHIỆP VỤ CÓ CHỦ ĐÍCH ("kéo thêm 1 giải/trận kế tiếp"), không phải lỗi logic — đã từng nhờ test rule này ở trước đó.' },
          { k: 'RÚT LẠI kết luận "BUG" cho 7 nước', v: `${PREVIOUSLY_FLAGGED.map((p) => p.country).join(', ')} — tất cả chuyển từ "BUG" sang "PASS — đúng theo rule kéo thêm giải kế tiếp".` },
          { k: 'Vì sao dễ nhầm thành bug', v: 'Giải "thừa" luôn đúng y hệt giải đứng ở vị trí z=max+1 (ngay sau ngưỡng) trong bảng gốc — nhìn bề ngoài giống lỗi off-by-one kinh điển (dùng "<=" thừa 1 so với "<"). Nhưng đây thực chất là hành vi ĐÚNG THEO THIẾT KẾ: hệ thống chủ động lấy thêm đúng 1 giải kế tiếp ngoài ranh giới nhóm Hot.' },
          { k: 'KẾT LUẬN MỚI', v: '14/14 nước đã test (trừ 4 nước Ý/TBN/Đức/Pháp còn vướng lỗi baseline Excel) đều PASS — KHÔNG CÒN BUG nào liên quan tới US-5145 trong phạm vi đã kiểm tra.' },
          { k: 'Việc còn lại', v: 'Vẫn cần file Excel baseline đã sửa đúng cột ID cho 4 sheet Ý/TBN/Đức/Pháp để test nốt 4/18 nước còn lại — áp dụng đúng rule "kéo thêm 1 giải kế tiếp" khi đối chiếu, không coi đó là bug.' },
        ],
        wrapText: true,
      },
      {
        name: 'Chi tiết 7 nước đã rút lại kết luận',
        columns: [
          { header: 'Quốc gia', key: 'country', width: 16 },
          { header: 'Code', key: 'code', width: 8 },
          { header: 'Giải kế tiếp được kéo thêm', key: 'extra', width: 50 },
          { header: 'Kết luận cũ (SAI)', key: 'old', width: 16 },
          { header: 'Kết luận mới (ĐÚNG)', key: 'new', width: 20 },
        ],
        rows: PREVIOUSLY_FLAGGED.map((p) => ({ ...p, old: 'BUG', new: 'PASS — đúng rule' })),
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US5145_Correction.xlsx', sheets);
  });
});
