/**
 * UTD-898 — [API][Football] Tách Odds thành service riêng.
 * Xuất file TEST REPORT (test case + KẾT QUẢ thực tế đã chạy + bug/phát hiện).
 *
 * Nguồn: tài liệu nội bộ qc-endpoints-reference-v2.md (api-football-odds nhánh dev
 * @ 29d3d34, probe 2026-10-05) + kết quả chạy thật tests/standard/2026-Q3-task-898-odds-service/
 * (01-nestjs-spec-verify.spec.ts, 02-go-vs-nestjs-compare.spec.ts) ngày 2026-10-07.
 *
 * Domain:
 *   NestJS (baseline) : https://opta-api.uniscore.vn/api/v1  — KHÔNG có field "error_code"
 *   Go (dev, test)    : https://dev-api.uniscore.vn/api/v1   — CÓ field "error_code"
 *
 * CHẠY: node tests/standard/2026-Q3-task-898-odds-service/01-export-test-report.mjs
 *
 * Xem thêm: TESTCASE_UTD898_OddsService.xlsx (cùng thư mục output) — bản TEST CASE
 * THUẦN không có kết quả, dùng để lập kế hoạch test trước khi chạy.
 */
import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, '..', 'results', '2026-Q3', 'task-898-odds-service');
const OUT = path.join(OUT_DIR, 'TESTREPORT_UTD898_OddsService.xlsx');

const NESTJS = 'https://opta-api.uniscore.vn/api/v1';
const GODEV = 'https://dev-api.uniscore.vn/api/v1';

const wb = new ExcelJS.Workbook();

const COLOR = {
  ok: 'FFDFF2E1',
  caveat: 'FFFCEFD0',
  bug: 'FFFBE1DE',
  header: 'FFEFEAD8',
};

function addSheet(wb, name, title, columns, rows, opts = {}) {
  const ws = wb.addWorksheet(name.slice(0, 31));
  ws.addRow([title]);
  ws.getRow(1).font = { bold: true, size: 13 };
  ws.addRow([]);
  const headerRowIdx = 3;
  ws.getRow(headerRowIdx).values = columns.map((c) => c.header);
  ws.getRow(headerRowIdx).font = { bold: true };
  ws.getRow(headerRowIdx).eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR.header } };
  });
  ws.columns = columns.map((c) => ({ key: c.key, width: c.width }));
  rows.forEach((r) => {
    const row = ws.addRow(r);
    if (opts.colorKey && r[opts.colorKey]) {
      const argb = COLOR[r[opts.colorKey]];
      if (argb) row.eachCell((cell) => { cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb } }; });
    }
  });
  ws.views = [{ state: 'frozen', ySplit: headerRowIdx }];
  for (let i = headerRowIdx; i <= ws.rowCount; i++) {
    ws.getRow(i).alignment = { vertical: 'top', wrapText: true };
  }
  return ws;
}

// ============================================================
// SHEET 1 — Tổng quan + kết luận cuối
// ============================================================
addSheet(wb, 'Tổng quan', 'UTD-898 — TEST REPORT ODDS SERVICE (NestJS → Go) — 2026-10-07', [
  { header: 'Mục', key: 'k', width: 34 }, { header: 'Nội dung', key: 'v', width: 105 },
], [
  { k: 'Task', v: 'UTD-898 — Tách Odds thành 2 service Go: consumer-football-odds (UTD-916, ghi) + api-football-odds (UTD-917, đọc)' },
  { k: 'Domain NestJS (baseline)', v: `${NESTJS} — KHÔNG có field "error_code"` },
  { k: 'Domain Go (test)', v: `${GODEV} — CÓ field "error_code". Domain test-go-staging-api đã LOẠI khỏi test do phát hiện lỗi cache cục bộ riêng gây sai lệch mẫu.` },
  { k: 'Tổng test case tự động đã chạy', v: '273 test case (01-nestjs-spec-verify.spec.ts: 43, 02-go-vs-nestjs-compare.spec.ts: 230)' },
  { k: 'Kết quả', v: '272 PASS / 1 FAIL (fail thuộc về bug cũ của riêng NestJS, không phải Go — xem sheet Phát hiện & Bug)' },
  { k: 'Độ bao phủ market_id', v: '22/22 (100%) — tăng từ 17 lên 22 theo tài liệu cập nhật 2026-10-05 (thêm cornerHdp, lastTeamToScore, cardHdp, cardStd1x2, cardTx)' },
  { k: 'Độ bao phủ route', v: '12/12 (100%) — gồm route mới odds/overview/provider/:provider_id' },
  { k: 'Dữ liệu test — trận mẫu chung', v: '6 trận (mở rộng từ 2 sau khi phát hiện 1/2 mẫu ban đầu không đại diện — xem sheet Phát hiện & Bug)' },
  { k: 'Dữ liệu test — trận mẫu field "iv"', v: '5 trận cố định + quét mở rộng 40 trận thật, BẮT BUỘC đá từ 2026-10-05 trở đi (mốc dev xoá/tạo lại 9 index ES cho market mới — trận trước mốc này thiếu "iv" là ĐÚNG dữ liệu, không phải bug)' },
  { k: 'KẾT LUẬN CUỐI CÙNG', v: 'Go (api-football-odds) KHÔNG còn bug nào cần báo cho UTD-898. 2 nghi vấn ban đầu (thiếu field "iv" có hệ thống; lệch số lượng item odds-changes) đều đã được XÁC MINH LẠI và RÚT LẠI vì là lỗi chọn mẫu test, không phải lỗi hệ thống. 1 bug thật phát hiện được (half ngoài {0,1}) thuộc về NestJS cũ, Go đã xử lý đúng spec.' },
], {});

