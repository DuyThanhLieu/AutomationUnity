/**
 * US-3371 — [Go] Migrate Team endpoints → api-football-teams.
 * Xuất file TEST CASE (danh sách trường hợp cần test + kỳ vọng) — KHÔNG chứa kết quả.
 *
 * Nguồn: mô tả Jira US-3371 (3 bảng: A — 41 route team-domain, B — 3 route sport-event
 * cùng prefix /team/, C — 13 route legacy api/v2/team/ không có /football/) + trạng thái
 * thật của 42 subtask con, lấy bằng JQL `parent = US-3371` ngày 2026-10-07.
 *
 * Domain:
 *   NestJS (baseline) : https://opta-api.uniscore.vn/api/v2/football — KHÔNG có field "error_code"
 *   Go (staging)      : https://test-go-staging-api.uniscore.vn/api/v2/football — CÓ field "error_code"
 *
 * CHẠY: node tests/standard/2026-Q3-task-3371-team-endpoints/00-export-test-cases.mjs
 */
import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, '..', 'results', '2026-Q3', 'task-3371-team-endpoints');
const OUT = path.join(OUT_DIR, 'TESTCASE_US3371_TeamEndpoints.xlsx');

const NESTJS = 'https://opta-api.uniscore.vn/api/v2/football';
const GO = 'https://test-go-staging-api.uniscore.vn/api/v2/football';

const COLOR = { ready: 'FFDFF2E1', dev: 'FFFCEFD0', cancel: 'FFE4E4E4', header: 'FFEFEAD8' };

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
// SHEET 1 — Tổng quan & Plan
// ============================================================
addSheet(wb, 'Tổng quan', 'US-3371 — [Go] MIGRATE TEAM ENDPOINTS → api-football-teams — TEST CASE', [
  { header: 'Mục', key: 'k', width: 34 }, { header: 'Nội dung', key: 'v', width: 105 },
], [
  { k: 'Task', v: 'US-3371 — Migrate 44 route team-scoped từ legacy opta-api (NestJS) sang api-football-teams (Go). Domain traffic cao nhất (2,408,824 req/24h), ~15x player domain.' },
  { k: 'Domain NestJS (baseline)', v: `${NESTJS} — KHÔNG có field "error_code"` },
  { k: 'Domain Go (staging)', v: `${GO} — CÓ field "error_code" (cách phân biệt nhanh Go/NestJS, dùng chung toàn bộ các task migrate trong hệ thống)` },
  { k: 'Cấu trúc', v: 'Bảng A (41 route, prefix football/team/…, controller competitor/transfer/coach). Bảng B (3 route, cùng prefix football/team/… nhưng controller sport-event — IN SCOPE, dễ bị cutover kéo theo dù chưa port). Bảng C (13 route legacy api/v2/team/… KHÔNG có /football/ — hầu hết WON\'T DO, chỉ 1 route port dạng alias).' },
  { k: 'Trạng thái subtask (2026-10-07, JQL parent=US-3371)', v: '25 route READY TO TEST (sẵn sàng test ngay) · 13 route READY ON DEV (chưa deploy staging, viết test case trước nhưng CHƯA chạy) · 4 route CANCEL (US-3411→3414, route /be/teams/… khác hẳn pattern, 0 traffic)' },
  { k: 'Lưu ý quan trọng — cache contract', v: 'Mô tả gốc ghi nhận bug tiềm ẩn: key Redis "team:{teamId}:players" lưu player id dạng ENCODE ở NestJS nhưng RAW ở Go (cùng tên key, khác định dạng giá trị) + TTL khác nhau (14 ngày vs 1 ngày). Chưa lộ ra vì 2 service dùng Redis instance riêng ở staging — sẽ lộ khi có prod overlay dùng chung Redis. CẦN test riêng case decode/encode id trong cache cho route #2 (US-3402, :team_id/players) và các route cache tương tự.' },
  { k: 'Lưu ý — param spelling không nhất quán', v: 'Cùng 1 loại id (encoded team id) nhưng path param đặt tên khác nhau tuỳ route: :ref_id, :teamId, :team_id, :competitorId. Test case phải dùng ĐÚNG tên param theo từng route, không suy đoán theo route khác.' },
  { k: 'Lưu ý — HEAD method', v: '3 route khai báo cả GET và HEAD trên cùng path: #24 (:competitorId/honors/:option), #30 (:teamId/injuries-current), #32 (:teamId/injuries-history). Go không tự sinh HEAD từ GET — PHẢI test riêng HEAD, thiếu sẽ trả 405.' },
  { k: 'Lưu ý — static route vs param route', v: '#35 (list-matches) cùng prefix với #1 (:ref_id) — nếu Go đăng ký sai thứ tự route, "list-matches" có thể bị match nhầm thành :ref_id="list-matches". Cần test case riêng xác nhận route tĩnh không bị nuốt.' },
  { k: 'Sample team/competitor đề xuất', v: 'Tối thiểu 4 mẫu: 1 đội nhỏ ít data (Stade Gabesien, giải Tunisia), 2 đội lớn nhiều data/transfer/injury/honor (Barcelona, Real Madrid), 1 đội tầm trung (Brighton, Premier League England) — tránh kết luận "giống hệt" chỉ dựa trên 1 mẫu.' },
], {});

