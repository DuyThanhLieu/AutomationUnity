/**
 * US-4683 — [Web][Football][Match detail - Commentary] Reaction trong commentary
 * TDD: https://unitysportcorp79.atlassian.net/wiki/spaces/UN/pages/87261598
 * Client Contract: https://unitysportcorp79.atlassian.net/wiki/spaces/UN/pages/89391135
 *
 * Domain WEB STAGING (khác production uniscore.com — đã verify KHÔNG có feature
 * này, FE gọi API v2 cũ không có field `items`/`comments[].id`, không gọi
 * route reaction nào). Trên staging.uniscore.vn, FE gọi đúng
 * opta-api.uniscore.vn/api/v2/football/... với đủ cả /tlives, /reactions/me, PUT.
 */
export const WEB_STAGING_BASE = 'https://staging.uniscore.vn';

/** Trận mẫu đã verify thật trên staging (2026-10-21): Fenerbahce vs Slavia Praha, UCL — cùng trận đã dùng để test API ở US-4681. */
export const SAMPLE_MATCH_URL = `${WEB_STAGING_BASE}/en/football/match/fenerbahce-sk-slavia-praha/6hqac9luf26kvme`;

/** comment_id của bàn thắng đầu tiên (Oguz Aydin) — cùng id đã dùng test API US-4681. */
export const GOAL_COMMENT_ID = '5033581635';
