/**
 * US-4880 — helper gọi API tab Player Stats (service opta-api, basketball player detail).
 * Domain xác nhận qua Playwright network capture thật từ trang player staging.
 */
import type { APIRequestContext } from '@playwright/test';

export const BASKETBALL_BASE = process.env.BASKETBALL_OPTA_API_BASE || 'https://opta-api.uniscore.vn/api/v2/basketball';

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

export const statisticsOverall = (
  playerId: string,
  competitionId: string,
  seasonId: string,
  scope: number,
  lang = 'en-GB',
) => `/players/${playerId}/unique-tournament/${competitionId}/season/${seasonId}/statistics/overall?language=${lang}&scope=${scope}`;

export const seasonShotmap = (
  playerId: string,
  competitionId: string,
  seasonId: string,
  scope?: number,
  lang = 'en-GB',
) =>
  `/players/${playerId}/unique-tournament/${competitionId}/season/${seasonId}/shotmap?language=${lang}${
    scope !== undefined ? `&scope=${scope}` : ''
  }`;

export const seasonHeatmap = (
  playerId: string,
  competitionId: string,
  seasonId: string,
  scope?: number,
  lang = 'en-GB',
) =>
  `/players/${playerId}/unique-tournament/${competitionId}/season/${seasonId}/heatmap?language=${lang}${
    scope !== undefined ? `&scope=${scope}` : ''
  }`;

/** LƯU Ý: endpoint này KHÔNG có {playerId} trong path — trả số liệu trung bình theo khu vực sân,
 *  không phải riêng 1 cầu thủ (đã verify: field average/p1-p5, không gắn playerId). */
export const shotActionAreas = (
  competitionId: string,
  seasonId: string,
  scope?: number,
  lang = 'en-GB',
) =>
  `/players/unique-tournament/${competitionId}/season/${seasonId}/shot-action-areas?language=${lang}${
    scope !== undefined ? `&scope=${scope}` : ''
  }`;

/** Player mẫu đã verify thật trên staging (2026-11-13) — LeBron James (c467w8raxkmnt8p),
 *  hiện khoác áo Philadelphia 76ers theo data hệ thống (ĐÃ xác nhận qua API player detail —
 *  xem ghi chú US-4880 report: có thể là data sai từ provider, không ảnh hưởng phạm vi test này).
 *
 *  QUAN TRỌNG — season_id PHẢI LÀ SEASON HIỆN TẠI (is_current=1), verify qua
 *  GET /unique-tournament/{competitionId}/seasons. Lần đầu viết test (2026-11-13) đã dùng NHẦM
 *  season_id của mùa 2025-2026 đã kết thúc (is_current=0) lấy từ comment Jira cũ (10/11/2026) —
 *  dẫn tới kết luận sai 1 "bug" không có thật (average ngoài percentile range chỉ do cỡ mẫu quá
 *  nhỏ ở season cũ/outdated). Đã verify lại qua DB basketball_season_shot_areas: average và
 *  percentiles là 2 đại lượng thống kê khác bản chất (average = trung bình toàn bộ lượt ném,
 *  percentiles = phân vị tỉ lệ % của từng cầu thủ) — average không bắt buộc nằm trong [p1,p5],
 *  với cỡ mẫu đủ lớn (~400+ samples) thì hầu như luôn khớp tự nhiên.
 *
 *  scope hợp lệ cho season 2026-2027 (current) xác nhận qua thực nghiệm (quét 0-12): chỉ 4, 5
 *  trả data != null (games_played=2 và 10). Ý nghĩa business chính xác (Regular Season/Playoffs)
 *  CHƯA xác nhận qua tài liệu — chỉ xác nhận hành vi quan sát được.
 *  LƯU Ý: scope hợp lệ KHÔNG CỐ ĐỊNH — season cũ (2025-2026) có scope hợp lệ là {4,5,6}, season
 *  hiện tại chỉ có {4,5}. Luôn verify lại bằng quét thực nghiệm khi đổi season, không hardcode. */
export const SAMPLE_PLAYER = {
  playerId: 'c467w8raxkmnt8p',
  competitionId: '70asdo2eb4t7tmm',
  seasonId: 'no03wn1afw2sah5', // season 2026-2027, is_current=1 — verify lại trước khi tái sử dụng
};

export const VALID_SCOPES = [4, 5];
export const INVALID_SCOPES = [0, 1, 2, 3, 6, 7, 8, 9, 10];
