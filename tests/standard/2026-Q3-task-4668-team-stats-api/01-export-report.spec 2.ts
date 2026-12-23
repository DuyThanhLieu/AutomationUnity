/**
 * US-4668 — [API][Football][Team detail] Cải thiện các thông số tab Stats.
 * Phần API của US-4667 (5 nhóm: Summary, Attacking, Passes, Defending, Other).
 *
 * Route đúng (bắt được qua network request thật trên staging):
 *   GET /api/v2/football/team/{id}/unique-tournaments/{competitionId}/seasons/{seasonId}/stats
 *
 * (Route /api/v2/team/{id}/unique-tournament/{competitionId}/season/{seasonId}/statistics/overall-v2
 * là route CŨ, không có cấu trúc 5 nhóm theo spec mới — dễ nhầm lẫn vì tên gần giống route Player.)
 *
 * LƯU Ý: bản báo cáo trước đó (lần xuất đầu) kết luận SAI rằng xG-per-match
 * lấy từ 1 "nguồn thứ 2" (tổng xG cộng dồn theo cầu thủ, field "xg" top-level
 * = 27.6251). Sau khi được chỉ ra và verify lại độc lập qua xg_match_stats
 * (so khớp từng trận), xác nhận: attacking_stat.xg_per_match = 3.96 ĐÚNG
 * BẰNG xg_overall(23.78) / 6 — vẫn là cùng 1 nguồn rollup_seasonal_stats_teams,
 * không phải 2 nguồn khác nhau. 27.6251/7=3.95 chỉ là trùng hợp số học gần
 * giống 3.96, không phải nguồn thật. Đã sửa lại kết luận trong report này.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-4668-team-stats-api/01-export-report.spec.ts --project=chrome
 */

import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-4668-team-stats-api';

