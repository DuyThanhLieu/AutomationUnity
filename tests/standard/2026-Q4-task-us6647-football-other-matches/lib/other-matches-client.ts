/**
 * US-6647 — helper gọi API Other Matches (football homepage), chế độ xem theo giải.
 * Domain xác nhận qua Playwright network capture thật từ trang chủ staging.
 */
import type { APIRequestContext } from '@playwright/test';

export const BASKETBALL_BASE = 'https://opta-api.uniscore.vn/api/v2/sport/football';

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

export const scheduledEvents = (
  date: string,
  type: 'all' | 'upcoming' | 'finished' | 'live',
  page = 1,
  extra: Record<string, string> = {},
) => {
  const params = new URLSearchParams({ sortByMatchTime: 'false', page: String(page), language: 'en', ...extra });
  return `/scheduled-events-pagination-v2/${date}/locale/VN/type/${type}?${params}`;
};

export const TODAY = new Date().toISOString().slice(0, 10);
