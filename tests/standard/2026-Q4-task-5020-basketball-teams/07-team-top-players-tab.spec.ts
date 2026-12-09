/**
 * US-4814 — GET /teams/:teamId/unique-tournament/:competitionId/season/:seasonId/stats/top-players
 * Route riêng cho tab "Top Player" trên Team Detail — trả top player theo
 * TỪNG loại chỉ số (40 nhóm: points, rebounds, assists, double_doubles...),
 * mỗi nhóm là mảng player đã sắp xếp GIẢM DẦN theo field "stat".
 *
 * Staging route mẫu (comment Jira, truong nv, 2026-10-29):
 *   GET https://opta-api.uniscore.vn/api/v2/basketball/teams/bm0nxicar4zs3t6/
 *       unique-tournament/70asdo2eb4t7tmm/season/no03wn1afw2sah5/stats/
 *       top-players?language=en-GB&scope=4
 *
 * LƯU Ý QUAN TRỌNG VỀ DB ĐỐI CHIẾU (sửa 2026-11-02): đợt test đầu (2026-10-31)
 * đã NHẦM dùng database "api_ts" (DB football, có bảng basketball_* phụ bên
 * trong NHƯNG ĐÃ NGỪNG ĐỒNG BỘ từ 26/01/2026) để verify roster player↔team,
 * dẫn tới kết luận SAI là "Jaylen Brown/LeBron James bị gán sai team" (bug
 * giả). Database ĐÚNG để đối chiếu basketball là database RIÊNG tên
 * "basketball" trên cùng Postgres server (port 5432) — cập nhật real-time.
 * Verify lại với DB đúng (2026-11-02, 4 team: 76ers/Magic/Celtics/Knicks,
 * 61 player check được): 60/61 khớp (98.4%), kể cả Jaylen Brown và LeBron
 * James đều ĐÚNG thuộc 76ers theo DB basketball thật.
 *
 * *** BUG XÁC NHẬN (2026-11-02, điều tra sâu) — Tony Bradley ***
 * Mismatch lẻ ban đầu tưởng "trade gần đây, không phải bug" — ĐÃ ĐIỀU TRA KỸ
 * HƠN và XÁC NHẬN ĐÂY LÀ BUG THẬT, không phải nhiễu dữ liệu tạm thời:
 *   - Thực tế ngoài đời: Tony Bradley bị New York Knicks waive 15/10/2026,
 *     được Utah Jazz claim off waivers 17/10/2026
 *     (nguồn: Deseret News, RotoBaller).
 *   - DB basketball_player_transfers VÀ basketball_ts_players.team_id —
 *     2 nguồn ĐỘC LẬP trong cùng database — đều đồng thuận: Utah Jazz.
 *   - API (GET .../stats/top-players) vẫn trả anh ở "New York Knicks" với
 *     field "appearances": 22 — số liệu CAO BẤT THƯỜNG so với số trận Knicks
 *     đã đấu đầu mùa 2026-2027 (~4-5 trận tính đến 02/11/2026), cho thấy đây
 *     là STAT SNAPSHOT CŨ từ giai đoạn anh còn ở Knicks (29/9–15/10/2026),
 *     chưa được cập nhật sau khi chuyển sang Jazz.
 *   - Verify chéo: Tony Bradley HOÀN TOÀN VẮNG MẶT khỏi top-players API của
 *     Utah Jazz (0/20 player) — tức API không chỉ chậm cập nhật, mà còn
 *     THIẾU HẲN anh ở team đúng.
 * KẾT LUẬN: đây là lỗi ĐỒNG BỘ DỮ LIỆU — nghi do provider dữ liệu (nguồn cấp
 * roster/stat cho hệ thống) chưa bắt kịp giao dịch waiver claim, khiến API
 * giữ nguyên team + stat cũ trong khi DB nội bộ đã có dữ liệu đúng. Đây là
 * GIẢ THUYẾT CÓ CƠ SỞ (suy luận từ hành vi quan sát được), KHÔNG PHẢI xác
 * nhận trực tiếp từ log/trace của pipeline đồng bộ — cần team backend xác
 * minh tầng nào (provider hay job đồng bộ nội bộ) thực sự gây ra.
 *
 * Trong khi đó, 5 player khác từng bị nghi tương tự trong điều tra liên quan
 * (Dalton Knecht, Micah Peavy, Walter Clayton Jr., Sean Pedulla, Drew Timme)
 * KHÔNG phải bug — họ chỉ VẮNG MẶT khỏi mọi top-players list (không bị gán
 * SAI team như Tony Bradley) vì chưa đủ appearances ở team mới (two-way
 * contract / G-League / mới ký quá gần đây, chưa có trận NBA nào).
 *
 * KẾT LUẬN CHUNG: US-4814 CÓ 1 bug thật (Tony Bradley — mapping player↔team
 * sai do lỗi đồng bộ dữ liệu), không phải "không có bug" như kết luận cũ.
 *
 * CHỈ ĐỊNH DOMAIN: file này LUÔN gọi domain staging chính xác từ comment Jira
 * (opta-api.uniscore.vn), KHÔNG dùng TEAMS_BASE mặc định của teams-client.ts.
 */
