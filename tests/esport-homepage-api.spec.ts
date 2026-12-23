/**
 * TEST FILE: esport-homepage-api.spec.ts
 *
 * JIRA: US-7820 — [API][Esport - General][Homepage] Homepage Esports.
 * Status: IN TESTING. Task này CHỈ test tầng API (theo yêu cầu).
 *
 * Story cha: US-7774 — [API|App|Web][Esport - General][Homepage] Homepage
 * Esports (status: REVIEW CODE). Spec theo mô tả story:
 *   - Tabs: All / Live / Finish / Following.
 *   - Danh sách trận group theo giải (logo, tên giải, giai đoạn giải).
 *   - Date picker + calendar, view by time, badge số trận live.
 *   - Match card: trạng thái (FT, G1/G2,...), tỉ số BO1-3-5, highlight team thắng.
 *   - Case không có trận nào -> lấy các trận sắp diễn ra gần nhất.
 *   - Component pin (chỉ App): Tournament/Team Esports của LoL, Dota2, CS2.
 *
 * API bắt được qua network khi mở https://staging.uniscore.vn/en/esport:
 *   - GET /api/v2/esport/event-count?language=en
 *     -> { code, data: { live, games: { csgo, dota2, lol } } }
 *   - GET /api/v2/esport/scheduled-events-pagination-v2/{date}/locale/{loc}/type/{type}?language=en
 *     -> { code, data: { events[], topMatches[], otherCompetitions[], pagination } }
 *     type quan sát được trên UI: all | live | upcoming | finished
 *   - GET /api/v2/sport/esport/categories?language=en          -> 404 (route not found)
 *   - GET /api/v2/esport/competition/top-leagues?language=en   -> 404 (route not found)
 *
 * CHẠY:
 *   npx playwright test tests/esport-homepage-api.spec.ts --project=chrome
 */

import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const RESULTS_DIR = path.join(__dirname, '..', 'results');
const BASE = 'https://opta-api.uniscore.vn/api/v2/esport';

function saveJson(filename: string, data: unknown): void {
  if (!fs.existsSync(RESULTS_DIR)) fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(RESULTS_DIR, filename), JSON.stringify(data, null, 2), 'utf-8');
  console.log(`Đã lưu: results/${filename}`);
}

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface OtherCompetition {
  id: string;
  game: string;
  match_count: number;
  match_live_count: number;
}
interface ScheduledEventsResponse {
  code: number;
  data: {
    events: unknown[];
    topMatches: unknown[];
    otherCompetitions: OtherCompetition[];
    pagination: { page: number; size: number; hasNextPage: boolean; total: number };
  };
}

async function getScheduledEvents(request: any, date: string, type: string): Promise<ScheduledEventsResponse> {
  const res = await request.get(`${BASE}/scheduled-events-pagination-v2/${date}/locale/VN/type/${type}?language=en`);
  return res.json();
}

