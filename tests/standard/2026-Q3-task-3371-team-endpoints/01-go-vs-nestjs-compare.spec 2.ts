/**
 * US-3371 — [Go] Migrate Team endpoints → api-football-teams.
 * So sánh Go (test-go-staging-api) vs NestJS (opta-api) cho 25 route đang
 * READY TO TEST (trạng thái subtask thật, JQL parent=US-3371, 2026-10-07).
 *
 * 13 route còn lại (READY ON DEV) CHƯA deploy staging — không test ở file này,
 * xem sheet "Bảng A/B" trong TESTCASE_US3371_TeamEndpoints.xlsx để biết route nào.
 *
 * Route US-4397 (historical-recent-match) đã test riêng và đầy đủ hơn ở
 * tests/standard/2026-Q3-task-1165-historical-recent-match/ — không lặp lại ở đây.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-3371-team-endpoints/ --project=chrome
 */
import { test, expect } from '@playwright/test';
import { BASE, SAMPLE_TEAMS, getJson, stripKnownDiffFields, stripCodeField } from './lib/team-client';

const BARCA = 'h5bhxp8o920r35v';
const LA_LIGA = 'ym2xwfiotyu669p';
const SEASON = 'hesv5ylr6j1sdxd';
const SPORT_EVENT = '6hqac9lu3o4kvme';

// Domain Go production chính thức (api.uni-score.com, xác nhận 2026-10-13) không
// còn trả field "error_code" như các domain test cũ — chỉ cần xác nhận domain
// phản hồi 200 là đủ, domain đã được chốt cứng trong BASE.go.
test.beforeAll(async ({ request }) => {
  const res = await request.get(`${BASE.go}/team/${BARCA}`, { timeout: 8000 }).catch(() => null);
  test.skip(!res || !res.ok(), 'Go production không phản hồi — bỏ qua toàn bộ suite');
});

/** So sánh chuẩn: loại code/message/error_code, giữ nguyên phần còn lại. */
function compareBody(goBody: any, nestBody: any) {
  return { go: stripCodeField(stripKnownDiffFields(goBody)), nest: stripCodeField(stripKnownDiffFields(nestBody)) };
}

/**
 * Sort đệ quy MỌI mảng theo JSON string của từng phần tử trước khi so sánh.
 * Nhiều route trả đúng tập dữ liệu nhưng KHÔNG đảm bảo thứ tự ổn định (đã xác
 * nhận thực tế ở #11 titles, #35 list-matches) — so theo thứ tự gây báo bug giả.
 */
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

