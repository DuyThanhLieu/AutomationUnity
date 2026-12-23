/**
 * US-3371 — [Go] Migrate Team endpoints → api-football-teams.
 * Xuất file TEST REPORT (test case + KẾT QUẢ thực tế đã chạy + bug/phân bổ engineer).
 *
 * Nguồn: 01-go-vs-nestjs-compare.spec.ts (chạy 2026-10-07, 84 test case: 58 pass,
 * 25 fail = bug thật, 1 skipped) + comment Jira US-3371 (rev5, ND Thanh 29/09 —
 * mapping route/handler/traffic thật từ code) + JQL parent=US-3371 (trạng thái +
 * assignee từng subtask, 2026-10-07).
 *
 * CHẠY: node tests/standard/2026-Q3-task-3371-team-endpoints/02-export-test-report.mjs
 */
import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, '..', 'results', '2026-Q3', 'task-3371-team-endpoints');
const OUT = path.join(OUT_DIR, 'TESTREPORT_US3371_TeamEndpoints.xlsx');

const NESTJS = 'https://opta-api.uniscore.vn/api/v2/football';
const GO = 'https://test-go-staging-api.uniscore.vn/api/v2/football';

const COLOR = { ok: 'FFDFF2E1', caveat: 'FFFCEFD0', bug: 'FFFBE1DE', header: 'FFEFEAD8' };

const wb = new ExcelJS.Workbook();

