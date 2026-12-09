/**
 * UTD-1334 — helper gọi API Top Teams / Top Players / Top Players Per Game (League detail, basketball).
 * Domain xác nhận qua Playwright network capture thật (giống US-4880, US-5429).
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

export const topTeamsOverall = (competitionId: string, seasonId: string, scope?: number, lang = 'en-GB') =>
  `/unique-tournament/${competitionId}/season/${seasonId}/top-teams/overall?language=${lang}${
    scope !== undefined ? `&scope=${scope}` : ''
  }`;

export const topPlayersOverall = (competitionId: string, seasonId: string, scope?: number, lang = 'en-GB') =>
  `/unique-tournament/${competitionId}/season/${seasonId}/top-players/overall?language=${lang}${
    scope !== undefined ? `&scope=${scope}` : ''
  }`;

export const topPlayersPerGameOverall = (competitionId: string, seasonId: string, scope?: number, lang = 'en-GB') =>
  `/unique-tournament/${competitionId}/season/${seasonId}/top-players-per-game/all/overall?language=${lang}${
    scope !== undefined ? `&scope=${scope}` : ''
  }`;

/** Endpoint team-specific (KHÁC với topTeamsOverall — endpoint đó trả field snake_case dạng
 *  trung bình/trận có thập phân, vd field_goals_scored.stat=43.9; endpoint này trả field
 *  camelCase dạng TỔNG SỐ NGUYÊN, vd fieldGoalsScored=590 — chỉ endpoint này mới dùng được để
 *  verify công thức làm tròn accuracy = round(scored/total*100). Đã nhầm lẫn 2 endpoint 1 lần
 *  khi viết test — luôn dùng đúng endpoint này cho mọi kiểm tra liên quan tới *_accuracy). */
export const teamStatsOverall = (teamId: string, competitionId: string, seasonId: string, scope: number) =>
  `/teams/${teamId}/unique-tournament/${competitionId}/season/${seasonId}/statistics/overall?scope=${scope}&language=en`;

/** NBA. 2 season mẫu đã verify thật trên staging (2026-11-13):
 *  - CURRENT: 2026-2027, đang thi đấu, mới có 2/4 scope (Preseason, Regular season).
 *  - COMPLETED: 2025-2026, đã kết thúc trọn vẹn 1 mùa, có đủ 4 scope (Preseason, Regular season,
 *    Elimination=Playoffs chính, Playoff=Play-in Tournament — tên 2 key cuối dễ gây nhầm vì
 *    key "playoff" thực chất là vòng Play-in, "elimination" mới là Playoffs chính thức, theo
 *    comment dev UTD-1334: thesport trả nhầm key nên API giữ nguyên, chỉ đổi phần dịch hiển thị). */
export const NBA = {
  competitionId: '70asdo2eb4t7tmm',
  seasonCurrent: 'no03wn1afw2sah5', // 2026-2027, is_current=1
  seasonCompleted: 'c9dxsqza051r5s2', // 2025-2026, đã kết thúc, đủ 4 scope
};

export const SCOPE_KEYS: Record<number, string> = {
  4: 'pre_season',
  5: 'regular_season',
  6: 'elimination', // = Playoffs chính thức (tên hiển thị đúng, dù key trông giống "elimination")
  7: 'playoff', // = Play-in Tournament (KHÔNG PHẢI Playoffs, dù key trông giống "playoff")
};

/** 10 giải lấy từ GET /competition/top-leagues?language=en (2026-11-13) — dùng để quét mở rộng
 *  nhiều giải ngoài NBA, phát hiện bug id "Spain ACB" trỏ sai (xem BUG_SPAIN_ACB bên dưới). */
export const TOP_LEAGUES = {
  NBA: '70asdo2eb4t7tmm',
  EuroLeague: 'mfiws1oal5uztg4',
  WNBA: '3hc6ro10bou3bmq',
  NBA_G_League: '1z88sr8a72gntsd',
  Spain_ACB: 'y3d7s6talepm560', // BUG — xem BUG_SPAIN_ACB
  LBA: 'a5ey1tdrb1u97f7',
  BSL: 'aa804s0ubxpp4sj',
  CBA: 'qhd9ut9nbetxee9',
  ABA_League: 's5ofw49a8nt1anu',
  NBL: 'als40sp4b8uwd8j',
};

/** BUG (phát hiện 2026-11-13, không liên quan trực tiếp 3 fix của UTD-1334 nhưng cùng vùng data):
 *  API `GET /competition/top-leagues` trả competition_id SAI cho "Spain ACB": id `y3d7s6talepm560`
 *  không có season nào (GET /unique-tournament/{id}/seasons → code=2, data=null). Team Real Madrid
 *  (tìm qua search) thực tế thuộc competition_id ĐÚNG là `0kjmto3rbxuztg4` ("Liga Asociación de
 *  Clubs de Baloncesto"), có season current thật (2026-2027, 7 trận đã đấu — Real Madrid dẫn đầu
 *  với 106.3 điểm/trận).
 *  ĐÃ XÁC NHẬN TÁI HIỆN QUA THAO TÁC UI THẬT (không chỉ API): trang chủ Basketball ->
 *  widget "top leagues" -> click "Spain ACB" -> điều hướng tới
 *  /en/basketball/competition/spain-acb/y3d7s6talepm560 -> "404 Page not found".
 *  Link ĐÚNG tới cùng giải thật: /en/basketball/competition/liga-acb/0kjmto3rbxuztg4 (hoạt động
 *  bình thường, có title "Liga Asociación de Clubs de Baloncesto 2026-2027...").
 *  Đây là bug UI thật, không phải giả thuyết — user bấm vào "Spain ACB" ở vị trí ngang hàng NBA/
 *  WNBA/CBA trên trang chủ sẽ gặp trang lỗi hoàn toàn. */
export const BUG_SPAIN_ACB = {
  wrongId: 'y3d7s6talepm560', // id sai, trả bởi top-leagues, không có season, dẫn tới UI 404
  correctId: '0kjmto3rbxuztg4', // id đúng, có data thật (Liga Asociación de Clubs de Baloncesto)
  correctSeasonId: 'c467w8rady2nt8p', // season 2026-2027, is_current=1
};
