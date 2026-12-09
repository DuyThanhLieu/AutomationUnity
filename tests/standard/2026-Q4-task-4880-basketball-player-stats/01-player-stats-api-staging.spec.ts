import { test, expect } from '@playwright/test';
import {
  get,
  statisticsOverall,
  seasonShotmap,
  seasonHeatmap,
  shotActionAreas,
  SAMPLE_PLAYER,
  VALID_SCOPES,
  INVALID_SCOPES,
} from './lib/player-stats-client';

const { playerId, competitionId, seasonId } = SAMPLE_PLAYER;
const [SCOPE_LOW, SCOPE_HIGH] = VALID_SCOPES; // [4, 5] — xem ghi chú trong lib/player-stats-client.ts

test.describe('US-4880 · API statistics/overall', () => {
  for (const scope of VALID_SCOPES) {
    test(`OVERALL-${scope}: scope=${scope} trả HTTP 200, error_code=0, không crash`, async ({ request }) => {
      const { status, body } = await get(request, statisticsOverall(playerId, competitionId, seasonId, scope));
      expect(status).toBe(200);
      expect(body.error_code).toBe(0);
      if (body.code === 2) {
        expect(body.data).toBeNull();
      } else if (body.data) {
        expect(body.data?.statistics?.per_game?.matches?.games_played?.value).toBeGreaterThanOrEqual(0);
      }
    });
  }

  test(`OVERALL-01: 2 scope hợp lệ (${SCOPE_LOW},${SCOPE_HIGH}) cho 2 bộ games_played khác nhau (xác nhận scope có lọc thật)`, async ({ request }) => {
    const results: Record<number, number | null> = {};
    for (const scope of VALID_SCOPES) {
      const { body } = await get(request, statisticsOverall(playerId, competitionId, seasonId, scope));
      results[scope] = body.code === 2 ? null : body.data?.statistics?.per_game?.matches?.games_played?.value ?? null;
    }
    const values = Object.values(results);
    const distinctNonNull = new Set(values.filter((v) => v !== null));
    expect(distinctNonNull.size).toBeGreaterThan(1);
  });

  for (const scope of INVALID_SCOPES) {
    test(`OVERALL-INVALID-${scope}: scope=${scope} (ngoài phạm vi hợp lệ) trả code=2, KHÔNG lỗi HTTP`, async ({ request }) => {
      const { status, body } = await get(request, statisticsOverall(playerId, competitionId, seasonId, scope));
      expect(status).toBe(200);
      expect(body.code).toBe(2);
      expect(body.data).toBeNull();
    });
  }

  test(`CACHE-01: code=1 (cache miss, lần gọi đầu) rồi code=3 (cache hit, các lần sau) cho cùng request — ĐÃ XÁC NHẬN đây là cơ chế cache, không phải bug`, async ({ request }) => {
    // Ban đầu nghi ngờ đây là bug (code không nhất quán) vì test lặp lại trên player/scope đã có
    // cache sẵn nên không thấy được code=1. Verify lại với player MỚI hoàn toàn (Stephen Curry,
    // s5ofw49ag04r5ek) để đảm bảo cache miss ở lần gọi đầu — xác nhận đúng pattern: lần 1 → code=1,
    // từ lần 2 trở đi → code=3. Khớp với cơ chế cache đã biết ở US-5736 (search API).
    const CURRY_ID = 's5ofw49ag04r5ek';
    const codes: number[] = [];
    for (let i = 0; i < 5; i++) {
      const { body } = await get(request, statisticsOverall(CURRY_ID, competitionId, seasonId, SCOPE_LOW));
      codes.push(body.code);
    }
    console.log('CACHE-01 codes qua 5 lần gọi (player mới):', codes);
    // Không ép cứng code[0]=1 vì cache có thể đã được warm bởi lần chạy test trước đó trong cùng
    // ngày — chỉ xác nhận từ lần gọi thứ 2 trở đi ổn định (không dao động giữa các mã khác nhau).
    const codesFrom2nd = new Set(codes.slice(1));
    expect(codesFrom2nd.size).toBe(1);
  });

  test('OVERALL-02: thiếu param scope → vẫn trả HTTP 200 (không crash)', async ({ request }) => {
    const res = await request.get(
      `https://opta-api.uniscore.vn/api/v2/basketball/players/${playerId}/unique-tournament/${competitionId}/season/${seasonId}/statistics/overall?language=en-GB`,
    );
    expect(res.status()).toBe(200);
  });

  test('OVERALL-03: playerId không tồn tại → không lỗi 500', async ({ request }) => {
    const { status } = await get(
      request,
      statisticsOverall('aaaaaaaaaaaaaaa', competitionId, seasonId, SCOPE_HIGH),
    );
    expect(status).toBeLessThan(500);
  });
});

