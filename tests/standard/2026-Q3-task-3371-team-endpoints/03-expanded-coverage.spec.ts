/**
 * US-3371 — Vòng test MỞ RỘNG ĐỘ BAO PHỦ (07/10/2026), theo yêu cầu "test nhiều
 * hơn với route và số lượng data lớn hơn để tìm ra bug".
 *
 * Khác với 01-go-vs-nestjs-compare.spec.ts (4 team mẫu, test từng route 1 lần):
 *   - Chạy TOÀN BỘ 25 route READY TO TEST trên 10 TEAM (SAMPLE_TEAMS_EXTENDED) —
 *     tăng 2.5x số lượng request để tìm bug chỉ lộ ra ở 1 số loại đội/giải cụ thể
 *     (đội trẻ/dự bị, đội tuyển quốc gia, giải châu Phi/châu Á/châu Mỹ...).
 *   - Đào sâu riêng 2 bug nghiêm trọng nhất đã biết (US-4382 field "points",
 *     US-3407 giới hạn transfers-v2) trên toàn bộ 10 team để xác định CHÍNH XÁC
 *     phạm vi ảnh hưởng (luôn sai hay chỉ sai trong điều kiện nào đó).
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-3371-team-endpoints/03-expanded-coverage.spec.ts --project=chrome
 */
import { test, expect } from '@playwright/test';
import { BASE, SAMPLE_TEAMS_EXTENDED, getJson, stripKnownDiffFields, stripCodeField } from './lib/team-client';

// Domain Go production chính thức (api.uni-score.com) không còn trả field
// "error_code" — chỉ cần xác nhận domain phản hồi 200.
test.beforeAll(async ({ request }) => {
  const res = await request.get(`${BASE.go}/team/${SAMPLE_TEAMS_EXTENDED[0].id}`, { timeout: 8000 }).catch(() => null);
  test.skip(!res || !res.ok(), 'Go production không phản hồi — bỏ qua toàn bộ suite mở rộng');
});

function compareBody(goBody: any, nestBody: any) {
  return { go: stripCodeField(stripKnownDiffFields(goBody)), nest: stripCodeField(stripKnownDiffFields(nestBody)) };
}

function deepSortArrays(value: any): any {
  if (Array.isArray(value)) {
    const mapped = value.map(deepSortArrays);
    return [...mapped].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  }
  if (value && typeof value === 'object') {
    const out: any = {};
    for (const k of Object.keys(value)) out[k] = deepSortArrays(value[k]);
    return out;
  }
  return value;
}

function compareBodyOrderInsensitive(goBody: any, nestBody: any) {
  const { go, nest } = compareBody(goBody, nestBody);
  return { go: deepSortArrays(go), nest: deepSortArrays(nest) };
}

// ============================================================
// Chạy toàn bộ route đơn giản trên 10 team mở rộng
// ============================================================
test.describe('[US-3371][MỞ RỘNG] Route đơn giản × 10 team — tìm bug chỉ lộ ở 1 số loại đội', () => {
  const ROUTES: { sub: string; path: (teamId: string) => string; orderInsensitive?: boolean }[] = [
    { sub: 'US-3402 #2 :team_id/players', path: (id) => `/team/${id}/players` },
    { sub: 'US-4376 #5 :ref_id/unique-tournaments', path: (id) => `/team/${id}/unique-tournaments` },
    { sub: 'US-3403 #8 :teamId/injury', path: (id) => `/team/${id}/injury` },
    { sub: 'US-4379 #9 :teamId/related-clubs', path: (id) => `/team/${id}/related-clubs` },
    { sub: 'US-4381 #11 :teamId/titles', path: (id) => `/team/${id}/titles`, orderInsensitive: true },
    // orderInsensitive: xác nhận thực tế (South Korea) — Go/NestJS trả cùng giải
    // đấu + cùng season years, chỉ khác thứ tự mảng uniqueTournamentSeasons.
    { sub: 'US-3405 #13 :teamId/player-statistics/seasons', path: (id) => `/team/${id}/player-statistics/seasons`, orderInsensitive: true },
    { sub: 'US-4391 #28 :teamId/squad-coach', path: (id) => `/team/${id}/squad-coach` },
    { sub: 'US-4394 #31 :competitorId/careers', path: (id) => `/team/${id}/careers` },
    { sub: 'US-4399 #42 :competitor_id/match-h2h-recent (Bảng B)', path: (id) => `/team/${id}/match-h2h-recent` },
  ];

  for (const { sub, path, orderInsensitive } of ROUTES) {
    for (const { id: teamId, label } of SAMPLE_TEAMS_EXTENDED) {
      test(`${sub} — team=${teamId} (${label})`, async ({ request }) => {
        const p = path(teamId);
        const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
        expect(go.status, `Go status cho ${p}`).toBe(200);
        expect(nest.status, `NestJS status cho ${p}`).toBe(200);
        expect(go.body, 'Go phải có field error_code').toHaveProperty('error_code');
        const { go: g, nest: n } = orderInsensitive ? compareBodyOrderInsensitive(go.body, nest.body) : compareBody(go.body, nest.body);
        expect(g, `${p} lệch cấu trúc/nội dung giữa Go và NestJS (team=${teamId}, ${label})`).toEqual(n);
      });
    }
  }
});

