/**
 * US-3371 — TEST CỰC ĐẠI: toàn bộ 25 route x 10 team, deep-diff từng field.
 * Chạy bằng script độc lập .scratch/us3371-max-coverage.mjs (210 test case),
 * verify tay từng phát hiện trước khi đưa vào report này (loại trừ nhiễu do
 * dữ liệu real-time và cải tiến hợp lệ của Go, chỉ giữ bug THẬT).
 *
 * KẾT QUẢ: phát hiện 2 BUG MỚI NGHIÊM TRỌNG chưa từng được ghi nhận:
 *
 *   BUG MỚI #4 (NGHIÊM TRỌNG NHẤT TOÀN TASK) — :teamId/injuries-history
 *   (US-4395): Go LUÔN trả mảng rỗng [], bất kể team nào — MẤT HOÀN TOÀN DỮ
 *   LIỆU. Xác nhận 4/10 team có data thật ở NestJS (Barcelona 262 record,
 *   Real Madrid 384, Brighton 201, South Korea 38, Sport Recife 2) nhưng Go
 *   trả 0 cho TẤT CẢ. Route này trước đó bị báo "PASS" vì team test ban đầu
 *   tình cờ không có lịch sử chấn thương (rỗng ở cả 2 bên) — false negative
 *   do chọn mẫu team không đại diện.
 *
 *   BUG MỚI #5 — slug bị xử lý sai cho tên có ký tự đặc biệt (dấu chấm,
 *   ngoặc, nháy đơn): "A.S Ariana" → Go "a.s-ariana" (giữ dấu chấm, SAI) vs
 *   NestJS "as-ariana" (ĐÚNG). "CS Hammam-Lif" → Go giữ dấu chấm sai tương tự.
 *   "Nautico (PE)" → Go "nautico-(pe)" (giữ ngoặc, SAI) vs NestJS "nautico-pe"
 *   (ĐÚNG). "Newell's Old Boys" → Go giữ dấu nháy đơn trong slug (SAI).
 *   NGƯỢC LẠI, với tên có dấu Latin (é, ú, ö...), Go xử lý ĐÚNG HƠN NestJS:
 *   "Atlético Lanús" → Go "club-atletico-lanus" (ĐÚNG, bỏ dấu chuẩn) vs NestJS
 *   "club-atltico-lans" (SAI, NestJS cắt mất chữ cái thay vì chỉ bỏ dấu).
 *   "José Mourinho" → Go "jose-mourinho" (ĐÚNG) vs NestJS "jos-mourinho" (SAI).
 *   => Go slugify tốt hơn NestJS ở dấu Latin nhưng THIẾU xử lý ký tự đặc biệt
 *   (., ', (, )) — cần bổ sung bước loại bỏ các ký tự này trong hàm slugify.
 *
 * ĐÃ LOẠI TRỪ (không phải bug, qua verify tay):
 *   - sport.name "Fooball"(NestJS,sai) vs "Football"(Go,đúng) — Go đã SỬA lỗi
 *     chính tả cũ của NestJS, là cải tiến.
 *   - generalInformation.totalTrophies: NestJS trả string, Go trả number
 *     (đúng kiểu hơn) — cải tiến.
 *   - venue.country.id: NestJS thiếu, Go có đầy đủ — cải tiến.
 *   - generalInformation.averageHeight một số case NestJS trả số phi lý
 *     (26.8, 68.3 — không thể là chiều cao người), Go trả số hợp lý
 *     (187.3, 182) — Go đã sửa lỗi dữ liệu cũ.
 *   - Lệch toàn bộ field trong events[4..6] của performance (Real Madrid):
 *     do 2 bên "nhìn thấy" tập trận khác nhau (NestJS có thêm 1 trận cũ, Go
 *     có thêm 1 trận khác) — PATTERN ĐỒNG BỘ DỮ LIỆU TRỄ đã biết từ
 *     US-4766/US-4934/US-4668, không phải bug logic/slug.
 *   - transfers, transfers-v2 "slug lệch" ở nhiều team: cùng nguyên nhân —
 *     2 bên trả tập item transfer khác nhau (not đồng bộ), chỉ đạp trùng index.
 *   - squad-coach lệch 1 trận (Dep. Riestra, Switzerland): đã biết, cùng
 *     pattern đồng bộ dữ liệu trễ.
 *   - US-3402 Sport Recife age lệch 1 tuổi (24 vs 23): nghi sinh nhật cầu thủ
 *     rơi đúng giữa 2 lần gọi hoặc timezone — case đơn lẻ không nhất quán.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-3371-team-endpoints/10-export-max-coverage-report.spec.ts --project=chrome
 */