test.describe('[US-3371] Bảng A — route đơn giản (P0, không cần param phụ)', () => {
  // #1 (:ref_id), #6 (upcoming-match), #12 (transfers), #14 (performance) và
  // #15 (transfers-v2) loại khỏi so sánh cứng chung — mỗi route có bug riêng
  // đã xác nhận (hoặc field Go cải tiến hợp lệ), test case dành riêng bên dưới.
  const ROUTES: { sub: string; path: (teamId: string) => string }[] = [
    { sub: 'US-3402 #2 :team_id/players', path: (id) => `/team/${id}/players` },
    { sub: 'US-4376 #5 :ref_id/unique-tournaments', path: (id) => `/team/${id}/unique-tournaments` },
    { sub: 'US-3403 #8 :teamId/injury', path: (id) => `/team/${id}/injury` },
    { sub: 'US-4379 #9 :teamId/related-clubs', path: (id) => `/team/${id}/related-clubs` },
    { sub: 'US-4381 #11 :teamId/titles', path: (id) => `/team/${id}/titles` },
    // #12 (:ref_id/transfers) loại khỏi so sánh cứng — bug riêng (thiếu field
    // transferDesc/transferFeeDescriptionKey), test case dành riêng bên dưới.
    { sub: 'US-3405 #13 :teamId/player-statistics/seasons', path: (id) => `/team/${id}/player-statistics/seasons` },
    // #14 (:ref_id/performance) loại khỏi so sánh cứng — BUG NGHIÊM TRỌNG
    // riêng (field "points" tính hoàn toàn khác công thức), test case dành
    // riêng bên dưới.
    { sub: 'US-4391 #28 :teamId/squad-coach', path: (id) => `/team/${id}/squad-coach` },
    { sub: 'US-4394 #31 :competitorId/careers', path: (id) => `/team/${id}/careers` },
  ];

  // Route trả MẢNG không đảm bảo thứ tự ổn định (xác nhận thực tế ở #11
  // titles: cùng tập item, chỉ hoán vị trí) — dùng so sánh không phân biệt
  // thứ tự cho các route này để không báo bug giả.
  const ORDER_INSENSITIVE_SUBS = new Set(['US-4381 #11 :teamId/titles']);

  for (const { sub, path } of ROUTES) {
    for (const { id: teamId, label } of SAMPLE_TEAMS) {
      test(`${sub} — team=${teamId} (${label})`, async ({ request }) => {
        const p = path(teamId);
        const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
        expect(go.status, `Go status cho ${p}`).toBe(200);
        expect(nest.status, `NestJS status cho ${p}`).toBe(200);
        expect(go.body, 'Go phải có field error_code').toHaveProperty('error_code');
        const { go: g, nest: n } = ORDER_INSENSITIVE_SUBS.has(sub)
          ? compareBodyOrderInsensitive(go.body, nest.body)
          : compareBody(go.body, nest.body);
        expect(g, `${p} lệch cấu trúc/nội dung giữa Go và NestJS (team=${teamId})`).toEqual(n);
      });
    }
  }
});

test.describe('[US-3371] #1 :ref_id — BUG xác nhận: Go thiếu field "has_standing_prediction"', () => {
  // XÁC NHẬN 07/10/2026, nhất quán 3/3 team (Gabesien, Barcelona, Brighton):
  // NestJS luôn có field team.has_standing_prediction (0 hoặc 1), Go thiếu
  // HẲN field này — không phải lỗi mẫu/real-time.
  for (const { id: teamId, label } of SAMPLE_TEAMS) {
    test(`team=${teamId} (${label}) — NestJS có has_standing_prediction, Go phải có`, async ({ request }) => {
      const [go, nest] = await Promise.all([getJson(request, BASE.go, `/team/${teamId}`), getJson(request, BASE.nestjs, `/team/${teamId}`)]);
      expect(go.status).toBe(200);
      expect(nest.status).toBe(200);
      expect(nest.body?.data?.team, 'NestJS phải có field để test có ý nghĩa').toHaveProperty('has_standing_prediction');
      expect(go.body?.data?.team, `BUG: Go thiếu field "has_standing_prediction" cho team=${teamId}`).toHaveProperty('has_standing_prediction');
    });
  }

  test('ghi nhận riêng: "uniqueTournament.season.id" khác nhau giữa Go/NestJS cho cùng team — cần dev xác nhận (không chặn merge do route #1 nếu các field khác đã khớp)', async ({ request }) => {
    const teamId = SAMPLE_TEAMS[0].id;
    const [go, nest] = await Promise.all([getJson(request, BASE.go, `/team/${teamId}`), getJson(request, BASE.nestjs, `/team/${teamId}`)]);
    const goSeasonId = go.body?.data?.team?.tournament?.uniqueTournament?.season?.id;
    const nestSeasonId = nest.body?.data?.team?.tournament?.uniqueTournament?.season?.id;
    if (goSeasonId !== nestSeasonId) {
      test.info().annotations.push({ type: 'note', description: `season.id lệch: Go="${goSeasonId}" NestJS="${nestSeasonId}" — logic chọn "mùa hiện tại" có thể khác nhau giữa 2 service, cần dev xác nhận đâu là đúng.` });
    }
  });
});

