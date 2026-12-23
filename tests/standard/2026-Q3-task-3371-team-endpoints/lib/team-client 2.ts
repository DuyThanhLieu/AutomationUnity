/**
 * Helper cho US-3371 — [Go] Migrate Team endpoints → api-football-teams.
 * Nguồn: mô tả Jira US-3371 (bảng A/B/C, 44 route) + 42 subtask con (US-3402→3414, US-4373→4401).
 *
 * DOMAIN (cập nhật 2026-10-13 — US-3371 đã lên PRODUCTION CHÍNH THỨC):
 *   NestJS (baseline) : https://opta-api.uniscore.vn/api/v2/football — KHÔNG có error_code
 *   Go (PRODUCTION CHÍNH THỨC): https://api.uni-score.com/api/v2/football — domain thật mà
 *     UI https://uniscore.com/en gọi (xác nhận qua network request trực tiếp các lần test trước)
 *   Go (domain test cũ, không dùng nữa): https://test-go-api.unik8s.com, https://api.unik8s.com
 *   Go (staging cũ, không dùng nữa): https://test-go-staging-api.uniscore.vn/api/v2/football
 */
import type { APIRequestContext } from '@playwright/test';

export const BASE = {
  nestjs: 'https://opta-api.uniscore.vn/api/v2/football',
  go: 'https://api.uni-score.com/api/v2/football',
} as const;

/** Team/competitor mẫu đa dạng — đội nhỏ (ít data) + đội lớn (nhiều data, transfer, injury, honor...). */
export const SAMPLE_TEAMS = [
  { id: '6hqac9ldx0jrihp', label: 'Stade Gabesien (đội nhỏ, giải Tunisia)' },
  { id: 'h5bhxp8o920r35v', label: 'Barcelona (đội lớn, nhiều data)' },
  { id: 'h5bhxp8o914r35v', label: 'Real Madrid (đội lớn, nhiều data)' },
  { id: '2l31xgool6rsjyf', label: 'Brighton (Premier League England)' },
] as const;

/**
 * Mẫu MỞ RỘNG (07/10/2026) — tăng độ bao phủ để tìm thêm bug: đa dạng cấp độ
 * giải (quốc gia/cup/giải hạng 2/đội trẻ-dự bị), khu vực địa lý (Âu/Á/Mỹ/Phi),
 * kích thước CLB. Dùng cho vòng test mở rộng, không thay thế SAMPLE_TEAMS gốc.
 */
export const SAMPLE_TEAMS_EXTENDED = [
  ...SAMPLE_TEAMS,
  { id: 'go6v7ill63cntnv', label: 'Dep. Riestra (Argentina Division 1, có transfer thật)' },
  { id: 'm2q3xlro80jn2ed', label: 'Sport Recife (Brazil Serie B, nhiều titles)' },
  { id: 'b44vv3l2s70ntsd', label: 'Real Madrid C (đội dự bị/trẻ, ít traffic)' },
  { id: 'mfiws1ao2x2sdxd', label: 'South Korea (đội tuyển quốc gia, có titles, không club transfer)' },
  { id: '270vqal4570s6pk', label: 'JS Kabylie (Algeria, châu Phi)' },
  { id: 'h5bhxp8ov3jr35v', label: 'Switzerland (đội tuyển quốc gia, châu Âu)' },
] as const;

export async function getJson(request: APIRequestContext, base: string, path: string): Promise<{ status: number; body: any }> {
  const res = await request.get(`${base}${path}`);
  const status = res.status();
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    // ignore
  }
  return { status, body };
}

export async function isGoByErrorCodeField(request: APIRequestContext, base: string, samplePath: string): Promise<boolean> {
  try {
    const res = await request.get(`${base}${samplePath}`, { timeout: 5000 });
    if (!res.ok() && res.status() >= 500) return false;
    const body = await res.json().catch(() => null);
    return !!body && Object.prototype.hasOwnProperty.call(body, 'error_code');
  } catch {
    return false;
  }
}

export function stripKnownDiffFields<T extends { message?: unknown; error_code?: unknown }>(body: T): any {
  const { message, error_code, ...rest } = body ?? ({} as T);
  return rest;
}

export function stripCodeField<T extends { code?: unknown }>(body: T): any {
  const { code, ...rest } = body ?? ({} as T);
  return rest;
}