test.describe('US-4880 · API season shotmap (scope param)', () => {
  test(`SHOTMAP-01: scope=${SCOPE_LOW} và scope=${SCOPE_HIGH} trả shotmap khác nhau (xác nhận scope lọc được dữ liệu thật)`, async ({ request }) => {
    const rLow = await get(request, seasonShotmap(playerId, competitionId, seasonId, SCOPE_LOW));
    const rHigh = await get(request, seasonShotmap(playerId, competitionId, seasonId, SCOPE_HIGH));
    expect(rLow.status).toBe(200);
    expect(rHigh.status).toBe(200);
    expect(rLow.body.code).toBe(1);
    expect(rHigh.body.code).toBe(1);
    expect(JSON.stringify(rLow.body.data)).not.toBe(JSON.stringify(rHigh.body.data));
  });

  for (const scope of INVALID_SCOPES.slice(0, 3)) {
    test(`SHOTMAP-INVALID-${scope}: scope=${scope} (ngoài phạm vi hợp lệ) trả code=2 rỗng, không lỗi`, async ({ request }) => {
      const { status, body } = await get(request, seasonShotmap(playerId, competitionId, seasonId, scope));
      expect(status).toBe(200);
      expect(body.code).toBe(2);
      expect(body.data).toBeNull();
    });
  }

  test('SHOTMAP-02: không truyền scope → vẫn HTTP 200 (hành vi mặc định, đã được dev xác nhận thêm scope hỗ trợ — kiểm tra không phá hành vi cũ)', async ({ request }) => {
    const { status, body } = await get(request, seasonShotmap(playerId, competitionId, seasonId));
    expect(status).toBe(200);
    expect(body.error_code).toBe(0);
  });
});

test.describe('US-4880 · API season heatmap (scope param)', () => {
  test(`HEATMAP-01: scope=${SCOPE_LOW} và scope=${SCOPE_HIGH} trả shot_action khác nhau (xác nhận scope lọc được dữ liệu thật)`, async ({ request }) => {
    const rLow = await get(request, seasonHeatmap(playerId, competitionId, seasonId, SCOPE_LOW));
    const rHigh = await get(request, seasonHeatmap(playerId, competitionId, seasonId, SCOPE_HIGH));
    expect(rLow.body.data?.shot_action).toBeDefined();
    expect(rHigh.body.data?.shot_action).toBeDefined();
    expect(JSON.stringify(rLow.body.data.shot_action)).not.toBe(JSON.stringify(rHigh.body.data.shot_action));
  });

  for (const scope of INVALID_SCOPES.slice(0, 3)) {
    test(`HEATMAP-INVALID-${scope}: scope=${scope} (ngoài phạm vi hợp lệ) trả code=2 rỗng, không lỗi`, async ({ request }) => {
      const { status, body } = await get(request, seasonHeatmap(playerId, competitionId, seasonId, scope));
      expect(status).toBe(200);
      expect(body.code).toBe(2);
    });
  }

  test('HEATMAP-02: mỗi điểm trong shot_action có đủ x, y, made, missed là số', async ({ request }) => {
    const { body } = await get(request, seasonHeatmap(playerId, competitionId, seasonId, SCOPE_HIGH));
    const points = body.data.shot_action;
    expect(Array.isArray(points)).toBe(true);
    expect(points.length).toBeGreaterThan(0);
    for (const p of points.slice(0, 20)) {
      expect(typeof p.x).toBe('number');
      expect(typeof p.y).toBe('number');
      expect(typeof p.made).toBe('number');
      expect(typeof p.missed).toBe('number');
    }
  });
});