test.describe('[US-3371] #12 :ref_id/transfers — BUG xác nhận: Go thiếu field "transferDesc"/"transferFeeDescriptionKey"', () => {
  // XÁC NHẬN 07/10/2026, nhất quán 3/3 team: mọi item trong transfersIn/transfersOut
  // của NestJS có 2 field này, Go thiếu HẲN cả 2 — không phải lỗi mẫu.
  for (const { id: teamId, label } of SAMPLE_TEAMS) {
    test(`team=${teamId} (${label}) — item transfersIn[0] phải có cả 2 field`, async ({ request }) => {
      const [go, nest] = await Promise.all([getJson(request, BASE.go, `/team/${teamId}/transfers`), getJson(request, BASE.nestjs, `/team/${teamId}/transfers`)]);
      expect(go.status).toBe(200);
      expect(nest.status).toBe(200);
      const nestItem = nest.body?.data?.transfersIn?.[0];
      const goItem = go.body?.data?.transfersIn?.[0];
      test.skip(!nestItem, `team=${teamId} không có transfersIn, bỏ qua`);
      expect(nestItem, 'NestJS phải có transferDesc để test có ý nghĩa').toHaveProperty('transferDesc');
      expect(goItem, `BUG: Go thiếu field "transferDesc" trong transfersIn[0] (team=${teamId})`).toHaveProperty('transferDesc');
      expect(goItem, `BUG: Go thiếu field "transferFeeDescriptionKey" trong transfersIn[0] (team=${teamId})`).toHaveProperty('transferFeeDescriptionKey');
    });
  }
});

test.describe('[US-3371] #15 :teamId/transfers-v2 — BUG xác nhận: Go trả TOÀN BỘ lịch sử, NestJS giới hạn 10 item', () => {
  // XÁC NHẬN 07/10/2026, nhất quán 3/3 team: NestJS LUÔN đúng 10 item (giới
  // hạn cố ý), Go trả 28-111 item tuỳ team (không giới hạn) — lệch thiết kế
  // nghiêm trọng, ảnh hưởng UX nếu FE kỳ vọng tối đa 10 item.
  for (const { id: teamId, label } of SAMPLE_TEAMS) {
    test(`team=${teamId} (${label}) — NestJS giới hạn 10, Go KHÔNG được vượt quá nhiều hơn đáng kể`, async ({ request }) => {
      const [go, nest] = await Promise.all([getJson(request, BASE.go, `/team/${teamId}/transfers-v2`), getJson(request, BASE.nestjs, `/team/${teamId}/transfers-v2`)]);
      expect(go.status).toBe(200);
      expect(nest.status).toBe(200);
      const nestCount = (nest.body?.data ?? []).length;
      const goCount = (go.body?.data ?? []).length;
      expect(nestCount, 'NestJS phải giới hạn đúng 10 item theo thiết kế gốc').toBeLessThanOrEqual(10);
      expect(goCount, `BUG: Go trả ${goCount} item trong khi NestJS chỉ trả ${nestCount} (team=${teamId}) — Go có vẻ KHÔNG áp dụng giới hạn/phân trang`).toBe(nestCount);
    });
  }
});

