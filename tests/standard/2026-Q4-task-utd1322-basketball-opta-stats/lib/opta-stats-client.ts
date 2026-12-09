/**
 * UTD-1322 — helper gọi API shotmap/heatmap/SAA/team-stats (basketball), verify nguồn Opta.
 * Domain xác nhận qua Playwright network capture thật.
 */
import type { APIRequestContext } from '@playwright/test';

export const BASKETBALL_BASE = 'https://opta-api.uniscore.vn/api/v2/basketball';

export type ApiResult = { status: number; body: any };

export async function get(request: APIRequestContext, path: string): Promise<ApiResult> {
  const res = await request.get(`${BASKETBALL_BASE}${path}`);
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // body không phải JSON — caller tự xử lý
  }
  return { status: res.status(), body: json };
}

export const matchShotmap = (eventId: string) => `/event/${eventId}/shotmap?language=en`;

export const teamStatsOverall = (teamId: string, competitionId: string, seasonId: string, scope: number) =>
  `/teams/${teamId}/unique-tournament/${competitionId}/season/${seasonId}/statistics/overall?scope=${scope}&language=en`;

export const teamStatsGrouped = (teamId: string, competitionId: string, seasonId: string, scope: number) =>
  `/teams/${teamId}/unique-tournament/${competitionId}/season/${seasonId}/stats?scope=${scope}&language=en`;

export const saaLeague = (competitionId: string, seasonId: string, scope: number) =>
  `/unique-tournament/${competitionId}/season/${seasonId}/shot-action-areas?scope=${scope}&language=en`;

export const saaPlayer = (competitionId: string, seasonId: string, scope: number) =>
  `/players/unique-tournament/${competitionId}/season/${seasonId}/shot-action-areas?scope=${scope}&language=en`;

export const playerSeasonShotmap = (playerId: string, competitionId: string, seasonId: string, scope: number) =>
  `/players/${playerId}/unique-tournament/${competitionId}/season/${seasonId}/shotmap?scope=${scope}&language=en`;

/** Mẫu đã verify thật trên staging (2026-11-16), đối chiếu trực tiếp DB basketball_match_shooting_point.
 *
 *  QUAN TRỌNG — 2 hệ ID khác nhau cho CÙNG 1 trận/team, không có bảng mapping trực tiếp giữa chúng:
 *  - "DB id" = id nội bộ trong bảng basketball_sport_events/basketball_competitors (dùng để JOIN,
 *    query trực tiếp trong Postgres).
 *  - "Public id" (hay "API id") = id trả ra bởi opta-api.uniscore.vn, dùng để gọi mọi endpoint.
 *  Cách map 2 hệ id cho 1 trận: query DB theo `start_timestamp` (giống hệt giữa 2 hệ) + so khớp
 *  TÊN team (qua basketball_competitors.name) — KHÔNG map được qua id trực tiếp.
 *  Ví dụ đã verify: DB match_id "n54ql7tp01gvrvy" (Suns vs Lakers, ts=1794776400)
 *    = Public eventId "q69zr9xw81jwwee" — cùng timestamp, cùng 2 đội.
 */
export const SAMPLE_MATCHES = {
  sunsLakers: {
    publicEventId: 'q69zr9xw81jwwee',
    dbMatchId: 'n54ql7tp01gvrvy',
    dbShotCounts: { thesports: 167, opta: 178 }, // verify qua DB: jsonb_array_length
  },
  celticsMavericks: {
    publicEventId: '4m9apbxq5502r6b',
    dbMatchId: '1l4rjztj7571m7v',
    dbShotCounts: { thesports: 169, opta: 178 },
  },
};

export const NBA = {
  competitionId: '70asdo2eb4t7tmm',
  seasonCurrent: 'no03wn1afw2sah5', // 2026-2027, is_current=1
  lakersTeamId: '2wogs0bawkcr1xj',
  lebronPlayerId: 'c467w8raxkmnt8p',
};

/** BUG (phát hiện 2026-11-16, quét toàn bộ 786 trận đã map qua basketball_mp_match):
 *  Field opta_shot_data_list CHỈ được điền cho NBA và WNBA — 5 giải khác đã có mapping
 *  opta_id đầy đủ (EuroLeague, Basketball Super League, Basketball Bundesliga, Liga ACB,
 *  Basketbol Super Ligi) có TỶ LỆ 0% trận có Opta data, dù UTD-1322 mô tả áp dụng cho
 *  "trận bóng rổ đã có mapping Opta ↔ TheSports" nói chung, không giới hạn riêng NBA.
 *  Thống kê (status_id=10, đã kết thúc):
 *    NBA: 151/154 có Opta (98%)
 *    WNBA: 3/4 có Opta (75%)
 *    EuroLeague: 0/80 (0%)
 *    Basketball Super League: 0/54 (0%)
 *    Basketball Bundesliga: 0/29 (0%)
 *    Liga ACB: 0/27 (0%)
 *    Basketbol Super Ligi: 0/8 (0%)
 *  Verify qua basketball_opta_match_events: 0 event nào (kể cả non-shot) cho trận EuroLeague
 *  mẫu (opta_match_id edd0zdkrcdodpzm67x2uey8lw tương tự) — tức Opta chưa từng gửi feed MA3
 *  cho các giải này, không phải do gate >10% lỗi convert (gate đó cần có data để tính %).
 *  Không phải lỗi logic code (API fallback về TheSports đúng, dropped=0 hợp lý khi không có
 *  Opta để convert) — là vấn đề phạm vi dữ liệu nguồn/cấu hình feed Opta, cần xác nhận với
 *  dev đây có phải phạm vi đã biết trước (chỉ NBA giai đoạn đầu) hay thiếu sót. */
export const BUG_OPTA_COVERAGE = {
  euroLeagueSample: {
    publicEventId: '4m9apbxq56ber6b', // Lyon-Villeurbanne vs Besiktas
    dbMatchId: '1l4rjztj76ydm7v',
  },
  coverageByCompetition: {
    'National Basketball Association': { total: 154, hasOpta: 151 },
    "Women's National Basketball Association": { total: 4, hasOpta: 3 },
    EuroLeague: { total: 80, hasOpta: 0 },
    'Basketball Super League': { total: 54, hasOpta: 0 },
    'Basketball Bundesliga': { total: 29, hasOpta: 0 },
    'Liga Asociación de Clubs de Baloncesto': { total: 27, hasOpta: 0 },
    'Basketbol Super Ligi': { total: 8, hasOpta: 0 },
  },
};