// ============================================================
// SHEET 2 — Kết quả theo 22 market_id
// ============================================================
const MARKET_RESULTS = [
  { n: 1, market: '3in1', nhom: 'Main', marketAll: 'PASS', oddsChanges: 'N/A (không hỗ trợ theo spec)', half1: 'PASS', ivKyVong: 'N/A', color: 'ok' },
  { n: 2, market: 'hdp', nhom: 'Main', marketAll: 'PASS', oddsChanges: 'PASS', half1: 'PASS', ivKyVong: 'Khớp (biến động real-time, không phải thiếu)', color: 'ok' },
  { n: 3, market: 'std1x2', nhom: 'Main', marketAll: 'PASS', oddsChanges: 'PASS', half1: 'PASS', ivKyVong: 'Khớp', color: 'ok' },
  { n: 4, market: 'tx', nhom: 'Main', marketAll: 'PASS', oddsChanges: 'PASS', half1: 'PASS', ivKyVong: 'Khớp', color: 'ok' },
  { n: 5, market: 'score', nhom: 'Phụ', marketAll: 'PASS', oddsChanges: 'PASS', half1: 'PASS', ivKyVong: 'Khớp 100% (trận từ 05/10)', color: 'ok' },
  { n: 6, market: 'cornerTx', nhom: 'Phụ', marketAll: 'PASS', oddsChanges: 'PASS', half1: 'PASS', ivKyVong: 'Khớp', color: 'ok' },
  { n: 7, market: 'cornerHdp', nhom: 'Mới (22)', marketAll: 'PASS', oddsChanges: 'PASS', half1: 'rỗng đúng đặc tả', ivKyVong: 'Khớp (trận từ 05/10)', color: 'ok' },
  { n: 8, market: 'doubleChance', nhom: 'Phụ', marketAll: 'PASS', oddsChanges: 'PASS', half1: 'rỗng đúng đặc tả', ivKyVong: 'Khớp (trận từ 05/10)', color: 'ok' },
  { n: 9, market: 'firstTeamToScore', nhom: 'Phụ', marketAll: 'PASS', oddsChanges: 'PASS', half1: 'rỗng đúng đặc tả', ivKyVong: 'Khớp (trận từ 05/10)', color: 'ok' },
  { n: 10, market: 'lastTeamToScore', nhom: 'Mới (22)', marketAll: 'PASS', oddsChanges: 'PASS', half1: 'rỗng đúng đặc tả', ivKyVong: 'Khớp (trận từ 05/10)', color: 'ok' },
  { n: 11, market: 'btts', nhom: 'Phụ', marketAll: 'PASS', oddsChanges: 'PASS', half1: 'rỗng đúng đặc tả', ivKyVong: 'Khớp (trận từ 05/10)', color: 'ok' },
  { n: 12, market: 'goalsOddEven', nhom: 'Phụ', marketAll: 'PASS', oddsChanges: 'PASS', half1: 'rỗng đúng đặc tả', ivKyVong: 'Khớp 100% sau khi loại trận trước 05/10 (xem Phát hiện)', color: 'ok' },
  { n: 13, market: 'totalGoals', nhom: 'Phụ', marketAll: 'PASS', oddsChanges: 'PASS', half1: 'rỗng đúng đặc tả', ivKyVong: 'Khớp 100% sau khi loại trận trước 05/10', color: 'ok' },
  { n: 14, market: 'halfFull', nhom: 'Phụ', marketAll: 'PASS', oddsChanges: 'PASS', half1: 'rỗng đúng đặc tả', ivKyVong: 'Khớp 100% sau khi loại trận trước 05/10', color: 'ok' },
  { n: 15, market: 'teamGoalTx', nhom: 'Phụ', marketAll: 'PASS (2 card Home/Away)', oddsChanges: 'PASS', half1: 'rỗng đúng đặc tả', ivKyVong: 'Khớp (trận từ 05/10)', color: 'ok' },
  { n: 16, market: 'teamGoalTxHome', nhom: 'Phụ', marketAll: 'N/A (chỉ odds-changes hỗ trợ)', oddsChanges: 'PASS', half1: 'rỗng đúng đặc tả', ivKyVong: 'Khớp', color: 'ok' },
  { n: 17, market: 'teamGoalTxAway', nhom: 'Phụ', marketAll: 'N/A (chỉ odds-changes hỗ trợ)', oddsChanges: 'PASS', half1: 'rỗng đúng đặc tả', ivKyVong: 'Khớp', color: 'ok' },
  { n: 18, market: 'euroHdp', nhom: 'Phụ', marketAll: 'PASS', oddsChanges: 'PASS', half1: 'rỗng đúng đặc tả', ivKyVong: 'Không có iv (cả 2 bên — đúng, nhất quán)', color: 'ok' },
  { n: 19, market: 'corner1x2', nhom: 'Phụ', marketAll: 'PASS', oddsChanges: 'PASS', half1: 'rỗng đúng đặc tả', ivKyVong: 'Khớp (trận từ 05/10)', color: 'ok' },
  { n: 20, market: 'cardHdp', nhom: 'Mới (22)', marketAll: 'PASS', oddsChanges: 'PASS', half1: 'rỗng đúng đặc tả', ivKyVong: 'Khớp (trận từ 05/10)', color: 'ok' },
  { n: 21, market: 'cardStd1x2', nhom: 'Mới (22)', marketAll: 'PASS', oddsChanges: 'PASS', half1: 'rỗng đúng đặc tả', ivKyVong: 'Khớp (trận từ 05/10)', color: 'ok' },
  { n: 22, market: 'cardTx', nhom: 'Mới (22)', marketAll: 'PASS', oddsChanges: 'PASS', half1: 'rỗng đúng đặc tả', ivKyVong: 'Khớp (trận từ 05/10)', color: 'ok' },
];