// ============================================================
// SHEET 2 — Bảng A: 41 route team-domain (competitor/transfer/coach controller)
// ============================================================
const TABLE_A = [
  { n: 1, sub: 'US-4373', pri: 'P0', route: ':ref_id', handler: 'findOneByRefId', trang: 'ready', tc: 'GET. TC1: status 200. TC2: envelope đúng (code/data/message, Go thêm error_code). TC3: so sánh cấu trúc + nội dung Go vs NestJS trên 4 team mẫu. TC4: ref_id không tồn tại → không 4xx/5xx, trả rỗng theo đúng hành vi gốc.' },
  { n: 2, sub: 'US-3402', pri: 'P0', route: ':team_id/players', handler: 'findTeamPlayers', trang: 'ready', tc: 'GET. TC1-4 như trên. TC5 QUAN TRỌNG (cache contract): verify key cache "team:{teamId}:players" — player id bên trong value phải cùng định dạng (encode/raw) giữa 2 lần gọi liên tiếp Go, và khớp đúng 1 trong 2 convention đã biết (opta: encoded, Go: raw) — không tự ý giả định, log lại để đối chiếu khi có prod overlay dùng chung Redis.' },
  { n: 3, sub: 'US-4374', pri: 'P0', route: ':teamId/form', handler: 'findMatchForm', trang: 'dev', tc: 'GET. TC1-3 chuẩn. TC4: team chưa đá trận nào mùa này → mảng rỗng, không lỗi.' },
  { n: 4, sub: 'US-4375', pri: 'P0', route: ':teamId/featured-events', handler: 'findFeaturedEvents', trang: 'dev', tc: 'GET. TC1-3 chuẩn. TC4: không có trận nổi bật → rỗng hợp lệ.' },
  { n: 5, sub: 'US-4376', pri: 'P0', route: ':ref_id/unique-tournaments', handler: 'findTeamUniqueTournaments', trang: 'ready', tc: 'GET. TC1-3 chuẩn. TC4: đội chỉ đá 1 giải → mảng có đúng 1 phần tử.' },
  { n: 6, sub: 'US-4377', pri: 'P0', route: ':teamId/upcoming-match', handler: 'findUpcomingMatch', trang: 'ready', tc: 'GET. TC1-3 chuẩn. TC4: đội không có trận sắp tới (mùa đã kết thúc) → null/rỗng hợp lệ, không lỗi.' },
  { n: 7, sub: 'US-4378', pri: 'P0', route: ':teamId/events/live', handler: 'findLiveEventsForLeague', trang: 'dev', tc: 'GET. TC1-3 chuẩn. TC4: không có trận live tại thời điểm test → rỗng (code tương ứng), cần test lại khi có trận live thật để verify đầy đủ.' },
  { n: 8, sub: 'US-3403', pri: 'P0', route: ':teamId/injury', handler: 'findTeamInjury', trang: 'ready', tc: 'GET. TC1-3 chuẩn. TC4: đội không có cầu thủ chấn thương → mảng rỗng.' },
  { n: 9, sub: 'US-4379', pri: 'P0', route: ':teamId/related-clubs', handler: 'findRelatedClubs', trang: 'ready', tc: 'GET. TC1-3 chuẩn.' },
  { n: 10, sub: 'US-4380', pri: 'P0', route: ':teamId/competitions', handler: 'findTeamCompetitions', trang: 'dev', tc: 'GET. TC1-3 chuẩn.' },
  { n: 11, sub: 'US-4381', pri: 'P0', route: ':teamId/titles', handler: 'findTeamTitles', trang: 'ready', tc: 'GET. TC1-3 chuẩn. TC4: đội chưa từng vô địch → mảng rỗng.' },
  { n: 12, sub: 'US-3404', pri: 'P0', route: ':ref_id/transfers', handler: 'findTeamTransfers', trang: 'ready', tc: 'GET. TC1-3 chuẩn. TC4: phân trang/giới hạn số lượng transfer nếu có — verify giống nhau giữa 2 bên.' },
  { n: 13, sub: 'US-3405', pri: 'P0', route: ':teamId/player-statistics/seasons', handler: 'findPlayerStatsSeasons', trang: 'ready', tc: 'GET. TC1-3 chuẩn.' },
  { n: 14, sub: 'US-4382', pri: 'P0', route: ':ref_id/performance (+ legacy alias api/v2/team/:ref_id/performance)', handler: 'findPerformanceByRefId', trang: 'ready', tc: 'GET. TC1-3 chuẩn trên route chính (football/team/…). TC4: legacy alias KHÔNG có /football/ (bảng C) phải trả data GIỐNG HỆT route chính — test riêng.' },
  { n: 15, sub: 'US-3407', pri: 'P1', route: ':teamId/transfers-v2', handler: 'findTeamTransfers', trang: 'ready', tc: 'GET. TC1-3 chuẩn. TC4: so sánh chéo với #12 (:ref_id/transfers, route v1) xem 2 version có nhất quán dữ liệu không.' },
  { n: 16, sub: 'US-4383', pri: 'P1', route: ':competitorId/next-matches', handler: 'findNextMatches', trang: 'dev', tc: 'GET. TC1-3 chuẩn. TC4: không có trận sắp tới → rỗng hợp lệ.' },
  { n: 17, sub: 'US-3406', pri: 'P1', route: ':team_id/players/sport-event/:sport_event_id', handler: 'findTeamPlayersBySportEvent', trang: 'ready', tc: 'GET. TC1-3 chuẩn với sport_event_id hợp lệ. TC4: sport_event_id không tồn tại/không liên quan đội này → rỗng, không lỗi.' },
  { n: 18, sub: 'US-4384', pri: 'P1', route: ':ref_id/unique-tournaments/recent', handler: 'findTeamUniqueTournamentsRecent', trang: 'dev', tc: 'GET. TC1-3 chuẩn. TC4: so sánh chéo với #5 (bản không "recent") xem logic lọc có đúng khác biệt kỳ vọng.' },
  { n: 19, sub: 'US-3408', pri: 'P1', route: ':ref_id/unique-tournament/:comp_id/season/:season_id/top-players/position', handler: 'findPlayerSeasonalPosition', trang: 'ready', tc: 'GET. TC1-3 chuẩn với competition/season hợp lệ. TC4: competition/season không khớp đội này → rỗng.' },
  { n: 20, sub: 'US-4385', pri: 'P1', route: ':teamId/standings/seasons', handler: 'findStandingSeasons', trang: 'dev', tc: 'GET. TC1-3 chuẩn.' },
  { n: 21, sub: 'US-3409', pri: 'P2', route: ':ref_id/unique-tournament/:comp_id/season/:season_id/top-players/overall', handler: 'findPlayerSeasonalStats', trang: 'ready', tc: 'GET. TC1-3 chuẩn.' },
  { n: 22, sub: 'US-4386', pri: 'P2', route: ':teamId/team-statistics/seasons', handler: 'findTeamStatsSeasons', trang: 'dev', tc: 'GET. TC1-3 chuẩn.' },
  { n: 23, sub: 'US-4387', pri: 'P2', route: ':teamId/unique-tournaments/:competitionId/seasons/:seasonId/stats', handler: 'findTeamStatsByLeagueSeasons', trang: 'dev', tc: 'GET. TC1-3 chuẩn.' },
  { n: 24, sub: 'US-4388', pri: 'P2', route: ':competitorId/honors/:option (GET+HEAD)', handler: 'findCompetitorHonors', trang: 'dev', tc: 'GET + HEAD riêng biệt. TC1: GET trả 200 + data. TC2: HEAD trả 200, KHÔNG có body, header giống GET. TC3: thiếu HEAD → lỗi 405, PHẢI test rõ case này vì Go không tự sinh HEAD từ GET.' },
  { n: 25, sub: 'US-3410', pri: 'P3', route: ':teamId/competition/:competitionId/season/:seasonId/position/:position/top-five-best-players', handler: 'findTeamTopFiveBestPlayers', trang: 'ready', tc: 'GET. TC1-3 chuẩn với position hợp lệ (vd "Forward"). TC4: position không tồn tại/sai chính tả → rỗng, không lỗi.' },
  { n: 26, sub: 'US-4389', pri: 'P3', route: ':teamId/competition/:competitionId/season/:seasonId/recent-form', handler: 'findTeamRecentForm', trang: 'dev', tc: 'GET. TC1-3 chuẩn.' },
  { n: 27, sub: 'US-4390', pri: 'P3', route: ':ref_id/unique-tournament/:comp_id/season/:season_id/statistics/overall', handler: 'findTeamSeasonalStats', trang: 'dev', tc: 'GET. TC1-3 chuẩn. Lưu ý: decorator nhiều dòng trong NestJS gốc — verify route match đúng path, không bị bỏ sót khi Go đăng ký route.' },
  { n: 28, sub: 'US-4391', pri: 'P3', route: ':teamId/squad-coach', handler: 'findTeamCoachSquad', trang: 'ready', tc: 'GET. TC1-3 chuẩn.' },
  { n: 29, sub: 'US-4392', pri: 'P3', route: ':competitorId/historical', handler: 'findCompetitorHistorical', trang: 'dev', tc: 'GET. TC1-3 chuẩn.' },
  { n: 30, sub: 'US-4393', pri: 'P3', route: ':teamId/injuries-current (GET+HEAD)', handler: 'findCurrentInjuries', trang: 'ready', tc: 'GET + HEAD riêng biệt, giống case #24. PHẢI test HEAD.' },
  { n: 31, sub: 'US-4394', pri: 'P3', route: ':competitorId/careers', handler: 'findCompetitorCareers', trang: 'ready', tc: 'GET. TC1-3 chuẩn.' },
  { n: 32, sub: 'US-4395', pri: 'P3', route: ':teamId/injuries-history (GET+HEAD)', handler: 'findInjuriesHistory', trang: 'ready', tc: 'GET + HEAD riêng biệt, giống case #24. PHẢI test HEAD.' },
  { n: 33, sub: 'US-4396', pri: 'P3', route: ':competitorId/coach/:coachId/honors/:option', handler: 'findCoachHonors', trang: 'ready', tc: 'GET. TC1-3 chuẩn với option hợp lệ (vd "player" / "coach" tuỳ spec thật). TC4: option không hợp lệ → rỗng hoặc lỗi theo đúng hành vi gốc, không giả định trước.' },
  { n: 34, sub: 'US-4397', pri: 'P3', route: ':team_id/historical-recent-match', handler: 'findHistoricalRecentMatchOfTheTeam', trang: 'ready', tc: 'ĐÃ TEST RIÊNG — xem tests/standard/2026-Q3-task-1165-historical-recent-match/ (liên quan UTD-1165, double-encode tournament.id/category.id). 11/11 pass.' },
  { n: 35, sub: 'US-4398', pri: 'P3', route: 'list-matches', handler: 'findListMatches', trang: 'ready', tc: 'GET. TC1: status 200. TC2 QUAN TRỌNG: route TĨNH — verify không bị route :ref_id (#1) nuốt mất (gọi .../team/list-matches, kỳ vọng trả đúng handler findListMatches, KHÔNG trả như thể "list-matches" là 1 ref_id). Traffic ~0, cân nhắc WON\'T DO theo mô tả gốc — vẫn nên test tối thiểu 1 lần trước khi đồng ý bỏ.' },
];

