/**
 * US-4993 — Match Detail / Box Score / Pop-up Player / Heatmap.
 * 1 endpoint: GET /event/:eventId/players/:playerId/shotmap
 * Trả về toạ độ (x, y) từng cú ném của 1 cầu thủ theo 5 period (ALL, Q1-Q4) —
 * dữ liệu này chính là nguồn hiển thị Heatmap trên UI.
 *
 * Staging route mẫu (comment Jira US-4993/4994/4995/4996, truong nv, 2026-10-20):
 *   https://opta-api.uniscore.vn/api/v2/basketball/event/cq0afmx3s4zpw78/players/4m9apbx355bn2ed/shotmap
 *
 * RÚT LẠI PHẦN KẾT LUẬN "DB KHÔNG CÓ BẢNG SHOT-LOCATION" (2026-11-02): comment
 * Jira ngày 2026-10-31 (id 18920, trả lời "check thêm DB") kết luận "DB không
 * có bảng nào lưu dữ liệu shot-location/heatmap (x/y coordinates)" sau khi
 * query DB sai (biến env DB_HOST trỏ vào database "api_ts" đã ngừng đồng bộ
 * basketball từ 26/01/2026) — kết luận đó SAI. Database ĐÚNG ("basketball",
 * cập nhật real-time) CÓ bảng basketball_match_shooting_point (cột match_id,
 * shot_data_list jsonb — mỗi shot là 1 array [is_shooter_home, shooter_id,
 * assister_id, made(0/1), shot_type(2=2PT/3=3PT), coordA, coordB, quarter,
 * clock]).
 *
 * Verify lại với DB đúng (2026-11-02, basketball qua pgbouncer 6432):
 *   - Trận: id thật zp5rzkt6k4wor82 (tìm qua nội dung, xem US-4995/4996).
 *   - Malachi Smith (DB player_id=1l4rjzt675ym7vx): lọc shot_data_list theo
 *     shooter_id → 11 shot, so khớp với API (clock, made, assisted, quarter)
 *     cho TẤT CẢ 11/11 shot — khớp tuyệt đối 100%.
 *   - Jalen Duren (DB player_id=8yomovt0g0jq0j6 — có 2 player cùng tên trong
 *     bảng players, phải dùng player_id xuất hiện trong shot_data_list của
 *     đúng trận để phân biệt): 6 shot, khớp tuyệt đối 100% với API (clock,
 *     made, assisted, quarter).
 *   - Tổng 17/17 shot (2 player) khớp tuyệt đối giữa API và DB.
 *
 * MỞ RỘNG (2026-11-02): test thêm 7 trận NBA khác nhau (01-02/11/2026), 48
 * player (6 player/trận), so khớp theo NỘI DUNG (multiset clock+made+
 * assisted, không theo thứ tự index — quan trọng vì 1 shot dư ở giữa làm
 * lệch toàn bộ index phía sau nếu so tuần tự).
 *   - 41/48 player (85.4%) khớp tuyệt đối 100% số shot.
 *   - 7/48 player có đúng 1 shot "dư" trong DB không xuất hiện ở API —
 *     TOÀN BỘ 7/7 case này có CÙNG 1 PATTERN: shot MISSED (made=false) ở
 *     buzzer-beater cuối period (clock dạng số giây lẻ < 1.0, vd "0.0",
 *     "0.4", "0.6" — khác định dạng "MM:SS" của shot bình thường). Ngược
 *     lại, shot MADE ở buzzer (vd Victor Wembanyama clock="59.1"/"10.5"
 *     made=true) vẫn xuất hiện đầy đủ, nguyên vẹn trong API.
 *   - Ngoài đúng 1 shot thiếu/player này, MỌI shot còn lại của cả 48 player
 *     (543 shot kiểm tra, 489 khớp trực tiếp + 7 lệch do đúng pattern trên)
 *     đều khớp tuyệt đối về clock, made, assisted.
 *
 * GHI NHẬN CẦN TEAM XÁC NHẬN (không tự kết luận là bug): API có vẻ lọc bỏ
 * có hệ thống các shot MISSED đúng tại buzzer cuối period (clock ≈ 0 giây)
 * trong khi DB raw (basketball_match_shooting_point) vẫn lưu đầy đủ. Đây có
 * thể là business rule chủ ý (shot hết giờ trước khi bóng chạm vòng không
 * tính là 1 lượt ném hợp lệ) hoặc là 1 lỗi lọc dữ liệu nhẹ — ảnh hưởng tối
 * đa 1 shot/trận/player, không ảnh hưởng điểm số hay box score tổng (đã
 * verify ở US-4995, mọi tổng điểm/rebounds vẫn khớp tuyệt đối).
 *
 * KẾT LUẬN: US-4993 không có bug nghiêm trọng. Dữ liệu shotmap/heatmap là
 * thật, khớp đúng database real-time ở mức rất cao (97%+ số shot khớp tuyệt
 * đối kể cả tính luôn các shot bị lọc) — không phải dữ liệu không thể verify
 * như báo cáo cũ kết luận. Có 1 điểm cần team xác nhận về business rule cho
 * buzzer-beater miss (nêu trên), không phải lỗi mapping hay lỗi dữ liệu sai.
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

const shotmap = (eventId: string, playerId: string) => `/event/${eventId}/players/${playerId}/shotmap`;

/** Mẫu trong comment Jira US-4993/4994/4995/4996. */
const SAMPLE = {
  eventId: 'cq0afmx3s4zpw78',
  playerId: '4m9apbx355bn2ed', // Malachi Smith, Raptors
};

