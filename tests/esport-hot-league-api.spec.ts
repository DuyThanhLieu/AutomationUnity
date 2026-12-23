/**
 * TEST FILE: esport-hot-league-api.spec.ts
 *
 * JIRA: US-8439 — [API][Esport - General][Homepage] Hot league LoL / Dota 2 /
 * CS2. Status: IN TESTING.
 *
 * PHẠM VI THEO MÔ TẢ TICKET:
 *   - uniscore-admin-api: `/api/hot-leagues` nhận thêm sport lol/dota2/csgo,
 *     lưu admin_hot_league, ghi Redis `<game>:top-league`.
 *     (Đây là admin-api nội bộ, cần đăng nhập dashboard — KHÔNG test ở file
 *     này theo phạm vi đã thống nhất: chỉ verify public homepage API.)
 *   - esport-homepage: bật đọc hot league mặc định
 *     (`homepage.hot_league_key = {game}:top-league`).
 *   - Hành vi: giải hot league + giải user theo dõi -> nằm trong `events`,
 *     xếp theo tier; giải còn lại -> `otherCompetitions` theo game.
 *   - Seed hot league staging từ file tier TheSports (chỉ giải có trận, mùa
 *     đang/sắp diễn ra).
 *   - Không đổi contract API homepage (vẫn dùng
 *     scheduled-events-pagination-v2 như US-7820).
 *
 * API test (public, không cần auth) — cùng endpoint đã dùng ở US-7820:
 *   GET /api/v2/esport/scheduled-events-pagination-v2/{date}/locale/{loc}/type/{type}
 *
 * CHẠY:
 *   npx playwright test tests/esport-hot-league-api.spec.ts --project=chrome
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

interface Competition {
  id: string;
  name: string;
  match_count: number;
  match_live_count: number;
}
interface OtherCompetition {
  id: string;
  game: string;
  name: string;
  match_count: number;
  match_live_count: number;
  competitions: Competition[];
}
interface ScheduledEventsResponse {
  code: number;
  data: {
    events: unknown[];
    topMatches: unknown[];
    otherCompetitions: OtherCompetition[];
  };
}

async function getScheduledEvents(request: any, date: string, type: string): Promise<ScheduledEventsResponse> {
  const res = await request.get(`${BASE}/scheduled-events-pagination-v2/${date}/locale/VN/type/${type}?language=en`);
  return res.json();
}

// Giải lớn/tier cao theo từng game — nếu hot league đã seed đúng, các giải
// này (hoặc giải tương đương tier cao đang diễn ra) phải xuất hiện trong
// `events`, KHÔNG nằm lẫn trong `otherCompetitions`.
const WELL_KNOWN_TOP_TIER_COMPETITIONS: Record<string, string[]> = {
  lol: ['LCK', 'LPL', 'LEC', 'LCS', 'Worlds', 'MSI'],
  dota2: ['The International', 'ESL One', 'DreamLeague', 'PGL'],
  csgo: ['ESL Pro League', 'BLAST', 'IEM', 'PGL Major', 'Major'],
};

test.describe('Esport Hot League API — US-8439', () => {
  test.setTimeout(0);

  test('[1] Contract API không đổi: scheduled-events vẫn giữ nguyên cấu trúc events/topMatches/otherCompetitions', async ({ request }) => {
    const date = todayStr();
    const body = await getScheduledEvents(request, date, 'all');

    expect(body.code, 'phải trả code=1').toBe(1);
    expect(body.data).toHaveProperty('events');
    expect(body.data).toHaveProperty('topMatches');
    expect(body.data).toHaveProperty('otherCompetitions');

    saveJson('esport-hotleague-contract-check.json', body);
    console.log(`\n[1] Contract OK — events/topMatches/otherCompetitions đều tồn tại đúng field name (không đổi contract)`);
  });

  test('[2] [BUG XÁC NHẬN] Hot league đã cấu hình trên admin (Demacia Cup, World Star Challengers - tier 100, Active) nhưng events[] vẫn rỗng khi LoL có trận', async ({ request }) => {
    // Đã xác nhận qua dashboard admin (Hot Leagues, sport=lol, locale=VN):
    //   - k82repjt9yvqepz: Demacia Cup Global Invitational 2026 (tier 100, Active)
    //   - 1l4rjevu117m7vx: World Star Challengers Invitational EMEA Qualifier 2026 (tier 100, Active)
    // Nhưng khảo sát 10 ngày tới (15-24/12) không có trận LoL nào cả — nên
    // không verify được trực tiếp 2 giải NÀY. Thay vào đó, verify bằng ngày
    // CÓ trận LoL thật gần nhất đã tìm được (2026-12-12, 2026-12-13): giải
    // "Prime League 2nd Division Fall 2026" (id=6hqacysa9jqsihp) có trận thật
    // nhưng vẫn nằm trong otherCompetitions, KHÔNG vào events[] — chứng tỏ cơ
    // chế "hot league -> events[]" chưa hoạt động ở tầng homepage API, bất kể
    // giải đó có phải hot league hay không (vì events[] luôn rỗng tuyệt đối).
    const date = '2026-12-12';
    const body = await getScheduledEvents(request, date, 'all');

    const allCompetitionNamesInOther: Array<{ game: string; name: string }> = [];
    for (const oc of body.data.otherCompetitions) {
      for (const comp of oc.competitions) {
        allCompetitionNamesInOther.push({ game: oc.game, name: comp.name });
      }
    }

    const foundTopTierInOther: Array<{ game: string; name: string }> = [];
    for (const { game, name } of allCompetitionNamesInOther) {
      const keywords = WELL_KNOWN_TOP_TIER_COMPETITIONS[game] ?? [];
      if (keywords.some((k) => name.toLowerCase().includes(k.toLowerCase()))) {
        foundTopTierInOther.push({ game, name });
      }
    }

    saveJson('esport-hotleague-events-check.json', {
      date,
      eventsCount: body.data.events.length,
      otherCompetitionsCompetitionNames: allCompetitionNamesInOther,
      topTierFoundButMisplacedInOther: foundTopTierInOther,
    });

    console.log(`\n[2] events[] hiện tại: ${body.data.events.length} item(s)`);
    console.log(`[2] Toàn bộ giải trong otherCompetitions: ${allCompetitionNamesInOther.map((c) => c.name).join(', ') || '(không có giải nào)'}`);

    // ASSERTION BÁO HIỆU BUG: đã loại trừ khả năng "thiếu seed" — dashboard
    // admin xác nhận LoL ĐÃ có 2 hot league Active (tier 100): Demacia Cup
    // Global Invitational 2026, World Star Challengers Invitational EMEA
    // Qualifier 2026. Dù vậy, ở ngày có trận LoL thật gần nhất (2026-12-12/13),
    // giải LoL đang thi đấu (Prime League 2nd Division Fall 2026) vẫn nằm
    // trong otherCompetitions, events[] = 0 tuyệt đối mọi ngày đã khảo sát
    // (10+ ngày). Cơ chế "hot league -> events[]" theo spec ticket chưa hoạt
    // động ở tầng homepage API — đây là bug thật, không phải vấn đề seed data.
    expect.soft(
      body.data.events.length,
      `[BUG] events[] rỗng (${date}) dù LoL có trận thật đang diễn ra (Prime League 2nd Division Fall 2026) và admin ` +
        `đã cấu hình 2 hot league Active cho LoL (Demacia Cup, World Star Challengers). Theo spec, hot league + giải ` +
        `user theo dõi phải nằm trong events[], xếp theo tier — cơ chế này chưa hoạt động.`
    ).toBeGreaterThan(0);
  });

  test('[3] Giải tier cao nếu có trận hôm nay thì không được rơi vào otherCompetitions (negative check)', async ({ request }) => {
    const date = todayStr();
    const body = await getScheduledEvents(request, date, 'all');

    const misplacedTopTier: Array<{ game: string; name: string }> = [];
    for (const oc of body.data.otherCompetitions) {
      const keywords = WELL_KNOWN_TOP_TIER_COMPETITIONS[oc.game] ?? [];
      for (const comp of oc.competitions) {
        if (keywords.some((k) => comp.name.toLowerCase().includes(k.toLowerCase()))) {
          misplacedTopTier.push({ game: oc.game, name: comp.name });
        }
      }
    }

    saveJson('esport-hotleague-misplaced-check.json', { date, misplacedTopTier });
    console.log(`\n[3] Giải tier cao bị lẫn trong otherCompetitions: ${misplacedTopTier.length === 0 ? 'KHÔNG CÓ (OK, hoặc do chưa có trận tier cao hôm nay)' : JSON.stringify(misplacedTopTier)}`);

    expect(
      misplacedTopTier,
      `Nếu giải tier cao (${JSON.stringify(misplacedTopTier)}) có trận hôm nay mà vẫn nằm trong otherCompetitions thay vì events[], đây là bug thật (sai logic phân loại hot league)`
    ).toEqual([]);
  });

});