addSheet(wb, 'Bảng A - Team domain (41)', 'BẢNG A — 41 ROUTE TEAM-DOMAIN (prefix football/team/…, controller competitor/transfer/coach)', [
  { header: '#', key: 'n', width: 5 }, { header: 'Subtask', key: 'sub', width: 11 },
  { header: 'Pri', key: 'pri', width: 6 }, { header: 'Route (sau football/team/)', key: 'route', width: 55 },
  { header: 'Handler', key: 'handler', width: 30 },
  { header: 'Trạng thái', key: 'trang', width: 12 },
  { header: 'Test case', key: 'tc', width: 85 },
], TABLE_A, { colorKey: 'trang' });

// ============================================================
// SHEET 3 — Bảng B: 3 route sport-event controller (blocker cutover)
// ============================================================
const TABLE_B = [
  { n: 42, sub: 'US-4399', pri: 'P0', route: ':competitor_id/match-h2h-recent', handler: 'findSingleTeamH2HMatchRecent', trang: 'ready', tc: 'GET. TC1-3 chuẩn, route lớn nhất bảng B (361,741 req/24h — lớn hơn mọi route bảng A). TC4 QUAN TRỌNG: controller khác bảng A → cache key family RIÊNG (team_h2h:, team_h2h_page, team_streak: theo redis.key.ts) — verify key cache không đụng độ với bảng A, KHÔNG giả định giống cache contract :team_id/players.' },
  { n: 43, sub: 'US-4400', pri: 'P0', route: ':competitor_id/events/last/:page', handler: 'findTeamLastEvents', trang: 'ready', tc: 'GET. TC1-3 chuẩn. TC4: phân trang — page=1 vs page=2 trả đúng tập khác nhau, không trùng lặp/thiếu sót giữa 2 trang liên tiếp.' },
  { n: 44, sub: 'US-4401', pri: 'P1', route: ':competitor_id/events/next/:page', handler: 'findTeamNextEvents', trang: 'ready', tc: 'GET. TC1-3 chuẩn. TC4: phân trang giống #43. TC5: đội không có trận sắp tới → trang rỗng hợp lệ.' },
];

