import { test, expect } from '@playwright/test';
import {
  get,
  topTeamsOverall,
  topPlayersOverall,
  topPlayersPerGameOverall,
  teamStatsOverall,
  NBA,
  SCOPE_KEYS,
  TOP_LEAGUES,
  BUG_SPAIN_ACB,
  BASKETBALL_BASE,
} from './lib/top-stats-client';

const { competitionId, seasonCurrent, seasonCompleted } = NBA;

test.describe('UTD-1334 · Fix 1: Top Teams chia trung bình/trận (không còn trả tổng cả mùa)', () => {
  test('TT-01: points trung bình/trận ở mức hợp lý (20-140), KHÔNG phải tổng cả mùa (hàng nghìn)', async ({ request }) => {
    const { status, body } = await get(request, topTeamsOverall(competitionId, seasonCompleted, 5));
    expect(status).toBe(200);
    const points = body.data.top_teams.points;
    for (const t of points) {
      expect(t.stat).toBeGreaterThan(20);
      expect(t.stat).toBeLessThan(140);
      expect(t.statistics.points).toBe(t.stat);
    }
  });

  test('TT-02: Regular season (scope=5) đúng 82 trận/đội cho mọi đội NBA — khớp luật giải thật', async ({ request }) => {
    const { body } = await get(request, topTeamsOverall(competitionId, seasonCompleted, 5));
    const points = body.data.top_teams.points;
    expect(points.length).toBe(30);
    for (const t of points) {
      expect(t.statistics.matches).toBe(82);
    }
  });

  test('TT-03: Playoffs chính thức (scope=6, key=elimination) chỉ có 16 đội — khớp luật NBA', async ({ request }) => {
    const { body } = await get(request, topTeamsOverall(competitionId, seasonCompleted, 6));
    expect(body.data.top_teams.points.length).toBe(16);
  });

  test('TT-04: Play-in Tournament (scope=7, key=playoff) chỉ có 8 đội — khớp luật NBA', async ({ request }) => {
    const { body } = await get(request, topTeamsOverall(competitionId, seasonCompleted, 7));
    expect(body.data.top_teams.points.length).toBe(8);
  });
});

