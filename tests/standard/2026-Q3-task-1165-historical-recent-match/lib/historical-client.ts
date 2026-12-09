/**
 * Helper cho UTD-1165 — "Sửa lỗi cho api historical recent match: Lỗi encode 2
 * lần id trong tournament.id và category.id trong legacy opta-api".
 *
 * Route: GET /api/v2/football/team/{encodedTeamID}/historical-recent-match
 * (nguồn: Confluence TDD "Team Historical Recent Match API - US-4397",
 * parent US-3371 — port route này từ legacy opta-api (NestJS) sang Go).
 *
 * Bảng so sánh mục 8 của TDD xác nhận chính xác bug này:
 *   "ID encoding — Legacy: Có double-encode tournament/category fallback
 *    trong mapper chain | Go hiện tại: Encode đúng một lần tại DTO"
 * => UTD-1165 là fix cho LEGACY opta-api (NestJS), không phải Go — Go vốn đã
 * làm đúng theo thiết kế ngay từ đầu.
 *
 * Domain test: opta-api.uniscore.vn — đây là domain legacy NestJS (không có
 * field "error_code", xác nhận theo đúng quy ước đã dùng xuyên suốt các task
 * odds/competition/player trước đó).
 */
import type { APIRequestContext } from '@playwright/test';

export const BASE = 'https://opta-api.uniscore.vn';

/**
 * Trận mẫu đa dạng: gồm giải nhỏ không có group (Tunisia Professional League 2),
 * giải có group suffix trong tournament.id (UEFA Nations League, group_num>0),
 * và world cup/international friendly (category "International").
 */
export const SAMPLE_TEAMS = [
  { teamId: '6hqac9ldx0jrihp', label: 'Stade Gabesien (Tunisia, không group)' },
  { teamId: '2es0s3kohj8ntnv', label: 'Netherlands (UEFA Nations League, group_num=2)' },
  { teamId: '2es0s3kohz8ntnv', label: 'Ireland (UEFA Nations League, group_num=3)' },
  { teamId: 'o6jamrl0vlrs3t6', label: 'SC Moknine (Tunisia, không group)' },
] as const;

export async function getJson(request: APIRequestContext, path: string): Promise<{ status: number; body: any }> {
  const res = await request.get(`${BASE}${path}`);
  const status = res.status();
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    // ignore, caller tự xử lý null
  }
  return { status, body };
}

/** Gọi route /api/v1/event/:id — nguồn độc lập để đối chiếu tournament.id/category.id. */
export async function getEventV1(request: APIRequestContext, eventId: string) {
  return getJson(request, `/api/v1/event/${eventId}`);
}

/** Gọi route /api/v1/categories — nguồn độc lập để đối chiếu category.id (chỉ có vài category phổ biến). */
export async function getCategoriesV1(request: APIRequestContext) {
  return getJson(request, `/api/v1/categories`);
}

/** Gọi route chính cần test. */
export async function getHistoricalRecentMatch(request: APIRequestContext, teamId: string) {
  return getJson(request, `/api/v2/football/team/${teamId}/historical-recent-match`);
}

/**
 * Phát hiện dấu hiệu double-encode kiểu URL-encode (vd "%2520" thay vì "%20",
 * hoặc id chứa "%25" là dấu hiệu rõ nhất của double-encode).
 */
export function looksDoubleUrlEncoded(id: string | null | undefined): boolean {
  if (!id) return false;
  return id.includes('%25') || /%[0-9a-fA-F]{2}25/.test(id);
}