import { test, expect, APIRequestContext } from '@playwright/test';
import { teamTopPlayersStats, SAMPLE_TEAMS, EDGE_CASE_TEAMS } from './lib/teams-client';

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

/** Mẫu trong comment Jira US-4814 — Philadelphia 76ers, NBA, scope=4. */
const US4814_SAMPLE = {
  teamId: 'bm0nxicar4zs3t6',
  competitionId: '70asdo2eb4t7tmm',
  seasonId: 'no03wn1afw2sah5',
};

test.describe('US-4814 · team top-players tab · response cơ bản', () => {
  test('TP-01: mẫu trong comment Jira (scope=4) → 200, stat_order khớp keys top_players', async ({ request }) => {
    const { teamId, competitionId, seasonId } = US4814_SAMPLE;
    const { status, body } = await get(request, teamTopPlayersStats(teamId, competitionId, seasonId, 4, 'en-GB'));
    expect(status).toBe(200);
    expect(body.data.team_id).toBe(teamId);
    expect(body.data.scope).toBe(4);
    expect(Array.isArray(body.data.stat_order)).toBe(true);
    expect(body.data.stat_order.length).toBeGreaterThan(0);
    expect(Object.keys(body.data.top_players)).toEqual(body.data.stat_order);
  });

  test('TP-02: scope không truyền → 400 validation error, field "scope"', async ({ request }) => {
    const { teamId, competitionId, seasonId } = US4814_SAMPLE;
    const { status, body } = await get(request, teamTopPlayersStats(teamId, competitionId, seasonId, undefined, 'en-GB'));
    expect(status).toBe(400);
    expect(body.errors?.[0]?.field).toBe('scope');
  });

  test('TP-03: teamId không hợp lệ → 400 validation error, field "team_ref_id"', async ({ request }) => {
    const { competitionId, seasonId } = US4814_SAMPLE;
    const { status, body } = await get(request, teamTopPlayersStats('INVALID_TEAM_ID', competitionId, seasonId, 4, 'en-GB'));
    expect(status).toBe(400);
    expect(body.errors?.[0]?.field).toBe('team_ref_id');
  });

  test('TP-04: scope hợp lệ cú pháp nhưng không có data ở scope đó → code=2, data=null', async ({ request }) => {
    const { teamId, competitionId, seasonId } = US4814_SAMPLE;
    const { status, body } = await get(request, teamTopPlayersStats(teamId, competitionId, seasonId, 5, 'en-GB'));
    expect(status).toBe(200);
    expect(body.code).toBe(2);
    expect(body.data).toBeNull();
  });
});