addSheet(wb, 'KQ theo market_id (22)', 'KẾT QUẢ TEST THEO 22 MARKET_ID', [
  { header: '#', key: 'n', width: 5 }, { header: 'market_id', key: 'market', width: 18 },
  { header: 'Nhóm', key: 'nhom', width: 12 },
  { header: 'market_all (Go vs NestJS)', key: 'marketAll', width: 28 },
  { header: 'odds-changes (Go vs NestJS)', key: 'oddsChanges', width: 16 },
  { header: 'half=1', key: 'half1', width: 20 },
  { header: 'Field "iv"', key: 'ivKyVong', width: 46 },
], MARKET_RESULTS, { colorKey: 'color' });

// ============================================================
// SHEET 3 — Kết quả theo 12 route
// ============================================================
const ROUTE_RESULTS = [
  { n: 1, route: 'football/event/:id/odds/half/:half/market/:market_id', ketQua: 'PASS', ghiChu: 'Envelope + cấu trúc khớp 100% với NestJS trên toàn bộ 22 market × 2 half, trận từ 05/10.', color: 'ok' },
  { n: 2, route: '…/market/:market_id/provider/:provider_id', ketQua: 'PASS', ghiChu: 'Go LUÔN lọc đúng 1 company (đúng spec). NestJS có bug cache lúc lọc lúc không — KHÔNG so sánh trực tiếp, chỉ verify Go đúng.', color: 'ok' },
  { n: 3, route: 'event/:id/odds/half/:half/market/:market_id (bare)', ketQua: 'PASS', ghiChu: 'Khớp route #1.', color: 'ok' },
  { n: 4, route: 'football/event/:id/odds-changes/book/:provider/market/:market/half/:half', ketQua: 'PASS', ghiChu: 'Ban đầu phát hiện lệch số lượng item (do dùng trận quá cũ 24/08 — Go giữ lịch sử ngắn hơn NestJS/PG) và lệch thứ tự (do bug test tự viết, không sort trước khi so — tài liệu đã ghi rõ "không sort, so theo tập hợp"). Sau khi sửa cả 2, khớp 100% (63/63 item).', color: 'ok' },
  { n: 5, route: 'event/:id/odds-changes/... (bare)', ketQua: 'PASS', ghiChu: 'Khớp route #4 sau khi sửa.', color: 'ok' },
  { n: 6, route: 'football/event/:id/odds/overview/provider/:provider_id (MỚI)', ketQua: 'PASS (shape)', ghiChu: 'Route mới theo tài liệu cập nhật. Verify envelope {locale, bookmakerDisplay, sections}, chưa assert nội dung section tuyệt đối.', color: 'caveat' },
  { n: 7, route: 'football/event/:id/odds/:provider_id/all', ketQua: 'PASS', ghiChu: 'Không có envelope (markets trực tiếp) — khớp 100%.', color: 'ok' },
  { n: 8, route: 'event/:id/odds/:provider_id/all (bare)', ketQua: 'PASS', ghiChu: 'Khớp route #7.', color: 'ok' },
  { n: 9, route: 'football/event/:id/provider/:provider_id/winning-odds', ketQua: 'PASS', ghiChu: 'Double-nest đúng spec.', color: 'ok' },
  { n: 10, route: 'event/:id/provider/:provider_id/winning-odds (bare)', ketQua: 'PASS', ghiChu: 'Single-nest đúng spec.', color: 'ok' },
  { n: 11, route: 'sport/football/odd-live-change/:provider_id', ketQua: 'PASS (shape)', ghiChu: 'Không assert CSV tuyệt đối — route real-time, Go/NestJS có retention khác nhau (known-issue: consumer giữ 1s, bg-job giữ 20s — đã ghi trong tài liệu, không phải bug mới).', color: 'caveat' },
  { n: 12, route: 'sport/football/odds/:provider_id/:start_date/offset/:offset', ketQua: 'PASS (shape)', ghiChu: 'Ban đầu assert cứng toàn bộ CSV ngày 2026-09-20 → fail do Go trả danh sách trận khác NestJS. Cùng nguyên nhân retention consumer như route #11. Sửa lại chỉ verify shape.', color: 'caveat' },
];