test.describe('[US-3371] #6 :teamId/upcoming-match — Go CẢI TIẾN (có venue chi tiết), không phải bug', () => {
  /** Loại field "venue" khỏi so sánh — NestJS cố định trả {} cho route này, Go trả đầy đủ. */
  function stripVenue(events: any[]): any[] {
    return (events ?? []).map((e) => { const { venue, ...rest } = e ?? {}; return rest; });
  }

  for (const { id: teamId, label } of SAMPLE_TEAMS) {
    test(`team=${teamId} (${label}) — cấu trúc khớp sau khi loại trừ venue (Go đầy đủ hơn)`, async ({ request }) => {
      const p = `/team/${teamId}/upcoming-match`;
      const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
      expect(go.status).toBe(200);
      expect(nest.status).toBe(200);
      const { go: g, nest: n } = compareBody(go.body, nest.body);
      const goEvents = stripVenue(Array.isArray(g?.data) ? g.data : []);
      const nestEvents = stripVenue(Array.isArray(n?.data) ? n.data : []);
      expect(goEvents, `${p} lệch cấu trúc (đã loại trừ venue) giữa Go và NestJS (team=${teamId})`).toEqual(nestEvents);
    });
  }

  test('Go trả venue đầy đủ (city/country/stadium), NestJS cố định trả venue rỗng {}', async ({ request }) => {
    const teamId = SAMPLE_TEAMS[1].id; // Barcelona — chắc chắn có upcoming match
    const [go, nest] = await Promise.all([getJson(request, BASE.go, `/team/${teamId}/upcoming-match`), getJson(request, BASE.nestjs, `/team/${teamId}/upcoming-match`)]);
    const nestVenue = nest.body?.data?.[0]?.venue;
    const goVenue = go.body?.data?.[0]?.venue;
    expect(nestVenue, 'xác nhận hành vi gốc: NestJS trả venue rỗng').toEqual({});
    expect(Object.keys(goVenue ?? {}).length, 'Go nên trả venue đầy đủ hơn NestJS (cải tiến, không phải bug)').toBeGreaterThan(0);
  });
});

test.describe('[US-3371] #14 :ref_id/performance — BUG NGHIÊM TRỌNG xác nhận: field "points" tính SAI hoàn toàn', () => {
  // XÁC NHẬN 07/10/2026, nhất quán 2/2 team đã kiểm (Gabesien, Barcelona):
  // NestJS luôn trả points dạng số nguyên đơn giản (1 = thắng, -1 = thua, có
  // thể 0 = hòa — kiểu "match points" cơ bản). Go trả số thập phân phức tạp
  // (0.16, 1.73, 2.9, -1.3...) — SAI KHÁC VỀ ĐỘ LỚN, không phải sai số làm
  // tròn. Đây là 2 công thức hoàn toàn khác nhau — nghi ngờ Go tính nhầm sang
  // một metric khác (vd: rating thay vì points, hoặc công thức weighted sai).
  for (const { id: teamId, label } of SAMPLE_TEAMS) {
    test(`team=${teamId} (${label}) — field "points" phải khớp giữa Go và NestJS`, async ({ request }) => {
      const [go, nest] = await Promise.all([getJson(request, BASE.go, `/team/${teamId}/performance`), getJson(request, BASE.nestjs, `/team/${teamId}/performance`)]);
      expect(go.status).toBe(200);
      expect(nest.status).toBe(200);
      const nestPoints = nest.body?.data?.points ?? {};
      const goPoints = go.body?.data?.points ?? {};
      expect(Object.keys(nestPoints).length, 'NestJS phải có points để test có ý nghĩa').toBeGreaterThan(0);
      expect(goPoints, `BUG NGHIÊM TRỌNG: field "points" của Go khác hoàn toàn NestJS cho team=${teamId} — không phải sai số làm tròn, là công thức khác nhau. NestJS=${JSON.stringify(nestPoints)} Go=${JSON.stringify(goPoints)}`).toEqual(nestPoints);
    });
  }
});

