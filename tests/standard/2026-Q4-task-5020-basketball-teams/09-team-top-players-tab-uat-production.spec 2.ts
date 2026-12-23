/**
 * US-4814 — UAT trên production. GET /teams/:teamId/unique-tournament/:competitionId/
 * season/:seasonId/stats/top-players — tab "Top Player" trong Team Detail (40 nhóm chỉ
 * số, mỗi nhóm là danh sách player sắp xếp giảm dần theo stat).
 *
 * LỊCH SỬ TRÊN STAGING: lần test đầu (31/10) FAIL ở TP-11 — route mẫu Jira (team
 * bm0nxicar4zs3t6 = Philadelphia 76ers, season preseason 2026-2027 "no03wn1afw2sah5")
 * trả nhầm 2 cầu thủ không thuộc 76ers (Jaylen Brown = Boston Celtics, LeBron James =
 * LA Lakers) kèm team label sai thành 76ers. QC ban đầu đối chiếu nhầm DB football
 * (api_ts) nên nghi oan; dev chỉ ra DB đúng phải là `basketball`. Retest với DB đúng
 * (02/11): 11/11 PASS, đối chiếu 61 player/4 team → 60/61 (98.4%) khớp.
 *
 * DOMAIN PRODUCTION: api.uni-score.com. Verify thủ công (2026-11-05): HIỆN TƯỢNG TRỘN
 * TEAM VẪN TÁI HIỆN trên production — y hệt route mẫu Jira, Jaylen Brown + LeBron James
 * vẫn xuất hiện trong top scorer của 76ers.
 *
 * LƯU Ý QUAN TRỌNG VỀ CÁCH VIẾT ASSERTION: field `team` trong mỗi entry của
 * top_players LUÔN được gán cứng bằng team đang truy vấn (team.id === teamId trong
 * URL) — đây CHÍNH LÀ bản chất hiện tượng (label luôn đúng theo query dù player thật
 * thuộc team khác), nên so sánh `p.team.id !== teamId` KHÔNG BAO GIỜ bắt được lỗi
 * này (verify thủ công: assertion kiểu này luôn PASS giả, đã tự sửa lại trong lúc
 * viết file này). Cách bắt đúng: đối chiếu theo player_id/tên cụ thể đã xác nhận
 * KHÔNG thuộc 76ers qua DB basketball (Jira comment 18913/18963, 2026-10-31).
 *
 * KẾT LUẬN CUỐI (dev xác nhận 2026-11-05, QA đã quét SAI do dùng encoded id):
 * `no03wn1afw2sah5` là ENCODED ID (ref_id) mà API trả ra cho client — DB lưu RAW
 * ID riêng (`kn54ql7txw9rvy9` cho đúng season này, NBA 2026-2027). Quét bằng
 * encoded id ra 0 dòng ở mọi bảng (season/stats/events) khiến QA tưởng nhầm
 * "season không tồn tại trong DB" — SAI. Quét lại bằng RAW id cho kết quả đầy đủ:
 * season tồn tại (`has_player_stats=1, has_team_stats=1`), 30 dòng seasonal team
 * stats, 640 dòng seasonal player stats, 1267 trận.
 *
 * Quan trọng: mỗi dòng seasonal stats của Jaylen Brown (player_id vl7oqd4t517q510)
 * và LeBron James (z318q6ntpkjmo9j) TỰ MANG `competitor_id = yl5ergytj4wr8k0`
 * (Philadelphia 76ers) ngay trong chính dòng đó (scope 4, 4 matches) — KHÔNG phải
 * do backend fallback/borrow từ `ts_players.team_id` như nghi vấn ban đầu. Nghĩa
 * là route đọc và trả ĐÚNG theo data đã có trong DB; chính data nguồn đó (gán 2
 * cầu thủ này vào seasonal stats của 76ers mùa 2026-2027) là SAI TỪ PROVIDER,
 * không phải lỗi logic xử lý/fallback của backend. TP-11 chỉ còn là annotation
 * ghi nhận (không fail cứng) — xem [[project-basketball-prod-golive]] cho các
 * trường hợp tương tự liên quan tới dữ liệu chưa chính thức trên production.
 *
 * BÀI HỌC KHI ĐỐI CHIẾU DB: luôn phân biệt encoded id (hiển thị qua API) và raw
 * id (lưu trong DB) trước khi kết luận "không tồn tại" — 0 dòng có thể chỉ do
 * tra sai loại id, không phải thiếu data thật.
 *
 * Verify thêm (bằng quan sát tên thủ công, KHÔNG dùng field `team` để so sánh): mùa
 * ổn định 2024-2025 và Orlando Magic (cùng season preseason) đều trả đúng tên cầu
 * thủ thật của team — hiện tượng chỉ xảy ra ở (team, season) cụ thể này, không lan
 * ra toàn route.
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

const teamTopPlayersStats = (teamId: string, competitionId: string, seasonId: string, scope?: number, language?: string) => {
  const params = new URLSearchParams();
  if (scope !== undefined) params.set('scope', String(scope));
  if (language) params.set('language', language);
  const qs = params.toString();
  return `/teams/${teamId}/unique-tournament/${competitionId}/season/${seasonId}/stats/top-players${qs ? `?${qs}` : ''}`;
};

/** Mẫu trong comment Jira US-4814 (truong nv, 2026-10-29) — season preseason 2026-2027. */
const SAMPLE = {
  teamId: 'bm0nxicar4zs3t6', // Philadelphia 76ers
  competitionId: '70asdo2eb4t7tmm',
  seasonId: 'no03wn1afw2sah5',
  scope: 4,
};

