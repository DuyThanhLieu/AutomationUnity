/**
 * US-3371 — ĐÀO SÂU VÒNG 2, tiếp nối 06-deep-dive-untested-gaps.spec.ts.
 *
 * Phạm vi mới:
 *   A. honors/:option — mở rộng ra CẢ 3 option hợp lệ (player, team, coach)
 *      trên TOÀN BỘ 10 team mở rộng (vòng trước chỉ test option "player" trên
 *      2-4 team) — xác định chính xác phạm vi bug points/position đã tìm thấy.
 *   B. top-players/position — test "team.name" trên NHIỀU team khác (vòng
 *      trước chỉ xác nhận 1 team Dep. Riestra bị bug).
 *   C. Field lồng sâu khác chưa so sánh kỹ: injury.player, transfers team
 *      object, related-clubs country/category.
 *   D. Route coach honors (US-4396) — coachId khác nhau trên nhiều team.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-3371-team-endpoints/08-deep-dive-round2.spec.ts --project=chrome
 */
import { test, expect } from '@playwright/test';
import { BASE, SAMPLE_TEAMS_EXTENDED, getJson, isGoByErrorCodeField, stripKnownDiffFields, stripCodeField } from './lib/team-client';

test.beforeAll(async ({ request }) => {
  const up = await isGoByErrorCodeField(request, BASE.go, `/team/${SAMPLE_TEAMS_EXTENDED[0].id}`);
  test.skip(!up, 'Go staging không phản hồi — bỏ qua toàn bộ suite');
});

function compareBody(goBody: any, nestBody: any) {
  return { go: stripCodeField(stripKnownDiffFields(goBody)), nest: stripCodeField(stripKnownDiffFields(nestBody)) };
}

function flattenHonors(body: any): Array<{ season: string; honor_id: string; points: number; position: number; comp: string }> {
  const out: any[] = [];
  for (const seasonGroup of body?.data ?? []) {
    for (const item of seasonGroup?.data ?? []) {
      out.push({ season: item.season, honor_id: item.honor_id, points: item.points, position: item.position, comp: item.competition_name });
    }
  }
  return out;
}

// ============================================================
// A. honors/:option — 3 option × 10 team
// ============================================================
test.describe('[US-3371][R2-A] honors/:option — 3 option (player/team/coach) × 10 team', () => {
  const OPTIONS = ['player', 'team', 'coach'] as const;

  for (const option of OPTIONS) {
    for (const { id, label } of SAMPLE_TEAMS_EXTENDED) {
      test(`honors/${option} — team=${id} (${label})`, async ({ request }) => {
        const p = `/team/${id}/honors/${option}`;
        const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
        test.skip(nest.status !== 200, `NestJS không trả 200 cho option=${option} team=${id}, bỏ qua`);
        expect(go.status, `Go status cho ${p}`).toBe(200);

        const nestFlat = flattenHonors(nest.body);
        const goFlat = flattenHonors(go.body);
        test.skip(nestFlat.length === 0, `team=${id} không có honor data cho option=${option}, bỏ qua`);

        const goMap = new Map(goFlat.map((g) => [`${g.season}|${g.honor_id}`, g]));
        const mismatches: string[] = [];
        for (const n of nestFlat) {
          const g = goMap.get(`${n.season}|${n.honor_id}`);
          if (!g) { mismatches.push(`MISSING honor_id=${n.honor_id} season=${n.season}`); continue; }
          if (n.points !== g.points || n.position !== g.position) {
            mismatches.push(`${n.comp} ${n.season}: NestJS(points=${n.points},pos=${n.position}) vs Go(points=${g.points},pos=${g.position})`);
          }
        }
        test.info().annotations.push({ type: 'honors-mismatch', description: `team=${id} option=${option}: ${mismatches.length}/${nestFlat.length} lệch. ${mismatches.slice(0, 3).join(' | ')}` });
        expect(mismatches.length, `BUG: ${mismatches.length}/${nestFlat.length} honor lệch cho team=${id} (${label}) option=${option}`).toBe(0);
      });
    }
  }
});

