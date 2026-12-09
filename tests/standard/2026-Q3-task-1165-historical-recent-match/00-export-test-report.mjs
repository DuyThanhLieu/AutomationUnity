/**
 * UTD-1165 — Sửa lỗi cho api historical recent match (double-encode
 * tournament.id / category.id trong legacy opta-api).
 * Xuất file TEST REPORT (test case + KẾT QUẢ thực tế đã chạy).
 *
 * Nguồn: Confluence TDD "Team Historical Recent Match API - US-4397" (parent
 * US-3371) + kết quả chạy thật tests/standard/2026-Q3-task-1165-historical-recent-match/
 * (01-double-encode-verify.spec.ts) ngày 2026-10-07.
 *
 * CHẠY: node tests/standard/2026-Q3-task-1165-historical-recent-match/00-export-test-report.mjs
 */
import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, '..', 'results', '2026-Q3', 'task-1165-historical-recent-match');
const OUT = path.join(OUT_DIR, 'TESTREPORT_UTD1165_HistoricalRecentMatch.xlsx');

const BASE = 'https://opta-api.uniscore.vn';

const wb = new ExcelJS.Workbook();

const COLOR = { ok: 'FFDFF2E1', caveat: 'FFFCEFD0', bug: 'FFFBE1DE', header: 'FFEFEAD8' };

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
// SHEET 1 — Tổng quan
// ============================================================
addSheet(wb, 'Tổng quan', 'UTD-1165 — TEST REPORT HISTORICAL RECENT MATCH — 2026-10-07', [
  { header: 'Mục', key: 'k', width: 32 }, { header: 'Nội dung', key: 'v', width: 105 },
], [
  { k: 'Task', v: 'UTD-1165 — Sửa lỗi cho api historical recent match: lỗi encode 2 lần id trong tournament.id và category.id trong legacy opta-api' },
  { k: 'Route', v: 'GET /api/v2/football/team/{team_id}/historical-recent-match (legacy opta-api, NestJS)' },
  { k: 'Domain test', v: `${BASE} — domain legacy NestJS (không có field "error_code")` },
  { k: 'Bối cảnh kỹ thuật', v: 'Route này đang được port sang Go (US-4397, parent US-3371, repo api-football-teams). TDD trên Confluence xác nhận chính xác bug: "ID encoding — Legacy: có double-encode tournament/category fallback trong mapper chain | Go: encode đúng một lần tại DTO". UTD-1165 là fix cho phía LEGACY NestJS — Go vốn đã làm đúng từ đầu.' },
  { k: 'Cách verify', v: 'Đối chiếu tournament.id/category.id trả về từ route historical-recent-match với ID lấy từ 2 nguồn độc lập: route /api/v1/event/:id (cùng trận) và route /api/v1/categories (category phổ biến). Double-encode sẽ lộ ra qua: id khác nhau giữa 2 nguồn, hoặc id chứa ký tự "%25" (dấu hiệu URL-encode lặp 2 lần).' },
  { k: 'Độ bao phủ dữ liệu test', v: '4 team, nhiều giải khác nhau: Tunisia Professional League 2 (không có group), UEFA Nations League (group_num=2 và 3, tournament.id có suffix "_N" — nơi dễ lộ double-encode nhất), World Cup, International Friendly. Tổng 15+ trận đối chiếu.' },
  { k: 'Tổng test case đã chạy', v: '11 test case' },
  { k: 'Kết quả', v: '11/11 PASS (100%)' },
  { k: 'KẾT LUẬN', v: 'Fix đã hoạt động đúng. Không còn dấu hiệu double-encode tournament.id/category.id ở bất kỳ trường hợp nào đã test, kể cả case dễ lộ bug nhất (tournament.id có group suffix). Đề xuất chuyển UTD-1165 sang READY FOR RELEASE.' },
], {});