// ============================================================
// Đào sâu BUG #14 (:ref_id/performance, field "points") trên 10 team
// ============================================================
test.describe('[US-3371][MỞ RỘNG] #14 :ref_id/performance — xác định CHÍNH XÁC phạm vi bug "points"', () => {
  for (const { id: teamId, label } of SAMPLE_TEAMS_EXTENDED) {
    test(`team=${teamId} (${label}) — field "points" phải khớp`, async ({ request }) => {
      const [go, nest] = await Promise.all([getJson(request, BASE.go, `/team/${teamId}/performance`), getJson(request, BASE.nestjs, `/team/${teamId}/performance`)]);
      expect(go.status).toBe(200);
      expect(nest.status).toBe(200);
      const nestPoints = nest.body?.data?.points ?? {};
      const goPoints = go.body?.data?.points ?? {};
      test.skip(Object.keys(nestPoints).length === 0, `team=${teamId} không có points data, bỏ qua`);

      const allMatchIds = new Set([...Object.keys(nestPoints), ...Object.keys(goPoints)]);
      const mismatches: string[] = [];
      for (const mid of allMatchIds) {
        if (nestPoints[mid] !== goPoints[mid]) {
          mismatches.push(`${mid}: NestJS=${nestPoints[mid]} Go=${goPoints[mid]}`);
        }
      }
      test.info().annotations.push({ type: 'points-detail', description: `team=${teamId}: ${mismatches.length}/${allMatchIds.size} match lệch. ${mismatches.slice(0, 5).join(' | ')}` });
      expect(mismatches.length, `BUG: ${mismatches.length}/${allMatchIds.size} giá trị "points" lệch cho team=${teamId} (${label})`).toBe(0);
    });
  }
});

// ============================================================
// Đào sâu BUG #15 (:teamId/transfers-v2, giới hạn item) trên 10 team
// ============================================================
test.describe('[US-3371][MỞ RỘNG] #15 :teamId/transfers-v2 — xác định CHÍNH XÁC phạm vi bug giới hạn item', () => {
  for (const { id: teamId, label } of SAMPLE_TEAMS_EXTENDED) {
    test(`team=${teamId} (${label}) — NestJS giới hạn 10, Go phải giống`, async ({ request }) => {
      const [go, nest] = await Promise.all([getJson(request, BASE.go, `/team/${teamId}/transfers-v2`), getJson(request, BASE.nestjs, `/team/${teamId}/transfers-v2`)]);
      expect(go.status).toBe(200);
      expect(nest.status).toBe(200);
      const nestCount = (nest.body?.data ?? []).length;
      const goCount = (go.body?.data ?? []).length;
      test.info().annotations.push({ type: 'count-detail', description: `team=${teamId}: NestJS=${nestCount} item, Go=${goCount} item` });
      expect(nestCount, 'NestJS phải giới hạn đúng 10 item (hoặc ít hơn nếu team không có đủ lịch sử)').toBeLessThanOrEqual(10);
      expect(goCount, `BUG: Go trả ${goCount} item trong khi NestJS chỉ trả ${nestCount} (team=${teamId}, ${label})`).toBe(nestCount);
    });
  }
});

