/**
 * US-4993 — GET /event/:eventId/players/:playerId/heatmap
 * Tab Heatmap trong Match Detail / Box Score / Pop-up Player — trả danh sách
 * điểm bắn (x/y) đã GỘP theo tọa độ, mỗi điểm có made/missed count, theo
 * từng period (ALL, Q1-Q4). Khác US-4994 shotmap (từng shot riêng lẻ, có
 * clock/assisted) — heatmap là bản tổng hợp cùng nguồn dữ liệu.
 *
 * Staging route mẫu (comment Jira US-4996, truong nv, 2026-10-20 — route dùng
 * chung cho cả US-4993/4994/4995/4996, cùng event/player mẫu):
 *   https://opta-api.uniscore.vn/api/v2/basketball/event/cq0afmx3s4zpw78/players/4m9apbx355bn2ed/heatmap
 *
 * KNOWN LIMITATION (giống US-4994, không phải bug — xem comment Jira
 * US-4757, truong nv, 2026-10-19): heatmap dùng CHUNG nguồn dữ liệu với
 * shotmap, nên cũng mang theo giới hạn "không đủ data" đã được dev xác nhận
 * (sofascore-style: chỉ report điểm ghi bàn/miss có tọa độ, không phải toàn
 * bộ field goal attempts trong box score). Verify (2026-10-31): heatmap tổng
 * made/missed KHỚP CHÍNH XÁC với shotmap cùng player/trận (cả 2 đều cùng bị
 * giới hạn như nhau, nên nhất quán với nhau dù ít hơn /statistics):
 *   - Malachi Smith: heatmap made=5 missed=6 (total 11) = shotmap 11 shot, 5 made
 *   - Jalen Duren:    heatmap made=4 missed=2 (total 6)  = shotmap 6 shot, 4 made
 *
 * CHỈ ĐỊNH DOMAIN: file này LUÔN gọi domain staging chính xác từ comment Jira
 * (opta-api.uniscore.vn).
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const STAGING_BASE = 'https://opta-api.uniscore.vn/api/v2/basketball';

async function get(request: APIRequestContext, path: string) {
  const res = await request.get(`${STAGING_BASE}${path}`);
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // body không phải JSON — caller tự xử lý
  }
  return { status: res.status(), body: json };
}

const playerHeatmap = (eventId: string, playerId: string) => `/event/${eventId}/players/${playerId}/heatmap`;
const playerShotmap = (eventId: string, playerId: string) => `/event/${eventId}/players/${playerId}/shotmap`;

const EVENT_ID = 'cq0afmx3s4zpw78';
const PLAYERS = {
  malachiSmith: '4m9apbx355bn2ed',
  jalenDuren: '1ztvuxx7o0mr5s2',
};

function sumMadeMissed(periodData: any) {
  return periodData.shot_action.reduce(
    (acc: { made: number; missed: number }, a: any) => ({ made: acc.made + a.made, missed: acc.missed + a.missed }),
    { made: 0, missed: 0 }
  );
}

test.describe('US-4993 · player heatmap tab · response cơ bản', () => {
  test('HM-01: mẫu Jira → 200, đủ period ALL/Q1-Q4, mỗi điểm có x/y/made/missed', async ({ request }) => {
    const { status, body } = await get(request, playerHeatmap(EVENT_ID, PLAYERS.malachiSmith));
    expect(status).toBe(200);
    const periodNames = body.data.periods.map((p: any) => p.period);
    expect(periodNames).toEqual(['ALL', 'Q1', 'Q2', 'Q3', 'Q4']);
    const allActions = body.data.periods.find((p: any) => p.period === 'ALL').shot_action;
    expect(allActions.length).toBeGreaterThan(0);
    for (const a of allActions) {
      expect(a).toHaveProperty('x');
      expect(a).toHaveProperty('y');
      expect(typeof a.made).toBe('number');
      expect(typeof a.missed).toBe('number');
    }
  });

  test('HM-02: eventId không hợp lệ → error_code 40001', async ({ request }) => {
    const { body } = await get(request, playerHeatmap('INVALID', PLAYERS.malachiSmith));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40001);
    expect(body.data).toBeNull();
  });

  test('HM-03: playerId không hợp lệ → error_code 40002', async ({ request }) => {
    const { body } = await get(request, playerHeatmap(EVENT_ID, 'INVALID'));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40002);
    expect(body.data).toBeNull();
  });
});

test.describe('US-4993 · player heatmap tab · tính nhất quán dữ liệu', () => {
  test('HM-04: tổng made/missed Q1+Q2+Q3+Q4 khớp CHÍNH XÁC period ALL', async ({ request }) => {
    const { body } = await get(request, playerHeatmap(EVENT_ID, PLAYERS.malachiSmith));
    const allPeriod = body.data.periods.find((p: any) => p.period === 'ALL');
    const quarters = body.data.periods.filter((p: any) => ['Q1', 'Q2', 'Q3', 'Q4'].includes(p.period));

    const allSum = sumMadeMissed(allPeriod);
    const qSum = quarters.reduce(
      (acc: { made: number; missed: number }, p: any) => {
        const s = sumMadeMissed(p);
        return { made: acc.made + s.made, missed: acc.missed + s.missed };
      },
      { made: 0, missed: 0 }
    );
    expect(qSum.made).toBe(allSum.made);
    expect(qSum.missed).toBe(allSum.missed);
  });

  for (const [label, playerId] of Object.entries(PLAYERS)) {
    test(`HM-05 [${label}]: tổng made+missed trong heatmap PHẢI khớp CHÍNH XÁC shotmap cùng player/trận`, async ({ request }) => {
      const [{ body: heatmapBody }, { body: shotmapBody }] = await Promise.all([
        get(request, playerHeatmap(EVENT_ID, playerId)),
        get(request, playerShotmap(EVENT_ID, playerId)),
      ]);

      const heatmapAll = heatmapBody.data.periods.find((p: any) => p.period === 'ALL');
      const { made: heatmapMade, missed: heatmapMissed } = sumMadeMissed(heatmapAll);

      const shotmapAll = shotmapBody.data.periods.find((p: any) => p.period === 'ALL').shots;
      const shotmapMade = shotmapAll.filter((s: any) => s.made).length;
      const shotmapMissed = shotmapAll.filter((s: any) => !s.made).length;

      expect(heatmapMade, `${label}: made phải khớp shotmap`).toBe(shotmapMade);
      expect(heatmapMissed, `${label}: missed phải khớp shotmap`).toBe(shotmapMissed);
    });
  }

  test('HM-06: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const first = await get(request, playerHeatmap(EVENT_ID, PLAYERS.malachiSmith));
    const second = await get(request, playerHeatmap(EVENT_ID, PLAYERS.malachiSmith));
    expect(second.body.data).toEqual(first.body.data);
  });
});