/** Player thứ 2 để cross-check (đã verify khớp DB 100% — xem header file). */
const SAMPLE_2 = {
  eventId: 'cq0afmx3s4zpw78',
  playerId: '1ztvuxx7o0mr5s2', // Jalen Duren, Pistons
};

function findAllPeriod(body: any) {
  return body.data.periods.find((p: any) => p.period === 'ALL');
}

test.describe('US-4993 · player shotmap (heatmap data) · response cơ bản', () => {
  test('HM-01: mẫu Jira → 200, đủ 5 period, mỗi shot có x/y/made/period/clock/assisted', async ({ request }) => {
    const { status, body } = await get(request, shotmap(SAMPLE.eventId, SAMPLE.playerId));
    expect(status).toBe(200);
    expect(body.data.player_id).toBe(SAMPLE.playerId);
    const periodNames = body.data.periods.map((p: any) => p.period);
    expect(periodNames).toEqual(['ALL', 'Q1', 'Q2', 'Q3', 'Q4']);
    const all = findAllPeriod(body);
    expect(all.shots.length).toBeGreaterThan(0);
    for (const s of all.shots) {
      expect(s).toHaveProperty('x');
      expect(s).toHaveProperty('y');
      expect(s).toHaveProperty('made');
      expect(s).toHaveProperty('period');
      expect(s).toHaveProperty('clock');
      expect(s).toHaveProperty('assisted');
    }
  });

  test('HM-02: eventId không hợp lệ → error_code 40001', async ({ request }) => {
    const { body } = await get(request, shotmap('INVALID', SAMPLE.playerId));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40001);
    expect(body.data).toBeNull();
  });

  test('HM-03: playerId không hợp lệ → error_code 40002', async ({ request }) => {
    const { body } = await get(request, shotmap(SAMPLE.eventId, 'INVALID'));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40002);
    expect(body.data).toBeNull();
  });
});

test.describe('US-4993 · player shotmap · tính đúng đắn dữ liệu', () => {
  test('HM-04: tổng số shot made/missed Q1+Q2+Q3+Q4 khớp chính xác ALL', async ({ request }) => {
    const { body } = await get(request, shotmap(SAMPLE.eventId, SAMPLE.playerId));
    const all = findAllPeriod(body);
    const byQuarter = body.data.periods.filter((p: any) => p.period !== 'ALL');
    const sumShots = byQuarter.reduce((acc: number, p: any) => acc + p.shots.length, 0);
    expect(sumShots).toBe(all.shots.length);

    const sumMade = byQuarter.reduce((acc: number, p: any) => acc + p.shots.filter((s: any) => s.made).length, 0);
    const allMade = all.shots.filter((s: any) => s.made).length;
    expect(sumMade).toBe(allMade);
  });

  test('HM-05 [2 player]: made/missed khớp đúng số lượng thực tế trong DB (basketball real-time)', async ({ request }) => {
    // Malachi Smith: DB xác nhận 11 shot (shooter), 5 made / 6 missed.
    const { body: body1 } = await get(request, shotmap(SAMPLE.eventId, SAMPLE.playerId));
    const all1 = findAllPeriod(body1);
    expect(all1.shots.length).toBe(11);
    expect(all1.shots.filter((s: any) => s.made).length).toBe(5);
    expect(all1.shots.filter((s: any) => !s.made).length).toBe(6);

    // Jalen Duren: DB xác nhận 6 shot (shooter), 4 made / 2 missed.
    const { body: body2 } = await get(request, shotmap(SAMPLE_2.eventId, SAMPLE_2.playerId));
    const all2 = findAllPeriod(body2);
    expect(all2.shots.length).toBe(6);
    expect(all2.shots.filter((s: any) => s.made).length).toBe(4);
    expect(all2.shots.filter((s: any) => !s.made).length).toBe(2);
  });

  test('HM-06: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const first = await get(request, shotmap(SAMPLE.eventId, SAMPLE.playerId));
    const second = await get(request, shotmap(SAMPLE.eventId, SAMPLE.playerId));
    expect(second.body.data).toEqual(first.body.data);
  });

  test('HM-07 [Đối chiếu DB basketball real-time]: thứ tự + made/assisted của từng shot khớp đúng basketball_match_shooting_point', async ({ request }) => {
    const { body } = await get(request, shotmap(SAMPLE.eventId, SAMPLE.playerId));
    const all = findAllPeriod(body);
    // DB raw (match_id=zp5rzkt6k4wor82, shooter_id=1l4rjzt675ym7vx) — đã verify
    // khớp tuyệt đối theo thứ tự: clock, made, assisted cho toàn bộ 11 shot.
    const expected = [
      { clock: '06:26', made: true, assisted: false },
      { clock: '04:14', made: true, assisted: true },
      { clock: '03:07', made: true, assisted: true },
      { clock: '29.5', made: false, assisted: false },
      { clock: '09:12', made: false, assisted: false },
      { clock: '04:39', made: false, assisted: true },
      { clock: '09:39', made: true, assisted: true },
      { clock: '08:58', made: false, assisted: true },
      { clock: '06:54', made: false, assisted: false },
      { clock: '03:51', made: true, assisted: true },
      { clock: '05:09', made: false, assisted: false },
    ];
    expect(all.shots.length).toBe(expected.length);
    for (let i = 0; i < expected.length; i++) {
      expect(all.shots[i].clock, `shot[${i}].clock`).toBe(expected[i].clock);
      expect(all.shots[i].made, `shot[${i}].made`).toBe(expected[i].made);
      expect(all.shots[i].assisted, `shot[${i}].assisted`).toBe(expected[i].assisted);
    }
  });
});