test.describe('[US-3371] Bảng A — route cần param phụ (competition/season/sport_event/position)', () => {
  test('US-3406 #17 :team_id/players/sport-event/:sport_event_id', async ({ request }) => {
    const p = `/team/${BARCA}/players/sport-event/${SPORT_EVENT}`;
    const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
    expect(go.status).toBe(200);
    expect(nest.status).toBe(200);
    const { go: g, nest: n } = compareBody(go.body, nest.body);
    expect(g).toEqual(n);
  });

  test('US-3406 #17 — sport_event_id không tồn tại → rỗng, không lỗi', async ({ request }) => {
    const p = `/team/${BARCA}/players/sport-event/doesnotexist123`;
    const go = await getJson(request, BASE.go, p);
    expect(go.status).toBe(200);
  });

  test('US-3408 #19 :ref_id/unique-tournament/:comp_id/season/:season_id/top-players/position', async ({ request }) => {
    const p = `/team/${BARCA}/unique-tournament/${LA_LIGA}/season/${SEASON}/top-players/position?position=Forward`;
    const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
    expect(go.status).toBe(200);
    expect(nest.status).toBe(200);
    const { go: g, nest: n } = compareBody(go.body, nest.body);
    expect(g).toEqual(n);
  });

  test('US-3409 #21 :ref_id/unique-tournament/:comp_id/season/:season_id/top-players/overall', async ({ request }) => {
    const p = `/team/${BARCA}/unique-tournament/${LA_LIGA}/season/${SEASON}/top-players/overall`;
    const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
    expect(go.status).toBe(200);
    expect(nest.status).toBe(200);
    const { go: g, nest: n } = compareBody(go.body, nest.body);
    expect(g).toEqual(n);
  });

  test('US-3410 #25 :teamId/competition/:competitionId/season/:seasonId/position/:position/top-five-best-players', async ({ request }) => {
    const p = `/team/${BARCA}/competition/${LA_LIGA}/season/${SEASON}/position/Forward/top-five-best-players`;
    const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
    expect(go.status).toBe(200);
    expect(nest.status).toBe(200);
    const { go: g, nest: n } = compareBody(go.body, nest.body);
    expect(g).toEqual(n);
  });

  test('US-3410 #25 — position không tồn tại → rỗng, không lỗi', async ({ request }) => {
    const p = `/team/${BARCA}/competition/${LA_LIGA}/season/${SEASON}/position/NotARealPosition/top-five-best-players`;
    const go = await getJson(request, BASE.go, p);
    expect(go.status).toBe(200);
  });
});

test.describe('[US-3371] #24, #30, #32 — route có cả GET và HEAD (Go không tự sinh HEAD từ GET)', () => {
  const HEAD_ROUTES = [
    { sub: 'US-4388 #24', path: `/team/${BARCA}/honors/player` },
    { sub: 'US-4393 #30', path: `/team/${BARCA}/injuries-current` },
    { sub: 'US-4395 #32', path: `/team/${BARCA}/injuries-history` },
  ];

  for (const { sub, path } of HEAD_ROUTES) {
    test(`${sub} — GET trả 200`, async ({ request }) => {
      const go = await getJson(request, BASE.go, path);
      expect(go.status).toBe(200);
    });

    test(`${sub} — HEAD PHẢI được đăng ký riêng (200 hoặc 204, KHÔNG 405)`, async ({ request }) => {
      const res = await request.head(`${BASE.go}${path}`);
      // 204 No Content là hợp lệ cho HEAD (không có body) — chỉ 404/405 mới là
      // dấu hiệu Go chưa đăng ký handler HEAD riêng (không tự sinh từ GET).
      expect([200, 204], `HEAD ${path} trả ${res.status()} — Go có thể chưa đăng ký HEAD riêng`).toContain(res.status());
    });
  }
});

test.describe('[US-3371] #33 — :competitorId/coach/:coachId/honors/:option', () => {
  test('cần coach_id hợp lệ — lấy từ squad-coach trước rồi gọi honors', async ({ request }) => {
    const squadRes = await getJson(request, BASE.nestjs, `/team/${BARCA}/squad-coach`);
    expect(squadRes.status).toBe(200);
    const coachId = squadRes.body?.data?.coach?.id ?? squadRes.body?.data?.id;
    test.skip(!coachId, 'Không lấy được coach_id hợp lệ từ squad-coach, bỏ qua test honors');

    const p = `/team/${BARCA}/coach/${coachId}/honors/player`;
    const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
    expect(go.status).toBe(200);
    expect(nest.status).toBe(200);
    const { go: g, nest: n } = compareBody(go.body, nest.body);
    expect(g).toEqual(n);
  });
});