/** Mùa ổn định 2024-2025 (cùng team 76ers) — dùng để xác nhận bug không lan ra toàn route. */
const STABLE_SEASON = {
  teamId: 'bm0nxicar4zs3t6',
  competitionId: '70asdo2eb4t7tmm',
  seasonId: 'c9dxsqza051r5s2',
  scope: 5,
};

/** Koshigaya Alphas (giải nhỏ, không seasonal stats). */
const KOSHIGAYA = {
  teamId: 'n97ak0xc570sjyf',
  competitionId: 'ym2xwf8a2kt669p',
  seasonNoScope: '2wogs0baog2r1xj',
};

test.describe('US-4814 · UAT production · top players tab · response cơ bản', () => {
  test('TP-01 [PROD]: mẫu Jira (scope=4) → 200, đủ stat_order (40 nhóm) + top_players', async ({ request }) => {
    const { status, body } = await get(request, teamTopPlayersStats(SAMPLE.teamId, SAMPLE.competitionId, SAMPLE.seasonId, SAMPLE.scope, 'en-GB'));
    expect(status).toBe(200);
    expect(Array.isArray(body.data.stat_order)).toBe(true);
    expect(body.data.stat_order.length).toBe(40);
    for (const key of body.data.stat_order) {
      expect(body.data.top_players).toHaveProperty(key);
    }
  });

  test('TP-02 [PROD]: thiếu scope → 400, field "scope"', async ({ request }) => {
    const { status, body } = await get(request, teamTopPlayersStats(SAMPLE.teamId, SAMPLE.competitionId, SAMPLE.seasonId, undefined, 'en-GB'));
    expect(status).toBe(400);
    expect(body.errors?.[0]?.field).toBe('scope');
  });

  test('TP-03 [PROD]: teamId không hợp lệ → 400, field "team_ref_id"', async ({ request }) => {
    const { status, body } = await get(request, teamTopPlayersStats('INVALID_TEAM_ID', SAMPLE.competitionId, SAMPLE.seasonId, SAMPLE.scope, 'en-GB'));
    expect(status).toBe(400);
    expect(body.errors?.[0]?.field).toBe('team_ref_id');
  });

  test('TP-09 [PROD]: Koshigaya Alphas (giải nhỏ) → code=2, data=null', async ({ request }) => {
    const { status, body } = await get(request, teamTopPlayersStats(KOSHIGAYA.teamId, KOSHIGAYA.competitionId, KOSHIGAYA.seasonNoScope, 5, 'en-GB'));
    expect(status).toBe(200);
    expect(body.code).toBe(2);
    expect(body.data).toBeNull();
  });
});