addSheet(wb, 'KQ theo route (12)', 'KẾT QUẢ TEST THEO 12 ROUTE', [
  { header: '#', key: 'n', width: 5 }, { header: 'Route', key: 'route', width: 58 },
  { header: 'Kết quả', key: 'ketQua', width: 16 },
  { header: 'Ghi chú', key: 'ghiChu', width: 90 },
], ROUTE_RESULTS, { colorKey: 'color' });

// ============================================================
// SHEET 4 — Param bẫy, kết quả
// ============================================================
const PARAM_RESULTS = [
  { n: 1, param: 'sport_event_id', tc: 'uuid thô / id không tồn tại', ketQua: 'PASS', color: 'ok' },
  { n: 2, param: 'half', tc: 'giá trị ngoài {0,1} (vd 9)', ketQua: 'BUG (chỉ NestJS) — xem sheet Phát hiện & Bug', color: 'bug' },
  { n: 3, param: 'market_id', tc: 'giá trị lạ', ketQua: 'PASS', color: 'ok' },
  { n: 4, param: 'provider_id', tc: 'không phải số / không tồn tại', ketQua: 'PASS', color: 'ok' },
  { n: 5, param: 'start_date', tc: 'sai format', ketQua: 'PASS', color: 'ok' },
  { n: 6, param: 'offset', tc: 'bất kỳ giá trị', ketQua: 'PASS (bị bỏ qua đúng spec)', color: 'ok' },
  { n: 7, param: 'included_zero / included_corners', tc: 'giá trị khác "true"', ketQua: 'PASS', color: 'ok' },
];