test.describe('Esport Homepage API — US-7820', () => {
  test.setTimeout(0);

  test('[1] event-count: trả đúng cấu trúc live + breakdown theo game (lol/dota2/csgo)', async ({ request }) => {
    const res = await request.get(`${BASE}/event-count?language=en`);
    expect(res.status()).toBe(200);

    const body = await res.json();
    expect(body.code, 'event-count phải trả code=1').toBe(1);
    expect(typeof body.data.live, 'data.live phải là number').toBe('number');
    expect(body.data.games, 'data.games phải có đủ 3 game').toMatchObject({
      csgo: expect.any(Number),
      dota2: expect.any(Number),
      lol: expect.any(Number),
    });

    const sumGames = body.data.games.csgo + body.data.games.dota2 + body.data.games.lol;
    expect(sumGames, `Tổng live theo từng game (${sumGames}) phải khớp data.live (${body.data.live})`).toBe(body.data.live);

    saveJson('esport-homepage-event-count.json', body);
    console.log(`\n[1] event-count: live=${body.data.live} games=${JSON.stringify(body.data.games)}`);
  });

  test('[2] scheduled-events type=all: cấu trúc đúng + otherCompetitions group theo game có logo/tên/match_count', async ({ request }) => {
    const date = todayStr();
    const body = await getScheduledEvents(request, date, 'all');

    expect(body.code, 'type=all phải trả code=1').toBe(1);
    expect(Array.isArray(body.data.events)).toBe(true);
    expect(Array.isArray(body.data.topMatches)).toBe(true);
    expect(Array.isArray(body.data.otherCompetitions)).toBe(true);
    expect(body.data.otherCompetitions.length, 'phải có ít nhất 1 game trong otherCompetitions').toBeGreaterThan(0);

    for (const oc of body.data.otherCompetitions) {
      expect(['lol', 'dota2', 'csgo'], `game "${oc.game}" phải thuộc 3 game trong scope`).toContain(oc.game);
      expect(oc.match_count, `match_count của ${oc.game} phải >= 0`).toBeGreaterThanOrEqual(0);
      expect(oc.match_live_count, `match_live_count của ${oc.game} phải >= 0`).toBeGreaterThanOrEqual(0);
      expect(oc.match_live_count, `match_live_count không được vượt quá match_count cho ${oc.game}`).toBeLessThanOrEqual(oc.match_count);
    }

    saveJson('esport-homepage-scheduled-all.json', body);
    console.log(`\n[2] type=all (${date}): otherCompetitions=${body.data.otherCompetitions.map((o) => `${o.game}(${o.match_live_count}/${o.match_count})`).join(', ')}`);
  });

  test('[3] [NGHI VẤN BUG] type=live không khớp số liệu live thật so với event-count và type=all', async ({ request }) => {
    const date = todayStr();

    const countBody = await (await request.get(`${BASE}/event-count?language=en`)).json();
    const allBody = await getScheduledEvents(request, date, 'all');
    const liveBody = await getScheduledEvents(request, date, 'live');

    const liveTotalFromCount = countBody.data.live;
    const liveTotalFromAll = allBody.data.otherCompetitions.reduce((s: number, oc: OtherCompetition) => s + oc.match_live_count, 0);
    const liveTotalFromLiveType = liveBody.data.otherCompetitions.reduce((s: number, oc: OtherCompetition) => s + oc.match_live_count, 0);

    saveJson('esport-homepage-live-mismatch.json', {
      date,
      eventCountLive: liveTotalFromCount,
      liveSumFromTypeAll: liveTotalFromAll,
      liveSumFromTypeLive: liveTotalFromLiveType,
      typeAllOtherCompetitions: allBody.data.otherCompetitions,
      typeLiveOtherCompetitions: liveBody.data.otherCompetitions,
    });

    console.log(`\n[3] event-count.live=${liveTotalFromCount} | sum(type=all)=${liveTotalFromAll} | sum(type=live)=${liveTotalFromLiveType}`);
    console.log(`[3] type=all otherCompetitions: ${JSON.stringify(allBody.data.otherCompetitions.map((o: OtherCompetition) => ({ game: o.game, live: o.match_live_count, total: o.match_count })))}`);
    console.log(`[3] type=live otherCompetitions: ${JSON.stringify(liveBody.data.otherCompetitions.map((o: OtherCompetition) => ({ game: o.game, live: o.match_live_count, total: o.match_count })))}`);

    // ASSERTION BÁO HIỆU BUG: tổng match_live_count lấy từ type=all (và từ
    // event-count) phải khớp với dữ liệu khi lọc riêng type=live. Quan sát
    // thực tế trên staging (2026-12-15): event-count báo live=6~7 (csgo 5,
    // dota2 1~2), nhưng gọi type=live lại chỉ trả 1 game (dota2) với
    // match_live_count=0 — tức là bị mất toàn bộ trận live của csgo và cả
    // dota2 cũng sai số. Nếu dev đã fix, assertion dưới sẽ pass.
    expect.soft(
      liveTotalFromLiveType,
      `[NGHI VẤN BUG] type=live trả tổng match_live_count=${liveTotalFromLiveType}, không khớp event-count.live=${liveTotalFromCount} ` +
        `và không khớp tổng live tính từ type=all=${liveTotalFromAll}. Dữ liệu chi tiết: ${JSON.stringify(liveBody.data.otherCompetitions)}`
    ).toBe(liveTotalFromCount);
  });

  test('[4] [BUG] Route bị 404: GET /sport/esport/categories và /esport/competition/top-leagues', async ({ request }) => {
    const categoriesRes = await request.get('https://opta-api.uniscore.vn/api/v2/sport/esport/categories?language=en');
    const topLeaguesRes = await request.get(`${BASE}/competition/top-leagues?language=en`);

    saveJson('esport-homepage-404-routes.json', {
      categories: { url: categoriesRes.url(), status: categoriesRes.status(), body: await categoriesRes.json().catch(() => null) },
      topLeagues: { url: topLeaguesRes.url(), status: topLeaguesRes.status(), body: await topLeaguesRes.json().catch(() => null) },
    });

    console.log(`\n[4] GET /sport/esport/categories -> HTTP ${categoriesRes.status()}`);
    console.log(`[4] GET /esport/competition/top-leagues -> HTTP ${topLeaguesRes.status()}`);

    // ASSERTION BÁO HIỆU BUG: 2 API này được chính frontend gọi khi load
    // trang https://staging.uniscore.vn/en/esport (bắt qua network thật),
    // tương ứng với mục "top leagues" / "all leagues" trên UI — nhưng route
    // backend không tồn tại (HTTP 404 "Cannot GET..."). Nếu dev đã deploy
    // đúng route, các assertion dưới sẽ pass (đổi sang .toBe(200)).
    expect.soft(categoriesRes.status(), '[BUG] Route /sport/esport/categories bị 404 dù frontend đang gọi tới').toBe(200);
    expect.soft(topLeaguesRes.status(), '[BUG] Route /esport/competition/top-leagues bị 404 dù frontend đang gọi tới').toBe(200);
  });

  test('[5] Case không có trận nào -> fallback lấy trận sắp diễn ra gần nhất (theo Figma)', async ({ request }) => {
    // Chọn 1 ngày xa trong tương lai, nhiều khả năng không có lịch thi đấu,
    // để verify API có cơ chế fallback trả trận gần nhất theo đúng spec story,
    // thay vì trả rỗng hoàn toàn không có gợi ý gì.
    const farFutureDate = '2027-06-15';
    const body = await getScheduledEvents(request, farFutureDate, 'all');

    saveJson('esport-homepage-empty-fallback.json', { date: farFutureDate, response: body });

    const hasAnyData =
      body.data.events.length > 0 || body.data.topMatches.length > 0 || body.data.otherCompetitions.length > 0;

    console.log(`\n[5] date=${farFutureDate}: events=${body.data.events.length} topMatches=${body.data.topMatches.length} otherCompetitions=${body.data.otherCompetitions.length}`);

    // Ghi nhận hành vi thực tế (không fail cứng vì đây là quan sát, không
    // phải assertion chắc chắn đúng/sai — cần đối chiếu thêm với BE/Figma để
    // biết liệu "fallback trận sắp tới" được xử lý ở BE hay ở FE).
    if (!hasAnyData) {
      console.log('[5] LƯU Ý: API trả rỗng hoàn toàn cho ngày xa tương lai, không thấy cơ chế fallback ở tầng API — cần xác nhận lại fallback có xử lý ở FE hay không.');
    }
  });
});
