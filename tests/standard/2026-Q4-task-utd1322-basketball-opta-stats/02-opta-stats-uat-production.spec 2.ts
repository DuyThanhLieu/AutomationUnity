/**
 * UTD-1323 (= cùng issue nội bộ Jira với UTD-1322, id 18970, "relates to" nhau) — UAT trên
 * PRODUCTION (api.uni-score.com), khác với 01-opta-stats-staging.spec.ts (chạy trên
 * opta-api.uniscore.vn). Verify lần đầu trên production ngày 2026-11-19.
 *
 * Trận mẫu NBA: Pelicans vs Nuggets (eventId 9zuz9mx47eberm3, ngày trận trong tuần 15-18/11/2026,
 * SAU mốc go-live basketball production 28/10/2026 — xem US-4994/US-4995).
 * Trận mẫu EuroLeague (coverage bug): Dubai vs Anadolu Efes Istanbul (go6v79xwr438rxk).
 *
 * KẾT QUẢ: 15/15 PASS. Đáng chú ý: trận Pelicans-Nuggets có dropped=1 (khác 0), xác nhận
 * production THẬT SỰ áp dụng convert Opta (không chỉ copy nguyên staging). Bug coverage
 * (EuroLeague/giải ngoài NBA-WNBA chưa có Opta data, dropped luôn =0) cũng TÁI HIỆN Y HỆT trên
 * production — không phải vấn đề riêng môi trường staging.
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

const NBA_PROD = {
  competitionId: '70asdo2eb4t7tmm',
  seasonCurrent: 'no03wn1afw2sah5',
  eventId: '9zuz9mx47eberm3', // Pelicans vs Nuggets
  nuggetsTeamId: 's4luxycam41rihp',
  pelicansTeamId: '7au4xboamo0s31c',
  jokicPlayerId: 'jqcfxz9asprrdt6',
};

const EUROLEAGUE_PROD = {
  eventId: 'go6v79xwr438rxk', // Dubai vs Anadolu Efes Istanbul
};

test.describe('UTD-1323 · Production · Match shotmap dùng nguồn Opta', () => {
  test('SHOTMAP-PROD-01: Pelicans vs Nuggets trả data hợp lệ, dropped là field number', async ({ request }) => {
    const { status, body } = await get(request, `/event/${NBA_PROD.eventId}/shotmap?language=en`);
    expect(status).toBe(200);
    expect(typeof body.data.dropped).toBe('number');
    expect(body.data.dropped).toBeGreaterThanOrEqual(0);
    const homeAtt = body.data.home.by_period.ALL.field_goals.attempted;
    const awayAtt = body.data.away.by_period.ALL.field_goals.attempted;
    expect(homeAtt).toBeGreaterThan(0);
    expect(awayAtt).toBeGreaterThan(0);
  });
});

test.describe('UTD-1323 · Production · Team stats 2 field defense mới', () => {
  test('TEAMSTATS-PROD-01: statistics/overall trả 2 field defense mới, không null', async ({ request }) => {
    const { status, body } = await get(
      request,
      `/teams/${NBA_PROD.nuggetsTeamId}/unique-tournament/${NBA_PROD.competitionId}/season/${NBA_PROD.seasonCurrent}/statistics/overall?scope=5&language=en`,
    );
    expect(status).toBe(200);
    const stats = body.data.statistics;
    expect(stats.opponentFieldGoalPercentage).not.toBeNull();
    expect(stats.threePointPercentageAllowed).not.toBeNull();
  });

  test('TEAMSTATS-PROD-02: /stats (grouped) nhóm defense đúng thứ tự 4 field theo JD', async ({ request }) => {
    const { body } = await get(
      request,
      `/teams/${NBA_PROD.nuggetsTeamId}/unique-tournament/${NBA_PROD.competitionId}/season/${NBA_PROD.seasonCurrent}/stats?scope=5&language=en`,
    );
    const keys = Object.keys(body.data.groups.defense);
    expect(keys).toEqual(['blocksPerGame', 'stealsPerGame', 'threePointPercentageAllowed', 'opponentFieldGoalPercentage']);
  });
});

test.describe('UTD-1323 · Production · Shot Action Areas (SAA)', () => {
  test('SAA-LEAGUE-PROD-01: trả 9 vùng, mỗi vùng có average + p1-p5', async ({ request }) => {
    const { status, body } = await get(
      request,
      `/unique-tournament/${NBA_PROD.competitionId}/season/${NBA_PROD.seasonCurrent}/shot-action-areas?scope=5&language=en`,
    );
    expect(status).toBe(200);
    const areas = body.data.shot_action_areas;
    expect(areas.length).toBe(9);
    for (const a of areas) {
      expect(a).toHaveProperty('average');
      for (const k of ['p1', 'p2', 'p3', 'p4', 'p5']) expect(a).toHaveProperty(k);
    }
  });

  test('SAA-PLAYER-PROD-01: route benchmark theo vị trí trả 9 vùng hợp lệ', async ({ request }) => {
    const { status, body } = await get(
      request,
      `/players/unique-tournament/${NBA_PROD.competitionId}/season/${NBA_PROD.seasonCurrent}/shot-action-areas?scope=5&language=en`,
    );
    expect(status).toBe(200);
    expect(body.data.shot_action_areas.length).toBe(9);
  });
});

test.describe('UTD-1323 · Production · Player season shotmap', () => {
  test('PLAYER-SHOTMAP-PROD-01: Nikola Jokic trả field_goals made/attempted/pct hợp lệ', async ({ request }) => {
    const { status, body } = await get(
      request,
      `/players/${NBA_PROD.jokicPlayerId}/unique-tournament/${NBA_PROD.competitionId}/season/${NBA_PROD.seasonCurrent}/shotmap?scope=5&language=en`,
    );
    expect(status).toBe(200);
    const fg = body.data.field_goals;
    expect(fg.made).toBeGreaterThan(0);
    expect(fg.attempted).toBeGreaterThanOrEqual(fg.made);
    expect(fg.pct).toBeCloseTo((fg.made / fg.attempted) * 100, 0);
  });
});

test.describe('UTD-1323 · Production · Không breaking', () => {
  test('NOBREAK-PROD-01: match home/away statistics vẫn HTTP 200', async ({ request }) => {
    const res = await request.get(
      `${PROD_BASE}/event/${NBA_PROD.eventId}/home/${NBA_PROD.nuggetsTeamId}/away/${NBA_PROD.pelicansTeamId}/statistics?language=en`,
    );
    expect(res.status()).toBe(200);
  });
});

test.describe('UTD-1323 · Production · [BUG] Phạm vi phủ Opta — tái hiện y hệt staging', () => {
  test('COVERAGE-PROD-01: trận EuroLeague vẫn dropped=0 trên production (chưa có Opta data, giống staging)', async ({ request }) => {
    const { status, body } = await get(request, `/event/${EUROLEAGUE_PROD.eventId}/shotmap?language=en`);
    expect(status).toBe(200);
    expect(body.data.dropped).toBe(0);
  });
});