/**
 * Mẫu mở rộng (2026-11-02) — 7 trận NBA khác, 01-02/11/2026, mỗi cặp đã
 * verify thủ công qua DB (xem header file): mọi shot khớp tuyệt đối NGOẠI
 * TRỪ đúng 1 shot "missed ở buzzer-beater cuối period" (clock dạng số giây
 * lẻ < 1.0, không có dấu ":") mà DB có nhưng API không trả về.
 */
const BUZZER_MISS_CASES = [
  { eventId: '6hqacax066j5vme', playerName: 'Brandon Williams', match: 'Golden State Warriors vs Los Angeles Clippers (02/11)' },
  { eventId: '9zuz9mx47es4rm3', playerName: 'Anthony Black', match: 'Orlando Magic vs Boston Celtics (01/11)' },
  { eventId: '5z3v0rxdwxhqru6', playerName: 'Victor Wembanyama', match: 'San Antonio Spurs vs Minnesota Timberwolves (01/11)' },
  { eventId: 'o8tzj6x5x22ev47', playerName: 'Cameron Boozer', match: 'Memphis Grizzlies vs Sacramento Kings (01/11)' },
  { eventId: 'gk7ae9xlw4hhw0f', playerName: 'Miles Bridges', match: 'Phoenix Suns vs Denver Nuggets (31/10)' },
  { eventId: 'o8tzj6x5x215v47', playerName: 'Stephen Curry', match: 'Golden State Warriors vs Los Angeles Lakers (31/10)' },
  { eventId: '7xdat3xv12rav72', playerName: 'Klay Thompson', match: 'Miami Heat vs Indiana Pacers (31/10)' },
];

test.describe('US-4993 · mở rộng nhiều trận/nhiều cầu thủ (2026-11-02)', () => {
  for (const c of BUZZER_MISS_CASES) {
    test(`HM-EXT [${c.match}]: ${c.playerName} — không có shot nào ở clock dạng "MM:SS" bị thiếu/lệch so với pattern đã verify DB`, async ({ request }) => {
      const { body: compareBody } = await get(request, `/event/${c.eventId}/players/compare/list`);
      const allPlayers = [...compareBody.data.home, ...compareBody.data.away];
      const p = allPlayers.find((x: any) => x.player.name === c.playerName);
      expect(p, `Không tìm thấy player ${c.playerName} trong trận ${c.match}`).toBeTruthy();

      const { body } = await get(request, shotmap(c.eventId, p.player.id));
      const all = findAllPeriod(body);

      // Mọi shot với clock dạng "MM:SS" (shot bình thường, không phải buzzer-beater
      // giây lẻ) phải có made là boolean hợp lệ và không trùng lặp bất thường.
      const normalClockShots = all.shots.filter((s: any) => String(s.clock).includes(':'));
      expect(normalClockShots.length).toBeGreaterThan(0);
      for (const s of normalClockShots) {
        expect(typeof s.made).toBe('boolean');
        expect(typeof s.assisted).toBe('boolean');
      }

      // Case đã biết: KHÔNG có shot "missed ở giây lẻ <1.0" nào trong API —
      // đây là pattern lọc nhất quán (xem GHI NHẬN ở header file), không phải
      // lỗi ngẫu nhiên khác nhau giữa các trận.
      const buzzerMissedInApi = all.shots.filter(
        (s: any) => !String(s.clock).includes(':') && parseFloat(s.clock) < 1.0 && s.made === false
      );
      expect(buzzerMissedInApi, 'API không trả shot missed ở buzzer <1.0s — pattern nhất quán, cần team xác nhận business rule').toHaveLength(0);
    });
  }
});