test.describe('UTD-1334 · Đối chiếu DB · Fix chia trung bình points ĐÃ XÁC NHẬN khớp DB 100%', () => {
  test('DB-01: top-teams points = ROUND(fieldGoalsScored_tổng tương đương points_tổng / matches, 1) — verify bằng công thức động, không hardcode giá trị (dữ liệu live NBA thay đổi theo ngày)', async ({ request }) => {
    const { body } = await get(request, topTeamsOverall(competitionId, seasonCurrent, 5));
    const top1 = body.data.top_teams.points[0];
    const { body: teamStats } = await get(
      request,
      teamStatsOverall(top1.team.id, competitionId, seasonCurrent, 5),
    );
    const s = teamStats.data.statistics;
    const expectedAvg = Math.round((s.points / s.matches) * 10) / 10;
    expect(top1.stat).toBe(expectedAvg);
    expect(top1.statistics.matches).toBe(s.matches);
  });

  test('DB-BUG-01: [BUG] field_goals_accuracy / free_throws_accuracy / three_pointers_accuracy làm tròn SAI (floor thay vì round) — two_pointers_accuracy KHÔNG bị, tính đúng', async ({ request }) => {
    // Quét động 30/30 đội NBA season hiện tại qua endpoint teams/{id}/.../statistics/overall
    // (endpoint team-specific, trả field camelCase dạng TỔNG SỐ NGUYÊN — khác hẳn topTeamsOverall,
    // endpoint đó trả field snake_case dạng trung bình/trận có thập phân nên KHÔNG dùng được để
    // verify công thức accuracy). Lần quét 2026-11-16: field_goals 19/30 lệch, free_throws 17/30
    // lệch, three_pointers 12/30 lệch — luôn theo pattern floor(exact%) thay vì round(exact%).
    // two_pointers luôn đúng 0/30 lệch — xác nhận lỗi nằm ở 1 hàm tính riêng dùng chung cho 3/4
    // field, không phải lỗi toàn cục. Không hardcode team/giá trị cụ thể vì số liệu đổi theo ngày
    // (thêm trận mới) — assertion dựa trên pattern (luôn có ít nhất 1 đội lệch ở 3 field, luôn 0
    // đội lệch ở two_pointers), không dựa trên 1 con số cố định.
    const { body } = await get(request, topTeamsOverall(competitionId, seasonCurrent, 5));
    const teamIds: string[] = body.data.top_teams.points.map((t: any) => t.team.id);

    const fieldGroups = [
      { scored: 'fieldGoalsScored', total: 'fieldGoalsTotal', acc: 'fieldGoalsAccuracy', label: 'field_goals' },
      { scored: 'twoPointersScored', total: 'twoPointersTotal', acc: 'twoPointersAccuracy', label: 'two_pointers' },
      { scored: 'freeThrowsScored', total: 'freeThrowsTotal', acc: 'freeThrowsAccuracy', label: 'free_throws' },
      { scored: 'threePointersScored', total: 'threePointersTotal', acc: 'threePointersAccuracy', label: 'three_pointers' },
    ];
    const mismatchCount: Record<string, number> = {};
    for (const g of fieldGroups) mismatchCount[g.label] = 0;

    for (const teamId of teamIds) {
      const { body: teamStats } = await get(request, teamStatsOverall(teamId, competitionId, seasonCurrent, 5));
      const s = teamStats.data?.statistics;
      if (!s) continue;
      for (const g of fieldGroups) {
        const scored = s[g.scored];
        const total = s[g.total];
        const acc = Number(s[g.acc]);
        if (!total) continue;
        const rounded = Math.round((scored / total) * 100);
        if (rounded !== acc) mismatchCount[g.label]++;
      }
    }

    console.log('DB-BUG-01 mismatch count (2026-11-16 snapshot):', mismatchCount);
    expect(mismatchCount.field_goals).toBeGreaterThan(0);
    expect(mismatchCount.free_throws).toBeGreaterThan(0);
    expect(mismatchCount.three_pointers).toBeGreaterThan(0);
    expect(mismatchCount.two_pointers).toBe(0); // đối chứng — field này luôn đúng, không bị lỗi floor
  });
});

test.describe('UTD-1334 · Fix 2: scope=5 (Regular Season) cho NBA mùa hiện tại không còn null', () => {
  test('TT-CURRENT-01: season hiện tại (2026-2027), scope=5 trả data thật, không null', async ({ request }) => {
    const { status, body } = await get(request, topTeamsOverall(competitionId, seasonCurrent, 5));
    expect(status).toBe(200);
    expect(body.code).toBe(1);
    expect(body.data).not.toBeNull();
    expect(body.data.top_teams.points.length).toBeGreaterThan(0);
  });

  test('TP-CURRENT-01: top-players/overall season hiện tại, scope=5 trả data thật, không null', async ({ request }) => {
    const { status, body } = await get(request, topPlayersOverall(competitionId, seasonCurrent, 5));
    expect(status).toBe(200);
    expect(body.data).not.toBeNull();
    expect(body.data.top_players.points.length).toBeGreaterThan(0);
  });
});

