/**
 * US-5020 — [API|APP][Basketball][Team detail] So sánh Team
 * 4 sub-task: US-5295 (profile), US-5280 (seasons), US-5296 (statistics/overall),
 * US-5297 (top-players/overall).
 *
 * Nguồn: comment Jira (danh sách mẫu thật) + file hướng dẫn tester
 * "US-5020-huong-dan-test-api-teams.md" (contract, SQL đối chiếu, 90 test case).
 *
 * 4 QUYẾT ĐỊNH ĐÃ CHỐT qua comment Jira (05/10 - 19/10/2026), KHÁC/BỔ SUNG so
 * với bản hướng dẫn gốc — ưu tiên theo comment vì mới hơn:
 *   1. averageRating: luôn null (chưa có nguồn) — giữ nguyên như hướng dẫn gốc.
 *   2. threePointPercentageAllowed: phụ thuộc Opta, CHƯA CÓ DATA — vẫn null,
 *      KHÔNG phải bug cho tới khi có data Opta.
 *   3. Playoff = CHỈ scope 7 ("playoff"/"Play offs"). Scope 6 là
 *      "elimination" (khác khái niệm) — KHÔNG gộp chung làm playoff.
 *   4. Tuổi trung bình khi mùa THIẾU start_time: hiển thị CHUỖI "-"
 *      (KHÁC với hướng dẫn gốc nói `null`) — áp dụng cho
 *      averagePlayerAge/ageReferenceDate khi không tính được do thiếu mốc
 *      thời gian mùa giải.
 */
import type { APIRequestContext } from '@playwright/test';

export const TEAMS_BASE = process.env.BASKETBALL_API_BASE || 'https://test-go-staging-api.uniscore.vn/api/v2/basketball';

export type ApiResult = { status: number; body: any };

export async function get(request: APIRequestContext, path: string): Promise<ApiResult> {
  const res = await request.get(`${TEAMS_BASE}${path}`);
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // body không phải JSON — caller tự xử lý
  }
  return { status: res.status(), body: json };
}

export const teamProfile = (teamId: string) => `/teams/${teamId}`;
export const teamSeasons = (teamId: string) => `/teams/${teamId}/team-statistics/seasons`;
export const teamStatisticsOverall = (teamId: string, competitionId: string, seasonId: string, scope?: number) =>
  `/teams/${teamId}/unique-tournament/${competitionId}/season/${seasonId}/statistics/overall${scope !== undefined ? `?scope=${scope}` : ''}`;
export const teamStats = (teamId: string, competitionId: string, seasonId: string, scope?: number, language?: string) => {
  const params = new URLSearchParams();
  if (scope !== undefined) params.set('scope', String(scope));
  if (language) params.set('language', language);
  const qs = params.toString();
  return `/teams/${teamId}/unique-tournament/${competitionId}/season/${seasonId}/stats${qs ? `?${qs}` : ''}`;
};
export const teamTopPlayersStats = (teamId: string, competitionId: string, seasonId: string, scope?: number, language?: string) => {
  const params = new URLSearchParams();
  if (scope !== undefined) params.set('scope', String(scope));
  if (language) params.set('language', language);
  const qs = params.toString();
  return `/teams/${teamId}/unique-tournament/${competitionId}/season/${seasonId}/stats/top-players${qs ? `?${qs}` : ''}`;
};
export const teamTopPlayers = (teamId: string, competitionId: string, seasonId: string, scope?: number) =>
  `/teams/${teamId}/unique-tournament/${competitionId}/season/${seasonId}/top-players/overall${scope !== undefined ? `?scope=${scope}` : ''}`;

/** Mẫu thật đã verify trên staging (2026-10-21). */
export const SAMPLE_TEAMS = {
  /** Orlando Magic — mẫu đầy đủ trong tài liệu gốc: logo, country, coach, venue, competition. */
  orlandoMagic: {
    teamId: 'y3d7s6tal5hnq93',
    competitionId: '70asdo2eb4t7tmm', // NBA
    seasonId: 'no03wn1af5bsah5', // 2024-2025, có đủ scope 4,5,6,7
    seasonId2026: 'no03wn1afw2sah5', // 2026-2027, preseason (scope 4 only)
  },
  /** Koshigaya Alphas (B.League, Nhật) — giải nhỏ, nhiều mùa cũ, dùng test case biên. */
  koshigayaAlphas: {
    teamId: 'n97ak0xc570sjyf',
    competitionId: 'ym2xwf8a2kt669p', // B.League One
    seasonNoScope: '2wogs0baog2r1xj', // 2021-2022, scope: [] (có trận, không seasonal stats)
  },
  /** Boston Celtics — mẫu chuẩn O-02 trong tài liệu gốc, cùng mùa NBA 2024-2025/scope 5 với Orlando. */
  bostonCeltics: {
    teamId: 's4luxycamn1rihp',
    competitionId: '70asdo2eb4t7tmm',
    seasonId: 'no03wn1af5bsah5',
  },
  /** New York Knicks — mẫu chuẩn O-03 trong tài liệu gốc. */
  nyKnicks: {
    teamId: 'h5bhxp5a96rr35v',
    competitionId: '70asdo2eb4t7tmm',
    seasonId: 'no03wn1af5bsah5',
  },
  /** Mẫu route /stats cho trong comment Jira US-4793 (truong nv, 2026-10-29). */
  us4793Sample: {
    teamId: 'bm0nxicar4zs3t6',
    competitionId: '70asdo2eb4t7tmm',
    seasonId: 'c9dxsqza051r5s2',
  },
};