// ============================================================
// SHEET 2 — Kết quả chi tiết test case
// ============================================================
const RESULTS = [
  { n: 1, nhom: 'Envelope cơ bản', tc: 'team=Stade Gabesien (Tunisia, không group) — status 200, code 1|3, data là mảng', ketQua: 'PASS', color: 'ok' },
  { n: 2, nhom: 'Envelope cơ bản', tc: 'team=Netherlands (UEFA Nations League, group_num=2) — status 200, code 1|3, data là mảng', ketQua: 'PASS', color: 'ok' },
  { n: 3, nhom: 'Envelope cơ bản', tc: 'team=Ireland (UEFA Nations League, group_num=3) — status 200, code 1|3, data là mảng', ketQua: 'PASS', color: 'ok' },
  { n: 4, nhom: 'Envelope cơ bản', tc: 'team=SC Moknine (Tunisia, không group) — status 200, code 1|3, data là mảng', ketQua: 'PASS', color: 'ok' },
  { n: 5, nhom: 'Đối chiếu double-encode', tc: 'Stade Gabesien — tournament.id/category.id khớp route /event/:id cho mọi trận', ketQua: 'PASS', color: 'ok' },
  { n: 6, nhom: 'Đối chiếu double-encode', tc: 'Netherlands — tournament.id/category.id khớp route /event/:id cho mọi trận', ketQua: 'PASS', color: 'ok' },
  { n: 7, nhom: 'Đối chiếu double-encode', tc: 'Ireland — tournament.id/category.id khớp route /event/:id cho mọi trận', ketQua: 'PASS', color: 'ok' },
  { n: 8, nhom: 'Đối chiếu double-encode', tc: 'SC Moknine — tournament.id/category.id khớp route /event/:id cho mọi trận', ketQua: 'PASS', color: 'ok' },
  { n: 9, nhom: 'Đối chiếu double-encode', tc: 'category.id khớp route /categories cho category phổ biến (Europe, International)', ketQua: 'PASS', color: 'ok' },
  { n: 10, nhom: 'Param bẫy', tc: 'team_id không tồn tại — trả 200, code=1, data=[] (không 400/500, đúng theo TDD)', ketQua: 'PASS', color: 'ok' },
  { n: 11, nhom: 'Case dễ lộ bug nhất', tc: 'UEFA Nations League (group_num>0) — tournament.id giữ đúng suffix "_<group_num>", không chứa ký tự "%"', ketQua: 'PASS', color: 'ok' },
];

addSheet(wb, 'Kết quả test case', 'KẾT QUẢ CHI TIẾT 11 TEST CASE', [
  { header: '#', key: 'n', width: 5 }, { header: 'Nhóm', key: 'nhom', width: 26 },
  { header: 'Test case', key: 'tc', width: 85 }, { header: 'Kết quả', key: 'ketQua', width: 12 },
], RESULTS, { colorKey: 'color' });

// ============================================================
// SHEET 3 — Bằng chứng đối chiếu (evidence)
// ============================================================
const EVIDENCE = [
  { n: 1, truong: 'tournament.id', trandau: '5z3v0blc86b3vu6 (Gabesien vs Moknine)', historicalRoute: 'nkb1x23ot1zse70', nguonDoiChieu: 'nkb1x23ot1zse70 (route /event/:id)', ketLuan: 'Khớp 100%', color: 'ok' },
  { n: 2, truong: 'category.id', trandau: '5z3v0blc86b3vu6 (Gabesien vs Moknine)', historicalRoute: '87dyw5rohxpe2xp', nguonDoiChieu: '87dyw5rohxpe2xp (route /event/:id)', ketLuan: 'Khớp 100%', color: 'ok' },
  { n: 3, truong: 'tournament.id (có group suffix)', trandau: 'b1ta1ll57ybkvff (Netherlands vs Serbia, UEFA NL Group B)', historicalRoute: 'g38gsxoo23rrl7t_2', nguonDoiChieu: 'g38gsxoo23rrl7t_2 (route /event/:id)', ketLuan: 'Khớp 100%, suffix "_2" nguyên vẹn, không có ký tự "%"', color: 'ok' },
  { n: 4, truong: 'category.id (Europe)', trandau: 'b1ta1ll57ybkvff (Netherlands vs Serbia)', historicalRoute: '70asdo2npgu7tmm', nguonDoiChieu: '70asdo2npgu7tmm (route /categories, name="Europe")', ketLuan: 'Khớp 100%', color: 'ok' },
  { n: 5, truong: 'category.id (International)', trandau: '7xdat6l3ty9xv72 (Netherlands, World Cup)', historicalRoute: 'nq8prta4pwtedsb', nguonDoiChieu: 'nq8prta4pwtedsb (route /categories, name="International")', ketLuan: 'Khớp 100%', color: 'ok' },
];

addSheet(wb, 'Bằng chứng đối chiếu', 'BẰNG CHỨNG ĐỐI CHIẾU ID GIỮA 2 NGUỒN ĐỘC LẬP', [
  { header: '#', key: 'n', width: 5 }, { header: 'Trường', key: 'truong', width: 26 },
  { header: 'Trận mẫu', key: 'trandau', width: 40 },
  { header: 'Giá trị từ historical-recent-match', key: 'historicalRoute', width: 26 },
  { header: 'Nguồn đối chiếu độc lập', key: 'nguonDoiChieu', width: 38 },
  { header: 'Kết luận', key: 'ketLuan', width: 40 },
], EVIDENCE, { colorKey: 'color' });

fs.mkdirSync(OUT_DIR, { recursive: true });
await wb.xlsx.writeFile(OUT);
console.log(`Đã xuất: ${OUT}`);
console.log(`  - Tổng quan`);
console.log(`  - Kết quả test case (11/11 PASS)`);
console.log(`  - Bằng chứng đối chiếu`);