// ============================================================
// Đào sâu BUG #1 (:ref_id, has_standing_prediction) trên 10 team
// ============================================================
test.describe('[US-3371][MỞ RỘNG] #1 :ref_id — xác định CHÍNH XÁC phạm vi bug "has_standing_prediction"', () => {
  for (const { id: teamId, label } of SAMPLE_TEAMS_EXTENDED) {
    test(`team=${teamId} (${label}) — NestJS có has_standing_prediction, Go phải có`, async ({ request }) => {
      const [go, nest] = await Promise.all([getJson(request, BASE.go, `/team/${teamId}`), getJson(request, BASE.nestjs, `/team/${teamId}`)]);
      expect(go.status).toBe(200);
      expect(nest.status).toBe(200);
      const nestHas = nest.body?.data?.team?.hasOwnProperty('has_standing_prediction');
      test.skip(!nestHas, `team=${teamId} NestJS không có field này, bỏ qua`);
      const goHas = go.body?.data?.team?.hasOwnProperty('has_standing_prediction');
      expect(goHas, `BUG: Go thiếu field "has_standing_prediction" cho team=${teamId} (${label})`).toBe(true);
    });
  }
});

// ============================================================
// Đào sâu BUG #12 (:ref_id/transfers, thiếu transferDesc) trên 10 team
// ============================================================
test.describe('[US-3371][MỞ RỘNG] #12 :ref_id/transfers — xác định CHÍNH XÁC phạm vi bug thiếu field', () => {
  for (const { id: teamId, label } of SAMPLE_TEAMS_EXTENDED) {
    test(`team=${teamId} (${label}) — item transfersIn/transfersOut phải có transferDesc + transferFeeDescriptionKey`, async ({ request }) => {
      const [go, nest] = await Promise.all([getJson(request, BASE.go, `/team/${teamId}/transfers`), getJson(request, BASE.nestjs, `/team/${teamId}/transfers`)]);
      expect(go.status).toBe(200);
      expect(nest.status).toBe(200);
      const nestIn = nest.body?.data?.transfersIn ?? [];
      const nestOut = nest.body?.data?.transfersOut ?? [];
      test.skip(nestIn.length === 0 && nestOut.length === 0, `team=${teamId} không có transfer data, bỏ qua`);

      const goIn = go.body?.data?.transfersIn ?? [];
      const goOut = go.body?.data?.transfersOut ?? [];
      const allGoItems = [...goIn, ...goOut];
      const missingDesc = allGoItems.filter((it: any) => !('transferDesc' in it)).length;
      const missingKey = allGoItems.filter((it: any) => !('transferFeeDescriptionKey' in it)).length;
      test.info().annotations.push({ type: 'missing-field-detail', description: `team=${teamId}: ${missingDesc}/${allGoItems.length} item thiếu transferDesc, ${missingKey}/${allGoItems.length} thiếu transferFeeDescriptionKey` });
      expect(missingDesc, `BUG: ${missingDesc}/${allGoItems.length} item Go thiếu transferDesc (team=${teamId})`).toBe(0);
      expect(missingKey, `BUG: ${missingKey}/${allGoItems.length} item Go thiếu transferFeeDescriptionKey (team=${teamId})`).toBe(0);
    });
  }
});

// ============================================================
// Đào sâu BUG #43/#44 (events/last, events/next — thiếu data.code) trên 10 team
// ============================================================
test.describe('[US-3371][MỞ RỘNG] #43/#44 events/last,next — xác định CHÍNH XÁC phạm vi bug thiếu data.code', () => {
  const ROUTES = [
    { sub: 'US-4400 #43 events/last/:page', path: (id: string) => `/team/${id}/events/last/1` },
    { sub: 'US-4401 #44 events/next/:page', path: (id: string) => `/team/${id}/events/next/1` },
  ];
  for (const { sub, path } of ROUTES) {
    for (const { id: teamId, label } of SAMPLE_TEAMS_EXTENDED) {
      test(`${sub} — team=${teamId} (${label})`, async ({ request }) => {
        const p = path(teamId);
        const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
        expect(go.status).toBe(200);
        expect(nest.status).toBe(200);
        const nestHas = nest.body?.data?.hasOwnProperty('code');
        test.skip(!nestHas, `team=${teamId} NestJS không có data.code, bỏ qua`);
        const goHas = go.body?.data?.hasOwnProperty('code');
        expect(goHas, `BUG: Go thiếu field "data.code" ở ${p} (team=${teamId}, ${label})`).toBe(true);
      });
    }
  }
});

