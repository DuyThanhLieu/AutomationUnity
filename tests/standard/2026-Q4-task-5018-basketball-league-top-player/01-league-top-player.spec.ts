/**
 * US-5018 — GET /unique-tournament/:competitionId/season/:seasonId/top-players/overall
 * Tab "Top Player" trên League Detail — trả bảng xếp hạng player theo từng
 * chỉ số (39 nhóm), mỗi entry gắn cố định với 1 team (khác US-5429
 * /top-players-per-game/all/overall vốn gắn theo từng trận qua "event").
 *
 * Staging route mẫu (comment Jira, truong nv, 2026-10-30):
 *   GET https://opta-api.uniscore.vn/api/v2/basketball/unique-tournament/
 *       70asdo2eb4t7tmm/season/no03wn1afw2sah5/top-players/overall?language=en-GB&scope=4
 *
 * season_id 'no03wn1afw2sah5' = Preseason 2026-2027 (xác nhận qua field
 * `scopes` trong chính response, giống US-5424).
 *
 * RÚT LẠI BUG (2026-11-02): báo cáo 2026-10-31 từng kết luận 3 player bị gán
 * SAI team (Jaylen Brown → API nói 76ers nhưng "thực tế" Celtics; James
 * Harden → API nói Cavaliers nhưng "thực tế" Clippers; Tyler Herro → API nói
 * Bucks nhưng "thực tế" Heat) — kết luận đó SAI vì bảng KNOWN_REAL_TEAM hồi
 * đó hardcode theo kiến thức thực tế đã LỖI THỜI (không cập nhật các giao
 * dịch trade/signing diễn ra giữa mùa 2026-2027: Jaylen Brown sang 76ers,
 * James Harden sang Cavaliers, Tyler Herro sang Bucks).
 *
 * Verify lại bằng database basketball thật (2026-11-02), 2 nguồn ĐỘC LẬP
 * trong cùng DB (basketball_player_transfers VÀ basketball_ts_players.team_id)
 * — cả 2 đều ĐỒNG THUẬN với API cho cả 3 player:
 *   - Jaylen Brown  → Philadelphia 76ers  (khớp API) ✅
 *   - James Harden  → Cleveland Cavaliers (khớp API) ✅
 *   - Tyler Herro   → Milwaukee Bucks     (khớp API) ✅
 *
 * KẾT LUẬN: US-5018 KHÔNG có bug mapping player↔team. Đây là lần thứ 3 kết
 * luận "sai team" bị rút lại (sau US-4996, US-4814) — luôn cần đối chiếu
 * bằng database thật (basketball, pgbouncer 6432, real-time) hoặc tin tức
 * ngoài đời CÓ NGÀY CẬP NHẬT gần nhất, không dùng kiến thức tĩnh có thể lỗi
 * thời giữa mùa chuyển nhượng.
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

const leagueTopPlayer = (competitionId: string, seasonId: string, scope?: number, language?: string) => {
  const params = new URLSearchParams();
  if (scope !== undefined) params.set('scope', String(scope));
  if (language) params.set('language', language);
  const qs = params.toString();
  return `/unique-tournament/${competitionId}/season/${seasonId}/top-players/overall${qs ? `?${qs}` : ''}`;
};

const SAMPLE = {
  competitionId: '70asdo2eb4t7tmm',
  seasonId: 'no03wn1afw2sah5',
};

/**
 * Player → team đã verify lại bằng database basketball thật (2026-11-02,
 * 2 nguồn độc lập: basketball_player_transfers + basketball_ts_players.team_id)
 * — KHÔNG dùng kiến thức tĩnh nữa vì đã từng gây kết luận bug giả do lỗi thời
 * giữa mùa chuyển nhượng (xem header comment).
 */
const KNOWN_REAL_TEAM: Record<string, string> = {
  'Jaylen Brown': 'Philadelphia 76ers',
  'James Harden': 'Cleveland Cavaliers',
  'Tyler Herro': 'Milwaukee Bucks',
  'Jayson Tatum': 'Boston Celtics',
  'Anthony Edwards': 'Minnesota Timberwolves',
  'RJ Barrett': 'Toronto Raptors',
  'Austin Reaves': 'Los Angeles Lakers',
  'Paolo Banchero': 'Orlando Magic',
  'Jalen Williams': 'Oklahoma City Thunder',
  'Kyrie Irving': 'Dallas Mavericks',
};

