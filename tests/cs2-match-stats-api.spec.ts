/**
 * TEST FILE: cs2-match-stats-api.spec.ts
 *
 * JIRA: US-8177 — [API][Esport - CS2][Match detail] Match Stats (Live,
 * Results). Status: READY TO TEST.
 *
 * API: GET /api/v1/csgo/event/:ref_id/home/:home_ref_id/away/:away_ref_id/statistics
 *   -> { code, data: { home_team_id, away_team_id, games: [{ game, gameName,
 *        status_id, live, map, home_score, away_score, winner_team_id,
 *        leaders[], groups[] }] } }
 *   leaders = Performance Overview (most_kills, highest_adr, most_assists,
 *             most_awp_kills, most_first_kills, best_rating).
 *   groups  = Kills / Deaths / Assists tabs (theo map).
 *
 * Tên ticket ghi rõ "(Live, Results)" — nghĩa là API phải trả stats đúng cho
 * CẢ map đã kết thúc (Results) LẪN map đang diễn ra (Live).
 *
 * BUG XÁC NHẬN (2026-12-15, staging): verify trên 4 trận CS2 đang live độc
 * lập — map đã kết thúc (status_id=3) luôn có đầy đủ leaders (6 mục) +
 * groups (kills/deaths/assists), nhưng map ĐANG LIVE (status_id=2, live=true)
 * luôn trả home_score=away_score=0, leaders=[], groups=[] — dù trận đã bắt
 * đầu nhiều phút (quan sát lặp lại sau 3 phút vẫn không đổi). Phần "Live"
 * của tên ticket chưa hoạt động.
 *
 * CHẠY:
 *   npx playwright test tests/cs2-match-stats-api.spec.ts --project=chrome
 */

import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const RESULTS_DIR = path.join(__dirname, '..', 'results');
const SCHEDULED_EVENTS_BASE = 'https://opta-api.uniscore.vn/api/v2/esport/scheduled-events-pagination-v2';
const STATS_BASE = 'https://opta-api.uniscore.vn/api/v1/csgo/event';

function saveJson(filename: string, data: unknown): void {
  if (!fs.existsSync(RESULTS_DIR)) fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(RESULTS_DIR, filename), JSON.stringify(data, null, 2), 'utf-8');
  console.log(`Đã lưu: results/${filename}`);
}

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface GameStat {
  game: number;
  gameName: string;
  status_id: number;
  live: boolean;
  map: { name: string } | null;
  home_score: number;
  away_score: number;
  winner_team_id: string | null;
  leaders: unknown[];
  groups: Array<{ groupName: string }>;
}
interface StatsResponse {
  code: number;
  data: {
    home_team_id: string;
    away_team_id: string;
    games: GameStat[];
  };
}
interface EventSummary {
  id: string;
  homeTeam: { id: string; name: string };
  awayTeam: { id: string; name: string };
  currentGame: number | null;
  status: { type: string };
}

async function getLiveCS2Events(request: any): Promise<EventSummary[]> {
  const date = todayStr();
  const res = await request.get(`${SCHEDULED_EVENTS_BASE}/${date}/locale/VN/type/all?language=en`);
  const body = await res.json();
  const csgoGroup = body.data.otherCompetitions.find((oc: any) => oc.game === 'csgo');
  if (!csgoGroup) return [];

  const competitionIds = csgoGroup.competitions.map((c: any) => c.id).join(',');
  const detailRes = await request.get(
    `${SCHEDULED_EVENTS_BASE}/${date}/locale/VN/type/all?competitionIds=${competitionIds}&language=en`
  );
  const detailBody = await detailRes.json();
  return (detailBody.data.events as EventSummary[]).filter((e) => e.status.type === 'inprogress');
}

async function getStats(request: any, eventId: string, homeId: string, awayId: string): Promise<StatsResponse> {
  const res = await request.get(`${STATS_BASE}/${eventId}/home/${homeId}/away/${awayId}/statistics?language=en`);
  return res.json();
}