/** Boston Celtics — mẫu chuẩn T-02 trong tài liệu gốc: leader "points" = Tatum. */
export const SAMPLE_TOP_PLAYER = {
  bostonTatumPlayerId: 'no03wn1awz7sah5',
};

/**
 * Mẫu dữ liệu biên tìm qua Postgres (api_ts), verify lại qua API thật trên
 * staging (2026-10-21) — dùng cho P-04..P-09, O-16..O-19, O-11, T-05/T-06.
 * Xem ghi chú "PHÁT HIỆN QUAN TRỌNG" bên dưới cho P-07/P-09/O-16/O-19.
 */
export const EDGE_CASE_TEAMS = {
  /** P-04: logo rỗng. */
  missingLogo: { teamId: '1ztvuxx4113r5s2' },
  /** P-05: country_id rỗng, không join được. */
  missingCountry: { teamId: '1ztvuxx4133r5s2' },
  /** P-06: coach_id và venue_id đều NULL. */
  missingCoachVenue: { teamId: 'b1ta1ixsv04rbib' },
  /** P-08: đội tuyển quốc gia (national=true), Lithuania. */
  nationalTeam: { teamId: 'o014sm2ado1n6pk' },
  /** O-17: matches=0 ở scope=5 (NBA G League). */
  zeroMatches: {
    teamId: 'o6jamaxc1ons3t6',
    competitionId: '1z88sr8a72gntsd',
    seasonId: 'no03wn1afebsah5',
    scope: 5,
  },
  /** O-18: blocks=0 nhưng matches=64 > 0 (Atlanta Hawks, NBA 1949-1950). */
  zeroBlocksWithMatches: {
    teamId: '2wogs0bawecr1xj',
    competitionId: '70asdo2eb4t7tmm',
    seasonId: 'neo1xa1argos6iv',
    scope: 5,
  },
  /** O-11: không có seasonal stats nhưng có 66 trận kết thúc — fallback source "m". */
  fallbackFromMatches: {
    teamId: '623z2px7f36nt8p',
    competitionId: 'neo1xa1aslhs6iv',
    seasonId: 'no03wn1amo0sah5',
  },
  /** T-05: 2 dòng cùng points/court (734/29) đứng đầu bảng — tie-break theo player_id nhỏ hơn. */
  tiePoints: {
    teamId: '54cvb3xvop6nl7t',
    competitionId: '1z88sr8a72gntsd',
    seasonId: 's5ofw49a232r5ek',
    scope: 5,
    expectedWinnerPlayerId: '270vq0x4rnqn6pk', // T.Queen, raw nhỏ hơn trong 2 bản ghi trùng
  },
  /** T-06: 2 dòng cùng field_goal% (72/107, court=15) — tie-break theo player_id nhỏ hơn. */
  tieFieldGoalPct: {
    teamId: '6hqacaxd1dhrihp',
    competitionId: '1z88sr8a72gntsd',
    seasonId: 's5ofw49a232r5ek',
    scope: 5,
    expectedWinnerPlayerId: 'go6v79x1933ntnv', // T.Black, raw nhỏ hơn trong 2 bản ghi trùng
  },
};

/**
 * PHÁT HIỆN QUAN TRỌNG (từ dò dữ liệu qua Postgres, 2026-10-21) — báo cho dev,
 * KHÔNG phải case biên đơn lẻ cần mẫu riêng:
 *   - P-07 (`general_info.founded`): bảng `basketball_competitors` KHÔNG CÓ
 *     cột `foundation_time` (SQL mẫu dòng 128-140 tài liệu hướng dẫn bị sai
 *     cột — cột đó chỉ có ở bảng `ts_teams`, không trùng ID với competitors).
 *     => `founded` LUÔN LUÔN null cho MỌI đội bóng rổ, kể cả đội "đầy đủ"
 *     nhất (đã verify Orlando Magic vẫn trả null) — hành vi toàn cục, không
 *     phải lỗi 1 đội cụ thể.
 *   - P-09 (`conference_id` NULL/ngoài 0-10): quét toàn bộ
 *     `basketball_competitors`, cột này KHÔNG BAO GIỜ NULL và luôn trong
 *     [0,10]. Case này không thể xảy ra với dữ liệu thật hiện có.
 *   - O-16 (`matches` NULL): quét toàn bộ `basketball_seasonal_statistics_teams`,
 *     cột là smallint luôn có giá trị (có thể 0, không bao giờ NULL).
 *   - O-19 (`field_goals_scored > field_goals_total`): quét toàn bộ bảng,
 *     0 dòng vi phạm — dữ liệu DB hiện tại sạch, không có mẫu lỗi loại này.
 */