test.describe('[US-4668] Export report API verify (Excel)', () => {
  test('Xuất TESTREPORT_US4668_TeamStatsAPI.xlsx', async () => {
    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 30 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Task', v: 'US-4668 — API cho tab Stats Team Detail, 5 nhóm: Summary, Attacking, Passes, Defending, Other (spec chi tiết theo US-4667)' },
          { k: 'Route đúng', v: 'GET /api/v2/football/team/{id}/unique-tournaments/{competitionId}/seasons/{seasonId}/stats?language=en — bắt được qua network request thật trên staging, KHÔNG PHẢI route /team/{id}/unique-tournament/.../statistics/overall-v2 (route cũ, thiếu cấu trúc 5 nhóm, dễ nhầm vì tên gần giống route Player)' },
          { k: 'Team test (ban đầu)', v: 'Barcelona, id h5bhxp8o920r35v, La Liga 2026-2027 (competition ym2xwfiotyu669p, season hesv5ylr6j1sdxd)' },
          { k: 'MỞ RỘNG DIỆN RỘNG — 28 đội, nhiều giải khác nhau', v: 'Quét thêm 27 đội: Real Madrid, Bayern, Liverpool, Man City, PSG, Juventus, Arsenal, Chelsea, Man Utd, Dortmund, Inter, Villarreal, Benfica, Monaco, Athletic Club, Olympiakos, Celta, Leipzig, Aston Villa, Wolfsburg, Leverkusen, Atalanta, PSV, Newcastle, Sporting, Club Brugge, Feyenoord — trải khắp La Liga, Bundesliga, Bundesliga 2, Premier League, Ligue 1, Serie A, Primeira Liga, Super League Hy Lạp, Eredivisie, Pro League Bỉ.' },
          { k: 'KẾT QUẢ DIỆN RỘNG — 18/28 ĐỘI (64.3%) BỊ LỆCH, LUÔN ĐÚNG 1 TRẬN', v: 'TẤT CẢ 18/18 case lệch đều có summary_stat.matches − (matches ngầm định trong rollup, suy từ xg_per_match) = CHÍNH XÁC 1 — không có ngoại lệ, không có case lệch 2+ trận. Pattern cực kỳ nhất quán, xác nhận đây là 1 HIỆN TƯỢNG HỆ THỐNG áp dụng rộng khắp nhiều giải/đội, không phải ca cá biệt của Barcelona.' },
          { k: 'Kết quả tổng quát (case Barcelona chi tiết)', v: '4/5 nhóm (Summary, Defending-phần lớn, Passing, Other) công thức đúng — verify qua nhiều field (goals_per_match, assists_per_match, shots_per_match, tackles_per_match, passes_per_match, pass_accuracy, dribbles_succ_per_match đều khớp chính xác Total/Matches theo BR01/BR02). PHÁT HIỆN 1 BUG (ĐÃ SỬA LẠI KẾT LUẬN — xem ghi chú bên dưới), SAU ĐÓ XÁC NHẬN LẶP LẠI Ở DIỆN RỘNG.' },
          { k: 'ĐÍNH CHÍNH — không phải 2 bug, chỉ 1 nguyên nhân gốc duy nhất', v: 'Bản nháp trước đó nhầm rằng attacking_stat.xg_per_match (3.96) lấy từ 1 "nguồn xG thứ 2" khác với summary_stat.xg_overall (23.78). Đã verify lại độc lập qua bảng xg_match_stats (so khớp từng trận với dữ liệu do reviewer cung cấp): 23.78/6 = 3.96 — khớp CHÍNH XÁC. Cả xg_overall VÀ xg_per_match đều lấy đúng từ CÙNG 1 bảng rollup_seasonal_stats_teams (6 trận). Số 27.6251 (tổng xG cộng dồn theo từng cầu thủ trong top_xg_players, đủ cả 7 trận) chỉ là trùng hợp số học cho ra 27.6251/7=3.95 ≈ 3.96 — KHÔNG phải nguồn thật của xg_per_match.' },
          { k: 'BUG THẬT (duy nhất) — "matches" hiển thị không khớp số trận ngầm định của xG/clean_sheet_rate', v: 'summary_stat.matches = 7 (từ nguồn TheSport seasonal row). Nhưng xg_overall, xg_per_match (Attacking) và clean_sheet_rate (Defending) đều được tính dựa trên rollup_seasonal_stats_teams — bảng này chỉ có 6 trận vì trận Valencia vs Barcelona (06/09/2026, event id 270vqalrfzo2w0m) bị kẹt status_id=1 ("not started") trong sport_events dù đã đá xong. Hệ quả: "Matches: 7" hiển thị ở Summary, nhưng các field per-match/tỷ lệ dùng rollup lại ngầm định mẫu số là 6 — không nhất quán, dù tự thân mỗi field không sai so với nguồn nó dùng.' },
          { k: 'Ví dụ cụ thể', v: 'clean_sheet_rate = 2/6×100 = 33.3% (không phải 2/7×100=28.6% nếu dùng đúng matches=7 hiển thị). xg_per_match = 23.78/6 = 3.96 (không phải 23.78/7=3.4).' },
          { k: 'Liên hệ AC7 (US-4667) và các task liên quan', v: 'Đây CÙNG NGUYÊN NHÂN GỐC với US-4766 (per90 player) và US-4934 (rollup player) — trận 06/09 bị kẹt status_id, một sự cố vận hành đã xác nhận (job đồng bộ lỗi, không phải lỗi logic code). Ở US-4766/4934, team/QA đã thống nhất quyết định BỎ QUA vì là lỗi vận hành. Case này (US-4668) là PHIÊN BẢN TEAM-LEVEL của cùng 1 vấn đề — khuyến nghị áp dụng nhất quán cùng 1 quyết định.' },
          { k: 'Đề xuất', v: 'Khuyến nghị giữ nhất quán với quyết định đã áp dụng cho US-4766/US-4934: COI LÀ LỖI VẬN HÀNH (status_id kẹt), không log bug riêng cho US-4668. Tuy nhiên với quy mô 64.3% (18/28 đội) bị ảnh hưởng — khuyến nghị MẠNH đội vận hành ưu tiên backfill sớm, vì phạm vi ảnh hưởng đã xác nhận lan rộng khắp nhiều giải/quốc gia ở cả Player Stats (US-4766) lẫn Team Stats (US-4668), không chỉ 1 ca đơn lẻ.' },
        ],
        wrapText: true,
      },
      {
        name: 'Quét diện rộng 28 đội',
        columns: [
          { header: 'Đội', key: 'name', width: 20 },
          { header: 'Giải', key: 'league', width: 22 },
          { header: 'Kết quả', key: 'status', width: 12 },
          { header: 'summary.matches', key: 'summaryMatches', width: 16 },
          { header: 'xg_overall', key: 'xgOverall', width: 12 },
          { header: 'xg_per_match API', key: 'xgPerMatch', width: 16 },
          { header: 'Matches ngầm định (rollup)', key: 'impliedMatchesFromXg', width: 24 },
          { header: 'clean_sheet_rate API', key: 'cleanSheetRate', width: 18 },
        ],
        rows: [
          { name: 'Barcelona', league: 'La Liga', status: 'LỆCH', summaryMatches: 7, xgOverall: 23.78, xgPerMatch: 3.96, impliedMatchesFromXg: 6.01, cleanSheetRate: '33.3%' },
          { name: 'Real Madrid', league: 'La Liga', status: 'LỆCH', summaryMatches: 7, xgOverall: 14.29, xgPerMatch: 2.38, impliedMatchesFromXg: 6, cleanSheetRate: '16.7%' },
          { name: 'Bayern', league: 'Bundesliga', status: 'LỆCH', summaryMatches: 4, xgOverall: 9.57, xgPerMatch: 3.19, impliedMatchesFromXg: 3, cleanSheetRate: '33.3%' },
          { name: 'Liverpool', league: 'Premier League', status: 'LỆCH', summaryMatches: 5, xgOverall: 6.91, xgPerMatch: 1.73, impliedMatchesFromXg: 3.99, cleanSheetRate: '50%' },
          { name: 'Man City', league: 'Premier League', status: 'LỆCH', summaryMatches: 5, xgOverall: 7.55, xgPerMatch: 1.89, impliedMatchesFromXg: 3.99, cleanSheetRate: '25%' },
          { name: 'PSG', league: 'Ligue 1', status: 'LỆCH', summaryMatches: 5, xgOverall: 8.7, xgPerMatch: 2.17, impliedMatchesFromXg: 4.01, cleanSheetRate: '25%' },
          { name: 'Juventus', league: 'Serie A', status: 'LỆCH', summaryMatches: 5, xgOverall: 7.49, xgPerMatch: 1.87, impliedMatchesFromXg: 4.01, cleanSheetRate: '75%' },
          { name: 'Arsenal', league: 'Premier League', status: 'OK', summaryMatches: '-', xgOverall: '-', xgPerMatch: '-', impliedMatchesFromXg: '-', cleanSheetRate: '-' },
          { name: 'Chelsea', league: 'Premier League', status: 'OK', summaryMatches: '-', xgOverall: '-', xgPerMatch: '-', impliedMatchesFromXg: '-', cleanSheetRate: '-' },
          { name: 'Man Utd', league: 'Premier League', status: 'OK', summaryMatches: '-', xgOverall: '-', xgPerMatch: '-', impliedMatchesFromXg: '-', cleanSheetRate: '-' },
          { name: 'Dortmund', league: 'Bundesliga', status: 'LỆCH', summaryMatches: 4, xgOverall: 5.52, xgPerMatch: 1.84, impliedMatchesFromXg: 3, cleanSheetRate: '100%' },
          { name: 'Inter', league: 'Serie A', status: 'OK', summaryMatches: '-', xgOverall: '-', xgPerMatch: '-', impliedMatchesFromXg: '-', cleanSheetRate: '-' },
          { name: 'Villarreal', league: 'La Liga', status: 'LỆCH', summaryMatches: 7, xgOverall: 13.18, xgPerMatch: 2.2, impliedMatchesFromXg: 5.99, cleanSheetRate: '0%' },
          { name: 'Benfica', league: 'Primeira Liga', status: 'OK', summaryMatches: '-', xgOverall: '-', xgPerMatch: '-', impliedMatchesFromXg: '-', cleanSheetRate: '-' },
          { name: 'Monaco', league: 'Ligue 1', status: 'LỆCH', summaryMatches: 5, xgOverall: 5.31, xgPerMatch: 1.33, impliedMatchesFromXg: 3.99, cleanSheetRate: '50%' },
          { name: 'Athletic Club', league: 'La Liga', status: 'LỆCH', summaryMatches: 6, xgOverall: 8.09, xgPerMatch: 1.62, impliedMatchesFromXg: 4.99, cleanSheetRate: '40%' },
          { name: 'Olympiakos', league: 'Super League', status: 'LỆCH', summaryMatches: 5, xgOverall: 8.45, xgPerMatch: 2.11, impliedMatchesFromXg: 4, cleanSheetRate: '75%' },
          { name: 'Celta', league: 'La Liga', status: 'OK', summaryMatches: '-', xgOverall: '-', xgPerMatch: '-', impliedMatchesFromXg: '-', cleanSheetRate: '-' },
          { name: 'Leipzig', league: 'Bundesliga', status: 'OK', summaryMatches: '-', xgOverall: '-', xgPerMatch: '-', impliedMatchesFromXg: '-', cleanSheetRate: '-' },
          { name: 'Aston Villa', league: 'Premier League', status: 'OK', summaryMatches: '-', xgOverall: '-', xgPerMatch: '-', impliedMatchesFromXg: '-', cleanSheetRate: '-' },
          { name: 'Wolfsburg', league: 'Bundesliga 2', status: 'LỆCH', summaryMatches: 6, xgOverall: 7.52, xgPerMatch: 1.5, impliedMatchesFromXg: 5.01, cleanSheetRate: '40%' },
          { name: 'Leverkusen', league: 'Bundesliga', status: 'LỆCH', summaryMatches: 4, xgOverall: 5.61, xgPerMatch: 1.87, impliedMatchesFromXg: 3, cleanSheetRate: '33.3%' },
          { name: 'Atalanta', league: 'Serie A', status: 'OK', summaryMatches: '-', xgOverall: '-', xgPerMatch: '-', impliedMatchesFromXg: '-', cleanSheetRate: '-' },
          { name: 'PSV', league: 'Eredivisie', status: 'OK', summaryMatches: '-', xgOverall: '-', xgPerMatch: '-', impliedMatchesFromXg: '-', cleanSheetRate: '-' },
          { name: 'Newcastle', league: 'Premier League', status: 'LỆCH', summaryMatches: 5, xgOverall: 4.09, xgPerMatch: 1.02, impliedMatchesFromXg: 4.01, cleanSheetRate: '25%' },
          { name: 'Sporting', league: 'Primeira Liga', status: 'LỆCH', summaryMatches: 7, xgOverall: 8.06, xgPerMatch: 1.34, impliedMatchesFromXg: 6.01, cleanSheetRate: '16.7%' },
          { name: 'Club Brugge', league: 'Pro League', status: 'LỆCH', summaryMatches: 7, xgOverall: 13.06, xgPerMatch: 2.18, impliedMatchesFromXg: 5.99, cleanSheetRate: '66.7%' },
          { name: 'Feyenoord', league: 'Eredivisie', status: 'LỆCH', summaryMatches: 7, xgOverall: 15.99, xgPerMatch: 2.66, impliedMatchesFromXg: 6.01, cleanSheetRate: '50%' },
        ],
        wrapText: true,
      },
      {
        name: 'Bằng chứng verify lại (đã sửa)',
        columns: [
          { header: 'Mục', key: 'k', width: 32 }, { header: 'Nội dung', key: 'v', width: 110 },
        ],
        rows: [
          { k: 'xG từng trận La Liga Barcelona 2026-2027 (xg_match_stats, verify qua DB)', v: '23/08: 3.7864 (status 8) | 27/08: 3.0936 (status 8) | 31/08: 3.4368 (status 8) | 06/09: 4.2580 (status 1 — KẸT) | 13/09: 2.3338 (status 8) | 16/09: 7.0576 (status 8) | 19/09: 4.0745 (status 8)' },
          { k: 'Tổng 7 trận (nếu tính đủ)', v: '28.0407' },
          { k: 'Tổng 6 trận status=8 (rollup hiện tại)', v: '23.7827 ≈ 23.78 — khớp summary_stat.xg_overall' },
          { k: '23.78 / 6 (đúng số trận rollup có)', v: '3.9638 ≈ 3.96 — KHỚP CHÍNH XÁC attacking_stat.xg_per_match' },
          { k: '23.78 / 7 (nếu dùng matches hiển thị ở Summary)', v: '3.40 — KHÔNG khớp UI' },
          { k: 'Kết luận đã sửa', v: 'xg_per_match lấy đúng từ rollup (23.78/6), KHÔNG liên quan tới field xg top-level/top_xg_players (27.6251) như report trước đó nhầm lẫn. Nguyên nhân duy nhất: rollup thiếu 1 trận do status_id kẹt, giống hệt pattern đã biết ở US-4766/US-4934.' },
        ],
        wrapText: true,
      },
      {
        name: 'Bằng chứng clean_sheet_rate',
        columns: [
          { header: 'Mục', key: 'k', width: 32 }, { header: 'Nội dung', key: 'v', width: 110 },
        ],
        rows: [
          { k: 'defending_stat.clean_sheet_rate (hiển thị UI)', v: '33.3%' },
          { k: 'Verify: 2/6×100 (đúng rollup.matches)', v: '33.3% — KHỚP' },
          { k: 'Verify: 2/7×100 (nếu dùng summary_stat.matches)', v: '28.6% — KHÔNG khớp UI' },
          { k: 'Xác nhận qua DB', v: 'rollup_seasonal_stats_teams: matches=6, clean_sheets=2 (Barcelona, La Liga 2026-2027)' },
          { k: 'Nguyên nhân gốc', v: 'Giống hệt xg_per_match — cùng dùng rollup_seasonal_stats_teams, cùng thiếu trận 06/09 do status_id kẹt. Không phải lỗi logic/công thức riêng của clean_sheet_rate.' },
        ],
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US4668_TeamStatsAPI.xlsx', sheets);
  });
});