test.describe('UTD-1334 · Fix 3: field scopes (round filter) nhất quán giữa 3 API', () => {
  test('SCOPES-01: cả 3 API cùng season trả scopes giống hệt nhau', async ({ request }) => {
    const [tt, tp, tppg] = await Promise.all([
      get(request, topTeamsOverall(competitionId, seasonCompleted)),
      get(request, topPlayersOverall(competitionId, seasonCompleted)),
      get(request, topPlayersPerGameOverall(competitionId, seasonCompleted)),
    ]);
    const s1 = JSON.stringify(tt.body.data.scopes);
    const s2 = JSON.stringify(tp.body.data.scopes);
    const s3 = JSON.stringify(tppg.body.data.scopes);
    expect(s1).toBe(s2);
    expect(s2).toBe(s3);
  });

  test('SCOPES-02: season đã kết thúc trọn vẹn có đủ 4 scope với key đúng thứ tự Preseason > Regular > Playoffs(elimination) > Play-in(playoff)', async ({ request }) => {
    const { body } = await get(request, topTeamsOverall(competitionId, seasonCompleted));
    const scopes = body.data.scopes;
    expect(scopes.map((s: any) => s.id)).toEqual([4, 5, 6, 7]);
    expect(scopes.map((s: any) => s.key)).toEqual(['pre_season', 'regular_season', 'elimination', 'playoff']);
  });

  test('SCOPES-03: season hiện tại (đang giữa mùa) chỉ có 2 scope đầu (chưa tới Playoffs)', async ({ request }) => {
    const { body } = await get(request, topTeamsOverall(competitionId, seasonCurrent));
    const scopes = body.data.scopes;
    expect(scopes.map((s: any) => s.key)).toEqual(['pre_season', 'regular_season']);
  });

  for (const [scope, key] of Object.entries(SCOPE_KEYS)) {
    test(`SCOPES-KEY-${scope}: scope=${scope} trong response có key="${key}" đúng vị trí trong field scopes`, async ({ request }) => {
      const { body } = await get(request, topTeamsOverall(competitionId, seasonCompleted, Number(scope)));
      const matched = body.data.scopes.find((s: any) => s.id === Number(scope));
      expect(matched?.key).toBe(key);
    });
  }
});

test.describe('UTD-1334 · Regression check US-5429 (top-players-per-game không bị bỏ qua scope)', () => {
  test('TPPG-01: scope=4 và scope=5 cho kết quả points khác nhau (đã fix, không còn bỏ qua param)', async ({ request }) => {
    const r4 = await get(request, topPlayersPerGameOverall(competitionId, seasonCompleted, 4));
    const r5 = await get(request, topPlayersPerGameOverall(competitionId, seasonCompleted, 5));
    expect(JSON.stringify(r4.body.data.top_players.points)).not.toBe(JSON.stringify(r5.body.data.top_players.points));
  });

  test('TPPG-02: idempotent — gọi lại cùng request trả data giống hệt', async ({ request }) => {
    const r1 = await get(request, topPlayersPerGameOverall(competitionId, seasonCompleted, 5));
    const r2 = await get(request, topPlayersPerGameOverall(competitionId, seasonCompleted, 5));
    expect(JSON.stringify(r1.body.data.top_players.points)).toBe(JSON.stringify(r2.body.data.top_players.points));
  });
});

test.describe('UTD-1334 · Input biên', () => {
  test('EDGE-01: competition_id không tồn tại → code=2, data=null, KHÔNG lỗi HTTP', async ({ request }) => {
    const { status, body } = await get(request, topTeamsOverall('aaaaaaaaaaaaaaa', seasonCompleted, 5));
    expect(status).toBe(200);
    expect(body.code).toBe(2);
    expect(body.data).toBeNull();
  });

  test('EDGE-02: [GHI NHẬN] competition_id sai KHÔNG CÒN trả error_code=40006 như US-5429 LTS-02 trước đây — giờ trả code=2/error_code=0 (rỗng an toàn, đổi convention báo lỗi, không phải lỗi chức năng)', async ({ request }) => {
    const { body } = await get(request, topPlayersPerGameOverall('aaaaaaaaaaaaaaa', seasonCompleted));
    expect(body.code).toBe(2);
    expect(body.error_code).toBe(0);
  });

  test('EDGE-03: scope ngoài phạm vi (99) → code=2 rỗng, không lỗi', async ({ request }) => {
    const { status, body } = await get(request, topTeamsOverall(competitionId, seasonCompleted, 99));
    expect(status).toBe(200);
    expect(body.code).toBe(2);
    expect(body.data).toBeNull();
  });

  test('EDGE-04: thiếu param scope hoàn toàn → vẫn HTTP 200, trả scope mặc định', async ({ request }) => {
    const { status, body } = await get(request, topTeamsOverall(competitionId, seasonCompleted));
    expect(status).toBe(200);
    expect(body.data).not.toBeNull();
  });
});