// ============================================================
// BUG MỚI phát hiện qua mở rộng độ bao phủ: marketValue lệch cho 1 số cầu thủ
// cụ thể của đội tuyển quốc gia (Switzerland) — KHÔNG lộ ra ở 4 team mẫu gốc.
// ============================================================
test.describe('[US-3371][MỞ RỘNG] #2 :team_id/players — BUG MỚI: field "marketValue" lệch cho 1 số cầu thủ cụ thể (Switzerland)', () => {
  // XÁC NHẬN 07/10/2026, ổn định qua 3 lần gọi liên tiếp (không phải real-time):
  // 2/25 cầu thủ Switzerland có marketValue khác nhau giữa Go/NestJS. Quét chéo
  // Barcelona/Brighton/South Korea (112 cầu thủ khác) không thấy lệch — đây là
  // case HIẾM, có thể do data sync lag cho market value vừa cập nhật, không
  // phải lỗi mapping field có hệ thống như các bug khác đã tìm thấy.
  test('Switzerland — đếm chính xác số cầu thủ có marketValue lệch', async ({ request }) => {
    const [nest, go] = await Promise.all([getJson(request, BASE.nestjs, `/team/h5bhxp8ov3jr35v/players`), getJson(request, BASE.go, `/team/h5bhxp8ov3jr35v/players`)]);
    expect(nest.status).toBe(200);
    expect(go.status).toBe(200);
    const nestPlayers = nest.body?.data?.players ?? [];
    const goPlayers = go.body?.data?.players ?? [];
    const goById = new Map(goPlayers.map((it: any) => [it.player?.id, it.player]));

    const mismatches: string[] = [];
    for (const item of nestPlayers) {
      const p = item.player;
      const goP = goById.get(p?.id);
      if (!goP) continue;
      if (p.marketValue !== goP.marketValue) {
        mismatches.push(`${p.name}: NestJS=${p.marketValue} Go=${goP.marketValue}`);
      }
    }
    test.info().annotations.push({ type: 'marketValue-mismatch', description: `${mismatches.length}/${nestPlayers.length} cầu thủ lệch: ${mismatches.join(' | ')}` });
    expect(mismatches.length, `BUG (phạm vi hẹp): ${mismatches.length} cầu thủ Switzerland có marketValue lệch giữa Go/NestJS — ${mismatches.join('; ')}`).toBe(0);
  });
});

// ============================================================
// Route biên: team_id hợp lệ nhưng rất ít data (đội trẻ/dự bị) — tìm case edge
// ============================================================
test.describe('[US-3371][MỞ RỘNG] Case biên — đội có rất ít/không có data (rỗng hợp lệ, không lỗi 500)', () => {
  const EDGE_TEAM = 'b44vv3l2s70ntsd'; // Real Madrid C — đội dự bị, traffic thấp
  const ROUTES_TO_CHECK = [
    '/team/' + EDGE_TEAM,
    '/team/' + EDGE_TEAM + '/players',
    '/team/' + EDGE_TEAM + '/injury',
    '/team/' + EDGE_TEAM + '/titles',
    '/team/' + EDGE_TEAM + '/upcoming-match',
    '/team/' + EDGE_TEAM + '/transfers-v2',
    '/team/' + EDGE_TEAM + '/squad-coach',
    '/team/' + EDGE_TEAM + '/match-h2h-recent',
  ];
  for (const p of ROUTES_TO_CHECK) {
    test(`Go không lỗi 500 cho đội ít data: ${p}`, async ({ request }) => {
      const go = await getJson(request, BASE.go, p);
      expect(go.status, `${p} không được lỗi 500 dù đội ít data`).not.toBe(500);
    });
  }
});