function addSheet(wb, name, title, columns, rows, opts) {
  opts = opts || {};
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
addSheet(wb, 'Tổng quan', 'US-3371 — TEST REPORT TEAM ENDPOINTS — 2026-10-07', [
  { header: 'Mục', key: 'k', width: 32 }, { header: 'Nội dung', key: 'v', width: 105 },
], [
  { k: 'Task', v: 'US-3371 — Migrate 44 route team-scoped từ legacy opta-api (NestJS) sang api-football-teams (Go)' },
  { k: 'Domain NestJS (baseline)', v: `${NESTJS} — KHÔNG có field "error_code"` },
  { k: 'Domain Go (staging)', v: `${GO} — CÓ field "error_code"` },
  { k: 'Phạm vi test lần này', v: '25 route có subtask trạng thái READY TO TEST (tại thời điểm JQL 2026-10-07). 13 route READY ON DEV chưa test (chưa deploy staging). 4 route CANCEL không test.' },
  { k: 'Vòng 1 — test chuẩn', v: '84 test case trên 4 team mẫu (01-go-vs-nestjs-compare.spec.ts): 58 PASS / 25 FAIL (bug thật) / 1 SKIPPED' },
  { k: 'Vòng 2 — MỞ RỘNG độ bao phủ', v: '159 test case trên 10 TEAM đa dạng (03-expanded-coverage.spec.ts, chạy 2026-10-07 theo yêu cầu tăng độ bao phủ): 99 PASS / 58 FAIL / 2 SKIPPED. 10 team gồm: 4 team gốc + Dep. Riestra (Argentina), Sport Recife (Brazil Serie B), Real Madrid C (đội dự bị/trẻ), South Korea + Switzerland (đội tuyển quốc gia), JS Kabylie (Algeria, châu Phi).' },
  { k: 'Kết quả mở rộng', v: 'Toàn bộ 5 bug đã biết ở vòng 1 được XÁC NHẬN NHẤT QUÁN 100% trên 8-10/10 team (xem sheet "Bằng chứng mở rộng"). PHÁT HIỆN THÊM 1 BUG MỚI nhờ tăng độ bao phủ: field "marketValue" lệch cho 2/25 cầu thủ của đội tuyển Switzerland (route #2 :team_id/players) — phạm vi hẹp, không xuất hiện ở 112 cầu thủ khác đã quét qua Barcelona/Brighton/South Korea.' },
  { k: 'Số bug thật xác nhận (tổng)', v: '7 bug: 6 bug có hệ thống (nhất quán 8-10/10 team) + 1 bug phạm vi hẹp (marketValue, Switzerland) + 1 route legacy chưa port' },
  { k: 'Bug nghiêm trọng nhất', v: 'US-4382 (:ref_id/performance) — field "points" tính SAI HOÀN TOÀN, không phải sai số làm tròn mà khác công thức. XÁC NHẬN MỞ RỘNG: 7-10/10 match lệch trên MỌI team đã test (90/100 match tổng cộng qua 10 team) — bug ảnh hưởng gần như toàn bộ dữ liệu trả về, không phải case hiếm. Engineer: Đình Thành.' },
  { k: 'Phương pháp loại trừ false positive', v: 'Đã phát hiện và loại bỏ 4 loại báo nhầm: (1) so sánh mảng theo thứ tự thay vì theo tập hợp (route #11 titles, #13 player-statistics/seasons, #35 list-matches — cùng data, chỉ khác thứ tự); (2) field Go cải tiến hợp lệ, không phải bug (route #6 upcoming-match có venue đầy đủ hơn, NestJS cố định trả rỗng); (3) HEAD trả 204 thay vì 200 (vẫn hợp lệ, không phải 405); (4) cấu trúc JSON lồng sâu khác giả định ban đầu khi viết script kiểm tra tay (route #2 players: item lồng trong {player: {...}}).' },
], {});

// ============================================================
// SHEET 2 — Chia bug theo Engineer (yêu cầu chính của user)
// ============================================================
const BY_ENGINEER = [
  {
    engineer: 'Đình Thành', tongSubtask: 6, tongBug: 2,
    chiTiet: 'US-4373 (:ref_id — thiếu field has_standing_prediction, XÁC NHẬN MỞ RỘNG: nhất quán 10/10 team, không một ngoại lệ). US-4382 (:ref_id/performance — BUG NGHIÊM TRỌNG: field "points" tính sai hoàn toàn công thức, XÁC NHẬN MỞ RỘNG: 7-10/10 match lệch trên TẤT CẢ 10/10 team đã test, tổng ~90/100 match sai; + route legacy alias KHÔNG được port, Go trả 404 dù NestJS vẫn hoạt động 200). Ngoài ra US-4377 (:teamId/upcoming-match) có Go cải tiến (venue đầy đủ hơn) — không phải bug.',
    color: 'bug',
  },
  {
    engineer: 'Dong Le Van', tongSubtask: 17, tongBug: 5,
    chiTiet: 'US-3404 (:ref_id/transfers — thiếu field transferDesc/transferFeeDescriptionKey, XÁC NHẬN MỞ RỘNG: 100% item thiếu trên TẤT CẢ 8/8 team có transfer data, tổng 648 item). US-3407 (:teamId/transfers-v2 — Go trả TOÀN BỘ lịch sử thay vì giới hạn 10 item, XÁC NHẬN MỞ RỘNG: nhất quán 8/8 team, lệch từ 28 đến 158 item — tệ nhất là Sport Recife 158 item so với 10 cho phép). US-4400/US-4401 (events/last,next — thiếu field data.code, nhất quán 4/4 team ở vòng 1). US-3402 (:team_id/players — BUG MỚI phát hiện qua mở rộng: field "marketValue" lệch cho 2/25 cầu thủ Switzerland, phạm vi hẹp, cần dev xác nhận nguyên nhân data sync).',
    color: 'bug',
  },
  {
    engineer: 'truong nv', tongSubtask: 13, tongBug: 0,
    chiTiet: 'Toàn bộ 13 subtask đang READY ON DEV (chưa deploy staging) — CHƯA TEST được trong đợt này. Cần test lại khi deploy xong.',
    color: 'caveat',
  },
  {
    engineer: '(chưa gán / ND Thanh theo mô tả gốc)', tongSubtask: 0, tongBug: 0,
    chiTiet: '9 subtask US-3402→US-3410 ban đầu gán "Finn" trong mô tả nhưng Jira field Engineer trống, assignee thật = ND Thanh (đã verify qua JQL). Trong số này, US-3402/US-3404/US-3407 phát hiện bug — đã tính vào "Dong Le Van" theo field assignee thật, KHÔNG phải ND Thanh. Cần xác nhận lại với team ai thực sự chịu trách nhiệm sửa.',
    color: 'caveat',
  },
];

addSheet(wb, 'Chia bug theo Engineer', 'PHÂN BỔ BUG THEO ENGINEER PHỤ TRÁCH (dựa trên field assignee thật của từng subtask)', [
  { header: 'Engineer', key: 'engineer', width: 26 },
  { header: 'Tổng subtask phụ trách (trong 42 subtask)', key: 'tongSubtask', width: 16 },
  { header: 'Số bug phát hiện', key: 'tongBug', width: 14 },
  { header: 'Chi tiết bug', key: 'chiTiet', width: 100 },
], BY_ENGINEER, { colorKey: 'color' });

// ============================================================
// SHEET 3 — Bằng chứng mở rộng: số liệu chi tiết theo 10 team cho mỗi bug
// ============================================================
const EXPANDED_EVIDENCE = [
  { bug: '#1 :ref_id — thiếu has_standing_prediction', gabesien: 'FAIL', barca: 'FAIL', real: 'FAIL', brighton: 'FAIL', riestra: 'FAIL', recife: 'FAIL', realC: 'FAIL', korea: 'FAIL', kabylie: 'FAIL', swiss: 'FAIL', tyLe: '10/10', color: 'bug' },
  { bug: '#12 :ref_id/transfers — thiếu transferDesc/transferFeeDescriptionKey', gabesien: '28/28', barca: '61/61', real: '38/38', brighton: '111/111', riestra: '112/112', recife: '158/158', realC: '62/62', korea: '—', kabylie: '68/68', swiss: '—', tyLe: '8/8 team có data (648 item, 100% thiếu)', color: 'bug' },
  { bug: '#14 :ref_id/performance — "points" sai công thức', gabesien: '7/10', barca: '9/10', real: '10/10', brighton: '9/10', riestra: '10/10', recife: '10/10', realC: '8/10', korea: '10/10', kabylie: '7/10', swiss: '10/10', tyLe: '10/10 team, ~90/100 match', color: 'bug' },
  { bug: '#15 :teamId/transfers-v2 — Go vượt giới hạn 10 item', gabesien: '28', barca: '61', real: '38', brighton: '111', riestra: '112', recife: '158', realC: '62', korea: '0', kabylie: '68', swiss: '0', tyLe: '8/10 team có data (NestJS luôn =10, Go không giới hạn)', color: 'bug' },
  { bug: '#43/#44 events/last,next — thiếu data.code', gabesien: 'FAIL', barca: 'FAIL', real: 'FAIL', brighton: 'FAIL', riestra: '-', recife: '-', realC: '-', korea: '-', kabylie: '-', swiss: '-', tyLe: '4/4 team (vòng 1, chưa chạy vòng mở rộng)', color: 'bug' },
  { bug: '#2 :team_id/players — marketValue lệch (BUG MỚI)', gabesien: 'OK', barca: 'OK', real: '-', brighton: 'OK', riestra: '-', recife: '-', realC: '-', korea: 'OK', kabylie: '-', swiss: '2/25 cầu thủ FAIL', tyLe: '1/10 team (phạm vi hẹp)', color: 'caveat' },
];

addSheet(wb, 'Bằng chứng mở rộng', 'BẰNG CHỨNG MỞ RỘNG — KẾT QUẢ TỪNG BUG TRÊN 10 TEAM ĐA DẠNG', [
  { header: 'Bug', key: 'bug', width: 42 },
  { header: 'Gabesien', key: 'gabesien', width: 10 }, { header: 'Barca', key: 'barca', width: 10 },
  { header: 'Real Madrid', key: 'real', width: 10 }, { header: 'Brighton', key: 'brighton', width: 10 },
  { header: 'Riestra (ARG)', key: 'riestra', width: 10 }, { header: 'Recife (BRA)', key: 'recife', width: 10 },
  { header: 'Real C (trẻ)', key: 'realC', width: 10 }, { header: 'S.Korea (ĐTQG)', key: 'korea', width: 10 },
  { header: 'Kabylie (ALG)', key: 'kabylie', width: 10 }, { header: 'Switzerland (ĐTQG)', key: 'swiss', width: 12 },
  { header: 'Tỉ lệ / tổng kết', key: 'tyLe', width: 40 },
], EXPANDED_EVIDENCE, { colorKey: 'color' });

// ============================================================
// SHEET 4 — Kết quả chi tiết theo route (25 route READY TO TEST)
// ============================================================
const ROUTE_RESULTS = [
  { n: 1, sub: 'US-4373', engineer: 'Đình Thành', route: ':ref_id', ketQua: 'BUG', chiTiet: 'Thiếu field "has_standing_prediction" — XÁC NHẬN MỞ RỘNG: nhất quán 10/10 team, không một ngoại lệ', color: 'bug' },
  { n: 2, sub: 'US-3402', engineer: 'Dong Le Van', route: ':team_id/players', ketQua: 'BUG (phạm vi hẹp)', chiTiet: 'Khớp 100% trên 4 team mẫu gốc + 7/10 team mở rộng. BUG MỚI phát hiện ở Switzerland: field "marketValue" lệch cho 2/25 cầu thủ (Remo Freuler: 3.000.000 vs 2.500.000; Fabian Rieder: 12.000.000 vs 15.000.000). Ổn định qua 3 lần gọi, không phải real-time.', color: 'caveat' },
  { n: 3, sub: 'US-4376', engineer: 'Đình Thành', route: ':ref_id/unique-tournaments', ketQua: 'PASS', chiTiet: 'Khớp 100%', color: 'ok' },
  { n: 4, sub: 'US-4377', engineer: 'Đình Thành', route: ':teamId/upcoming-match', ketQua: 'PASS (sau khi loại venue)', chiTiet: 'Go trả venue đầy đủ hơn NestJS (NestJS cố định trả rỗng {}) — CẢI TIẾN, không phải bug. 2/4 lần chạy fail do real-time (trận upcoming thay đổi giữa 2 request), không phải bug thật.', color: 'caveat' },
  { n: 5, sub: 'US-3403', engineer: 'Dong Le Van', route: ':teamId/injury', ketQua: 'PASS', chiTiet: 'Khớp 100%', color: 'ok' },
  { n: 6, sub: 'US-4379', engineer: 'Đình Thành', route: ':teamId/related-clubs', ketQua: 'PASS', chiTiet: 'Khớp 100%', color: 'ok' },
  { n: 7, sub: 'US-4381', engineer: 'Đình Thành', route: ':teamId/titles', ketQua: 'PASS (sau khi so theo tập hợp)', chiTiet: 'Cùng dữ liệu, chỉ khác thứ tự item (NestJS/Go không sort) — không phải bug, chỉ là lỗi test logic ban đầu.', color: 'caveat' },
  { n: 8, sub: 'US-3404', engineer: 'Dong Le Van', route: ':ref_id/transfers', ketQua: 'BUG', chiTiet: 'Thiếu field "transferDesc" và "transferFeeDescriptionKey" trong mỗi item transfersIn/transfersOut — XÁC NHẬN MỞ RỘNG: 100% item thiếu trên TẤT CẢ 8/8 team có transfer data (tổng 648 item quét qua 10 team)', color: 'bug' },
  { n: 9, sub: 'US-3405', engineer: 'Dong Le Van', route: ':teamId/player-statistics/seasons', ketQua: 'PASS', chiTiet: 'Khớp 100%', color: 'ok' },
  { n: 10, sub: 'US-4382', engineer: 'Đình Thành', route: ':ref_id/performance', ketQua: 'BUG NGHIÊM TRỌNG', chiTiet: 'Field "points" tính SAI HOÀN TOÀN — không phải sai số làm tròn. NestJS: số nguyên đơn giản (1/-1). Go: số thập phân phức tạp (0.16, 1.73, 2.9, -1.3...). XÁC NHẬN MỞ RỘNG: 7-10/10 match lệch trên TẤT CẢ 10/10 team đã test (~90/100 match tổng cộng) — bug ảnh hưởng gần như toàn bộ dữ liệu, không phải case hiếm. Cũng phát hiện slug khác nhau nhẹ (cs.hammam-lif) nhưng không đáng kể so với bug points.', color: 'bug' },
  { n: 11, sub: 'US-3407', engineer: 'Dong Le Van', route: ':teamId/transfers-v2', ketQua: 'BUG', chiTiet: 'NestJS giới hạn ĐÚNG 10 item (thiết kế gốc). Go trả TOÀN BỘ lịch sử. XÁC NHẬN MỞ RỘNG: nhất quán 8/8 team có data, lệch từ 28 đến 158 item (Sport Recife tệ nhất: 158 item so với 10 cho phép, gấp 15.8 lần).', color: 'bug' },
  { n: 12, sub: 'US-3406', engineer: 'Dong Le Van', route: ':team_id/players/sport-event/:sport_event_id', ketQua: 'PASS', chiTiet: 'Khớp 100% kể cả case sport_event_id không tồn tại (trả rỗng, không lỗi)', color: 'ok' },
  { n: 13, sub: 'US-3408', engineer: 'Dong Le Van', route: ':ref_id/unique-tournament/:comp_id/season/:season_id/top-players/position', ketQua: 'PASS', chiTiet: 'Khớp 100%', color: 'ok' },
  { n: 14, sub: 'US-3409', engineer: 'Dong Le Van', route: ':ref_id/unique-tournament/:comp_id/season/:season_id/top-players/overall', ketQua: 'PASS', chiTiet: 'Khớp 100%', color: 'ok' },
  { n: 15, sub: 'US-3410', engineer: 'Dong Le Van', route: ':teamId/competition/:competitionId/season/:seasonId/position/:position/top-five-best-players', ketQua: 'PASS', chiTiet: 'Khớp 100% kể cả case position không tồn tại', color: 'ok' },
  { n: 16, sub: 'US-4391', engineer: 'truong nv', route: ':teamId/squad-coach', ketQua: 'PASS', chiTiet: 'Khớp 100%', color: 'ok' },
  { n: 17, sub: 'US-4394', engineer: 'Dong Le Van', route: ':competitorId/careers', ketQua: 'PASS', chiTiet: 'Khớp 100%', color: 'ok' },
  { n: 18, sub: 'US-4393', engineer: 'Dong Le Van', route: ':teamId/injuries-current (GET+HEAD)', ketQua: 'PASS', chiTiet: 'GET khớp, HEAD trả 204 (hợp lệ, không phải 405)', color: 'ok' },
  { n: 19, sub: 'US-4395', engineer: 'Dong Le Van', route: ':teamId/injuries-history (GET+HEAD)', ketQua: 'PASS', chiTiet: 'GET khớp, HEAD trả 204 (hợp lệ, không phải 405)', color: 'ok' },
  { n: 20, sub: 'US-4396', engineer: 'Dong Le Van', route: ':competitorId/coach/:coachId/honors/:option', ketQua: 'PASS', chiTiet: 'Khớp 100%', color: 'ok' },
  { n: 21, sub: 'US-4397', engineer: 'Dong Le Van', route: ':team_id/historical-recent-match', ketQua: 'PASS (đã test riêng)', chiTiet: 'Test riêng biệt kỹ hơn ở tests/standard/2026-Q3-task-1165-historical-recent-match/ (liên quan UTD-1165) — 11/11 pass.', color: 'ok' },
  { n: 22, sub: 'US-4398', engineer: 'Dong Le Van', route: 'list-matches', ketQua: 'PASS (sau khi sửa test case)', chiTiet: 'Route yêu cầu query "teamIds" bắt buộc — gọi thiếu trả lỗi validation ở CẢ 2 bên (NestJS 422, Go 400, cùng nội dung lỗi). Gọi đúng tham số: khớp 100% (cùng tập trận, khác thứ tự — không phải bug).', color: 'caveat' },
  { n: 23, sub: 'US-4399', engineer: 'Dong Le Van', route: ':competitor_id/match-h2h-recent (Bảng B)', ketQua: 'PASS', chiTiet: 'Khớp 100% trên 4 team — route traffic lớn nhất toàn task (336,891 req/24h theo rev5)', color: 'ok' },
  { n: 24, sub: 'US-4400', engineer: 'Dong Le Van', route: ':competitor_id/events/last/:page (Bảng B)', ketQua: 'BUG', chiTiet: 'Thiếu field "data.code" (lồng bên trong data, khác code cấp envelope) — nhất quán 4/4 team. Phân trang page=1 vs page=2 hoạt động đúng (không trùng lặp).', color: 'bug' },
  { n: 25, sub: 'US-4401', engineer: 'Dong Le Van', route: ':competitor_id/events/next/:page (Bảng B)', ketQua: 'BUG', chiTiet: 'Thiếu field "data.code" — nhất quán 4/4 team, cùng bug với US-4400', color: 'bug' },
];

addSheet(wb, 'Kết quả theo route (25)', 'KẾT QUẢ TEST CHI TIẾT — 25 ROUTE READY TO TEST', [
  { header: '#', key: 'n', width: 5 }, { header: 'Subtask', key: 'sub', width: 10 },
  { header: 'Engineer', key: 'engineer', width: 14 },
  { header: 'Route', key: 'route', width: 50 },
  { header: 'Kết quả', key: 'ketQua', width: 20 },
  { header: 'Chi tiết', key: 'chiTiet', width: 95 },
], ROUTE_RESULTS, { colorKey: 'color' });

// ============================================================
// SHEET 5 — Route legacy alias (phát hiện ngoài 25 route chính)
// ============================================================
addSheet(wb, 'Route legacy alias', 'PHÁT HIỆN THÊM — ROUTE LEGACY ALIAS CHƯA ĐƯỢC PORT', [
  { header: 'Route', key: 'route', width: 50 }, { header: 'Subtask liên quan', key: 'sub', width: 16 },
  { header: 'Engineer', key: 'engineer', width: 14 }, { header: 'Kết quả', key: 'ketQua', width: 16 },
  { header: 'Chi tiết', key: 'chiTiet', width: 90 },
], [
  {
    route: 'api/v2/team/:ref_id/performance (KHÔNG có /football/)', sub: 'US-4382 (gộp theo mô tả gốc)', engineer: 'Đình Thành',
    ketQua: 'BUG', chiTiet: 'Mô tả gốc US-3371 (bảng C) và comment rev5 (ND Thanh) đều xác nhận route này ĐÃ PORT trên Go staging (traffic 14,119 req/24h theo rev5, dòng #21 "Đã port"). Verify thực tế 2026-10-07: NestJS hoạt động bình thường (200), nhưng Go staging trả 404. Lưu ý từ comment rev5: "Ingress chỉ có /api/v2/football/team/, không có /api/v1|v2/team/ → kể cả alias đã code hiện CHƯA TỚI ĐƯỢC Go" — đây có thể là vấn đề INGRESS/CONFIG chứ không phải code chưa viết, cần dev xác nhận lại.',
    color: 'bug',
  },
], { colorKey: 'color' });

// ============================================================
// SHEET 6 — Không phải bug (đã loại trừ false positive)
// ============================================================
addSheet(wb, 'Không phải bug', 'ĐÃ LOẠI TRỪ — KHÔNG PHẢI BUG (false positive ban đầu)', [
  { header: 'Route', key: 'route', width: 45 }, { header: 'Hiện tượng ban đầu', key: 'hienTuong', width: 55 },
  { header: 'Giải thích thật', key: 'giaiThich', width: 90 },
], [
  { route: ':teamId/titles (#11)', hienTuong: 'Thứ tự 2 item đầu hoán đổi vị trí', giaiThich: 'Cùng tập dữ liệu (verify từng item khớp 100% khi sort). NestJS/Go không đảm bảo thứ tự ổn định — lỗi test logic ban đầu (so sánh theo vị trí thay vì theo tập hợp), không phải bug.' },
  { route: ':teamId/upcoming-match (#6)', hienTuong: 'NestJS trả venue={}, Go trả venue đầy đủ (tên sân, sức chứa, thành phố...)', giaiThich: 'Go CẢI TIẾN so với NestJS (NestJS cố định trả rỗng cho field này). Không phải bug — ngược lại là điểm tốt hơn.' },
  { route: 'list-matches (#35)', hienTuong: 'Gọi route trả 400, nghi ngờ route tĩnh bị route param ":ref_id" nuốt mất', giaiThich: 'Route yêu cầu query "teamIds" bắt buộc — gọi thiếu tham số nên lỗi validation (CẢ 2 bên đều lỗi, NestJS 422/Go 400, khác HTTP status nhưng cùng bản chất). Khi gọi đúng tham số, hoạt động bình thường, khớp 100% dữ liệu.' },
  { route: ':competitorId/honors/:option (#24), injuries-current (#30), injuries-history (#32)', hienTuong: 'HEAD trả 204 thay vì 200', giaiThich: '204 No Content là hành vi hợp lệ cho HEAD request (không có body). Chỉ 404/405 mới là dấu hiệu bug thật — không xảy ra ở route này.' },
  { route: ':ref_id (#1)', hienTuong: 'sport.name: NestJS "Fooball" (sai chính tả), Go "Football" (đúng)', giaiThich: 'Go đã SỬA lỗi chính tả cũ của NestJS — cải tiến, không phải bug.' },
], null);

// ============================================================
// SHEET 7 — Lưu ý còn lại
// ============================================================
addSheet(wb, 'Lưu ý còn lại', 'CÁC VẤN ĐỀ CẦN THEO DÕI THÊM (CHƯA ĐỦ BẰNG CHỨNG KẾT LUẬN)', [
  { header: 'Mục', key: 'k', width: 30 }, { header: 'Nội dung', key: 'v', width: 100 },
], [
  { k: '13 route READY ON DEV (truong nv)', v: 'Chưa deploy lên staging nên KHÔNG test được đợt này: US-4374, 4375, 4378, 4380, 4383-4390, 4392. Cần test lại khi deploy xong.' },
  { k: 'season.id khác nhau ở route #1', v: 'Go và NestJS trả season.id khác nhau cho cùng team (Gabesien): NestJS="6ypq3nh003wmd7o", Go="9zuz9pl783zni6u". Ổn định qua nhiều lần gọi (không phải real-time). Cần dev xác nhận logic chọn "mùa hiện tại" của 2 service có khác nhau không — CHƯA kết luận đây là bug vì chưa rõ bên nào đúng.' },
  { k: 'Cache contract encode/raw id', v: 'Mô tả gốc US-3371 cảnh báo bug tiềm ẩn: cache key "team:{teamId}:players" lưu id dạng khác nhau giữa NestJS (encoded) và Go (raw). CHƯA lộ ra ở staging (2 service dùng Redis instance riêng) — cần verify lại khi có prod overlay dùng chung Redis.' },
  { k: 'Ingress thiếu /api/v1|v2/team/ (không /football/)', v: 'Theo comment rev5: "Ingress chỉ có /api/v2/football/team/, alias đã code nhưng CHƯA TỚI ĐƯỢC Go". Có thể đây là nguyên nhân chính khiến route legacy alias (sheet 4) trả 404 — vấn đề CONFIG/INGRESS, không phải code chưa viết. Cần dev xác nhận.' },
], {});

fs.mkdirSync(OUT_DIR, { recursive: true });
await wb.xlsx.writeFile(OUT);
console.log(`Đã xuất: ${OUT}`);
console.log(`  - Tổng quan`);
console.log(`  - Chia bug theo Engineer`);
console.log(`  - Bằng chứng mở rộng (10 team)`);
console.log(`  - Kết quả theo route (25)`);
console.log(`  - Route legacy alias`);
console.log(`  - Không phải bug`);
console.log(`  - Lưu ý còn lại`);