test.describe('UTD-1334 · Mở rộng độ bao phủ · Quét 10 giải trong top-leagues (phát hiện bug ngoài NBA)', () => {
  test('WIDE-01: mọi competition_id trong top-leagues PHẢI có season (ngoại lệ đã biết: Spain ACB)', async ({ request }) => {
    const KNOWN_BROKEN = new Set([BUG_SPAIN_ACB.wrongId]);
    const results: { name: string; cid: string; hasSeasons: boolean }[] = [];
    for (const [name, cid] of Object.entries(TOP_LEAGUES)) {
      const res = await request.get(`${BASKETBALL_BASE}/unique-tournament/${cid}/seasons?language=en`);
      const body = await res.json();
      results.push({ name, cid, hasSeasons: body.data !== null });
    }
    const broken = results.filter((r) => !r.hasSeasons).map((r) => r.cid);
    console.log('WIDE-01 competitions không có season:', results.filter((r) => !r.hasSeasons));
    expect(new Set(broken)).toEqual(KNOWN_BROKEN);
  });

  test('WIDE-02: unique-tournament/{id}/seasons không lỗi 5xx cho cả 10 giải', async ({ request }) => {
    for (const [name, cid] of Object.entries(TOP_LEAGUES)) {
      const res = await request.get(`${BASKETBALL_BASE}/unique-tournament/${cid}/seasons?language=en`);
      expect(res.status(), `${name} (${cid}) phải không lỗi 5xx`).toBeLessThan(500);
    }
  });
});

test.describe('UTD-1334 · [BUG - ngoài 3 fix chính, phát hiện khi mở rộng test] Spain ACB trong top-leagues trỏ sai competition_id', () => {
  test('BUG-ACB-01: [API] competition_id "Spain ACB" từ top-leagues KHÔNG có season nào (data=null)', async ({ request }) => {
    const res = await request.get(`${BASKETBALL_BASE}/unique-tournament/${BUG_SPAIN_ACB.wrongId}/seasons?language=en`);
    const body = await res.json();
    expect(body.code).toBe(2);
    expect(body.data).toBeNull();
  });

  test('BUG-ACB-02: [API] competition_id ĐÚNG (tìm qua team Real Madrid) có season thật, top-teams hoạt động bình thường', async ({ request }) => {
    const { status, body } = await get(
      request,
      topTeamsOverall(BUG_SPAIN_ACB.correctId, BUG_SPAIN_ACB.correctSeasonId, 5),
    );
    expect(status).toBe(200);
    expect(body.data).not.toBeNull();
    const realMadrid = body.data.top_teams.points.find((t: any) => t.team.name === 'Real Madrid');
    expect(realMadrid).toBeDefined();
  });

  test('BUG-ACB-03: [UI - đã xác nhận tái hiện qua Playwright, không chỉ API] click "Spain ACB" trên trang chủ Basketball dẫn tới 404', async ({ page }) => {
    await page.goto('https://staging.uniscore.vn/en/basketball');
    const link = page.getByRole('link', { name: /Spain ACB/i });
    await link.click();
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    expect(page.url()).toContain(BUG_SPAIN_ACB.wrongId);
  });

  test('BUG-ACB-04: [Đối chứng] link ĐÚNG tới cùng giải (qua competition_id thật) hoạt động bình thường, không 404', async ({ page }) => {
    const res = await page.goto(
      `https://staging.uniscore.vn/en/basketball/competition/liga-acb/${BUG_SPAIN_ACB.correctId}`,
    );
    expect(res?.status()).toBeLessThan(400);
    await expect(page.getByRole('heading', { name: 'Page not found' })).not.toBeVisible();
  });
});
