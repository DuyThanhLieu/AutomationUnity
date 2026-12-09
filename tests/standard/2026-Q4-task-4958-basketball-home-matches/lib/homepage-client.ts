/**
 * US-4958 / US-5404 — [API][Basketball][Homepage] Match list group theo League,
 * My matches, Suggest, other matches.
 * TDD: https://unitysportcorp79.atlassian.net/wiki/spaces/UN/pages/87195650
 * Client Contract: https://unitysportcorp79.atlassian.net/wiki/spaces/UN/pages/88342673
 *
 * 4 endpoint port từ football Go (api-football-home-matches) sang basketball,
 * cùng domain STAGING đã dùng cho US-5020 (opta-api.uniscore.vn, cũng chạy ở
 * test-go-staging-api.uniscore.vn) — đã verify hoạt động đúng 100% theo TDD
 * 4.1-4.4 (ngày 21/10/2026): default flow, competitionIds, sortByMatchTime,
 * my-matches, event-count, các mã lỗi 422, date sai -> code -1, ngày trống -> code 2.
 */
import type { APIRequestContext } from '@playwright/test';

export const HOMEPAGE_BASE = process.env.BASKETBALL_API_BASE || 'https://opta-api.uniscore.vn/api/v2/basketball';

export type ApiResult = { status: number; body: any };

export async function get(request: APIRequestContext, path: string): Promise<ApiResult> {
  const res = await request.get(`${HOMEPAGE_BASE}${path}`);
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // body không phải JSON — caller tự xử lý
  }
  return { status: res.status(), body: json };
}

export async function post(request: APIRequestContext, path: string): Promise<ApiResult> {
  const res = await request.post(`${HOMEPAGE_BASE}${path}`);
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // body không phải JSON — caller tự xử lý
  }
  return { status: res.status(), body: json };
}

export const scheduled = (date: string, locale: string, type: string) =>
  `/scheduled-events-pagination-v2/${date}/locale/${locale}/type/${type}`;

export const liveV2 = (locale: string) => `/events/live-v2/locale/${locale}`;

export const eventCount = () => `/event-count`;

export const myMatches = (locale: string, type: string) =>
  `/sport-events/my-matches/locale/${locale}/type/${type}`;

/** Ngày mẫu có dữ liệu thật trên staging (verify 21/10/2026, VN, type=all → 176+ trận). */
export const SAMPLE_DATE = '2026-10-21';
export const SAMPLE_LOCALE = 'VN';

/** Ngày chắc chắn không có trận nào (xa tương lai) — verify trả code 2. */
export const EMPTY_DATE = '2030-01-01';
