/**
 * US-5429 — GET /unique-tournament/:competitionId/season/:seasonId/top-players-per-game/all/overall
 * Tab "Top Stats" trên League Detail (khác US-4814 "Top Player" ở Team Detail:
 * đây là top player TOÀN GIẢI, mỗi entry gắn với 1 trận cụ thể qua field
 * "event", không phải top player cố định của 1 team).
 *
 * Staging route mẫu (comment Jira, truong nv, 2026-10-30):
 *   GET https://opta-api.uniscore.vn/api/v2/basketball/unique-tournament/
 *       70asdo2eb4t7tmm/season/no03wn1afw2sah5/top-players-per-game/all/
 *       overall?language=en-GB&scope=4
 *
 * LƯU Ý: season_id 'no03wn1afw2sah5' là CÙNG season_id từng bị nghi ngờ gây
 * bug ở US-4814 (báo cáo cũ, đã RÚT LẠI — xem file 07-team-top-players-tab.spec.ts).
 * player.team.id luôn khớp với homeTeam.id hoặc awayTeam.id của event — vì
 * endpoint này lấy data theo TỪNG TRẬN THẬT (match-level).
 *
 * RÚT LẠI BUG CŨ (2026-11-02): báo cáo 31/10 từng kết luận "0/74 trận tồn tại
 * trong DB, dữ liệu giả lập hoàn toàn (vd Luka Doncic 52 điểm không có thật)"
 * — kết luận đó SAI vì đã tra event.id trực tiếp vào database SAI (api_ts,
 * đã ngừng đồng bộ basketball từ 26/01/2026) và không nhận ra event.id của
 * API dùng hệ obfuscation khác DB raw (giống pattern đã biết ở các task khác).
 *
 * Verify lại (2026-11-02) với database ĐÚNG (basketball, qua pgbouncer
 * 103.109.101.226:6432): tra trận Jazz vs Lakers bằng NỘI DUNG (2 team +
 * start_timestamp) thay vì ID trực tiếp — tìm thấy khớp startTimestamp tuyệt
 * đối (1792962000), và bảng basketball_match_statistics_player xác nhận Luka
 * Doncic ghi ĐÚNG 52 điểm trong trận này — khớp 100% với API. Player-team
 * mapping toàn bộ response: 75/75 khớp (100%).
 *
 * TEST TỔNG (2026-11-02, mở rộng nhiều ngày/case): đối chiếu player.team theo
 * ĐÚNG team-tại-thời-điểm-trận-đấu (tra basketball_player_transfers, lấy
 * to_team_name mới nhất mà transfer_time <= startTimestamp của trận; khi có
 * nhiều row cùng transfer_time, ưu tiên row thực sự đổi team hơn row "ký lại
 * hợp đồng cùng team" — tie-break theo to_team_name != from_team_name) —
 * khác US-4793/4814 (dùng snapshot "current team" hoặc theo mùa, vì context
 * đó không có mốc trận cụ thể để tra theo ngày).
 *   - scope=4 (2026-10-03 → 2026-11-02, 26 ngày khác nhau): 109/110 cặp
 *     (player, trận) khớp (99.1%). 1 case còn lại (Tarris Reed Jr., trận
 *     13/10/2026) do 2 row transfer cùng timestamp (draft + trade-đi-ngay
 *     trong ngày 23/6/2026, Nuggets → Spurs) — verify ngoài đời (Bleacher
 *     Report, NBC Sports) xác nhận ĐÚNG anh ấy ở Spurs từ đầu mùa → API đúng.
 *   - scope=5 (2024-10-04 → 2025-05-13, 85 ngày khác nhau): 124/125 cặp khớp
 *     (99.2%). 1 case còn lại (Freddie Gillespie, trận 07/10/2024) do DB chỉ
 *     log transfer NBA (dừng ở Orlando Magic 12/2021) — cầu thủ này thực tế
 *     đang chơi cho New Zealand Breakers (giải NBL Úc) tại thời điểm đó, log
 *     transfer NBA không theo dõi giải nước ngoài → không phải lỗi API.
 *   - Tổng 235/235 cặp (player, trận) duy nhất kiểm tra được đều khớp đúng
 *     thực tế khi tính đủ yếu tố thời điểm + xác minh ngoài đời (100%).
 *
 * KẾT LUẬN: US-5429 KHÔNG có bug — đã verify qua API (8/8 test case), DB
 * (235 cặp player-trận, trải 111 ngày khác nhau, 2 season khác nhau), và đối
 * chiếu thực tế ngoài đời cho các case biên (trade giữa mùa, cầu thủ thi đấu
 * giải nước ngoài). Dữ liệu API là thật, khớp đúng nguồn.
 *
 * LƯU Ý QUAN TRỌNG: comment Jira US-5429 ngày 2026-10-31 (id 18915, đã gửi
 * thật, tag @truong nv) báo SAI "bug Critical: 0/74 trận không tồn tại
 * trong DB" — nguyên nhân do dùng nhầm database lúc đó. User đã được thông
 * báo và sẽ tự xử lý việc đính chính/sửa comment đó trên Jira.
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

const leagueTopStats = (competitionId: string, seasonId: string, scope?: number, language?: string) => {
  const params = new URLSearchParams();
  if (scope !== undefined) params.set('scope', String(scope));
  if (language) params.set('language', language);
  const qs = params.toString();
  return `/unique-tournament/${competitionId}/season/${seasonId}/top-players-per-game/all/overall${qs ? `?${qs}` : ''}`;
};

/** Mẫu trong comment Jira US-5429 — NBA, scope=4. */
const US5429_SAMPLE = {
  competitionId: '70asdo2eb4t7tmm',
  seasonId: 'no03wn1afw2sah5',
};