test.describe('[US-3371] #35 — list-matches: route TĨNH không bị :ref_id nuốt', () => {
  // Route yêu cầu query "teamIds" bắt buộc (xác nhận thực tế: gọi thiếu trả lỗi
  // validation ở CẢ 2 service — NestJS 422, Go 400, cùng nội dung "invalid
  // teamIds"). Đây KHÔNG phải dấu hiệu bị route :ref_id nuốt — test đúng phải
  // gọi kèm teamIds hợp lệ rồi verify handler tĩnh trả đúng shape findListMatches.
  test('thiếu query teamIds — cả 2 bên đều validate lỗi (không phải bug, chỉ khác HTTP status: NestJS 422 vs Go 400)', async ({ request }) => {
    const [go, nest] = await Promise.all([getJson(request, BASE.go, `/team/list-matches`), getJson(request, BASE.nestjs, `/team/list-matches`)]);
    expect(go.status, 'Go phải trả lỗi validation (400), không phải 200 coi như ref_id hợp lệ, cũng không 500').toBe(400);
    expect(nest.status).toBe(422);
  });

  test('GET /team/list-matches?teamIds=... — route tĩnh hoạt động đúng, trả đúng tập trận (không sort, so theo tập hợp)', async ({ request }) => {
    const teamIds = `${BARCA},h5bhxp8o914r35v`;
    const [go, nest] = await Promise.all([
      getJson(request, BASE.go, `/team/list-matches?teamIds=${teamIds}`),
      getJson(request, BASE.nestjs, `/team/list-matches?teamIds=${teamIds}`),
    ]);
    expect(go.status).toBe(200);
    expect(nest.status).toBe(200);
    // CSV "events" nối bằng "!!" — so theo tập hợp item, không theo thứ tự
    // (đã xác nhận thực tế: cùng 14 trận, thứ tự khác nhau giữa 2 service).
    const goItems = new Set(String(go.body?.data?.events ?? '').split('!!').filter(Boolean));
    const nestItems = new Set(String(nest.body?.data?.events ?? '').split('!!').filter(Boolean));
    expect(goItems.size, 'Go phải trả ít nhất 1 trận cho 2 team mẫu có lịch thi đấu').toBeGreaterThan(0);
    expect([...goItems].sort()).toEqual([...nestItems].sort());
  });
});