addSheet(wb, 'Bảng B - Sport-event (3)', 'BẢNG B — 3 ROUTE SPORT-EVENT CONTROLLER (cùng prefix football/team/…, BLOCKER CUTOVER)', [
  { header: '#', key: 'n', width: 5 }, { header: 'Subtask', key: 'sub', width: 11 },
  { header: 'Pri', key: 'pri', width: 6 }, { header: 'Route (sau football/team/)', key: 'route', width: 45 },
  { header: 'Handler', key: 'handler', width: 32 },
  { header: 'Trạng thái', key: 'trang', width: 12 },
  { header: 'Test case', key: 'tc', width: 90 },
], TABLE_B, { colorKey: 'trang' });

// ============================================================
// SHEET 4 — Bảng C: 13 route legacy api/v2/team/ (đa phần WON'T DO)
// ============================================================
const TABLE_C = [
  { n: 1, route: ':ref_id/performance', traffic: '30,644/24h', disposition: 'PORT (alias)', tc: 'Port dưới dạng alias, gộp subtask US-4382 (#14 bảng A). TC: gọi route legacy KHÔNG có /football/, verify data giống hệt route chính football/team/:ref_id/performance.' },
  { n: 2, route: ':teamId/team-statistics/seasons', traffic: '16/24h', disposition: "WON'T DO", tc: 'Không port — chỉ verify traffic thật đã về 0 trước khi đồng ý bỏ hẳn (tránh trap "wildcard bucket" đã ghi trong mô tả gốc).' },
  { n: 3, route: ':ref_id', traffic: '0/24h', disposition: "WON'T DO", tc: 'Verify traffic = 0 thật, không phải lỗi đo.' },
  { n: 4, route: ':ref_id/transfers', traffic: '0/24h', disposition: "WON'T DO", tc: 'Verify traffic = 0.' },
  { n: 5, route: ':ref_id/unique-tournaments', traffic: '0/24h', disposition: "WON'T DO", tc: 'Verify traffic = 0.' },
  { n: 6, route: ':ref_id/unique-tournament/:comp_id/season/:season_id/statistics/overall', traffic: '0/24h', disposition: "WON'T DO", tc: 'Verify traffic = 0 — CẢNH BÁO trong mô tả gốc: route có suffix tương tự (-v2) từng bị trap "wildcard bucket" ở player domain, double-check bằng Loki trước khi đóng.' },
  { n: 7, route: ':ref_id/unique-tournament/:comp_id/season/:season_id/statistics/overall-v2', traffic: '0/24h', disposition: "WON'T DO", tc: 'Tương tự #6, CẦN confirm bằng Loki trước khi đóng (ghi rõ trong mô tả gốc mục Traps).' },
  { n: 8, route: ':ref_id/unique-tournament/:comp_id/season/:season_id/top-players/overall', traffic: '0/24h', disposition: "WON'T DO", tc: 'Verify traffic = 0.' },
  { n: 9, route: ':teamId/featured-events', traffic: '0/24h', disposition: "WON'T DO", tc: 'Verify traffic = 0.' },
  { n: 10, route: ':teamId/player-statistics/seasons', traffic: '0/24h', disposition: "WON'T DO", tc: 'Verify traffic = 0.' },
  { n: 11, route: ':teamId/standings/seasons', traffic: '0/24h', disposition: "WON'T DO", tc: 'Verify traffic = 0.' },
  { n: 12, route: ':team_id/historical-recent-match', traffic: '0/24h', disposition: "WON'T DO", tc: 'Verify traffic = 0 (khác với route chính football/team/… đã test riêng ở US-4397/UTD-1165).' },
  { n: 13, route: ':team_id/players', traffic: '0/24h', disposition: "WON'T DO", tc: 'Verify traffic = 0.' },
];

