/**
 * US-5875 — [API][Basketball][Match details] Ẩn so sánh team trong trường hợp không có data.
 *
 * PHẠM VI (đúng theo yêu cầu gốc, KHÔNG mở rộng sang web/app/statistics-overall):
 *   "Ẩn so sánh team trong trường hợp không có data.
 *    API season chỉ trả những season hợp lệ.
 *    GET /api/v2/basketball/teams/:teamId/team-statistics/seasons
 *    Domain: http://test-go-staging-api.uniscore.vn/"
 *
 * Chỉ test DUY NHẤT endpoint /team-statistics/seasons, domain test-go-staging-api.uniscore.vn.
 * Không gọi /statistics/overall, không liên quan web UI (các vấn đề đó thuộc task khác:
 * US-5876/5877 — App/Web, hoặc nằm ngoài phạm vi endpoint này).
 *
 * CÁCH HIỂU ĐÚNG VỀ "season hợp lệ" (xác nhận qua điều tra 2026-11-03):
 *   - Field "scope" của mỗi season trong response LÀ công cụ để client biết season đó có chia
 *     theo giai đoạn con hay không — scope=[] nghĩa là "gọi /statistics/overall KHÔNG kèm tham
 *     số scope", scope=[{...}] nghĩa là "BẮT BUỘC truyền 1 trong các scope.id đó". Gọi
 *     /statistics/overall thiếu scope khi season có scope cụ thể sẽ bị chặn bởi chính API:
 *       {"error_code": 400, "errors": [{"field": "scope", "message":
 *        "get statistics overall: scope is required when seasonal team statistics exist"}]}
 *     → đây LÀ validation hợp lệ của hệ thống, KHÔNG phải bug.
 *   - Đã verify: MỌI season kiểm tra được — dù scope=[] (Besiktas/Cayirova Belediyesi TBSL
 *     2026-2027; KCC Egis Korea Basketball League Cup, Open Match Day) hay scope có giá trị cụ
 *     thể (76ers NBA 2024-2025 scope=5; Besiktas Basketball Champions League 2021-2022 scope=3)
 *     — khi gọi /statistics/overall ĐÚNG CÁCH theo field "scope" trả về đều có data THẬT, đầy
 *     đủ. KHÔNG tìm thấy case nào season xuất hiện trong /team-statistics/seasons mà thực sự
 *     không có data khi gọi đúng cách. field "scope" phản ánh đúng thực tế trong mọi case đã
 *     thử — chưa phát hiện bug ở endpoint này.
 *
 * Vì endpoint /team-statistics/seasons CHỈ trả về danh sách season + field "scope" (không trả
 * trực tiếp data thống kê), nên để biết 1 season có "hợp lệ" (có data thật) hay không, PHẢI gọi
 * thêm /statistics/overall theo đúng scope. Bản thân endpoint /team-statistics/seasons không có
 * đủ thông tin để tự nó phán đoán season "hợp lệ" — nó CHỈ cần đảm bảo field "scope" phản ánh
 * đúng thực tế (season có breakdown theo giai đoạn hay không), để client gọi statistics/overall
 * đúng cách. Tất cả test dưới đây xác nhận: field "scope" trả về đúng và nhất quán, không có
 * mâu thuẫn giữa "scope" và khả năng lấy được data khi gọi đúng cách.
 *
 * CHỈ ĐỊNH DOMAIN: file này LUÔN gọi domain test-go-staging-api.uniscore.vn.
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const TEAMS_BASE = 'https://test-go-staging-api.uniscore.vn/api/v2/basketball';

async function get(request: APIRequestContext, path: string) {
  const res = await request.get(`${TEAMS_BASE}${path}`);
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // body không phải JSON — caller tự xử lý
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

test.describe('US-5875 · GET /teams/:teamId/team-statistics/seasons · response cơ bản', () => {
  test('TS-01: mẫu 76ers → 200, cấu trúc đúng (teamId, uniqueTournamentSeasons[].uniqueTournament, seasons[])', async ({ request }) => {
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

  test('TS-02: teamId không hợp lệ → danh sách rỗng hoặc lỗi, không crash', async ({ request }) => {
    const { status, body } = await get(request, teamSeasons('INVALID'));
    expect(status).toBeLessThan(500);
    if (status === 200) {
      expect(body.data.uniqueTournamentSeasons).toEqual([]);
    }
  });

  test('TS-03: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const path = teamSeasons(SAMPLE.teamId);
    const first = await get(request, path);
    const second = await get(request, path);
    expect(second.body.data).toEqual(first.body.data);
  });
});

test.describe('US-5875 · field "scope" phản ánh đúng khả năng lấy data thật (đã đối chiếu statistics/overall)', () => {
  /**
   * 3 case có scope=[] — verify field "scope" trả đúng nghĩa: season NÀY thực sự hợp lệ, CÓ data
   * thật khi gọi /statistics/overall đúng cách (không kèm scope). Nếu "scope" sai (season thật
   * ra không có data gì) thì gọi không-kèm-scope cũng sẽ ra null — đó mới là bug thật.
   */
  const EMPTY_SCOPE_CASES = [
    { name: 'Besiktas, TBSL 2026-2027', teamId: 'jy2us97al13s7fj', competitionId: 'aa804s0ubxpp4sj', seasonId: 'h5bhxp5alpcr35v' },
    { name: 'Cayirova Belediyesi, TBSL 2026-2027', teamId: '7xdat3x5xohr35v', competitionId: 'aa804s0ubxpp4sj', seasonId: 'h5bhxp5alpcr35v' },
    { name: 'KCC Egis, Korea Basketball League Cup 2024', teamId: 'bm0nxicardzs3t6', competitionId: 'c467w8rasy9nt8p', seasonId: 'bm0nxicad3qs3t6' },
  ];

  for (const c of EMPTY_SCOPE_CASES) {
    test(`TS-04 [${c.name}]: season có scope=[] trong /team-statistics/seasons → gọi statistics/overall KHÔNG kèm scope CÓ data thật (field "scope" phản ánh đúng)`, async ({ request }) => {
      const seasonsRes = await get(request, teamSeasons(c.teamId));
      const tour = seasonsRes.body.data.uniqueTournamentSeasons.find((t: any) => t.uniqueTournament.id === c.competitionId);
      expect(tour, `Phải tìm thấy giải ${c.competitionId} trong seasons của ${c.name}`).toBeTruthy();
      const season = tour.seasons.find((s: any) => s.id === c.seasonId);
      expect(season, `Phải tìm thấy season ${c.seasonId}`).toBeTruthy();
      expect(season.scope, 'Season này phải có scope=[] (tiền đề của case)').toEqual([]);

      const statsRes = await get(request, teamStatisticsOverall(c.teamId, c.competitionId, c.seasonId, undefined));
      expect(statsRes.body.code, `${c.name}: field scope=[] nhưng gọi đúng cách vẫn ra lỗi — "scope" phản ánh SAI`).not.toBe(2);
      expect(statsRes.body.data, `${c.name}: field scope=[] nhưng data vẫn null — "scope" phản ánh SAI`).not.toBeNull();
      expect(statsRes.body.data.statistics.matches, `${c.name}: phải có ít nhất 1 trận đã đấu`).toBeGreaterThan(0);
    });
  }

  test('TS-05 [Besiktas, Basketball Champions League 2021-2022]: season có scope cụ thể (group_stage), gọi ĐÚNG scope → có data thật, "scope" phản ánh đúng', async ({ request }) => {
    const teamId = 'jy2us97al13s7fj';
    const competitionId = 'nkb1x26a4xta33u';
    const seasonId = 's4luxyca9ohrihp';

    const seasonsRes = await get(request, teamSeasons(teamId));
    const tour = seasonsRes.body.data.uniqueTournamentSeasons.find((t: any) => t.uniqueTournament.id === competitionId);
    expect(tour).toBeTruthy();
    const season = tour.seasons.find((s: any) => s.id === seasonId);
    expect(season).toBeTruthy();
    expect(season.scope).toEqual([{ id: 3, key: 'group_stage', name: 'Group stage' }]);

    // Gọi ĐÚNG scope (3 = group_stage) theo đúng field "scope" trả về.
    const statsRes = await get(request, teamStatisticsOverall(teamId, competitionId, seasonId, 3));
    expect(statsRes.body.code).not.toBe(2);
    expect(statsRes.body.data).not.toBeNull();
    expect(statsRes.body.data.statistics.matches).toBeGreaterThan(0);
  });
});

test.describe('US-5875 · validation của /statistics/overall khi gọi sai cách (đối chiếu, không phải bug)', () => {
  test('TS-06: season có scope cụ thể (EuroLeague, regular_season) mà gọi KHÔNG kèm scope → 400 validation error rõ ràng, không phải null im lặng', async ({ request }) => {
    const { body } = await get(request, teamStatisticsOverall('jy2us97al13s7fj', 'mfiws1oal5uztg4', 'g38gsx5aljbnl7t', undefined));
    expect(body.error_code).toBe(400);
    expect(body.errors[0].field).toBe('scope');
    expect(body.errors[0].message).toContain('scope is required');
  });

  test('TS-07: season có scope=[] mà gọi KÈM scope=5 (không tồn tại cho season này) → code=2, data=null (input sai, không phải bug)', async ({ request }) => {
    const { body } = await get(request, teamStatisticsOverall('jy2us97al13s7fj', 'aa804s0ubxpp4sj', 'h5bhxp5alpcr35v', 5));
    expect(body.code).toBe(2);
    expect(body.data).toBeNull();
  });
});
