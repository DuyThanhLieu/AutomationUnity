/**
 * US-4996 — UAT trên production. So sánh player trong Match Detail / Box Score / Pop-up Player.
 * 2 endpoint:
 *   GET /event/:eventId/players/compare/list — danh sách toàn bộ cầu thủ 2 đội trong trận
 *   GET /event/:eventId/players/:playerId/compare — thống kê chi tiết 1 cầu thủ để so sánh
 *
 * Đã PASS 6/6 trên staging (opta-api.uniscore.vn, xem 01-player-compare.spec.ts) — file này lặp
 * lại đúng 6 test case đó trên domain PRODUCTION để UAT trước khi đóng task.
 *
 * DOMAIN PRODUCTION: api.uni-score.com (khác domain staging opta-api.uniscore.vn). Đã verify thủ
 * công (2026-11-04): cùng eventId mẫu trong comment Jira (cq0afmx3s4zpw78, Pistons vs Raptors
 * 16/10/2026) tồn tại trên production với data KHỚP ĐÚNG staging — ví dụ Malachi Smith: FT 4/5
 * (80.0%), 2PT 4/11 (36.4%), 3PT 4/7 (57.1%) — y hệt số liệu đã report trên Jira comment
 * 2026-11-02.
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

const compareList = (eventId: string) => `/event/${eventId}/players/compare/list`;
const playerCompare = (eventId: string, playerId: string) => `/event/${eventId}/players/${playerId}/compare`;
const eventDetail = (eventId: string) => `/event/${eventId}`;

/** Mẫu trong comment Jira US-4996 — cùng data đã test trên staging. */
const SAMPLE = {
  eventId: 'cq0afmx3s4zpw78',
  playerId: '4m9apbx355bn2ed', // Malachi Smith
};

test.describe('US-4996 · UAT production · player compare · response cơ bản', () => {
  test('LPC-01 [PROD]: compare/list mẫu Jira → 200, confirmed=true, home/away đều có player', async ({ request }) => {
    const { status, body } = await get(request, compareList(SAMPLE.eventId));
    expect(status).toBe(200);
    expect(body.data.confirmed).toBe(true);
    expect(Array.isArray(body.data.home)).toBe(true);
    expect(Array.isArray(body.data.away)).toBe(true);
    expect(body.data.home.length).toBeGreaterThan(0);
    expect(body.data.away.length).toBeGreaterThan(0);
  });

  test('LPC-02 [PROD]: compare 1 player mẫu Jira → 200, statistics đầy đủ, made/attempted khớp value', async ({ request }) => {
    const { status, body } = await get(request, playerCompare(SAMPLE.eventId, SAMPLE.playerId));
    expect(status).toBe(200);
    expect(body.data.player.id).toBe(SAMPLE.playerId);
    expect(body.data.statistics.length).toBeGreaterThan(0);
    for (const s of body.data.statistics) {
      if (s.made !== null && s.attempted) {
        const calc = Math.round((s.made / s.attempted) * 1000) / 10;
        expect(Math.abs(calc - s.value), `${s.name}: calc=${calc} value=${s.value}`).toBeLessThanOrEqual(0.5);
      }
    }
  });

  test('LPC-03 [PROD]: eventId không hợp lệ → error_code 40001', async ({ request }) => {
    const { body } = await get(request, compareList('INVALID'));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40001);
    expect(body.data).toBeNull();
  });

  test('LPC-04 [PROD]: playerId không hợp lệ → error_code 40002', async ({ request }) => {
    const { body } = await get(request, playerCompare(SAMPLE.eventId, 'INVALID'));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40002);
    expect(body.data).toBeNull();
  });
});

test.describe('US-4996 · UAT production · player compare · tính đúng đắn dữ liệu', () => {
  test('LPC-05 [PROD]: player.team_id trong compare khớp homeTeam.id hoặc awayTeam.id của event detail', async ({ request }) => {
    const [{ body: eventBody }, { body: compareBody }] = await Promise.all([
      get(request, eventDetail(SAMPLE.eventId)),
      get(request, playerCompare(SAMPLE.eventId, SAMPLE.playerId)),
    ]);
    const { homeTeam, awayTeam } = eventBody.data.event;
    const teamId = compareBody.data.player.team_id;
    expect([homeTeam.id, awayTeam.id]).toContain(teamId);
  });

  test('LPC-06 [PROD]: toàn bộ roster compare/list có cấu trúc hợp lệ (id, name) cho cả 2 đội', async ({ request }) => {
    const { body } = await get(request, compareList(SAMPLE.eventId));
    expect(body.data.home.length).toBeGreaterThan(0);
    expect(body.data.away.length).toBeGreaterThan(0);
    for (const p of [...body.data.home, ...body.data.away]) {
      expect(p.player).toHaveProperty('id');
      expect(p.player).toHaveProperty('name');
    }
  });

  test('LPC-07 [PROD]: data production khớp đúng staging (Malachi Smith: FT 4/5, 2PT 4/11, 3PT 4/7)', async ({ request }) => {
    const { body } = await get(request, playerCompare(SAMPLE.eventId, SAMPLE.playerId));
    const byName = Object.fromEntries(body.data.statistics.map((s: any) => [s.name, s]));
    expect(byName.free_throws.display).toBe('4/5');
    expect(byName.free_throws.value).toBeCloseTo(80.0, 0);
    expect(byName.two_pointers.display).toBe('4/11');
    expect(byName.two_pointers.value).toBeCloseTo(36.4, 0);
    expect(byName.three_pointers.display).toBe('4/7');
    expect(byName.three_pointers.value).toBeCloseTo(57.1, 0);
  });
});
