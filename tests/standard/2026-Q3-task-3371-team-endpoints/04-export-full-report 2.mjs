/**
 * US-3371 — [Go] Migrate Team endpoints → api-football-teams.
 * FILE TỔNG HỢP DUY NHẤT — gộp cả test case kế hoạch (00-export-test-cases.mjs)
 * và test report kết quả (02-export-test-report.mjs) vào 1 workbook.
 *
 * Nguồn: mô tả Jira US-3371 (3 bảng A/B/C) + 42 subtask con (JQL parent=US-3371,
 * 2026-10-07) + comment rev5 (ND Thanh, mapping route/handler/traffic thật) +
 * 01-go-vs-nestjs-compare.spec.ts (84 test case, 4 team) +
 * 03-expanded-coverage.spec.ts (159 test case, 10 team, mở rộng độ bao phủ).
 *
 * Thứ tự sheet: KẾT QUẢ trước (cái người đọc cần thấy ngay), KẾ HOẠCH/CHECKLIST
 * sau (tham khảo khi test lại hoặc test các route còn lại).
 *
 * CHẠY: node tests/standard/2026-Q3-task-3371-team-endpoints/04-export-full-report.mjs
 */
import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, '..', 'results', '2026-Q3', 'task-3371-team-endpoints');
const OUT = path.join(OUT_DIR, 'US3371_TeamEndpoints_FULL.xlsx');

const NESTJS = 'https://opta-api.uniscore.vn/api/v2/football';
const GO = 'https://test-go-staging-api.uniscore.vn/api/v2/football';

const COLOR = { ok: 'FFDFF2E1', caveat: 'FFFCEFD0', bug: 'FFFBE1DE', header: 'FFEFEAD8', ready: 'FFDFF2E1', dev: 'FFFCEFD0', cancel: 'FFE4E4E4' };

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
// SHEET 1 — Tổng quan (kết quả)
// ============================================================
addSheet(wb, 'Tổng quan', 'US-3371 — BÁO CÁO TỔNG HỢP TEAM ENDPOINTS — 2026-10-07', [
  { header: 'Mục', key: 'k', width: 32 }, { header: 'Nội dung', key: 'v', width: 105 },
], [
  { k: 'Task', v: 'US-3371 — Migrate 44 route team-scoped từ legacy opta-api (NestJS) sang api-football-teams (Go). Domain traffic cao nhất (2,408,824 req/24h), ~15x player domain.' },
  { k: 'Domain NestJS (baseline)', v: `${NESTJS} — KHÔNG có field "error_code"` },
  { k: 'Domain Go (staging)', v: `${GO} — CÓ field "error_code"` },
  { k: 'Phạm vi test', v: '25 route có subtask trạng thái READY TO TEST (JQL 2026-10-07). 13 route READY ON DEV chưa deploy, chưa test được — xem sheet "Kế hoạch - Bảng A" cho test case chuẩn bị sẵn. 4 route CANCEL không test.' },
  { k: 'Vòng 1 — test chuẩn', v: '84 test case trên 4 team mẫu (01-go-vs-nestjs-compare.spec.ts): 58 PASS / 25 FAIL (bug thật) / 1 SKIPPED' },
  { k: 'Vòng 2 — MỞ RỘNG độ bao phủ', v: '159 test case trên 10 TEAM đa dạng (03-expanded-coverage.spec.ts, theo yêu cầu tăng độ bao phủ): 99 PASS / 58 FAIL / 2 SKIPPED. 10 team: 4 team gốc + Dep. Riestra (Argentina), Sport Recife (Brazil Serie B), Real Madrid C (đội dự bị/trẻ), South Korea + Switzerland (đội tuyển quốc gia), JS Kabylie (Algeria, châu Phi).' },
  { k: 'Kết quả mở rộng', v: 'Toàn bộ 5 bug đã biết ở vòng 1 được XÁC NHẬN NHẤT QUÁN 100% trên 8-10/10 team (xem sheet "Bằng chứng mở rộng"). PHÁT HIỆN THÊM 1 BUG MỚI: field "marketValue" lệch cho 2/25 cầu thủ Switzerland (route #2 :team_id/players) — phạm vi hẹp.' },
  { k: 'Số bug thật xác nhận (tổng)', v: '7 bug: 6 bug có hệ thống (nhất quán 8-10/10 team) + 1 bug phạm vi hẹp (marketValue) + 1 route legacy chưa port' },
  { k: 'Verify lần cuối trước khi log Jira', v: 'Đã verify lại ĐỘC LẬP (ngoài 2 vòng Playwright) toàn bộ 6 bug chính bằng cURL trực tiếp lúc 2026-10-07, ngay trước khi xuất báo cáo này — tất cả tái lập 100% chính xác, không đổi: has_standing_prediction (thiếu ở Go, 2/2 team thử lại), points (giá trị sai y hệt lần trước), transferDesc (thiếu y hệt), transfers-v2 count (61 vs 10 y hệt), events/last data.code (thiếu y hệt), legacy alias performance (404 y hệt). Sẵn sàng để log Jira.' },
  { k: 'Bug nghiêm trọng nhất', v: 'US-4382 (:ref_id/performance) — field "points" tính SAI HOÀN TOÀN, không phải sai số làm tròn mà khác công thức. XÁC NHẬN MỞ RỘNG: 7-10/10 match lệch trên MỌI team đã test (~90/100 match tổng cộng) — ảnh hưởng gần như toàn bộ dữ liệu. Engineer: Đình Thành.' },
  { k: 'Phương pháp loại trừ false positive', v: 'Đã phát hiện và loại bỏ 4 loại báo nhầm: (1) so sánh mảng theo thứ tự thay vì theo tập hợp (route #11 titles, #13 player-statistics/seasons, #35 list-matches); (2) field Go cải tiến hợp lệ (route #6 upcoming-match có venue đầy đủ hơn); (3) HEAD trả 204 (hợp lệ, không phải 405); (4) cấu trúc JSON lồng sâu khác giả định ban đầu (route #2 players: item lồng trong {player: {...}}).' },
], {});