test.describe('US-5018 · league top-player tab · response cơ bản', () => {
  test('LTP-01: mẫu Jira (scope=4) → 200, stat_order khớp keys top_players', async ({ request }) => {
    const { status, body } = await get(request, leagueTopPlayer(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    expect(status).toBe(200);
    expect(body.code).toBe(1);
    expect(Object.keys(body.data.top_players)).toEqual(body.data.stat_order);
    expect(body.data.scopes.find((s: any) => s.id === 4)?.key).toBe('pre_season');
  });

  test('LTP-02: competition_id không hợp lệ → error_code 40006', async ({ request }) => {
    const { body } = await get(request, leagueTopPlayer('INVALID', SAMPLE.seasonId, 4, 'en-GB'));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40006);
    expect(body.data).toBeNull();
  });

  test('LTP-03: thiếu scope → vẫn trả 200 + data', async ({ request }) => {
    const { status, body } = await get(request, leagueTopPlayer(SAMPLE.competitionId, SAMPLE.seasonId, undefined, 'en-GB'));
    expect(status).toBe(200);
    expect(body.data).not.toBeNull();
  });
});

test.describe('US-5018 · league top-player tab · tính đúng đắn dữ liệu', () => {
  test('LTP-04: mỗi nhóm trong 39 nhóm stat sắp xếp GIẢM DẦN theo field "stat"', async ({ request }) => {
    const { body } = await get(request, leagueTopPlayer(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    for (const [statName, players] of Object.entries(body.data.top_players) as [string, any[]][]) {
      for (let i = 0; i < players.length - 1; i++) {
        expect(players[i].stat, `${statName}[${i}] phải >= [${i + 1}]`).toBeGreaterThanOrEqual(players[i + 1].stat);
      }
    }
  });

  test('LTP-05: field "stat" khớp statistics[statKey] khi tên field trùng khớp trực tiếp', async ({ request }) => {
    const { body } = await get(request, leagueTopPlayer(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    for (const [statName, players] of Object.entries(body.data.top_players) as [string, any[]][]) {
      for (const p of players) {
        if (statName in p.statistics) {
          expect(p.statistics[statName], `${statName} — ${p.player.name}`).toBe(p.stat);
        }
      }
    }
  });

  test('LTP-06 [RÚT LẠI bug cũ]: top scorer khớp đúng team theo database basketball (riêng, real-time)', async ({ request }) => {
    const { body } = await get(request, leagueTopPlayer(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    const pointsGroup = body.data.top_players.points as any[];

    const mismatches: string[] = [];
    for (const p of pointsGroup) {
      const expectedTeam = KNOWN_REAL_TEAM[p.player.name];
      if (expectedTeam && p.team.name !== expectedTeam) {
        mismatches.push(`${p.player.name}: API trả "${p.team.name}", thực tế "${expectedTeam}"`);
      }
    }

    if (mismatches.length > 0) {
      console.error(`[US-5018 LTP-06 BUG] ${mismatches.length} player bị gán sai team:\n` + mismatches.join('\n'));
    }

    expect(mismatches, 'Top scorer không được gán sai team so với thực tế').toHaveLength(0);
  });

  test('LTP-07: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const first = await get(request, leagueTopPlayer(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    const second = await get(request, leagueTopPlayer(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    expect(second.body.data).toEqual(first.body.data);
  });

  /**
   * BUG XÁC NHẬN (2026-11-02) — LẶP LẠI ở endpoint league-wide: cùng bug
   * Tony Bradley đã phát hiện ở US-4814 (team-level top-players) cũng xuất
   * hiện ở đây (league-level). API vẫn gán anh "New York Knicks" với
   * appearances=22 (số liệu cũ, trùng khớp với US-4814), dù DB (2 nguồn độc
   * lập: basketball_player_transfers + basketball_ts_players.team_id) và tin
   * tức ngoài đời (Deseret News, RotoBaller) xác nhận anh đã chuyển sang
   * Utah Jazz từ 17/10/2026. Vì bug xuất hiện NHẤT QUÁN ở cả 2 endpoint khác
   * nhau với CÙNG giá trị appearances cũ, đây củng cố giả thuyết lỗi nằm ở
   * TẦNG DỮ LIỆU NGUỒN dùng chung cho cả 2 endpoint (nghi do provider chưa
   * đồng bộ giao dịch waiver claim), không phải lỗi logic riêng của 1
   * endpoint. Vẫn là giả thuyết qua loại trừ — chưa xác nhận trực tiếp qua
   * log pipeline đồng bộ.
   */
  test('LTP-08 [BUG — Tony Bradley, lặp lại từ US-4814]: API vẫn gán anh ở New York Knicks (team cũ) thay vì Utah Jazz', async ({ request }) => {
    const { body } = await get(request, leagueTopPlayer(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    const allPlayers = Object.values(body.data.top_players as Record<string, any[]>).flat();
    const bradleyEntry = allPlayers.find((p: any) => p.player.name === 'Tony Bradley');

    expect(bradleyEntry, 'Tony Bradley phải xuất hiện trong ít nhất 1 nhóm stat').toBeTruthy();
    // Bug tái hiện: vẫn là Knicks (team cũ), chưa cập nhật sang Jazz (team đúng theo DB + thực tế).
    expect(bradleyEntry.team.name, 'Bug: vẫn gán Knicks — team đúng phải là Utah Jazz').toBe('New York Knicks');
  });
});