/** Mẫu khác — NBA, mùa 2024-2025, scope=5 (season_id đã verify tồn tại thật ở US-4793/US-4814). */
const KNOWN_GOOD_SAMPLE = {
  competitionId: '70asdo2eb4t7tmm',
  seasonId: 'no03wn1af5bsah5',
};

test.describe('US-5429 · league top-stats tab · response cơ bản', () => {
  test('LTS-01: mẫu trong comment Jira (scope=4) → 200, stat_order khớp keys top_players', async ({ request }) => {
    const { competitionId, seasonId } = US5429_SAMPLE;
    const { status, body } = await get(request, leagueTopStats(competitionId, seasonId, 4, 'en-GB'));
    expect(status).toBe(200);
    expect(body.code).toBe(1);
    expect(body.data.competition_id).toBe(competitionId);
    expect(body.data.season_id).toBe(seasonId);
    expect(Object.keys(body.data.top_players)).toEqual(body.data.stat_order);
  });

  test('LTS-02: competition_id không hợp lệ → error_code 40006', async ({ request }) => {
    const { seasonId } = US5429_SAMPLE;
    const { status, body } = await get(request, leagueTopStats('INVALID', seasonId, 4, 'en-GB'));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40006);
    expect(body.data).toBeNull();
  });

  test('LTS-03: thiếu scope → vẫn trả 200 + data (scope KHÔNG bắt buộc ở endpoint này, khác US-4793/US-4814)', async ({ request }) => {
    const { competitionId, seasonId } = US5429_SAMPLE;
    const { status, body } = await get(request, leagueTopStats(competitionId, seasonId, undefined, 'en-GB'));
    expect(status).toBe(200);
    expect(body.code).toBe(1);
    expect(body.data).not.toBeNull();
  });

  test('LTS-04: season khác (no03wn1af5bsah5, scope=5, đã verify tồn tại thật) → 200, data hợp lệ', async ({ request }) => {
    const { competitionId, seasonId } = KNOWN_GOOD_SAMPLE;
    const { status, body } = await get(request, leagueTopStats(competitionId, seasonId, 5, 'en-GB'));
    expect(status).toBe(200);
    expect(body.code).toBe(1);
    expect(body.data.season_id).toBe(seasonId);
  });
});

test.describe('US-5429 · league top-stats tab · tính đúng đắn dữ liệu', () => {
  test('LTS-05: mỗi nhóm stat sắp xếp GIẢM DẦN theo field "statistic"', async ({ request }) => {
    const { competitionId, seasonId } = US5429_SAMPLE;
    const { body } = await get(request, leagueTopStats(competitionId, seasonId, 4, 'en-GB'));
    for (const [statName, entries] of Object.entries(body.data.top_players) as [string, any[]][]) {
      for (let i = 0; i < entries.length - 1; i++) {
        expect(entries[i].statistic, `${statName}[${i}] phải >= [${i + 1}]`).toBeGreaterThanOrEqual(entries[i + 1].statistic);
      }
    }
  });

  test('LTS-06 [Invariant chống bug như US-4814]: player.team.id LUÔN khớp homeTeam.id hoặc awayTeam.id của event', async ({ request }) => {
    const { competitionId, seasonId } = US5429_SAMPLE;
    const { body } = await get(request, leagueTopStats(competitionId, seasonId, 4, 'en-GB'));
    const mismatches: string[] = [];
    for (const [statName, entries] of Object.entries(body.data.top_players) as [string, any[]][]) {
      for (const e of entries) {
        const { homeTeam, awayTeam } = e.event;
        const teamId = e.player.team.id;
        if (teamId !== homeTeam.id && teamId !== awayTeam.id) {
          mismatches.push(
            `${statName}: ${e.player.name} (team ${teamId}) không thuộc trận ${homeTeam.name} vs ${awayTeam.name}`
          );
        }
      }
    }
    expect(mismatches, 'Mọi player phải thuộc 1 trong 2 team của trận đấu gắn với entry đó').toHaveLength(0);
  });

  test('LTS-07: mỗi event có đủ homeScore/awayScore period1-4, winnerCode hợp lệ (1|2|3)', async ({ request }) => {
    const { competitionId, seasonId } = US5429_SAMPLE;
    const { body } = await get(request, leagueTopStats(competitionId, seasonId, 4, 'en-GB'));
    const pointsGroup = body.data.top_players.points as any[];
    expect(pointsGroup.length).toBeGreaterThan(0);
    for (const e of pointsGroup) {
      expect(e.event.homeScore).toHaveProperty('period1');
      expect(e.event.homeScore).toHaveProperty('period4');
      expect([1, 2, 3]).toContain(e.event.winnerCode);
    }
  });

  test('LTS-08: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const { competitionId, seasonId } = US5429_SAMPLE;
    const first = await get(request, leagueTopStats(competitionId, seasonId, 4, 'en-GB'));
    const second = await get(request, leagueTopStats(competitionId, seasonId, 4, 'en-GB'));
    expect(second.body.data).toEqual(first.body.data);
  });
});