addSheet(wb, 'Bảng C - Legacy (13)', 'BẢNG C — 13 ROUTE LEGACY api/v2/team/… (KHÔNG có /football/) — ĐA PHẦN WON\'T DO', [
  { header: '#', key: 'n', width: 5 }, { header: 'Route (sau api/v2/team/)', key: 'route', width: 62 },
  { header: 'Traffic 03/09', key: 'traffic', width: 14 },
  { header: 'Disposition', key: 'disposition', width: 14 },
  { header: 'Test case', key: 'tc', width: 90 },
], TABLE_C, null);

// ============================================================
// SHEET 5 — Route CANCEL (không test)
// ============================================================
const CANCEL_ROUTES = [
  { n: 1, sub: 'US-3411', route: '/be/teams/:id/transfers', ghiChu: '~0 rps, P3 — route pattern khác hẳn (/be/teams/ không phải /team/), đã CANCEL trên Jira. Không cần test.' },
  { n: 2, sub: 'US-3412', route: '/be/teams/:id/squads', ghiChu: 'Tương tự, đã CANCEL. Không cần test.' },
  { n: 3, sub: 'US-3413', route: '/be/teams/:id/player-status', ghiChu: 'Tương tự, đã CANCEL. Không cần test.' },
  { n: 4, sub: 'US-3414', route: '/be/teams/:id/careers', ghiChu: 'Tương tự, đã CANCEL. Không cần test.' },
];