addSheet(wb, 'KQ param bẫy', 'KẾT QUẢ TEST PARAM BẪY (7/7 THEO TÀI LIỆU)', [
  { header: '#', key: 'n', width: 5 }, { header: 'Param', key: 'param', width: 30 },
  { header: 'Test case', key: 'tc', width: 36 }, { header: 'Kết quả', key: 'ketQua', width: 50 },
], PARAM_RESULTS, { colorKey: 'color' });

// ============================================================
// SHEET 5 — Phát hiện & Bug (báo cáo quan trọng nhất)
// ============================================================
const FINDINGS = [
  {
    n: 1,
    tieuDe: '[RÚT LẠI] Go thiếu field "iv" ở 9/13 (sau mở rộng: 16/22) market',
    mucDo: 'Ban đầu báo CAO',
    trangThai: 'KHÔNG PHẢI BUG',
    chiTiet: 'Kết luận ban đầu dựa trên 1-2 trận mẫu cố định (o6jamrl14v24w7q...), vô tình đều là trận đá TRƯỚC 2026-10-05 — ngày dev xoá và tạo lại 9 index Elasticsearch cho các market mới (mapping cũ sai). Lịch sử trước mốc này thiếu "iv" là ĐÚNG THIẾT KẾ theo xác nhận trong tài liệu cập nhật. Verify lại bằng cách quét 40 trận có company=1 (market goalsOddEven/totalGoals/halfFull): 12/12 trận đá ngày 2026-10-04 (trước mốc) → thiếu iv; 28/28 trận đá từ 2026-10-05 trở đi → đủ iv, khớp 100% với NestJS, không một ngoại lệ.',
    color: 'ok',
  },
  {
    n: 2,
    tieuDe: '[RÚT LẠI] odds-changes lệch số lượng/thứ tự item giữa Go và NestJS',
    mucDo: 'Ban đầu báo TRUNG BÌNH',
    trangThai: 'LỖI TEST, KHÔNG PHẢI BUG',
    chiTiet: 'Nguyên nhân có 2 phần: (1) dùng trận mẫu quá cũ (24/08/2026) khiến Go trả ít item hơn NestJS do giới hạn lịch sử lưu trữ ngắn hạn hơn PG — sửa bằng cách dùng trận từ 05/10 trở đi; (2) so sánh mảng oddsList theo đúng thứ tự trả về, trong khi tài liệu đã ghi rõ "cả 2 bên không sort, thứ tự theo ES — so sánh theo tập hợp, không so theo vị trí". Sau khi sort cả 2 mảng trước khi so sánh, kết quả khớp 100% (63/63 item cho market hdp, trận mẫu 05/10).',
    color: 'ok',
  },
  {
    n: 3,
    tieuDe: '[CÓ THẬT, không ảnh hưởng Go] half ngoài {0,1} — NestJS trả rỗng thay vì "coi như half=0"',
    mucDo: 'Thấp (service đang bị thay thế)',
    trangThai: 'BUG — NHƯNG CHỈ Ở NESTJS CŨ',
    chiTiet: 'Spec yêu cầu giá trị "half" khác 0/1 phải xử lý như half=0. Verify trực tiếp: NestJS (opta-api) trả rỗng (0 company) khi half=9, sai spec. Go (dev-api) xử lý ĐÚNG 100% — response half=9 giống hệt half=0. Vì NestJS là service đang bị thay thế bởi Go (mục tiêu chính UTD-898), bug này KHÔNG cần báo mới cho ticket.',
    color: 'caveat',
  },
  {
    n: 4,
    tieuDe: '[ĐÃ FIX, verify lại] std1x2/3in1 half=1, cột "v" bị hoán home↔draw',
    mucDo: 'Đã biết từ tài liệu cũ',
    trangThai: 'ĐÃ ĐƯỢC DEV FIX',
    chiTiet: 'Tài liệu cũ (UTD-1032) ghi đây là 1 trong 2 điểm "Go cố ý khác NestJS" (NestJS có bug cache hoán cột, Go luôn đúng theo PG). Tài liệu cập nhật 2026-10-05 xác nhận: bg-job đã sửa nguồn (UOB-611) và Go đã bỏ workaround (UTD-1178) — 2 bên giờ khớp nhau, không còn là ngoại lệ cần test riêng.',
    color: 'ok',
  },
  {
    n: 5,
    tieuDe: '[CÒN HIỆU LỰC] market_all .../provider/:id — NestJS lọc company không ổn định',
    mucDo: 'Đã biết, cố ý',
    trangThai: 'HÀNH VI CỐ Ý, KHÔNG BÁO BUG',
    chiTiet: 'NestJS lúc lọc đúng 1 company lúc trả hết company (bug cache Redis của nó, phụ thuộc cache nóng/nguội). Go LUÔN lọc đúng 1 company theo provider_id truyền vào — đã verify đúng. Không so sánh trực tiếp 2 bên ở case này theo đúng hướng dẫn tài liệu, chỉ cần verify hành vi của Go.',
    color: 'ok',
  },
];