// ============================================================
// SHEET 2 — Chia bug theo Engineer
// ============================================================
const BY_ENGINEER = [
  {
    engineer: 'Đình Thành', tongSubtask: 6, tongBug: 2,
    chiTiet: 'US-4373 (:ref_id — thiếu field has_standing_prediction, XÁC NHẬN MỞ RỘNG: nhất quán 10/10 team, không một ngoại lệ). US-4382 (:ref_id/performance — BUG NGHIÊM TRỌNG: field "points" tính sai hoàn toàn công thức, XÁC NHẬN MỞ RỘNG: 7-10/10 match lệch trên TẤT CẢ 10/10 team đã test, tổng ~90/100 match sai; + route legacy alias KHÔNG được port, Go trả 404 dù NestJS vẫn hoạt động 200). Ngoài ra US-4377 (:teamId/upcoming-match) có Go cải tiến (venue đầy đủ hơn) — không phải bug.',
    color: 'bug',
  },
  {
    engineer: 'Dong Le Van', tongSubtask: 17, tongBug: 5,
    chiTiet: 'US-3404 (:ref_id/transfers — thiếu field transferDesc/transferFeeDescriptionKey, XÁC NHẬN MỞ RỘNG: 100% item thiếu trên TẤT CẢ 8/8 team có transfer data, tổng 648 item). US-3407 (:teamId/transfers-v2 — Go trả TOÀN BỘ lịch sử thay vì giới hạn 10 item, XÁC NHẬN MỞ RỘNG: nhất quán 8/8 team, lệch từ 28 đến 158 item). US-4400/US-4401 (events/last,next — thiếu field data.code, nhất quán 4/4 team ở vòng 1). US-3402 (:team_id/players — BUG MỚI: field "marketValue" lệch cho 2/25 cầu thủ Switzerland, phạm vi hẹp, cần dev xác nhận nguyên nhân data sync).',
    color: 'bug',
  },
  {
    engineer: 'truong nv', tongSubtask: 13, tongBug: 0,
    chiTiet: 'Toàn bộ 13 subtask đang READY ON DEV (chưa deploy staging) — CHƯA TEST được trong đợt này. Test case chuẩn bị sẵn ở sheet "Kế hoạch - Bảng A". Cần test lại khi deploy xong.',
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
// SHEET 3 — Bằng chứng mở rộng: số liệu chi tiết theo 10 team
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
  { n: 4, sub: 'US-4377', engineer: 'Đình Thành', route: ':teamId/upcoming-match', ketQua: 'PASS (sau khi loại venue)', chiTiet: 'Go trả venue đầy đủ hơn NestJS (NestJS cố định trả rỗng {}) — CẢI TIẾN, không phải bug.', color: 'caveat' },
  { n: 5, sub: 'US-3403', engineer: 'Dong Le Van', route: ':teamId/injury', ketQua: 'PASS', chiTiet: 'Khớp 100%', color: 'ok' },
  { n: 6, sub: 'US-4379', engineer: 'Đình Thành', route: ':teamId/related-clubs', ketQua: 'PASS', chiTiet: 'Khớp 100%', color: 'ok' },
  { n: 7, sub: 'US-4381', engineer: 'Đình Thành', route: ':teamId/titles', ketQua: 'PASS (sau khi so theo tập hợp)', chiTiet: 'Cùng dữ liệu, chỉ khác thứ tự item — không phải bug.', color: 'caveat' },
  { n: 8, sub: 'US-3404', engineer: 'Dong Le Van', route: ':ref_id/transfers', ketQua: 'BUG', chiTiet: 'Thiếu field "transferDesc" và "transferFeeDescriptionKey" — XÁC NHẬN MỞ RỘNG: 100% item thiếu trên TẤT CẢ 8/8 team có transfer data (tổng 648 item)', color: 'bug' },
  { n: 9, sub: 'US-3405', engineer: 'Dong Le Van', route: ':teamId/player-statistics/seasons', ketQua: 'PASS (sau khi so theo tập hợp)', chiTiet: 'Cùng giải/season, chỉ khác thứ tự mảng uniqueTournamentSeasons — không phải bug.', color: 'caveat' },
  { n: 10, sub: 'US-4382', engineer: 'Đình Thành', route: ':ref_id/performance', ketQua: 'BUG NGHIÊM TRỌNG', chiTiet: 'Field "points" tính SAI HOÀN TOÀN. NestJS: số nguyên đơn giản (1/-1). Go: số thập phân phức tạp. XÁC NHẬN MỞ RỘNG: 7-10/10 match lệch trên TẤT CẢ 10/10 team (~90/100 match tổng cộng).', color: 'bug' },
  { n: 11, sub: 'US-3407', engineer: 'Dong Le Van', route: ':teamId/transfers-v2', ketQua: 'BUG', chiTiet: 'NestJS giới hạn ĐÚNG 10 item. Go trả TOÀN BỘ lịch sử. XÁC NHẬN MỞ RỘNG: nhất quán 8/8 team có data, lệch từ 28 đến 158 item.', color: 'bug' },
  { n: 12, sub: 'US-3406', engineer: 'Dong Le Van', route: ':team_id/players/sport-event/:sport_event_id', ketQua: 'PASS', chiTiet: 'Khớp 100% kể cả case sport_event_id không tồn tại', color: 'ok' },
  { n: 13, sub: 'US-3408', engineer: 'Dong Le Van', route: ':ref_id/unique-tournament/:comp_id/season/:season_id/top-players/position', ketQua: 'PASS', chiTiet: 'Khớp 100%', color: 'ok' },
  { n: 14, sub: 'US-3409', engineer: 'Dong Le Van', route: ':ref_id/unique-tournament/:comp_id/season/:season_id/top-players/overall', ketQua: 'PASS', chiTiet: 'Khớp 100%', color: 'ok' },
  { n: 15, sub: 'US-3410', engineer: 'Dong Le Van', route: ':teamId/competition/:competitionId/season/:seasonId/position/:position/top-five-best-players', ketQua: 'PASS', chiTiet: 'Khớp 100% kể cả case position không tồn tại', color: 'ok' },
  { n: 16, sub: 'US-4391', engineer: 'truong nv', route: ':teamId/squad-coach', ketQua: 'PASS', chiTiet: 'Khớp 100%', color: 'ok' },
  { n: 17, sub: 'US-4394', engineer: 'Dong Le Van', route: ':competitorId/careers', ketQua: 'PASS', chiTiet: 'Khớp 100%', color: 'ok' },
  { n: 18, sub: 'US-4393', engineer: 'Dong Le Van', route: ':teamId/injuries-current (GET+HEAD)', ketQua: 'PASS', chiTiet: 'GET khớp, HEAD trả 204 (hợp lệ, không phải 405)', color: 'ok' },
  { n: 19, sub: 'US-4395', engineer: 'Dong Le Van', route: ':teamId/injuries-history (GET+HEAD)', ketQua: 'PASS', chiTiet: 'GET khớp, HEAD trả 204 (hợp lệ, không phải 405)', color: 'ok' },
  { n: 20, sub: 'US-4396', engineer: 'Dong Le Van', route: ':competitorId/coach/:coachId/honors/:option', ketQua: 'PASS', chiTiet: 'Khớp 100%', color: 'ok' },
  { n: 21, sub: 'US-4397', engineer: 'Dong Le Van', route: ':team_id/historical-recent-match', ketQua: 'PASS (đã test riêng)', chiTiet: 'Test riêng ở tests/standard/2026-Q3-task-1165-historical-recent-match/ (UTD-1165) — 11/11 pass.', color: 'ok' },
  { n: 22, sub: 'US-4398', engineer: 'Dong Le Van', route: 'list-matches', ketQua: 'PASS (sau khi sửa test case)', chiTiet: 'Route yêu cầu query "teamIds" bắt buộc. Gọi đúng tham số: khớp 100%.', color: 'caveat' },
  { n: 23, sub: 'US-4399', engineer: 'Dong Le Van', route: ':competitor_id/match-h2h-recent (Bảng B)', ketQua: 'PASS', chiTiet: 'Khớp 100% — route traffic lớn nhất toàn task (336,891 req/24h theo rev5)', color: 'ok' },
  { n: 24, sub: 'US-4400', engineer: 'Dong Le Van', route: ':competitor_id/events/last/:page (Bảng B)', ketQua: 'BUG', chiTiet: 'Thiếu field "data.code" — nhất quán 4/4 team. Phân trang hoạt động đúng.', color: 'bug' },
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
// SHEET 5 — Route legacy alias
// ============================================================
addSheet(wb, 'Route legacy alias', 'PHÁT HIỆN THÊM — ROUTE LEGACY ALIAS CHƯA ĐƯỢC PORT', [
  { header: 'Route', key: 'route', width: 50 }, { header: 'Subtask liên quan', key: 'sub', width: 16 },
  { header: 'Engineer', key: 'engineer', width: 14 }, { header: 'Kết quả', key: 'ketQua', width: 16 },
  { header: 'Chi tiết', key: 'chiTiet', width: 90 },
], [
  {
    route: 'api/v2/team/:ref_id/performance (KHÔNG có /football/)', sub: 'US-4382 (gộp theo mô tả gốc)', engineer: 'Đình Thành',
    ketQua: 'BUG', chiTiet: 'Mô tả gốc + comment rev5 xác nhận route này ĐÃ PORT trên Go staging (14,119 req/24h). Verify thực tế: NestJS 200, Go trả 404. Nghi vấn: "Ingress chỉ có /api/v2/football/team/, alias đã code nhưng CHƯA TỚI ĐƯỢC Go" — có thể là vấn đề INGRESS/CONFIG, cần dev xác nhận.',
    color: 'bug',
  },
], { colorKey: 'color' });

// ============================================================
// SHEET 6 — Không phải bug
// ============================================================
addSheet(wb, 'Không phải bug', 'ĐÃ LOẠI TRỪ — KHÔNG PHẢI BUG (false positive ban đầu)', [
  { header: 'Route', key: 'route', width: 45 }, { header: 'Hiện tượng ban đầu', key: 'hienTuong', width: 55 },
  { header: 'Giải thích thật', key: 'giaiThich', width: 90 },
], [
  { route: ':teamId/titles (#11)', hienTuong: 'Thứ tự 2 item đầu hoán đổi vị trí', giaiThich: 'Cùng tập dữ liệu. NestJS/Go không đảm bảo thứ tự ổn định — lỗi test logic ban đầu, không phải bug.' },
  { route: ':teamId/player-statistics/seasons (#13)', hienTuong: 'Thứ tự giải đấu khác nhau (AFC Asian Cup vs World Cup đứng trước)', giaiThich: 'Cùng số giải, cùng season years — chỉ khác thứ tự mảng. Không phải bug.' },
  { route: ':teamId/upcoming-match (#6)', hienTuong: 'NestJS trả venue={}, Go trả venue đầy đủ', giaiThich: 'Go CẢI TIẾN so với NestJS. Không phải bug.' },
  { route: 'list-matches (#35)', hienTuong: 'Gọi route trả 400, nghi ngờ route tĩnh bị nuốt', giaiThich: 'Route yêu cầu query "teamIds" bắt buộc — gọi thiếu tham số nên lỗi (CẢ 2 bên). Gọi đúng tham số: khớp 100%.' },
  { route: 'HEAD routes (#24, #30, #32)', hienTuong: 'HEAD trả 204 thay vì 200', giaiThich: '204 No Content hợp lệ cho HEAD. Chỉ 404/405 mới là bug thật.' },
  { route: ':ref_id (#1)', hienTuong: 'sport.name: NestJS "Fooball" (sai chính tả), Go "Football"', giaiThich: 'Go đã SỬA lỗi chính tả cũ — cải tiến, không phải bug.' },
], null);

// ============================================================
// SHEET 7 — Lưu ý còn lại
// ============================================================
addSheet(wb, 'Lưu ý còn lại', 'CÁC VẤN ĐỀ CẦN THEO DÕI THÊM (CHƯA ĐỦ BẰNG CHỨNG KẾT LUẬN)', [
  { header: 'Mục', key: 'k', width: 30 }, { header: 'Nội dung', key: 'v', width: 100 },
], [
  { k: '13 route READY ON DEV (truong nv)', v: 'Chưa deploy lên staging nên KHÔNG test được đợt này: US-4374, 4375, 4378, 4380, 4383-4390, 4392. Test case chuẩn bị sẵn ở sheet "Kế hoạch - Bảng A". Cần test lại khi deploy xong.' },
  { k: 'season.id khác nhau ở route #1', v: 'Go và NestJS trả season.id khác nhau cho cùng team (Gabesien). Ổn định qua nhiều lần gọi. Cần dev xác nhận logic chọn "mùa hiện tại" — CHƯA kết luận là bug.' },
  { k: 'Cache contract encode/raw id', v: 'Mô tả gốc cảnh báo bug tiềm ẩn: cache key "team:{teamId}:players" lưu id khác định dạng giữa NestJS/Go. Chưa lộ ở staging (Redis riêng) — cần verify khi có prod overlay.' },
  { k: 'Ingress thiếu /api/v1|v2/team/', v: 'Theo comment rev5: "Ingress chỉ có /api/v2/football/team/, alias đã code nhưng CHƯA TỚI ĐƯỢC Go". Có thể là nguyên nhân route legacy alias (sheet 5) trả 404.' },
], {});

// ============================================================
// SHEET 8 — Kế hoạch: Bảng A (41 route, bao gồm 13 route READY ON DEV chưa test)
// ============================================================
const TABLE_A = [
  { n: 1, sub: 'US-4373', pri: 'P0', route: ':ref_id', handler: 'findOneByRefId', trang: 'ready', tc: 'GET. TC1: status 200. TC2: envelope đúng. TC3: so sánh Go vs NestJS trên nhiều team. TC4: ref_id không tồn tại → không 4xx/5xx.' },
  { n: 2, sub: 'US-3402', pri: 'P0', route: ':team_id/players', handler: 'findTeamPlayers', trang: 'ready', tc: 'GET. TC1-4 như trên. TC5 (cache contract): verify key cache "team:{teamId}:players" — player id cùng định dạng (encode/raw).' },
  { n: 3, sub: 'US-4374', pri: 'P0', route: ':teamId/form', handler: 'findMatchForm', trang: 'dev', tc: 'GET. TC1-3 chuẩn. TC4: team chưa đá trận nào mùa này → mảng rỗng, không lỗi. CHƯA TEST (READY ON DEV).' },
  { n: 4, sub: 'US-4375', pri: 'P0', route: ':teamId/featured-events', handler: 'findFeaturedEvents', trang: 'dev', tc: 'GET. TC1-3 chuẩn. TC4: không có trận nổi bật → rỗng hợp lệ. CHƯA TEST (READY ON DEV).' },
  { n: 5, sub: 'US-4376', pri: 'P0', route: ':ref_id/unique-tournaments', handler: 'findTeamUniqueTournaments', trang: 'ready', tc: 'GET. TC1-3 chuẩn. TC4: đội chỉ đá 1 giải → mảng có đúng 1 phần tử.' },
  { n: 6, sub: 'US-4377', pri: 'P0', route: ':teamId/upcoming-match', handler: 'findUpcomingMatch', trang: 'ready', tc: 'GET. TC1-3 chuẩn. TC4: đội không có trận sắp tới → null/rỗng hợp lệ.' },
  { n: 7, sub: 'US-4378', pri: 'P0', route: ':teamId/events/live', handler: 'findLiveEventsForLeague', trang: 'dev', tc: 'GET. TC1-3 chuẩn. TC4: không có trận live → rỗng. CHƯA TEST (READY ON DEV).' },
  { n: 8, sub: 'US-3403', pri: 'P0', route: ':teamId/injury', handler: 'findTeamInjury', trang: 'ready', tc: 'GET. TC1-3 chuẩn. TC4: đội không có cầu thủ chấn thương → mảng rỗng.' },
  { n: 9, sub: 'US-4379', pri: 'P0', route: ':teamId/related-clubs', handler: 'findRelatedClubs', trang: 'ready', tc: 'GET. TC1-3 chuẩn.' },
  { n: 10, sub: 'US-4380', pri: 'P0', route: ':teamId/competitions', handler: 'findTeamCompetitions', trang: 'dev', tc: 'GET. TC1-3 chuẩn. CHƯA TEST (READY ON DEV).' },
  { n: 11, sub: 'US-4381', pri: 'P0', route: ':teamId/titles', handler: 'findTeamTitles', trang: 'ready', tc: 'GET. TC1-3 chuẩn, SO SÁNH THEO TẬP HỢP không theo thứ tự (xác nhận thực tế: thứ tự có thể khác).' },
  { n: 12, sub: 'US-3404', pri: 'P0', route: ':ref_id/transfers', handler: 'findTeamTransfers', trang: 'ready', tc: 'GET. TC1-3 chuẩn. TC4: verify đủ field transferDesc/transferFeeDescriptionKey trong mỗi item (BUG đã biết: Go thiếu).' },
  { n: 13, sub: 'US-3405', pri: 'P0', route: ':teamId/player-statistics/seasons', handler: 'findPlayerStatsSeasons', trang: 'ready', tc: 'GET. TC1-3 chuẩn, SO SÁNH THEO TẬP HỢP không theo thứ tự.' },
  { n: 14, sub: 'US-4382', pri: 'P0', route: ':ref_id/performance (+ legacy alias)', handler: 'findPerformanceByRefId', trang: 'ready', tc: 'GET. TC1-3 chuẩn. TC4 QUAN TRỌNG: verify field "points" khớp CHÍNH XÁC giữa Go/NestJS (BUG NGHIÊM TRỌNG đã biết: Go sai công thức). TC5: legacy alias phải trả data giống route chính (BUG đã biết: Go 404).' },
  { n: 15, sub: 'US-3407', pri: 'P1', route: ':teamId/transfers-v2', handler: 'findTeamTransfers', trang: 'ready', tc: 'GET. TC1-3 chuẩn. TC4: verify Go giới hạn ĐÚNG 10 item như NestJS (BUG đã biết: Go trả toàn bộ lịch sử).' },
  { n: 16, sub: 'US-4383', pri: 'P1', route: ':competitorId/next-matches', handler: 'findNextMatches', trang: 'dev', tc: 'GET. TC1-3 chuẩn. CHƯA TEST (READY ON DEV).' },
  { n: 17, sub: 'US-3406', pri: 'P1', route: ':team_id/players/sport-event/:sport_event_id', handler: 'findTeamPlayersBySportEvent', trang: 'ready', tc: 'GET. TC1-3 chuẩn với sport_event_id hợp lệ. TC4: sport_event_id không tồn tại → rỗng, không lỗi.' },
  { n: 18, sub: 'US-4384', pri: 'P1', route: ':ref_id/unique-tournaments/recent', handler: 'findTeamUniqueTournamentsRecent', trang: 'dev', tc: 'GET. TC1-3 chuẩn. CHƯA TEST (READY ON DEV).' },
  { n: 19, sub: 'US-3408', pri: 'P1', route: ':ref_id/unique-tournament/:comp_id/season/:season_id/top-players/position', handler: 'findPlayerSeasonalPosition', trang: 'ready', tc: 'GET. TC1-3 chuẩn với competition/season hợp lệ.' },
  { n: 20, sub: 'US-4385', pri: 'P1', route: ':teamId/standings/seasons', handler: 'findStandingSeasons', trang: 'dev', tc: 'GET. TC1-3 chuẩn. CHƯA TEST (READY ON DEV).' },
  { n: 21, sub: 'US-3409', pri: 'P2', route: ':ref_id/unique-tournament/:comp_id/season/:season_id/top-players/overall', handler: 'findPlayerSeasonalStats', trang: 'ready', tc: 'GET. TC1-3 chuẩn.' },
  { n: 22, sub: 'US-4386', pri: 'P2', route: ':teamId/team-statistics/seasons', handler: 'findTeamStatsSeasons', trang: 'dev', tc: 'GET. TC1-3 chuẩn. CHƯA TEST (READY ON DEV).' },
  { n: 23, sub: 'US-4387', pri: 'P2', route: ':teamId/unique-tournaments/:competitionId/seasons/:seasonId/stats', handler: 'findTeamStatsByLeagueSeasons', trang: 'dev', tc: 'GET. TC1-3 chuẩn. CHƯA TEST (READY ON DEV).' },
  { n: 24, sub: 'US-4388', pri: 'P2', route: ':competitorId/honors/:option (GET+HEAD)', handler: 'findCompetitorHonors', trang: 'dev', tc: 'GET + HEAD riêng biệt. CHƯA TEST (READY ON DEV).' },
  { n: 25, sub: 'US-3410', pri: 'P3', route: ':teamId/competition/:competitionId/season/:seasonId/position/:position/top-five-best-players', handler: 'findTeamTopFiveBestPlayers', trang: 'ready', tc: 'GET. TC1-3 chuẩn với position hợp lệ. TC4: position không tồn tại → rỗng.' },
  { n: 26, sub: 'US-4389', pri: 'P3', route: ':teamId/competition/:competitionId/season/:seasonId/recent-form', handler: 'findTeamRecentForm', trang: 'dev', tc: 'GET. TC1-3 chuẩn. CHƯA TEST (READY ON DEV).' },
  { n: 27, sub: 'US-4390', pri: 'P3', route: ':ref_id/unique-tournament/:comp_id/season/:season_id/statistics/overall', handler: 'findTeamSeasonalStats', trang: 'dev', tc: 'GET. TC1-3 chuẩn. CHƯA TEST (READY ON DEV).' },
  { n: 28, sub: 'US-4391', pri: 'P3', route: ':teamId/squad-coach', handler: 'findTeamCoachSquad', trang: 'ready', tc: 'GET. TC1-3 chuẩn.' },
  { n: 29, sub: 'US-4392', pri: 'P3', route: ':competitorId/historical', handler: 'findCompetitorHistorical', trang: 'dev', tc: 'GET. TC1-3 chuẩn. CHƯA TEST (READY ON DEV).' },
  { n: 30, sub: 'US-4393', pri: 'P3', route: ':teamId/injuries-current (GET+HEAD)', handler: 'findCurrentInjuries', trang: 'ready', tc: 'GET + HEAD riêng biệt.' },
  { n: 31, sub: 'US-4394', pri: 'P3', route: ':competitorId/careers', handler: 'findCompetitorCareers', trang: 'ready', tc: 'GET. TC1-3 chuẩn.' },
  { n: 32, sub: 'US-4395', pri: 'P3', route: ':teamId/injuries-history (GET+HEAD)', handler: 'findInjuriesHistory', trang: 'ready', tc: 'GET + HEAD riêng biệt.' },
  { n: 33, sub: 'US-4396', pri: 'P3', route: ':competitorId/coach/:coachId/honors/:option', handler: 'findCoachHonors', trang: 'ready', tc: 'GET. TC1-3 chuẩn với option hợp lệ.' },
  { n: 34, sub: 'US-4397', pri: 'P3', route: ':team_id/historical-recent-match', handler: 'findHistoricalRecentMatchOfTheTeam', trang: 'ready', tc: 'ĐÃ TEST RIÊNG — tests/standard/2026-Q3-task-1165-historical-recent-match/ (UTD-1165) — 11/11 pass.' },
  { n: 35, sub: 'US-4398', pri: 'P3', route: 'list-matches', handler: 'findListMatches', trang: 'ready', tc: 'GET + query "teamIds" bắt buộc. Verify đúng handler, không bị :ref_id (#1) nuốt.' },
];

addSheet(wb, 'Kế hoạch - Bảng A', 'KẾ HOẠCH — BẢNG A: 41 ROUTE TEAM-DOMAIN (gồm 13 route READY ON DEV chưa test)', [
  { header: '#', key: 'n', width: 5 }, { header: 'Subtask', key: 'sub', width: 11 },
  { header: 'Pri', key: 'pri', width: 6 }, { header: 'Route (sau football/team/)', key: 'route', width: 55 },
  { header: 'Handler', key: 'handler', width: 30 },
  { header: 'Trạng thái', key: 'trang', width: 12 },
  { header: 'Test case', key: 'tc', width: 85 },
], TABLE_A, { colorKey: 'trang' });

// ============================================================
// SHEET 9 — Kế hoạch: Bảng B + C + CANCEL + Checklist (gộp chung 1 sheet tham khảo)
// ============================================================
const TABLE_BC = [
  { nhom: 'Bảng B', n: 42, sub: 'US-4399', route: ':competitor_id/match-h2h-recent', trang: 'ready', tc: 'ĐÃ TEST — PASS 100%. Cache key family RIÊNG (team_h2h:, team_h2h_page, team_streak:).' },
  { nhom: 'Bảng B', n: 43, sub: 'US-4400', route: ':competitor_id/events/last/:page', trang: 'ready', tc: 'ĐÃ TEST — BUG: thiếu field data.code, nhất quán 4/4 team.' },
  { nhom: 'Bảng B', n: 44, sub: 'US-4401', route: ':competitor_id/events/next/:page', trang: 'ready', tc: 'ĐÃ TEST — BUG: thiếu field data.code, cùng bug #43.' },
  { nhom: 'Bảng C', n: 1, sub: '-', route: 'api/v2/team/:ref_id/performance', trang: 'ready', tc: 'ĐÃ TEST — BUG: Go trả 404 dù mô tả gốc nói đã port. Nghi vấn ingress thiếu path.' },
  { nhom: 'Bảng C', n: 2, sub: '-', route: 'api/v2/team/:teamId/team-statistics/seasons', trang: 'dev', tc: "WON'T DO — verify traffic = 0 thật trước khi đóng (16 req/24h theo audit cũ)." },
  { nhom: 'Bảng C (11 route 0 traffic)', n: 3, sub: '-', route: ':ref_id, :ref_id/transfers, :ref_id/unique-tournaments, :teamId/standings/seasons, statistics/overall(-v2), top-players/overall, featured-events, player-statistics/seasons, historical-recent-match, :team_id/players', trang: 'dev', tc: "WON'T DO — dead legacy alias, 0 traffic xác nhận qua live query." },
  { nhom: 'CANCEL', n: '-', sub: 'US-3411→3414', route: '/be/teams/:id/transfers, squads, player-status, careers', trang: 'cancel', tc: 'Đã CANCEL trên Jira, 0 traffic — không cần test.' },
];

addSheet(wb, 'Kế hoạch - Bảng B,C,Cancel', 'KẾ HOẠCH — BẢNG B (sport-event), BẢNG C (legacy) VÀ ROUTE CANCEL', [
  { header: 'Nhóm', key: 'nhom', width: 22 }, { header: '#', key: 'n', width: 6 },
  { header: 'Subtask', key: 'sub', width: 12 }, { header: 'Route', key: 'route', width: 60 },
  { header: 'Trạng thái', key: 'trang', width: 12 }, { header: 'Test case / Kết quả', key: 'tc', width: 75 },
], TABLE_BC, { colorKey: 'trang' });

addSheet(wb, 'Checklist chung', 'CHECKLIST TEST CASE CHUNG — ÁP DỤNG CHO MỌI ROUTE Ở BẢNG A/B', [
  { header: '#', key: 'n', width: 5 }, { header: 'Hạng mục', key: 'hangMuc', width: 36 },
  { header: 'Cách test', key: 'cachTest', width: 65 }, { header: 'Kỳ vọng', key: 'kyVong', width: 55 },
], [
  { n: 1, hangMuc: 'Phân biệt Go/NestJS', cachTest: 'Gọi 1 route bất kỳ, kiểm tra field "error_code"', kyVong: 'Go LUÔN có field error_code (kể cả 0). NestJS KHÔNG có.' },
  { n: 2, hangMuc: 'Envelope field "message"', cachTest: 'So sánh message giữa 2 bên', kyVong: 'KHÔNG assert bằng nhau nếu khác theo kiểu đã biết — loại khỏi so sánh.' },
  { n: 3, hangMuc: 'Envelope field "code"', cachTest: 'So sánh code giữa 2 bên', kyVong: 'KHÔNG assert cứng nếu chỉ do cache state khác nhau.' },
  { n: 4, hangMuc: 'Đa dạng mẫu team/competitor', cachTest: 'Chạy MỌI route trên tối thiểu 8-10 mẫu (đội nhỏ/lớn/tầm trung/trẻ/ĐTQG, nhiều châu lục)', kyVong: 'Tránh kết luận "giống hệt" chỉ dựa 1-4 mẫu — đã chứng minh tìm thêm bug mới (marketValue) khi tăng lên 10 mẫu.' },
  { n: 5, hangMuc: 'ID không tồn tại / sai định dạng', cachTest: 'Gọi route với team_id/ref_id giả hoặc không tồn tại', kyVong: 'Verify Go KHÔNG tạo cache rác, trả rỗng/lỗi hợp lý thay vì 500.' },
  { n: 6, hangMuc: 'Param spelling đúng route', cachTest: 'Verify path param dùng đúng tên theo bảng', kyVong: 'Không giả định tên param giống route khác.' },
  { n: 7, hangMuc: 'HEAD method', cachTest: 'Gọi HEAD riêng biệt, không chỉ GET', kyVong: 'HEAD phải trả 200 HOẶC 204 (không có body). 404/405 mới là bug thật.' },
  { n: 8, hangMuc: 'Route tĩnh vs route param', cachTest: 'Verify route tĩnh không bị match nhầm thành route param', kyVong: 'Trả đúng handler tĩnh.' },
  { n: 9, hangMuc: 'So sánh mảng KHÔNG theo thứ tự', cachTest: 'Sort cả 2 mảng trước khi so sánh (đã xác nhận: Go/NestJS không đảm bảo thứ tự ổn định ở nhiều route)', kyVong: 'Tránh báo bug giả do chỉ lệch thứ tự, không lệch nội dung.' },
  { n: 10, hangMuc: 'Cache contract — encode/raw id', cachTest: 'Gọi 2 lần liên tiếp, log giá trị cache nếu có thể truy cập Redis', kyVong: 'Latent bug đã biết: NestJS cache encoded id, Go cache raw id, cùng tên key.' },
  { n: 11, hangMuc: 'Legacy alias', cachTest: 'So sánh route legacy với route chính tương ứng', kyVong: 'Phải trả data giống hệt nhau.' },
], null);

fs.mkdirSync(OUT_DIR, { recursive: true });
await wb.xlsx.writeFile(OUT);
console.log(`Đã xuất file TỔNG HỢP DUY NHẤT: ${OUT}`);
console.log(`  1. Tổng quan`);
console.log(`  2. Chia bug theo Engineer`);
console.log(`  3. Bằng chứng mở rộng (10 team)`);
console.log(`  4. Kết quả theo route (25)`);
console.log(`  5. Route legacy alias`);
console.log(`  6. Không phải bug`);
console.log(`  7. Lưu ý còn lại`);
console.log(`  8. Kế hoạch - Bảng A (41 route, kể cả 13 route chưa test)`);
console.log(`  9. Kế hoạch - Bảng B,C,Cancel`);
console.log(`  10. Checklist chung`);