addSheet(wb, 'Route CANCEL (4)', 'ROUTE ĐÃ CANCEL TRÊN JIRA — KHÔNG CẦN TEST', [
  { header: '#', key: 'n', width: 5 }, { header: 'Subtask', key: 'sub', width: 11 },
  { header: 'Route', key: 'route', width: 40 }, { header: 'Ghi chú', key: 'ghiChu', width: 90 },
], CANCEL_ROUTES, null);

// ============================================================
// SHEET 6 — Checklist test chung (áp dụng mọi route)
// ============================================================
addSheet(wb, 'Checklist chung', 'CHECKLIST TEST CASE CHUNG — ÁP DỤNG CHO MỌI ROUTE Ở BẢNG A/B', [
  { header: '#', key: 'n', width: 5 }, { header: 'Hạng mục', key: 'hangMuc', width: 36 },
  { header: 'Cách test', key: 'cachTest', width: 65 }, { header: 'Kỳ vọng', key: 'kyVong', width: 55 },
], [
  { n: 1, hangMuc: 'Phân biệt Go/NestJS', cachTest: 'Gọi 1 route bất kỳ, kiểm tra field "error_code"', kyVong: 'Go LUÔN có field error_code (kể cả 0). NestJS KHÔNG có.' },
  { n: 2, hangMuc: 'Envelope field "message"', cachTest: 'So sánh message giữa 2 bên', kyVong: 'KHÔNG assert bằng nhau nếu khác theo kiểu đã biết (Go "Success" cố định, NestJS có thể rỗng) — loại khỏi so sánh.' },
  { n: 3, hangMuc: 'Envelope field "code"', cachTest: 'So sánh code giữa 2 bên', kyVong: 'KHÔNG assert cứng nếu chỉ do cache state khác nhau — chỉ báo bug nếu 1 bên có data thật mà bên kia rỗng nhiều lần liên tiếp.' },
  { n: 4, hangMuc: 'Đa dạng mẫu team/competitor', cachTest: 'Chạy MỌI route trên tối thiểu 4 mẫu (đội nhỏ/lớn/tầm trung, nhiều giải khác nhau)', kyVong: 'Tránh kết luận "giống hệt" chỉ dựa 1 mẫu — bài học từ UTD-898/899 (kết luận sai do mẫu không đại diện).' },
  { n: 5, hangMuc: 'ID không tồn tại / sai định dạng', cachTest: 'Gọi route với team_id/ref_id giả hoặc không tồn tại', kyVong: 'Theo đúng mô tả gốc: "handler decode mù, không nên cache garbage key" — verify Go KHÔNG tạo cache rác khi id decode lỗi, trả rỗng/lỗi hợp lý thay vì 500.' },
  { n: 6, hangMuc: 'Param spelling đúng route', cachTest: 'Verify path param dùng đúng tên theo bảng (ref_id/teamId/team_id/competitorId)', kyVong: 'Không giả định tên param giống route khác — mỗi route có thể khác nhau dù cùng ý nghĩa.' },
  { n: 7, hangMuc: 'HEAD method (3 route: #24, #30, #32)', cachTest: 'Gọi HEAD riêng biệt, không chỉ GET', kyVong: 'HEAD phải trả 200 với header giống GET, KHÔNG có body. Thiếu HEAD → 405 (lỗi thật cần báo).' },
  { n: 8, hangMuc: 'Route tĩnh vs route param (#35 list-matches)', cachTest: 'Gọi .../team/list-matches, verify không bị match thành :ref_id="list-matches"', kyVong: 'Phải trả đúng handler findListMatches, không trả như 1 team có ref_id lạ.' },
  { n: 9, hangMuc: 'Cache contract — encode/raw id (đặc biệt #2, #42-44)', cachTest: 'Gọi 2 lần liên tiếp, log giá trị cache nếu có thể truy cập Redis để so sánh định dạng id bên trong', kyVong: 'Đã biết latent bug: NestJS cache encoded id, Go cache raw id, cùng tên key — chưa lộ vì khác Redis instance ở staging. Ghi nhận rõ nếu phát hiện bất thường để chuẩn bị trước khi có prod overlay.' },
  { n: 10, hangMuc: 'Legacy alias (bảng C, chỉ route #1 PORT)', cachTest: 'So sánh route legacy api/v2/team/:ref_id/performance với route chính football/team/:ref_id/performance', kyVong: 'Phải trả data giống hệt nhau (cùng alias).' },
], null);

fs.mkdirSync(OUT_DIR, { recursive: true });
await wb.xlsx.writeFile(OUT);
console.log(`Đã xuất: ${OUT}`);
console.log(`  - Tổng quan`);
console.log(`  - Bảng A: 41 route team-domain`);
console.log(`  - Bảng B: 3 route sport-event (blocker cutover)`);
console.log(`  - Bảng C: 13 route legacy (đa phần WON'T DO)`);
console.log(`  - Route CANCEL (4, không test)`);
console.log(`  - Checklist test chung`);