// ============================================================
// B. top-players/position — team.name trên nhiều team
// ============================================================
test.describe('[US-3371][R2-B] top-players/position — team.name trên nhiều team khác Dep. Riestra', () => {
  const CASES = [
    { team: 'h5bhxp8o920r35v', label: 'Barcelona', comp: 'ym2xwfiotyu669p', season: 'hesv5ylr6j1sdxd' },
    { team: 'm2q3xlro80jn2ed', label: 'Sport Recife', comp: null as string | null, season: null as string | null },
    { team: '270vqal4570s6pk', label: 'JS Kabylie', comp: null as string | null, season: null as string | null },
  ];

  for (const c of CASES) {
    test(`team.name khớp — team=${c.team} (${c.label})`, async ({ request }) => {
      let comp = c.comp;
      let season = c.season;
      if (!comp || !season) {
        const seasonsRes = await getJson(request, BASE.nestjs, `/team/${c.team}/player-statistics/seasons`);
        const first = seasonsRes.body?.data?.uniqueTournamentSeasons?.[0];
        comp = first?.uniqueTournament?.id;
        season = first?.seasons?.[0]?.id;
        test.skip(!comp || !season, `Không tìm được comp/season hợp lệ cho team=${c.team}, bỏ qua`);
      }

      const [nestRef, goRef] = await Promise.all([getJson(request, BASE.nestjs, `/team/${c.team}`), getJson(request, BASE.go, `/team/${c.team}`)]);
      const p = `/team/${c.team}/unique-tournament/${comp}/season/${season}/top-players/position?position=Forward`;
      const [nestTop, goTop] = await Promise.all([getJson(request, BASE.nestjs, p), getJson(request, BASE.go, p)]);
      test.skip(nestTop.status !== 200 || !(nestTop.body?.data?.length > 0), `Không có top-players data cho team=${c.team}, bỏ qua`);

      const nestRefName = nestRef.body?.data?.team?.name;
      const nestTopName = nestTop.body?.data?.[0]?.team?.name;
      const goTopName = goTop.body?.data?.[0]?.team?.name;

      test.info().annotations.push({ type: 'team-name-detail', description: `team=${c.team}: refName="${nestRefName}" nestTopName="${nestTopName}" goTopName="${goTopName}"` });
      expect(goTopName, `BUG: Go team.name trong top-players/position = "${goTopName}" khác NestJS "${nestTopName}" (team=${c.team}, ${c.label})`).toBe(nestTopName);
    });
  }
});

// ============================================================
// C. Field lồng sâu chưa so sánh kỹ: injury, related-clubs
// ============================================================
test.describe('[US-3371][R2-C] Field lồng sâu — injury.player, related-clubs.country/category', () => {
  for (const { id, label } of SAMPLE_TEAMS_EXTENDED) {
    test(`injury — field lồng player đầy đủ — team=${id} (${label})`, async ({ request }) => {
      const p = `/team/${id}/injury`;
      const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
      expect(go.status).toBe(200);
      expect(nest.status).toBe(200);
      const { go: g, nest: n } = compareBody(go.body, nest.body);
      expect(g, `${p} lệch giữa Go/NestJS (team=${id}, ${label})`).toEqual(n);
    });

    test(`related-clubs — field lồng country/category — team=${id} (${label})`, async ({ request }) => {
      const p = `/team/${id}/related-clubs`;
      const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
      expect(go.status).toBe(200);
      expect(nest.status).toBe(200);
      const { go: g, nest: n } = compareBody(go.body, nest.body);
      expect(g, `${p} lệch giữa Go/NestJS (team=${id}, ${label})`).toEqual(n);
    });
  }
});

// ============================================================
// D. coach honors (US-4396) trên nhiều team
// ============================================================
test.describe('[US-3371][R2-D] coach/:coachId/honors/:option trên nhiều team', () => {
  const TEAMS = [
    { id: 'h5bhxp8o920r35v', label: 'Barcelona' },
    { id: 'h5bhxp8o914r35v', label: 'Real Madrid' },
    { id: 'mfiws1ao2x2sdxd', label: 'South Korea' },
  ];

  for (const { id, label } of TEAMS) {
    test(`team=${id} (${label}) — coach honors khớp`, async ({ request }) => {
      const squadRes = await getJson(request, BASE.nestjs, `/team/${id}/squad-coach`);
      test.skip(squadRes.status !== 200, `squad-coach không 200 cho team=${id}, bỏ qua`);
      const coachId = squadRes.body?.data?.coach?.id ?? squadRes.body?.data?.id;
      test.skip(!coachId, `Không lấy được coach_id cho team=${id}, bỏ qua`);

      const p = `/team/${id}/coach/${coachId}/honors/player`;
      const [go, nest] = await Promise.all([getJson(request, BASE.go, p), getJson(request, BASE.nestjs, p)]);
      expect(go.status, `Go status cho ${p}`).toBe(200);
      expect(nest.status, `NestJS status cho ${p}`).toBe(200);

      const nestFlat = flattenHonors(nest.body);
      const goFlat = flattenHonors(go.body);
      test.skip(nestFlat.length === 0, `team=${id} coach không có honor data, bỏ qua`);

      const goMap = new Map(goFlat.map((g) => [`${g.season}|${g.honor_id}`, g]));
      const mismatches: string[] = [];
      for (const n of nestFlat) {
        const g = goMap.get(`${n.season}|${n.honor_id}`);
        if (!g || n.points !== g.points || n.position !== g.position) {
          mismatches.push(`${n.comp} ${n.season}: NestJS(points=${n.points},pos=${n.position}) vs Go(${g ? `points=${g.points},pos=${g.position}` : 'MISSING'})`);
        }
      }
      test.info().annotations.push({ type: 'coach-honors-mismatch', description: `team=${id}: ${mismatches.length}/${nestFlat.length} lệch` });
      expect(mismatches.length, `BUG: ${mismatches.length}/${nestFlat.length} coach honor lệch cho team=${id} (${label})`).toBe(0);
    });
  }
});