test.describe('[US-3371] Bảng B — sport-event controller (P0, blocker cutover)', () => {
  const ROUTES_B = [
    { sub: 'US-4399 #42 :competitor_id/match-h2h-recent', path: (id: string) => `/team/${id}/match-h2h-recent` },
    { sub: 'US-4400 #43 :competitor_id/events/last/:page', path: (id: string) => `/team/${id}/events/last/1` },
    { sub: 'US-4401 #44 :competitor_id/events/next/:page', path: (id: string) => `/team/${id}/events/next/1` },
  ];

  // BUG XÁC NHẬN (07/10/2026, nhất quán 4/4 team): #43 và #44 — Go thiếu hẳn
  // field "data.code" (lồng BÊN TRONG data, khác code cấp envelope ngoài đã bị
  // strip) so với NestJS. #42 (match-h2h-recent) KHÔNG có vấn đề này.
  const ROUTES_MISSING_DATA_CODE = new Set(['US-4400 #43 :competitor_id/events/last/:page', 'US-4401 #44 :competitor_id/events/next/:page']);

  for (const { sub, path } of ROUTES_B) {
    for (const { id: teamId, label } of SAMPLE_TEAMS) {
      test(`${sub} — team=${teamId} (${label})`, async ({ request }) => {
        const p = path(teamId);
        const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
        expect(go.status, `Go status cho ${p}`).toBe(200);
        expect(nest.status, `NestJS status cho ${p}`).toBe(200);

        if (ROUTES_MISSING_DATA_CODE.has(sub)) {
          // Báo đúng bug: verify field "data.code" có thật sự thiếu không,
          // tách riêng khỏi so sánh cấu trúc còn lại (events/hasNextPage).
          expect(nest.body?.data, 'NestJS phải có data.code để test có ý nghĩa').toHaveProperty('code');
          expect(go.body?.data, `BUG: Go thiếu field "data.code" ở ${p} (team=${teamId}) — NestJS có, Go không`).toHaveProperty('code');
        }

        const { go: g, nest: n } = compareBody(go.body, nest.body);
        if (ROUTES_MISSING_DATA_CODE.has(sub)) {
          delete g?.data?.code;
          delete n?.data?.code;
        }
        expect(g, `${p} lệch cấu trúc/nội dung giữa Go và NestJS (team=${teamId}, đã loại trừ bug data.code đã biết)`).toEqual(n);
      });
    }
  }

  test('US-4400 #43 — phân trang page=1 vs page=2 trả tập khác nhau, không trùng lặp', async ({ request }) => {
    const [p1, p2] = await Promise.all([
      getJson(request, BASE.go, `/team/${BARCA}/events/last/1`),
      getJson(request, BASE.go, `/team/${BARCA}/events/last/2`),
    ]);
    expect(p1.status).toBe(200);
    expect(p2.status).toBe(200);
    const ids1 = new Set((p1.body?.data?.events ?? p1.body?.data ?? []).map((e: any) => e.id));
    const ids2 = new Set((p2.body?.data?.events ?? p2.body?.data ?? []).map((e: any) => e.id));
    const overlap = [...ids1].filter((id) => ids2.has(id));
    expect(overlap.length, `page=1 và page=2 trùng ${overlap.length} event — nghi ngờ lỗi phân trang`).toBe(0);
  });
});

test.describe('[US-3371] Bảng C — legacy alias duy nhất được PORT', () => {
  // BUG XÁC NHẬN (07/10/2026): mô tả gốc US-3371 ghi rõ route legacy
  // api/v2/team/:ref_id/performance (KHÔNG /football/) phải "Port as alias —
  // gộp vào US-4382" (status subtask: READY TO TEST). Verify thực tế: NestJS
  // có route này hoạt động bình thường (200, data thật), nhưng Go staging trả
  // 404 — CHƯA PORT dù subtask đã ghi sẵn sàng test.
  test('BUG: route legacy :ref_id/performance (api/v2/team/…) CHƯA ĐƯỢC PORT trên Go (404), dù NestJS vẫn hoạt động (200)', async ({ request }) => {
    const goLegacyBase = BASE.go.replace('/football', '');
    const nestLegacyBase = BASE.nestjs.replace('/football', '');

    const [goLegacy, nestLegacy] = await Promise.all([
      getJson(request, goLegacyBase, `/team/${BARCA}/performance`),
      getJson(request, nestLegacyBase, `/team/${BARCA}/performance`),
    ]);
    expect(nestLegacy.status, 'NestJS phải có route legacy hoạt động để so sánh có ý nghĩa').toBe(200);
    expect(goLegacy.status, 'BUG: Go CHƯA port route legacy api/v2/team/:ref_id/performance (mô tả US-3371 yêu cầu port dạng alias vào US-4382)').toBe(200);
  });
});

test.describe('[US-3371] ID không tồn tại — không tạo cache rác, không lỗi 500', () => {
  test('team_id không tồn tại/sai định dạng — Go trả hợp lý, không 500', async ({ request }) => {
    const go = await getJson(request, BASE.go, `/team/invalid-id-xyz-123/players`);
    expect(go.status, 'id sai định dạng không được gây 500').not.toBe(500);
  });
});
