/**
 * US-5875 — UAT trên production. GET /teams/:teamId/team-statistics/seasons
 * — [API][Basketball][Match details] Ẩn so sánh team khi không có data.
 *
 * Đã PASS 9/9 trên staging (test-go-staging-api.uniscore.vn, xem
 * 01-hide-team-comparison.spec.ts) + quét diện rộng 472 season, 0 anomaly.
 * KẾT LUẬN: field "scope" phản ánh đúng thực tế — client dùng nó để biết
 * cách gọi /statistics/overall đúng (kèm hay không kèm tham số scope).
 *
 * DOMAIN PRODUCTION: api.uni-score.com (khác domain staging
 * test-go-staging-api.uniscore.vn).
 *
 * LƯU Ý (2026-11-06): 2/3 mẫu scope=[] dùng ở staging (Besiktas, Cayirova
 * Belediyesi — TBSL 2026-2027, season h5bhxp5alpcr35v) đã CHUYỂN TRẠNG THÁI
 * trên production — season này giờ có scope=[{id:5,key:"regular_season"}]
 * thay vì scope=[] như lúc test staging (mùa giải đã tiến triển từ preseason
 * sang regular season, dữ liệu real-time không phải snapshot cố định). Gọi
 * /statistics/overall KHÔNG kèm scope cho season này trên production ra
 * code=0/data=null — ĐÚNG theo field "scope" hiện tại, không phải bug. Verify
 * lại bằng cách gọi ĐÚNG scope=5 → có data thật (6 trận). Vì vậy case TS-04
 * dưới đây dùng field "scope" đọc TRỰC TIẾP từ response thay vì hardcode
 * scope=[] như ở staging, để test không phụ thuộc vào thời điểm chạy.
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

const teamSeasons = (teamId: string, language = 'en') => `/teams/${teamId}/team-statistics/seasons?language=${language}`;
const teamStatisticsOverall = (teamId: string, competitionId: string, seasonId: string, scope: number | undefined, language = 'en') => {
  const params = new URLSearchParams({ language });
  if (scope !== undefined) params.set('scope', String(scope));
  return `/teams/${teamId}/unique-tournament/${competitionId}/season/${seasonId}/statistics/overall?${params.toString()}`;
};

/** Philadelphia 76ers — mẫu NBA đã dùng xuyên suốt các task basketball khác trong repo. */
const SAMPLE = { teamId: 'bm0nxicar4zs3t6', competitionId: '70asdo2eb4t7tmm' };

test.describe('US-5875 · UAT production · GET /teams/:teamId/team-statistics/seasons · response cơ bản', () => {
  test('TS-01 [PROD]: mẫu 76ers → 200, cấu trúc đúng (teamId, uniqueTournamentSeasons[].uniqueTournament, seasons[])', async ({ request }) => {
    const { status, body } = await get(request, teamSeasons(SAMPLE.teamId));
    expect(status).toBe(200);
    expect(body.code).not.toBe(0);
    expect(body.data.teamId).toBe(SAMPLE.teamId);
    const nba = body.data.uniqueTournamentSeasons.find((t: any) => t.uniqueTournament.id === SAMPLE.competitionId);
    expect(nba).toBeTruthy();
    expect(nba.seasons.length).toBeGreaterThan(0);
    for (const s of nba.seasons) {
      expect(s).toHaveProperty('id');
      expect(s).toHaveProperty('year');
      expect(Array.isArray(s.scope)).toBe(true);
    }
  });

  test('TS-02 [PROD]: teamId không hợp lệ → lỗi validation rõ ràng, không crash (status < 500)', async ({ request }) => {
    const { status, body } = await get(request, teamSeasons('INVALID'));
    expect(status).toBeLessThan(500);
    if (status === 200) {
      expect(body.data.uniqueTournamentSeasons).toEqual([]);
    } else {
      expect(body.data).toBeNull();
    }
  });

  test('TS-03 [PROD]: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const path = teamSeasons(SAMPLE.teamId);
    const first = await get(request, path);
    const second = await get(request, path);
    expect(second.body.data).toEqual(first.body.data);
  });
});