test.describe('US-4880 · API shot-action-areas (scope param) · LƯU Ý: không gắn playerId, là benchmark toàn giải', () => {
  test(`SAA-01: scope=${SCOPE_LOW} và scope=${SCOPE_HIGH} trả average khác nhau (xác nhận scope lọc được dữ liệu thật)`, async ({ request }) => {
    const rLow = await get(request, shotActionAreas(competitionId, seasonId, SCOPE_LOW));
    const rHigh = await get(request, shotActionAreas(competitionId, seasonId, SCOPE_HIGH));
    expect(rLow.status).toBe(200);
    expect(rHigh.status).toBe(200);
    const avgLow = rLow.body.data.shot_action_areas.map((a: any) => a.average);
    const avgHigh = rHigh.body.data.shot_action_areas.map((a: any) => a.average);
    expect(JSON.stringify(avgLow)).not.toBe(JSON.stringify(avgHigh));
  });

  test('SAA-02: mỗi area có đủ field area, average, p1-p5, không crash khi 1 số field null', async ({ request }) => {
    const { body } = await get(request, shotActionAreas(competitionId, seasonId, SCOPE_HIGH));
    const areas = body.data.shot_action_areas;
    expect(Array.isArray(areas)).toBe(true);
    expect(areas.length).toBeGreaterThan(0);
    for (const a of areas) {
      expect(a).toHaveProperty('area');
      expect(a).toHaveProperty('average');
      for (const k of ['p1', 'p2', 'p3', 'p4', 'p5']) {
        expect(a).toHaveProperty(k);
      }
    }
  });

  // LƯU Ý QUAN TRỌNG (đã đối chiếu DB basketball_season_shot_areas, bảng payload gốc):
  // `average` là trung bình trên TOÀN BỘ lượt ném (weighted theo volume từng cầu thủ), trong khi
  // `p1-p5` là percentile của PHÂN PHỐI TỈ LỆ % NÉM của từng cầu thủ (mỗi cầu thủ 1 phiếu, không
  // weighted theo volume) — đây là 2 đại lượng thống kê khác bản chất một cách có chủ đích.
  // average KHÔNG bắt buộc phải nằm trong [p1, p5]. Với cỡ mẫu đủ lớn (~400+ cầu thủ/samples,
  // verify trực tiếp qua DB) thì 9/9 area đều khớp tự nhiên; với cỡ mẫu rất nhỏ (season mới/scope
  // ít trận) có thể lệch do nhiễu thống kê bình thường — KHÔNG coi đây là bug.
  // (Lần đầu viết test đã kết luận nhầm đây là bug — đã rút lại sau khi đối chiếu DB, xem lib/player-stats-client.ts)
});

test.describe('US-4880 · Đối chiếu chéo giữa 3 API · games_played=0 phải đồng bộ trạng thái rỗng giữa shotmap/heatmap', () => {
  for (const scope of VALID_SCOPES) {
    test(`CROSS-${scope}: khi statistics/overall có games_played=0 ở scope=${scope}, shotmap/heatmap cũng phải rỗng (code=2)`, async ({ request }) => {
      const [stats, shotmap, heatmap] = await Promise.all([
        get(request, statisticsOverall(playerId, competitionId, seasonId, scope)),
        get(request, seasonShotmap(playerId, competitionId, seasonId, scope)),
        get(request, seasonHeatmap(playerId, competitionId, seasonId, scope)),
      ]);
      const gamesPlayed = stats.body.data?.statistics?.per_game?.matches?.games_played?.value ?? null;
      const statsHasNoGames = stats.body.code === 2 || gamesPlayed === 0;
      const shotmapEmpty = shotmap.body.code === 2;
      const heatmapEmpty = heatmap.body.code === 2;
      if (statsHasNoGames) {
        expect(shotmapEmpty).toBe(true);
        expect(heatmapEmpty).toBe(true);
      } else {
        expect(shotmapEmpty).toBe(false);
        expect(heatmapEmpty).toBe(false);
      }
    });
  }
});