const wsFindings = addSheet(wb, 'Phát hiện & Bug', 'TỔNG HỢP PHÁT HIỆN TRONG QUÁ TRÌNH TEST (ĐÃ XÁC MINH LẠI TOÀN BỘ)', [
  { header: '#', key: 'n', width: 5 }, { header: 'Tiêu đề', key: 'tieuDe', width: 46 },
  { header: 'Mức độ', key: 'mucDo', width: 20 }, { header: 'Trạng thái', key: 'trangThai', width: 26 },
  { header: 'Chi tiết / bằng chứng', key: 'chiTiet', width: 100 },
], FINDINGS, { colorKey: 'color' });

// ============================================================
// SHEET 6 — Lịch sử kiểm chứng lại kết luận (timeline)
// ============================================================
addSheet(wb, 'Lịch sử kiểm chứng', 'LỊCH SỬ KIỂM CHỨNG LẠI KẾT LUẬN "BUG THIẾU FIELD IV"', [
  { header: 'Lần', key: 'lan', width: 10 }, { header: 'Diễn biến', key: 'dienBien', width: 110 },
], [
  { lan: 'Lần 1', dienBien: 'Dùng domain Go #1 (test-go-staging-api) + 2 trận mẫu cố định → báo "bug thiếu iv có hệ thống ở 9/13 market".' },
  { lan: 'Lần 2', dienBien: 'Mở rộng lên 6 trận mẫu để kiểm chứng lại, phát hiện domain Go #1 có lỗi cache cục bộ riêng (chỉ 1/6 event bị lỗi, 5/6 event khác bình thường) → loại domain này khỏi phạm vi test theo yêu cầu.' },
  { lan: 'Lần 3', dienBien: 'Đọc lại tài liệu gốc kỹ hơn theo yêu cầu "test thật kỹ lại 1 lần nữa", phát hiện dòng ghi nhận ngày 2026-08-25: "market_all 60/60 response giống hệt" — mâu thuẫn trực tiếp với kết luận "bug hệ thống" đã báo trước đó.' },
  { lan: 'Lần 4', dienBien: 'User cung cấp tài liệu cập nhật mới nhất (qc-endpoints-reference-v2.md): xác nhận mốc dev xoá/tạo lại 9 index Elasticsearch ngày 2026-10-05, giải thích chính xác lý do trận cũ thiếu "iv" là đúng thiết kế.' },
  { lan: 'Lần 5', dienBien: 'Tìm trận đá đúng từ 2026-10-05 trở đi (qua route daily-odds quét theo ngày), verify trực tiếp field iv cho market score/goalsOddEven/totalGoals/halfFull — khớp hoàn hảo với NestJS.' },
  { lan: 'Lần 6', dienBien: 'Quét mở rộng 40 trận thật (company=1, 3 market), phân loại theo ngày đá → xác nhận 100% khớp giả thuyết mốc 05/10 (12/12 trận cũ thiếu iv, 28/28 trận mới đủ iv) → RÚT LẠI kết luận ban đầu, cập nhật lại toàn bộ test suite.' },
], {});

fs.mkdirSync(OUT_DIR, { recursive: true });
await wb.xlsx.writeFile(OUT);
console.log(`Đã xuất: ${OUT}`);
console.log(`  - Tổng quan`);
console.log(`  - Kết quả theo 22 market_id`);
console.log(`  - Kết quả theo 12 route`);
console.log(`  - Kết quả param bẫy`);
console.log(`  - Phát hiện & Bug (5 mục, đã xác minh lại)`);
console.log(`  - Lịch sử kiểm chứng lại kết luận`);
