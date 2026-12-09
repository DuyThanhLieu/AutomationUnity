/**
 * US-4681 / US-4680 — [API][Football][Match detail - Commentary] Reaction trong commentary
 * TDD: https://unitysportcorp79.atlassian.net/wiki/spaces/UN/pages/87261598
 * Client contract: https://unitysportcorp79.atlassian.net/wiki/spaces/UN/pages/89391135
 *
 * 3 endpoint, domain STAGING riêng cho feature này (opta-api.uniscore.vn) —
 * KHÁC domain production api.uni-score.com (chưa có feature này, đã verify:
 * /tlives không có field `items`, route reaction trả 404 dạng lỗi khác hẳn
 * envelope chuẩn, không phải lỗi 404 có chủ đích của tính năng).
 */
import type { APIRequestContext } from '@playwright/test';

export const REACTION_BASE = process.env.REACTION_API_BASE || 'https://opta-api.uniscore.vn/api/v1/football';

export type ApiResult = { status: number; body: any };

export async function get(request: APIRequestContext, path: string, headers?: Record<string, string>): Promise<ApiResult> {
  const res = await request.get(`${REACTION_BASE}${path}`, { headers });
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // body không phải JSON — caller tự xử lý
  }
  return { status: res.status(), body: json };
}

export async function put(request: APIRequestContext, path: string, data: unknown, headers?: Record<string, string>): Promise<ApiResult> {
  const res = await request.put(`${REACTION_BASE}${path}`, { data, headers });
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // body không phải JSON — caller tự xử lý
  }
  return { status: res.status(), body: json };
}

export const tlives = (eventId: string, lang?: string) => `/event/${eventId}/tlives${lang ? `/${lang}` : ''}`;
export const reactionsMe = (eventId: string) => `/event/${eventId}/commentary/reactions/me`;
export const reactionPut = (eventId: string, commentId: string) => `/event/${eventId}/commentary/${commentId}/reaction`;

export function deviceHeader(deviceId: string) {
  return { 'X-Device-ID': deviceId };
}

/** Sinh device id ngẫu nhiên hợp lệ (8-128 ký tự, A-Za-z0-9_-) cho mỗi test, tránh đụng state của nhau. */
export function randomDeviceId(prefix = 'qa') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** 15 icon hợp lệ theo TDD mục 3.6 / Client Contract mục 6. */
export const ALL_ICONS = [
  'fire', 'love', 'laugh', 'wow', 'clap',
  'cry', 'angry', 'mind_blown', 'strong', 'heartbreak',
  'raise_hands', 'scream', 'facepalm', 'sweat_smile', 'cold',
] as const;

/** Nhóm (group) -> bộ icon đúng thứ tự hiển thị, theo TDD mục 3.6. */
export const GROUP_ICONS: Record<string, string[]> = {
  goal: ['fire', 'love', 'clap', 'wow', 'strong'],
  own_goal: ['scream', 'laugh', 'facepalm', 'angry', 'cry'],
  penalty: ['fire', 'scream', 'clap', 'cry', 'angry'],
  red_card: ['angry', 'heartbreak', 'mind_blown', 'laugh', 'clap'],
  var: ['love', 'angry', 'mind_blown', 'cold', 'clap'],
  woodwork: ['cold', 'heartbreak', 'mind_blown', 'clap', 'sweat_smile'],
  substitution: ['raise_hands', 'cold', 'strong', 'love', 'wow'],
  period: ['fire', 'heartbreak', 'clap', 'laugh', 'angry'],
};

/** Type Opta KHÔNG react được (danh sách tham khảo từ TDD, không đầy đủ 100%). */
export const NON_REACTABLE_TYPES = [
  'corner', 'yellow card', 'miss', 'attempt saved', 'kick off', 'half time', 'full time',
  'lineup', 'penalty won', 'penalty lost', 'offside', 'free kick won', 'free kick lost',
  'attempt blocked', 'start delay', 'end delay', 'added time', 'end 10',
];

/** Trận mẫu đã verify thật trên staging (2026-10-21): Fenerbahce vs Slavia Praha, UCL. */
export const SAMPLE_MATCH = {
  eventId: '6hqac9luf26kvme',
  /** 4 bàn thắng trong trận, mọi bàn đều group=goal, available=[fire,love,clap,wow,strong]. */
  goalCommentId: '5033581635',
  /** Thay người — group=substitution. */
  substitutionCommentId: '5033517165',
  /** start / end 1 — group=period. */
  periodCommentId: '5033504641',
};

/**
 * Mẫu cho 4 nhóm CÒN LẠI (penalty, own_goal, woodwork, red_card) — tìm qua
 * quét nhiều trận gần đây (21/10/2026), verify khớp đúng group/available.
 * Mỗi mẫu ở trận riêng nên PHẢI dùng đúng eventId kèm theo, không trộn lẫn.
 * Nhóm "var" KHÔNG tìm được mẫu thật (sự kiện hiếm) — xem test case riêng
 * dùng validate schema thay vì data thật.
 */
export const OTHER_GROUP_SAMPLES: Record<string, { eventId: string; commentId: string }> = {
  penalty: { eventId: 'go6v7ilsl077rxk', commentId: '5034840975' },
  own_goal: { eventId: 'go6v7ilsl077rxk', commentId: '5034849327' },
  woodwork: { eventId: '7xdat6l39lhav72', commentId: '5034845793' },
  red_card: { eventId: 'n97akmlns905wnv', commentId: '5033839563' },
};