import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';
import { BASE, SAMPLE_TEAMS_EXTENDED, getJson } from './lib/team-client';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-3371-team-endpoints';

test.describe('[US-3371] Report test cực đại — 2 bug mới nghiêm trọng (Excel)', () => {
  test('Xuất TESTREPORT_US3371_MaxCoverageReport.xlsx', async ({ request }) => {
    const injuriesHistoryRows: any[] = [];
    for (const { id, label } of SAMPLE_TEAMS_EXTENDED) {
      const [nest, go] = await Promise.all([getJson(request, BASE.nestjs, `/team/${id}/injuries-history`), getJson(request, BASE.go, `/team/${id}/injuries-history`)]);
      injuriesHistoryRows.push({ team: label, teamId: id, nestCount: (nest.body?.data ?? []).length, goCount: (go.body?.data ?? []).length });
    }
    const teamsWithDataLost = injuriesHistoryRows.filter((r) => r.nestCount > 0 && r.goCount === 0);

    const slugExamples = [
      { original: 'A.S Ariana', nest: 'as-ariana (ĐÚNG)', go: 'a.s-ariana (SAI — giữ dấu chấm)' },
      { original: 'CS Hammam-Lif', nest: 'cshammam-lif (ĐÚNG)', go: 'cs.hammam-lif (SAI — giữ dấu chấm)' },
      { original: 'Nautico (PE)', nest: 'nautico-pe (ĐÚNG)', go: 'nautico-(pe) (SAI — giữ ngoặc)' },
      { original: "Newell's Old Boys", nest: 'newells-old-boys (ĐÚNG)', go: "newell's-old-boys (SAI — giữ dấu nháy)" },
      { original: 'G. Segoviana', nest: 'g-segoviana (ĐÚNG)', go: 'g.-segoviana (SAI — giữ dấu chấm)' },
      { original: 'Club Atlético Lanús', nest: 'club-atltico-lans (SAI — cắt mất chữ cái)', go: 'club-atletico-lanus (ĐÚNG — bỏ dấu chuẩn Latin)' },
      { original: 'José Mourinho', nest: 'jos-mourinho (SAI)', go: 'jose-mourinho (ĐÚNG)' },
      { original: 'Fabian Hürzeler', nest: 'fabian-hrzeler (SAI)', go: 'fabian-hurzeler (ĐÚNG)' },
    ];

    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 32 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Phạm vi', v: 'TEST CỰC ĐẠI: 25 route x 10 team (210 test case), deep-diff toàn bộ field JSON lồng sâu bất kỳ cấp độ nào, chạy script độc lập ngoài Playwright để xử lý khối lượng lớn.' },
          { k: '🔴 BUG MỚI #4 (NGHIÊM TRỌNG NHẤT TOÀN TASK) — :teamId/injuries-history (US-4395)', v: `Go LUÔN trả mảng rỗng [] cho MỌI team, kể cả team có dữ liệu thật ở NestJS. Xác nhận ${teamsWithDataLost.length}/10 team bị MẤT HOÀN TOÀN dữ liệu: ${teamsWithDataLost.map((r) => `${r.team} (NestJS=${r.nestCount} record, Go=0)`).join(', ')}.` },
          { k: 'Vì sao route #4 trước đó báo PASS', v: 'File report gốc (US3371_TeamEndpoints_FULL.xlsx) chỉ test trên 4 team mẫu ban đầu — có thể cả 4 team đó tình cờ không có lịch sử chấn thương (rỗng ở cả 2 bên), nên kết luận "khớp 100%" là FALSE NEGATIVE. Đây là bài học: route trả mảng CẦN test với ít nhất 1 team CÓ dữ liệu thật mới phát hiện được bug "luôn trả rỗng".' },
          { k: '🔴 BUG MỚI #5 — slug sai cho tên có ký tự đặc biệt (., \', (, ))', v: 'Go giữ nguyên các ký tự ., \', (, ) trong slug thay vì loại bỏ như chuẩn URL slug — xác nhận qua nhiều team (Stade Gabesien, Dep. Riestra, Sport Recife, Real Madrid C, JS Kabylie). Ví dụ: "A.S Ariana" → Go "a.s-ariana" (dấu chấm còn nguyên, có thể gây lỗi route/404 khi FE dùng slug build URL) trong khi NestJS đúng "as-ariana".' },
          { k: 'Phát hiện phụ (không phải bug) — Go xử lý dấu Latin TỐT HƠN NestJS', v: 'Với tên có dấu (é, ú, ö, í...), Go chuẩn hoá bỏ dấu đúng cách ("Atlético"→"atletico", "José"→"jose"), còn NestJS lại CẮT MẤT CHỮ CÁI thay vì chỉ bỏ dấu ("Atlético"→"atltico" thiếu "e", "José"→"jos" thiếu "e") — đây là lỗi CŨ của NestJS mà Go đã vô tình sửa đúng. Khuyến nghị: khi fix bug #5, KHÔNG được làm hỏng phần xử lý dấu Latin đang đúng của Go — chỉ cần bổ sung thêm bước loại bỏ ., \', (, ).' },
          { k: 'Đã loại trừ (không phải bug) — các cải tiến hợp lệ của Go', v: 'sport.name "Fooball"(NestJS,sai chính tả) → Go sửa đúng "Football". generalInformation.totalTrophies: NestJS trả string, Go trả number (đúng kiểu hơn). venue.country.id: NestJS thiếu, Go bổ sung đầy đủ. averageHeight: một số case NestJS trả số phi lý (26.8cm, 68.3cm), Go trả số hợp lý (187.3cm, 182cm) — Go sửa đúng lỗi dữ liệu cũ.' },
          { k: 'Đã loại trừ (không phải bug) — nhiễu do đồng bộ dữ liệu trễ', v: 'events[] trong :ref_id/performance (Real Madrid) và transfers/transfers-v2 (nhiều team): 2 bên trả TẬP phần tử khác nhau (NestJS có thêm 1 item, Go có thêm 1 item khác) — PATTERN ĐÃ BIẾT từ US-4766/US-4934/US-4668 (đồng bộ dữ liệu trễ, status_id kẹt), không phải lỗi slug hay logic. squad-coach lệch 1 trận (Dep. Riestra, Switzerland): cùng nguyên nhân.' },
          { k: 'Đề xuất', v: '(1) Log bug MỚI MỨC ĐỘ NGHIÊM TRỌNG NHẤT cho US-4395 — injuries-history trả rỗng toàn bộ, cần dev kiểm tra ngay (có thể lỗi query/filter sai điều kiện WHERE). (2) Log bug cho US-4373 + route liên quan — bổ sung bước loại bỏ ký tự ., \', (, ) trong hàm slugify của Go, giữ nguyên phần xử lý dấu Latin đang đúng.' },
        ],
        wrapText: true,
      },
      {
        name: 'Chi tiết BUG injuries-history',
        columns: [
          { header: 'Team', key: 'team', width: 22 },
          { header: 'Team ID', key: 'teamId', width: 20 },
          { header: 'NestJS count', key: 'nestCount', width: 14 },
          { header: 'Go count', key: 'goCount', width: 12 },
        ],
        rows: injuriesHistoryRows,
        wrapText: true,
      },
      {
        name: 'Chi tiết BUG slug',
        columns: [
          { header: 'Tên gốc', key: 'original', width: 26 },
          { header: 'NestJS slug', key: 'nest', width: 36 },
          { header: 'Go slug', key: 'go', width: 40 },
        ],
        rows: slugExamples,
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US3371_MaxCoverageReport.xlsx', sheets);
  });
});
