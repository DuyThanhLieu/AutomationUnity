/**
 * US-5001 — helper gọi API tab Stats bóng rổ (service api-basketball-matches).
 * Theo TDD: https://unitysportcorp79.atlassian.net/wiki/spaces/UN/pages/84902062
 *
 * LƯU Ý QUAN TRỌNG: route và field naming THỰC TẾ trên staging khác hẳn TDD
 * (TDD viết GET /matches/:ref_id/statistics, snake_case, item {display,value};
 * thực tế là GET /event/:id/home/:id/away/:id/statistics, camelCase, item có
 * home/away là string + homeValue/awayValue riêng). Client này theo ĐÚNG
 * response thật đã verify trên staging — xem bug report về field naming.
 */
import type { APIRequestContext } from '@playwright/test';

export const BASKETBALL_BASE = process.env.BASKETBALL_API_BASE || 'https://test-go-staging-api.uniscore.vn/api/v2/basketball';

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

export const matchStatistics = (eventId: string, homeId: string, awayId: string) =>
  `/event/${eventId}/home/${homeId}/away/${awayId}/statistics`;

export const matchShotmap = (eventId: string) => `/event/${eventId}/shotmap`;

export const matchShotmapByTeam = (eventId: string, teamId: string, period?: string) =>
  `/event/${eventId}/shotmap/${teamId}${period ? `?period=${period}` : ''}`;

export const shotActionAreas = (competitionId: string, seasonId: string) =>
  `/unique-tournament/${competitionId}/season/${seasonId}/shot-action-areas`;

/** Trận mẫu đã verify thật trên staging (2026-10-21) — xem docs/basketball-samples.md */
export const SAMPLE_MATCHES = {
  /** Trận NBA đầy đủ Q1-Q4, không OT — dùng để verify tổng Q1..Q4 == ALL. */
  noOt: {
    eventId: 'cq0afmx3s4zpw78',
    homeId: 'mfiws1oat5jsdxd',
    awayId: '2es0s31all3ntnv',
  },
  /** Trận có OT1 thật (xác nhận qua DB: match_status=5 khác match_status=4) —
   *  dùng để test case OT có bị thiếu khỏi danh sách `periods` không. */
  withOt1: {
    eventId: 'cq0afmx3e97kw78',
    homeId: 'n97ak0xc570sjyf',
    awayId: 'bm0nxica7p2s3t6',
  },
};

export const SAMPLE_SHOTMAP = {
  competitionId: '49vjxm8xt4q6odg',
  seasonId: 'kn54ql7txw9rvy9',
};
