/**
 * US-4994 — UAT trên production. GET /event/:eventId/players/:playerId/shotmap
 * Tab Shotmap trong Match Detail / Box Score / Pop-up Player — trả danh sách các cú ném (x/y,
 * made, period, clock, assisted) theo từng period.
 *
 * Đã PASS 7/7 trên staging (opta-api.uniscore.vn, xem 03-player-shotmap.spec.ts).
 *
 * DOMAIN PRODUCTION: api.uni-score.com. LƯU Ý QUAN TRỌNG VỀ DATA MẪU: basketball mới lên
 * production từ 28/10/2026 (xem ghi chú US-4995, 06-player-statistics-uat-production.spec.ts) —
 * trận mẫu Jira gốc (cq0afmx3s4zpw78, 16/10/2026) diễn ra TRƯỚC mốc go-live nên KHÔNG dùng để UAT
 * production. File này dùng trận SAU mốc go-live: Cavaliers vs Thunder (eventId a8qv35x04853w1c).
 *
 * PHÁT HIỆN ĐÁNG CHÚ Ý (2026-11-04): KNOWN LIMITATION ghi nhận ở bản staging/trận cũ (shotmap
 * luôn ÍT HƠN field_goals của /statistics — comment Jira US-4757) KHÔNG xuất hiện ở trận mới này.
 * Đã verify 3 player (Donovan Mitchell, Evan Mobley, Shai Gilgeous-Alexander): shotmap khớp CHÍNH
 * XÁC 100% với field_goals của /statistics (vd 6/17 = 6/17). Có thể data Opta cho trận mới đầy đủ
 * hơn, hoặc limitation đã được khắc phục — cần theo dõi thêm, không vội kết luận bug đã fix hẳn.
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const PROD_BASE = 'https://api.uni-score.com/api/v2/basketball';

async function get(request: APIRequestContext, path: string) {
  const res = await request.get(`${PROD_BASE}${path}`);
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // body không phải JSON
  }
  return { status: res.status(), body: json };
}

const playerShotmap = (eventId: string, playerId: string) => `/event/${eventId}/players/${playerId}/shotmap`;
const playerStatistics = (eventId: string, playerId: string) => `/event/${eventId}/players/${playerId}/statistics`;

/** Cavaliers vs Thunder — trận SAU mốc go-live production (28/10/2026). */
const EVENT_ID = 'a8qv35x04853w1c';
const PLAYERS = {
  donovanMitchell: 'jqcfxz9asvmrdt6',
  evanMobley: '9zuz9mxd6eoni6u',
  shaiGilgeousAlexander: '2es0s31aeg1ntnv',
};

function findStat(allPeriod: any, group: string, name: string) {
  return allPeriod.groups.find((g: any) => g.groupName === group)?.statisticsItems.find((s: any) => s.name === name);
}

test.describe('US-4994 · UAT production · player shotmap tab · response cơ bản', () => {
  test('SM-01 [PROD]: trận sau go-live → 200, đủ period ALL/Q1-Q4, mỗi shot có đủ field', async ({ request }) => {
    const { status, body } = await get(request, playerShotmap(EVENT_ID, PLAYERS.donovanMitchell));
    expect(status).toBe(200);
    expect(body.data.player_id).toBe(PLAYERS.donovanMitchell);
    const periodNames = body.data.periods.map((p: any) => p.period);
    expect(periodNames).toEqual(['ALL', 'Q1', 'Q2', 'Q3', 'Q4']);
    const allShots = body.data.periods.find((p: any) => p.period === 'ALL').shots;
    expect(allShots.length).toBeGreaterThan(0);
    for (const s of allShots) {
      expect(s).toHaveProperty('x');
      expect(s).toHaveProperty('y');
      expect(typeof s.made).toBe('boolean');
      expect(s).toHaveProperty('clock');
    }
  });

  test('SM-02 [PROD]: eventId không hợp lệ → error_code 40001', async ({ request }) => {
    const { body } = await get(request, playerShotmap('INVALID', PLAYERS.donovanMitchell));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40001);
    expect(body.data).toBeNull();
  });

  test('SM-03 [PROD]: playerId không hợp lệ → error_code 40002', async ({ request }) => {
    const { body } = await get(request, playerShotmap(EVENT_ID, 'INVALID'));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40002);
    expect(body.data).toBeNull();
  });
});

test.describe('US-4994 · UAT production · player shotmap tab · tính nhất quán nội bộ', () => {
  test('SM-04 [PROD]: tổng shot Q1+Q2+Q3+Q4 khớp CHÍNH XÁC period ALL (cả tổng số và số made)', async ({ request }) => {
    const { body } = await get(request, playerShotmap(EVENT_ID, PLAYERS.donovanMitchell));
    const allPeriod = body.data.periods.find((p: any) => p.period === 'ALL');
    const quarters = body.data.periods.filter((p: any) => ['Q1', 'Q2', 'Q3', 'Q4'].includes(p.period));
    const qTotal = quarters.reduce((sum: number, p: any) => sum + p.shots.length, 0);
    const qMade = quarters.reduce((sum: number, p: any) => sum + p.shots.filter((s: any) => s.made).length, 0);
    expect(qTotal).toBe(allPeriod.shots.length);
    expect(qMade).toBe(allPeriod.shots.filter((s: any) => s.made).length);
  });
});

test.describe('US-4994 · UAT production · shotmap khớp statistics (trận sau go-live — khác known limitation trận cũ)', () => {
  for (const [label, playerId] of Object.entries(PLAYERS)) {
    test(`SM-05 [PROD][${label}]: shotmap (ALL) khớp CHÍNH XÁC field_goals của /statistics`, async ({ request }) => {
      const [{ body: shotmapBody }, { body: statsBody }] = await Promise.all([
        get(request, playerShotmap(EVENT_ID, playerId)),
        get(request, playerStatistics(EVENT_ID, playerId)),
      ]);

      const shotmapAll = shotmapBody.data.periods.find((p: any) => p.period === 'ALL').shots;
      const shotmapTotal = shotmapAll.length;
      const shotmapMade = shotmapAll.filter((s: any) => s.made).length;

      const statsAll = statsBody.data.statistics.find((p: any) => p.period === 'ALL');
      const fg = findStat(statsAll, 'offense', 'field_goals');

      expect(shotmapTotal, `${label}: shotmap total phải khớp field_goals.attempted`).toBe(fg.attempted);
      expect(shotmapMade, `${label}: shotmap made phải khớp field_goals.made`).toBe(fg.made);
    });
  }
});