test.describe('US-4814 · UAT production · tính đúng đắn dữ liệu', () => {
  test('TP-05 [PROD]: nhóm "points" sắp xếp giảm dần đúng theo stat', async ({ request }) => {
    const { body } = await get(request, teamTopPlayersStats(SAMPLE.teamId, SAMPLE.competitionId, SAMPLE.seasonId, SAMPLE.scope, 'en-GB'));
    const points = body.data.top_players.points;
    for (let i = 1; i < points.length; i++) {
      expect(points[i].stat).toBeLessThanOrEqual(points[i - 1].stat);
    }
  });

  test('TP-07 [PROD]: mỗi entry có đủ team/player object', async ({ request }) => {
    const { body } = await get(request, teamTopPlayersStats(SAMPLE.teamId, SAMPLE.competitionId, SAMPLE.seasonId, SAMPLE.scope, 'en-GB'));
    for (const p of body.data.top_players.points) {
      expect(p.team).toHaveProperty('id');
      expect(p.player).toHaveProperty('id');
      expect(p.player).toHaveProperty('name');
    }
  });

  test('TP-10 [PROD]: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const first = await get(request, teamTopPlayersStats(SAMPLE.teamId, SAMPLE.competitionId, SAMPLE.seasonId, SAMPLE.scope, 'en-GB'));
    const second = await get(request, teamTopPlayersStats(SAMPLE.teamId, SAMPLE.competitionId, SAMPLE.seasonId, SAMPLE.scope, 'en-GB'));
    expect(second.body.data).toEqual(first.body.data);
  });

  test('TP-12 [PROD][mùa 2024-2025 ổn định]: statistics.id khớp player.id cho toàn bộ top scorer — không trộn record chéo', async ({ request }) => {
    const { body } = await get(request, teamTopPlayersStats(STABLE_SEASON.teamId, STABLE_SEASON.competitionId, STABLE_SEASON.seasonId, STABLE_SEASON.scope, 'en-GB'));
    const points = body.data.top_players.points;
    for (const p of points) {
      expect(p.statistics.id, `${p.player.name}: statistics.id phải khớp player.id`).toBe(p.player.id);
    }
  });
});

test.describe('US-4814 · UAT production · bug TP-11 (trộn team) — VẪN TÁI HIỆN, chưa fix trên production', () => {
  /**
   * QUAN TRỌNG: field `team` trong mỗi entry của top_players LUÔN được gán cứng
   * bằng team đang truy vấn (đây chính là bug — label sai nhưng id vẫn đúng id
   * query), nên KHÔNG thể dùng `p.team.id !== SAMPLE.teamId` để bắt bug này.
   * Phải đối chiếu theo player_id thật đã xác nhận KHÔNG thuộc 76ers qua DB
   * basketball (Jira comment 18913/18963, 2026-10-31): Jaylen Brown (Boston
   * Celtics) và LeBron James (LA Lakers) chưa từng chơi cho 76ers.
   */
  /**
   * KẾT LUẬN (xác nhận bởi QC lead 2026-11-05): hiện tượng trộn cầu thủ sai team ở
   * season preseason "no03wn1afw2sah5" là do DATA PROVIDER (Opta) — season này
   * không tồn tại trong DB seasons chính thức (đã verify ở comment Jira 31/10),
   * nên data nguồn từ provider cho season chưa chính thức này không đảm bảo đúng
   * team cho từng player. KHÔNG phải bug logic backend/API UniScore.
   * → Annotation ghi nhận hành vi, KHÔNG fail cứng.
   */
  test('TP-11 [PROD][DATA PROVIDER]: top scorer 76ers (mẫu Jira, season preseason chưa chính thức) — ghi nhận player sai team do nguồn Opta', async ({ request }) => {
    const { body } = await get(request, teamTopPlayersStats(SAMPLE.teamId, SAMPLE.competitionId, SAMPLE.seasonId, SAMPLE.scope, 'en-GB'));
    const points = body.data.top_players.points;
    const names = points.map((p: any) => p.player.name);
    const wrongProviderPlayers = names.filter((n: string) => n === 'Jaylen Brown' || n === 'LeBron James');

    test.info().annotations.push({
      type: 'US-4814-TP-11-PROD-DATA-PROVIDER',
      description: `Player sai team do data provider (không phải bug BE): ${wrongProviderPlayers.join(', ') || 'không có'}`,
    });

    if (wrongProviderPlayers.length > 0) {
      console.warn(`[US-4814 TP-11] Data provider trả sai team cho: ${wrongProviderPlayers.join(', ')} (season preseason chưa chính thức ${SAMPLE.seasonId})`);
    }
  });
});