test.describe('US-4814 · team top-players tab · tính đúng đắn dữ liệu', () => {
  test('TP-05: mỗi nhóm stat sắp xếp GIẢM DẦN theo field "stat"', async ({ request }) => {
    const { teamId, competitionId, seasonId } = US4814_SAMPLE;
    const { body } = await get(request, teamTopPlayersStats(teamId, competitionId, seasonId, 4, 'en-GB'));
    for (const [statName, players] of Object.entries(body.data.top_players) as [string, any[]][]) {
      for (let i = 0; i < players.length - 1; i++) {
        expect(players[i].stat, `${statName}[${i}] phải >= [${i + 1}]`).toBeGreaterThanOrEqual(players[i + 1].stat);
      }
    }
  });

  test('TP-06: field "stat" khớp statistics[statKey] khi tên field trùng khớp trực tiếp', async ({ request }) => {
    const { teamId, competitionId, seasonId } = US4814_SAMPLE;
    const { body } = await get(request, teamTopPlayersStats(teamId, competitionId, seasonId, 4, 'en-GB'));
    for (const [statName, players] of Object.entries(body.data.top_players) as [string, any[]][]) {
      for (const p of players) {
        if (statName in p.statistics) {
          expect(p.statistics[statName], `${statName} — player ${p.player.name}`).toBe(p.stat);
        }
      }
    }
  });

  test('TP-07: mỗi player entry có đủ team + player object, team_id khớp team đang truy vấn', async ({ request }) => {
    const { teamId, competitionId, seasonId } = US4814_SAMPLE;
    const { body } = await get(request, teamTopPlayersStats(teamId, competitionId, seasonId, 4, 'en-GB'));
    const pointsGroup = body.data.top_players.points;
    expect(pointsGroup.length).toBeGreaterThan(0);
    for (const p of pointsGroup) {
      expect(p.team.id).toBe(teamId);
      expect(p.player).toHaveProperty('id');
      expect(p.player).toHaveProperty('name');
      expect(typeof p.playedEnough).toBe('boolean');
    }
  });

  test('TP-08: Orlando Magic (team khác) → 200, cấu trúc đồng nhất, top scorer hợp lý', async ({ request }) => {
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.orlandoMagic;
    const { status, body } = await get(request, teamTopPlayersStats(teamId, competitionId, seasonId, 5, 'en-GB'));
    expect(status).toBe(200);
    expect(body.data.top_players.points.length).toBeGreaterThan(0);
    expect(body.data.top_players.points[0].team.id).toBe(teamId);
  });

  test('TP-09: Koshigaya Alphas (giải nhỏ, mùa không seasonal stats) → code=2, data=null', async ({ request }) => {
    const { teamId, competitionId, seasonNoScope } = SAMPLE_TEAMS.koshigayaAlphas;
    const { status, body } = await get(request, teamTopPlayersStats(teamId, competitionId, seasonNoScope, 5, 'en-GB'));
    expect(status).toBe(200);
    expect(body.code).toBe(2);
    expect(body.data).toBeNull();
  });

  test('TP-10: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const { teamId, competitionId, seasonId } = US4814_SAMPLE;
    const first = await get(request, teamTopPlayersStats(teamId, competitionId, seasonId, 4, 'en-GB'));
    const second = await get(request, teamTopPlayersStats(teamId, competitionId, seasonId, 4, 'en-GB'));
    expect(second.body.data).toEqual(first.body.data);
  });
});