test.describe('CS2 Match Stats API (Live, Results) — US-8177', () => {
  test.setTimeout(0);

  test('[1] Map đã kết thúc (Results): statistics trả đầy đủ leaders + groups kills/deaths/assists', async ({ request }) => {
    const liveEvents = await getLiveCS2Events(request);
    expect(liveEvents.length, 'Cần ít nhất 1 trận CS2 đang live trên staging để test').toBeGreaterThan(0);

    const summary: Array<{ eventId: string; teams: string; finishedGames: number[] }> = [];

    for (const ev of liveEvents.slice(0, 3)) {
      const stats = await getStats(request, ev.id, ev.homeTeam.id, ev.awayTeam.id);
      expect(stats.code, `statistics API phải trả code=3 cho event ${ev.id}`).toBe(3);

      const finishedGames = stats.data.games.filter((g) => g.status_id === 3);
      summary.push({
        eventId: ev.id,
        teams: `${ev.homeTeam.name} vs ${ev.awayTeam.name}`,
        finishedGames: finishedGames.map((g) => g.game),
      });

      for (const g of finishedGames) {
        expect(g.leaders.length, `Map ${g.game} (đã kết thúc) của trận ${ev.homeTeam.name} vs ${ev.awayTeam.name} phải có leaders (Performance Overview)`).toBeGreaterThan(0);
        expect(g.groups.length, `Map ${g.game} (đã kết thúc) phải có groups (kills/deaths/assists)`).toBeGreaterThan(0);

        const groupNames = g.groups.map((grp) => grp.groupName);
        console.log(`\n[1] ${ev.homeTeam.name} vs ${ev.awayTeam.name} — map ${g.game} (${g.map?.name}): score=${g.home_score}-${g.away_score}, leaders=${g.leaders.length}, groups=${groupNames.join(',')}`);
      }
    }

    saveJson('cs2-match-stats-results-ok.json', summary);
  });

  test('[2] [BUG] Map đang Live: statistics trả rỗng hoàn toàn (score 0-0, leaders=[], groups=[])', async ({ request }) => {
    const liveEvents = await getLiveCS2Events(request);
    expect(liveEvents.length, 'Cần ít nhất 1 trận CS2 đang live trên staging để test').toBeGreaterThan(0);

    const findings: Array<{
      eventId: string;
      teams: string;
      liveGame: number;
      status_id: number;
      home_score: number;
      away_score: number;
      leadersCount: number;
      groupsCount: number;
    }> = [];

    for (const ev of liveEvents) {
      const stats = await getStats(request, ev.id, ev.homeTeam.id, ev.awayTeam.id);
      const liveGames = stats.data.games.filter((g) => g.live === true);

      for (const g of liveGames) {
        findings.push({
          eventId: ev.id,
          teams: `${ev.homeTeam.name} vs ${ev.awayTeam.name}`,
          liveGame: g.game,
          status_id: g.status_id,
          home_score: g.home_score,
          away_score: g.away_score,
          leadersCount: g.leaders.length,
          groupsCount: g.groups.length,
        });

        console.log(`\n[2] ${ev.homeTeam.name} vs ${ev.awayTeam.name} — map ${g.game} (LIVE): score=${g.home_score}-${g.away_score}, leaders=${g.leaders.length}, groups=${g.groups.length}`);
      }
    }

    saveJson('cs2-match-stats-live-bug-evidence.json', findings);

    expect(findings.length, 'Phải tìm được ít nhất 1 map đang live để kiểm tra phần "Live" của ticket').toBeGreaterThan(0);

    const allEmpty = findings.every((f) => f.leadersCount === 0 && f.groupsCount === 0 && f.home_score === 0 && f.away_score === 0);

    // ASSERTION BÁO HIỆU BUG: xác nhận trên nhiều trận độc lập (4 trận khác
    // nhau lúc khảo sát) — map đang live LUÔN trả rỗng hoàn toàn, không có
    // dấu hiệu cập nhật dù trận đã diễn ra nhiều phút. Tên ticket ghi rõ
    // "(Live, Results)" nên phần Live phải hoạt động. Nếu dev đã fix, ít
    // nhất 1 map live sẽ có leaders/groups và assertion dưới sẽ fail đúng ý
    // nghĩa (báo hiệu cần cập nhật test theo trạng thái đã fix).
    expect.soft(
      allEmpty,
      `[BUG] Mọi map đang LIVE đều trả rỗng hoàn toàn (score 0-0, leaders=[], groups=[]): ${JSON.stringify(findings)}. ` +
        `Theo tên ticket "Match Stats (Live, Results)", phần Live phải có dữ liệu thống kê theo thời gian thực, ` +
        `không chỉ hoạt động cho map đã kết thúc (Results).`
    ).toBe(false);
  });

  test('[3] Cấu trúc response: home_team_id/away_team_id khớp đúng tham số truyền vào', async ({ request }) => {
    const liveEvents = await getLiveCS2Events(request);
    expect(liveEvents.length).toBeGreaterThan(0);

    const ev = liveEvents[0];
    const stats = await getStats(request, ev.id, ev.homeTeam.id, ev.awayTeam.id);

    expect(stats.data.home_team_id, 'home_team_id trong response phải khớp param truyền vào').toBe(ev.homeTeam.id);
    expect(stats.data.away_team_id, 'away_team_id trong response phải khớp param truyền vào').toBe(ev.awayTeam.id);

    console.log(`\n[3] home_team_id=${stats.data.home_team_id} away_team_id=${stats.data.away_team_id} — khớp đúng param`);
  });
});