test.describe('US-5875 · UAT production · field "scope" phản ánh đúng khả năng lấy data thật', () => {
  /**
   * 3 case — đọc field "scope" TRỰC TIẾP từ response production (không hardcode
   * như ở staging, vì season có thể đã chuyển trạng thái — xem ghi chú đầu file),
   * rồi gọi /statistics/overall theo ĐÚNG scope đó để verify có data thật.
   */
  const SCOPE_CASES = [
    { name: 'Besiktas, TBSL 2026-2027', teamId: 'jy2us97al13s7fj', competitionId: 'aa804s0ubxpp4sj', seasonId: 'h5bhxp5alpcr35v' },
    { name: 'Cayirova Belediyesi, TBSL 2026-2027', teamId: '7xdat3x5xohr35v', competitionId: 'aa804s0ubxpp4sj', seasonId: 'h5bhxp5alpcr35v' },
    { name: 'KCC Egis, Korea Basketball League Cup 2024', teamId: 'bm0nxicardzs3t6', competitionId: 'c467w8rasy9nt8p', seasonId: 'bm0nxicad3qs3t6' },
  ];

  for (const c of SCOPE_CASES) {
    test(`TS-04 [PROD][${c.name}]: gọi statistics/overall ĐÚNG theo field "scope" hiện tại → có data thật`, async ({ request }) => {
      const seasonsRes = await get(request, teamSeasons(c.teamId));
      const tour = seasonsRes.body.data.uniqueTournamentSeasons.find((t: any) => t.uniqueTournament.id === c.competitionId);
      expect(tour, `Phải tìm thấy giải ${c.competitionId} trong seasons của ${c.name}`).toBeTruthy();
      const season = tour.seasons.find((s: any) => s.id === c.seasonId);
      expect(season, `Phải tìm thấy season ${c.seasonId}`).toBeTruthy();

      // scope=[] → gọi KHÔNG kèm scope; scope=[{id,...}] → gọi KÈM scope.id đầu tiên.
      const scopeId = season.scope.length > 0 ? season.scope[0].id : undefined;
      const statsRes = await get(request, teamStatisticsOverall(c.teamId, c.competitionId, c.seasonId, scopeId));
      expect(statsRes.body.code, `${c.name}: gọi đúng theo scope=${JSON.stringify(season.scope)} nhưng vẫn lỗi — "scope" phản ánh SAI`).not.toBe(2);
      expect(statsRes.body.data, `${c.name}: data vẫn null dù gọi đúng cách — "scope" phản ánh SAI`).not.toBeNull();
      expect(statsRes.body.data.statistics.matches, `${c.name}: phải có ít nhất 1 trận đã đấu`).toBeGreaterThan(0);
    });
  }

  test('TS-05 [PROD][Besiktas, Basketball Champions League 2021-2022]: season có scope cụ thể (group_stage), gọi ĐÚNG scope → có data thật', async ({ request }) => {
    const teamId = 'jy2us97al13s7fj';
    const competitionId = 'nkb1x26a4xta33u';
    const seasonId = 's4luxyca9ohrihp';

    const seasonsRes = await get(request, teamSeasons(teamId));
    const tour = seasonsRes.body.data.uniqueTournamentSeasons.find((t: any) => t.uniqueTournament.id === competitionId);
    expect(tour).toBeTruthy();
    const season = tour.seasons.find((s: any) => s.id === seasonId);
    expect(season).toBeTruthy();
    expect(season.scope).toEqual([{ id: 3, key: 'group_stage', name: 'Group stage' }]);

    const statsRes = await get(request, teamStatisticsOverall(teamId, competitionId, seasonId, 3));
    expect(statsRes.body.code).not.toBe(2);
    expect(statsRes.body.data).not.toBeNull();
    expect(statsRes.body.data.statistics.matches).toBeGreaterThan(0);
  });
});

test.describe('US-5875 · UAT production · validation của /statistics/overall khi gọi sai cách (đối chiếu, không phải bug)', () => {
  test('TS-06 [PROD]: season có scope cụ thể (EuroLeague, regular_season) mà gọi KHÔNG kèm scope → 400 validation error rõ ràng', async ({ request }) => {
    const { body } = await get(request, teamStatisticsOverall('jy2us97al13s7fj', 'mfiws1oal5uztg4', 'g38gsx5aljbnl7t', undefined));
    expect(body.error_code).toBe(400);
    expect(body.errors[0].field).toBe('scope');
    expect(body.errors[0].message).toContain('scope is required');
  });

  test('TS-07 [PROD]: gọi scope không tồn tại cho season → code=2, data=null (input sai, không phải bug)', async ({ request }) => {
    const { body } = await get(request, teamStatisticsOverall('jy2us97al13s7fj', 'aa804s0ubxpp4sj', 'h5bhxp5alpcr35v', 99));
    expect(body.code).toBe(2);
    expect(body.data).toBeNull();
  });
});