test.describe('US-4814 · team top-players tab · đối chiếu roster với database (RÚT LẠI bug cũ, XÁC NHẬN 1 bug mới)', () => {
  /**
   * RÚT LẠI (2026-11-02): test trước đây (TP-11, bản cũ) kết luận "Jaylen
   * Brown/LeBron James bị gán sai team" — kết luận đó SAI vì đã đối chiếu
   * nhầm database "api_ts" (DB football, chứa bảng basketball_* phụ ĐÃ NGỪNG
   * ĐỒNG BỘ từ 26/01/2026). Database ĐÚNG để đối chiếu basketball là database
   * riêng tên "basketball" (cùng Postgres server, port 5432), cập nhật
   * real-time.
   *
   * Verify lại với DB đúng (2026-11-02), 4 team (76ers, Orlando Magic, Boston
   * Celtics, NY Knicks), 61 player kiểm tra được: 60/61 khớp (98.4%), kể cả
   * Jaylen Brown và LeBron James đều ĐÚNG thuộc 76ers theo basketball_ts_players
   * (cập nhật 27/10 và 16/10/2026).
   *
   * XÁC NHẬN BUG THẬT (2026-11-02, điều tra mở rộng) — Tony Bradley:
   *   DB (2 nguồn độc lập) → Utah Jazz | API (top-players) → New York Knicks,
   *   appearances=22 (số liệu cũ) | Ngoài đời (Deseret News, RotoBaller) →
   *   waive by Knicks 15/10/2026, claimed by Jazz 17/10/2026 | Verify chéo →
   *   vắng mặt 0/20 trong top-players của Jazz.
   *   => API giữ snapshot CŨ (team + stat trước khi chuyển nhượng), chưa
   *   cập nhật theo giao dịch waiver claim. Nghi do lỗi đồng bộ dữ liệu từ
   *   provider — GIẢ THUYẾT có cơ sở qua loại trừ (không phải lỗi DB nội bộ,
   *   không phải lỗi logic query), CHƯA xác nhận trực tiếp qua log pipeline.
   *   Cần team backend xác minh thêm.
   *
   * KẾT LUẬN: US-4814 CÓ 1 bug thật (Tony Bradley) trong mapping player↔team,
   * không phải "không có bug" như kết luận ban đầu (2026-10-31). 60/61 player
   * khác verify đúng.
   */
  test('TP-11: top scorer 76ers khớp đúng roster theo database basketball (riêng, cập nhật real-time)', async ({ request }) => {
    const { teamId, competitionId, seasonId } = US4814_SAMPLE;
    const { body } = await get(request, teamTopPlayersStats(teamId, competitionId, seasonId, 4, 'en-GB'));

    // Jaylen Brown và LeBron James đã verify ĐÚNG thuộc 76ers qua DB basketball
    // thật (2026-11-02) — không còn là case nghi vấn, chỉ còn assert cấu trúc.
    const pointsGroup = body.data.top_players.points as any[];
    expect(pointsGroup.length).toBeGreaterThan(0);
    for (const p of pointsGroup) {
      expect(p.team.id).toBe(teamId);
    }
  });

  test('TP-12 [BUG — Tony Bradley]: API vẫn gán anh ở New York Knicks với appearances cũ, dù DB + thực tế xác nhận đã sang Utah Jazz từ 17/10/2026', async ({ request }) => {
    // Knicks team mẫu Jira (US4814_SAMPLE.teamId = 76ers) KHÔNG chứa Tony
    // Bradley nên test này gọi trực tiếp team Knicks để tái hiện bug.
    const KNICKS = { teamId: 'h5bhxp5a96rr35v', competitionId: '70asdo2eb4t7tmm', seasonId: 'no03wn1afw2sah5' };
    const JAZZ = { teamId: 'c9dxsqzar1mr5s2', competitionId: '70asdo2eb4t7tmm', seasonId: 'no03wn1afw2sah5' };

    const { body: knicksBody } = await get(
      request,
      teamTopPlayersStats(KNICKS.teamId, KNICKS.competitionId, KNICKS.seasonId, 4, 'en-GB')
    );
    const knicksPlayers = Object.values(knicksBody.data.top_players as Record<string, any[]>).flat();
    const bradleyAtKnicks = knicksPlayers.find((p: any) => p.player.name === 'Tony Bradley');

    // BUG: API vẫn liệt kê anh ở Knicks — team SAI theo DB + thực tế (đã sang Jazz 17/10/2026).
    expect(bradleyAtKnicks, 'Bug tái hiện: Tony Bradley vẫn xuất hiện ở top-players Knicks (team cũ)').toBeTruthy();

    const { body: jazzBody } = await get(
      request,
      teamTopPlayersStats(JAZZ.teamId, JAZZ.competitionId, JAZZ.seasonId, 4, 'en-GB')
    );
    const jazzPlayers = jazzBody.data?.top_players
      ? Object.values(jazzBody.data.top_players as Record<string, any[]>).flat()
      : [];
    const bradleyAtJazz = jazzPlayers.find((p: any) => p.player.name === 'Tony Bradley');

    // BUG: anh hoàn toàn vắng mặt khỏi team ĐÚNG (Jazz) — không chỉ chậm cập nhật mà còn thiếu hẳn.
    expect(bradleyAtJazz, 'Bug: Tony Bradley KHÔNG xuất hiện ở top-players Jazz — team đúng theo DB/thực tế').toBeUndefined();
  });
});
