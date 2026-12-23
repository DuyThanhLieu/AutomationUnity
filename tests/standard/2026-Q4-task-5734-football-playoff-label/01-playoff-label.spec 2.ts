/**
 * US-5734 — Nhãn trận play-off thăng/trụ hạng trên Homepage.
 * TDD: https://unitysportcorp79.atlassian.net/wiki/spaces/UN/pages/93061205
 *
 * Phạm vi (comment QC truong nv/NX Binh, 2026-10-31, staging merge 19b4720):
 *   - Tab lịch theo ngày: GET /scheduled-events-pagination-v2/:date/locale/:locale/type/:type
 *     (gồm cả khi lọc theo competitionIds — luồng "mở nhóm other").
 *   - Tab live: GET /events/live-v2/locale/:locale
 *   - CHƯA áp dụng: My matches, endpoint v1, match detail (uni-football-api).
 *
 * Cơ chế (theo TDD mục 2 "ApplyPlayoffCategory"):
 *   - API homepage GHI ĐÈ tournament.category.name = "<Quốc gia đã dịch> • Play-Off <giải trên đã dịch>"
 *     (lên hạng) hoặc "<Quốc gia> • Play-Off Trụ hạng" / "Play-Off Relegation" (trụ hạng, EN).
 *   - tournament.group_id = "<tournament.id>_playoff_promotion" hoặc "_playoff_relegation" — CHỈ
 *     là key cắt section cho client, KHÔNG decode/hiển thị trực tiếp.
 *   - tournament.id, slug, category.id GIỮ NGUYÊN — bấm header vẫn mở đúng giải, cờ quốc gia
 *     vẫn hiện như cũ, favorite không đổi.
 *   - tournament.stage giữ nguyên.
 *   - AGG (agg_score, aggHomeScore/aggAwayScore) chỉ hiện ở lượt về của cặp 2 lượt — logic cũ,
 *     không bị ảnh hưởng bởi nhãn play-off.
 *   - Giới hạn đã biết (KHÔNG phải bug): giải không có vùng xếp hạng/tên vòng chung chung sẽ
 *     không có nhãn; play-off tranh vô địch/dự cúp châu Âu không gắn nhãn; nhãn chưa có lượt
 *     đi/về và tên vòng.
 *
 * QUAN TRỌNG VỀ DOMAIN (phát hiện 2026-11-02): feature này CHƯA deploy lên domain production
 * "api.uni-score.com" (domain các task US-4795/football home-matches khác đang dùng) — gọi domain
 * đó cho mọi ngày Jira gợi ý đều KHÔNG thấy nhãn play-off. Domain ĐÚNG để test feature này là
 * domain staging "opta-api.uniscore.vn" (cùng domain basketball, nhưng namespace football riêng:
 * /api/v2/sport/football/...), dùng GET với competitionIds dạng query string comma-separated
 * (?competitionIds=id1,id2), KHÁC với client football cũ (POST + JSON body competitionIds: string[]
 * — xem tests/standard/2026-Q3-task-4795-home-matches/lib/home-client.ts, domain api.uni-score.com).
 * Đã verify thủ công (2026-11-02): Segunda División RFEF ngày 10/05/2026 trả ĐÚNG 8 trận lên hạng
 * ("Spain • Play-Off Primera División RFEF") + 2 trận trụ hạng ("Spain • Play-Off Relegation") —
 * khớp 100% với số liệu TDD/comment QC.
 *
 * CHỈ ĐỊNH DOMAIN: file này LUÔN gọi domain staging opta-api.uniscore.vn, KHÔNG dùng
 * api.uni-score.com (domain đó chưa có feature, sẽ luôn PASS giả do không tìm thấy nhãn).
 *
 * MỞ RỘNG (2026-11-02): thêm 6 giải/ngày khác theo đúng danh sách Jira gợi ý (trước đó chỉ
 * test Segunda RFEF 10/05 + Veikkausliiga 25/10) — 4 giải chỉ có trụ hạng (Pro League Bỉ,
 * Premier League Nga, Liga I/II Romania, Serie B Ý, ngày 23/05/2026) và phát hiện thêm 2 case
 * đa-section mới (Primavera 2 Ý 23/05: 2 lên hạng + 1 trụ hạng; Liga 2 Ba Lan 06/06: 1 lên hạng
 * + 2 trụ hạng — đúng mẫu Jira "Liga 2 (Ba Lan) có cả trận trụ hạng và lên hạng cùng ngày").
 *
 * MỞ RỘNG LẦN 2 (2026-11-02): quét TOÀN BỘ competitionIds (otherCompetitions, qua batch 100
 * ids/request do giới hạn API) của 3 ngày Jira gợi ý (10/05, 23/05, 06/06/2026), lọc theo
 * group_id kết thúc "_playoff_promotion"/"_playoff_relegation" — tìm ra 23 giải play-off thật
 * trước đây CHƯA test (PROMOTION_FULL_LABEL_SAMPLES, RELEGATION_EXTRA_SAMPLES), bao gồm ĐÚNG
 * VÍ DỤ ĐẦU TIÊN trong comment Jira: "League One: Anh • Play-Off Championship" (xác nhận API
 * trả chính xác "England • Play-Off Championship" cho Football League One). Nhóm này đặc biệt
 * quan trọng vì test case trước đó (Segunda RFEF) có tên giải trên TRÙNG cấu trúc tên giải gốc
 * ("Primera División RFEF"), không phủ được case tên giải trên HOÀN TOÀN KHÁC (Championship,
 * Eredivisie, Bundesliga 2...) — nhóm case gốc trong ví dụ Jira.
 * Tổng sau 2 lần mở rộng: 31 test case, phủ 23 giải/9 quốc gia khác nhau, 4 ngày khác nhau.
 *
 * ĐIỀU TRA sortByMatchTime (2026-11-02): phát hiện khi kết hợp competitionIds + sortByMatchTime=true,
 * nhãn play-off KHÔNG hiện. Ban đầu nghi là bug vì TDD (đọc toàn bộ 9 mục) không nhắc tới
 * sortByMatchTime ở bất kỳ đâu (không trong "Out of scope", không trong "Failure Modes", không
 * trong Testing Strategy). ĐÃ XÁC NHẬN TRỰC TIẾP (không qua TDD): đây là hành vi ĐÚNG THEO CHỦ
 * ĐÍCH, không phải bug — luồng "sắp theo giờ" không gắn nhãn play-off. TDD chỉ chưa ghi lại quyết
 * định này. Xem test PL-17/PL-18/PL-19 — lock lại hành vi đã xác nhận đúng, không phải bug.
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const STAGING_BASE = 'https://opta-api.uniscore.vn/api/v2/sport/football';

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

const scheduledV2 = (date: string, locale: string, opts: { type?: string; language?: string; competitionIds?: string[]; sortByMatchTime?: boolean } = {}) => {
  const { type = 'all', language = 'vi', competitionIds, sortByMatchTime } = opts;
  const params = new URLSearchParams({ language });
  if (competitionIds?.length) params.set('competitionIds', competitionIds.join(','));
  if (sortByMatchTime !== undefined) params.set('sortByMatchTime', String(sortByMatchTime));
  return `/scheduled-events-pagination-v2/${date}/locale/${locale}/type/${type}?${params.toString()}`;
};
const liveV2 = (locale: string, language = 'vi') => `/events/live-v2/locale/${locale}?language=${language}`;

type TournamentEvent = { tournament: { id: string; name: string; slug: string; category: { id: string; name: string }; group_id?: string; stage?: unknown }; aggHomeScore: number; aggAwayScore: number; agg_score: { related_id: string } };

/** Mẫu đã verify thủ công (2026-11-02) — comment QC US-5734. */
const SAMPLES = {
  /** Segunda División RFEF 10/05/2026 — 8 lên hạng + 2 trụ hạng cùng ngày, phải ra 2 section. */
  segundaRfef: { competitionId: 'y3d7s6dohjtm560', date: '2026-05-10', promotionCount: 8, relegationCount: 2 },
  /** Veikkausliiga (Phần Lan) 25/10/2026 — 1 trụ hạng (lượt về, có AGG) + 1 trận thường cùng ngày. */
  veikkausliiga: { competitionId: 'c9dxsq8o72t1o5r', date: '2026-10-25' },
};

/**
 * Mở rộng (2026-11-02) — các giải/ngày khác Jira gợi ý, verify thủ công trước
 * khi đưa vào test (xem lệnh curl đã chạy trong phiên điều tra):
 *   - 23/05/2026: Pro League Bỉ, Premier League Nga, Liga I/II Romania, Serie B
 *     Ý — mỗi giải CHỈ có trận trụ hạng (không có lên hạng cùng ngày).
 *   - Primavera 2 (Ý, 23/05/2026): CÓ CẢ lên hạng (2 trận) + trụ hạng (1 trận)
 *     cùng ngày — case đa-section THỨ 2 (ngoài Segunda RFEF).
 *   - Liga 2 Poland (06/06/2026): có cả lên hạng (1 trận) + trụ hạng (2 trận)
 *     cùng ngày — case đa-section THỨ 3, đúng với mẫu Jira ghi "Liga 2 (Ba Lan)
 *     có cả trận trụ hạng và lên hạng cùng ngày → 2 section".
 */
const RELEGATION_ONLY_SAMPLES = [
  { name: 'Pro League (Bỉ)', competitionId: '2wogs0ko02u7tmm', date: '2026-05-23', country: 'Belgium' },
  { name: 'Premier League (Nga)', competitionId: '1z88sr5oexppogm', date: '2026-05-23', country: 'Russia' },
  { name: 'Liga II (Romania)', competitionId: 'y3d7s6doe4tm560', date: '2026-05-23', country: 'Romania' },
  { name: 'Serie B (Ý)', competitionId: 'm2q3xlrof9p8ag1', date: '2026-05-23', country: 'Italy' },
];

const MULTI_SECTION_SAMPLES = [
  {
    name: 'Primavera 2 (Ý)', competitionId: 'mfiws1aoo06sdxd', date: '2026-05-23', country: 'Italy',
    promotionCount: 2, relegationCount: 1,
  },
  {
    name: 'Liga 2 (Ba Lan)', competitionId: 'y3d7s6dox4tm560', date: '2026-06-06', country: 'Poland',
    promotionCount: 1, relegationCount: 2,
  },
];

/**
 * Mở rộng lần 2 (2026-11-02) — quét TOÀN BỘ competitionIds (otherCompetitions)
 * của 3 ngày Jira gợi ý (10/05, 23/05, 06/06/2026), lọc đúng group_id kết thúc
 * bằng "_playoff_promotion"/"_playoff_relegation" — tìm ra 23 giải play-off
 * thật trước đây CHƯA test, bao gồm chính xác VÍ DỤ ĐẦU TIÊN trong comment
 * Jira: "League One: Anh • Play-Off Championship" (England Football League
 * One → "England • Play-Off Championship"). Đây là nhóm case promotion có
 * TÊN GIẢI TRÊN khác tên giải gốc trong category.name (khác Segunda RFEF —
 * nơi tên giải trên trùng cấu trúc "Primera División RFEF").
 */
const PROMOTION_FULL_LABEL_SAMPLES = [
  { name: 'Football League One (Anh) → Championship', competitionId: '1z88sr5orzppogm', date: '2026-05-10', expectedLabel: 'England • Play-Off Championship' },
  { name: 'Football League Two (Anh) → League One', competitionId: '2l31xgooggufuip', date: '2026-05-10', expectedLabel: 'England • Play-Off Football League One' },
  { name: 'National League (Anh) → League Two', competitionId: 'c467w80od8tp4sj', date: '2026-05-10', expectedLabel: 'England • Play-Off Football League Two' },
  { name: 'Eerste Divisie (Hà Lan) → Eredivisie', competitionId: 'neo1xasolkt2eym', date: '2026-05-10', expectedLabel: 'Netherlands • Play-Off Eredivisie' },
  { name: 'Second League (Thổ Nhĩ Kỳ) → First League', competitionId: 'c467w80ofjtp4sj', date: '2026-05-10', expectedLabel: 'Turkey • Play-Off First League' },
  { name: '3.Liga (Đức) → Bundesliga 2', competitionId: 'g38gsxoo2pth3we', date: '2026-05-23', expectedLabel: 'Germany • Play-Off Bundesliga 2' },
  { name: "English FA Women's Super League 2 → FA Women Super League", competitionId: '87dyw5rohxpe2xp', date: '2026-05-23', expectedLabel: 'England • Play-Off FA Women Super League' },
  { name: 'Division 1 (Ả Rập Xê Út) → Professional League', competitionId: 's5ofw4ko24zn5ek', date: '2026-05-23', expectedLabel: 'Saudi Arabia • Play-Off Professional League' },
  { name: 'League 2 (Thái Lan) → League 1', competitionId: 'g38gsxoo1d1rl7t', date: '2026-05-23', expectedLabel: 'Thailand • Play-Off League 1' },
  { name: 'Thai League 3 → League 2', competitionId: 'jqcfxzpo7jrsdt6', date: '2026-05-23', expectedLabel: 'Thailand • Play-Off League 2' },
  { name: 'Primera División RFEF (TBN) → La Liga2', competitionId: 'jz5xx7noowsrbib', date: '2026-06-06', expectedLabel: 'Spain • Play-Off La Liga2' },
  { name: 'Tweede Divisie (Hà Lan) → Eerste Divisie', competitionId: 'mfiws1ao714sdxd', date: '2026-06-06', expectedLabel: 'Netherlands • Play-Off Eerste Divisie' },
];

/** Relegation đơn lẻ tìm thêm qua quét toàn bộ — không nằm trong danh sách Jira gợi ý ban đầu nhưng cùng cơ chế, tăng độ phủ quốc gia/giải. */
const RELEGATION_EXTRA_SAMPLES = [
  { name: 'Premier League (Malta)', competitionId: 'jqcfxzpovnuzp9p', date: '2026-05-10', country: 'Malta' },
  { name: 'Campionato Primavera 1 (Ý)', competitionId: 'o014smcom0u2ln0', date: '2026-05-23', country: 'Italy' },
];

/**
 * Mở rộng lần 3 (2026-11-02) — quét 11 ngày tháng 10-11/2026 (gần ngày hiện tại, 02/11/2026)
 * để tìm thêm case play-off KHÔNG phụ thuộc ngày quá khứ/tương lai xa (05/2026, 06/2026) — giúp
 * test suite dễ chạy lại định kỳ hơn vì không cần chờ đúng mùa giải play-off châu Âu. Tìm được
 * 2 giải mới: Ykkonen (Phần Lan, 22/10/2026) — khớp đúng gợi ý Jira "21/10 và 25/10/2026: trụ
 * hạng RUS D3A, Veikkausliiga, Ykkonen"; Group C Tebolidun League (Argentina, xuất hiện liên
 * tục cả 3 ngày 19/10, 26/10, 01/11/2026 — không nằm trong gợi ý Jira, phát hiện thêm qua quét).
 */
const RECENT_DATE_SAMPLES = [
  { name: 'Ykkonen (Phần Lan)', competitionId: '87dyw5roowpe2xp', date: '2026-10-22', country: 'Finland' },
  { name: 'Group C Tebolidun League (Argentina)', competitionId: 'y3d7s6do1e2rq93', date: '2026-10-19', country: 'Argentina' },
];

test.describe('US-5734 · playoff label · trận lên hạng (promotion)', () => {
  let events: TournamentEvent[];

  test.beforeAll(async ({ request }) => {
    const { body } = await get(request, scheduledV2(SAMPLES.segundaRfef.date, 'VN', {
      language: 'en',
      competitionIds: [SAMPLES.segundaRfef.competitionId],
    }));
    events = body.data.events;
  });

  test('PL-01: đủ số trận lên hạng + trụ hạng theo mẫu Jira (8 + 2)', () => {
    const promotion = events.filter((e) => e.tournament.group_id === `${SAMPLES.segundaRfef.competitionId}_playoff_promotion`);
    const relegation = events.filter((e) => e.tournament.group_id === `${SAMPLES.segundaRfef.competitionId}_playoff_relegation`);
    expect(promotion).toHaveLength(SAMPLES.segundaRfef.promotionCount);
    expect(relegation).toHaveLength(SAMPLES.segundaRfef.relegationCount);
  });

  test('PL-02: trận lên hạng có category.name dạng "<Quốc gia> • Play-Off <giải trên>" (EN)', () => {
    const promotion = events.filter((e) => e.tournament.group_id?.endsWith('_playoff_promotion'));
    expect(promotion.length).toBeGreaterThan(0);
    for (const e of promotion) {
      expect(e.tournament.category.name).toMatch(/^Spain • Play-Off .+/);
    }
  });

  test('PL-03: trận trụ hạng có category.name dạng "<Quốc gia> • Play-Off Relegation" (EN)', () => {
    const relegation = events.filter((e) => e.tournament.group_id?.endsWith('_playoff_relegation'));
    expect(relegation.length).toBeGreaterThan(0);
    for (const e of relegation) {
      expect(e.tournament.category.name).toBe('Spain • Play-Off Relegation');
    }
  });

  test('PL-04: tournament.id/slug KHÔNG đổi dù category.name bị ghi đè (header vẫn mở đúng giải)', () => {
    const playoffEvents = events.filter((e) => e.tournament.group_id);
    expect(playoffEvents.length).toBeGreaterThan(0);
    for (const e of playoffEvents) {
      expect(e.tournament.id).toBe(SAMPLES.segundaRfef.competitionId);
      expect(e.tournament.slug).toBeTruthy();
    }
  });
});

test.describe('US-5734 · playoff label · đa ngôn ngữ', () => {
  test('PL-05: language=vi dịch đúng "Trụ hạng" cho trận trụ hạng', async ({ request }) => {
    const { body } = await get(request, scheduledV2(SAMPLES.segundaRfef.date, 'VN', {
      language: 'vi',
      competitionIds: [SAMPLES.segundaRfef.competitionId],
    }));
    const relegation = (body.data.events as TournamentEvent[]).filter((e) => e.tournament.group_id?.endsWith('_playoff_relegation'));
    expect(relegation.length).toBeGreaterThan(0);
    for (const e of relegation) {
      expect(e.tournament.category.name).toBe('Tây Ban Nha • Play-Off Trụ hạng');
    }
  });

  test('PL-06: language=vi dịch đúng tên quốc gia cho trận lên hạng, giữ nguyên tên giải trên', async ({ request }) => {
    const { body } = await get(request, scheduledV2(SAMPLES.segundaRfef.date, 'VN', {
      language: 'vi',
      competitionIds: [SAMPLES.segundaRfef.competitionId],
    }));
    const promotion = (body.data.events as TournamentEvent[]).filter((e) => e.tournament.group_id?.endsWith('_playoff_promotion'));
    expect(promotion.length).toBeGreaterThan(0);
    for (const e of promotion) {
      expect(e.tournament.category.name).toMatch(/^Tây Ban Nha • Play-Off .+/);
    }
  });
});

test.describe('US-5734 · playoff label · trận thường không bị ảnh hưởng', () => {
  test('PL-07: giải có cả trận play-off và trận thường cùng ngày — trận thường KHÔNG có nhãn/group_id', async ({ request }) => {
    const { body } = await get(request, scheduledV2(SAMPLES.veikkausliiga.date, 'VN', {
      language: 'en',
      competitionIds: [SAMPLES.veikkausliiga.competitionId],
    }));
    const events: TournamentEvent[] = body.data.events;
    const normal = events.filter((e) => !e.tournament.group_id);
    expect(normal.length).toBeGreaterThan(0);
    for (const e of normal) {
      expect(e.tournament.category.name).not.toContain('Play-Off');
    }
  });

  test('PL-08: AGG chỉ hiện ở lượt về của cặp play-off 2 lượt (logic cũ không đổi)', async ({ request }) => {
    const { body } = await get(request, scheduledV2(SAMPLES.veikkausliiga.date, 'VN', {
      language: 'en',
      competitionIds: [SAMPLES.veikkausliiga.competitionId],
    }));
    const events: TournamentEvent[] = body.data.events;
    const playoffEvents = events.filter((e) => e.tournament.group_id);
    expect(playoffEvents.length).toBeGreaterThan(0);
    const withAgg = playoffEvents.filter((e) => e.agg_score?.related_id);
    // Ít nhất 1 trận play-off trong mẫu là lượt về (có AGG, related_id trỏ về trận lượt đi).
    expect(withAgg.length).toBeGreaterThan(0);
    for (const e of withAgg) {
      expect(e.aggHomeScore).toBeGreaterThanOrEqual(0);
      expect(e.aggAwayScore).toBeGreaterThanOrEqual(0);
    }
  });
});

test.describe('US-5734 · playoff label · tính nhất quán 2 section cùng ngày', () => {
  test('PL-09: 1 giải có cả lên hạng + trụ hạng cùng ngày → group_id của 2 nhóm KHÁC NHAU (2 section riêng)', async ({ request }) => {
    const { body } = await get(request, scheduledV2(SAMPLES.segundaRfef.date, 'VN', {
      language: 'en',
      competitionIds: [SAMPLES.segundaRfef.competitionId],
    }));
    const events: TournamentEvent[] = body.data.events;
    const groupIds = new Set(events.map((e) => e.tournament.group_id).filter(Boolean));
    expect(groupIds.size).toBe(2);
    expect(groupIds.has(`${SAMPLES.segundaRfef.competitionId}_playoff_promotion`)).toBe(true);
    expect(groupIds.has(`${SAMPLES.segundaRfef.competitionId}_playoff_relegation`)).toBe(true);
  });

  test('PL-10: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const path = scheduledV2(SAMPLES.segundaRfef.date, 'VN', { language: 'en', competitionIds: [SAMPLES.segundaRfef.competitionId] });
    const first = await get(request, path);
    const second = await get(request, path);
    expect(second.body.data.events).toEqual(first.body.data.events);
  });
});

test.describe('US-5734 · playoff label · nhiều giải chỉ có trụ hạng (batch mở rộng)', () => {
  for (const s of RELEGATION_ONLY_SAMPLES) {
    test(`PL-12 [${s.name}]: trận trụ hạng ngày ${s.date} có nhãn "${s.country} • Play-Off Relegation"`, async ({ request }) => {
      const { body } = await get(request, scheduledV2(s.date, 'VN', { language: 'en', competitionIds: [s.competitionId] }));
      const events: TournamentEvent[] = body.data.events;
      const relegation = events.filter((e) => e.tournament.group_id === `${s.competitionId}_playoff_relegation`);
      expect(relegation.length, `${s.name} phải có ít nhất 1 trận trụ hạng ngày ${s.date}`).toBeGreaterThan(0);
      for (const e of relegation) {
        expect(e.tournament.category.name).toBe(`${s.country} • Play-Off Relegation`);
        expect(e.tournament.id).toBe(s.competitionId);
      }
    });
  }
});

test.describe('US-5734 · playoff label · nhiều giải có cả lên hạng + trụ hạng cùng ngày (đa section)', () => {
  for (const s of MULTI_SECTION_SAMPLES) {
    test(`PL-13 [${s.name}]: ngày ${s.date} ra đúng 2 section (${s.promotionCount} lên hạng + ${s.relegationCount} trụ hạng)`, async ({ request }) => {
      const { body } = await get(request, scheduledV2(s.date, 'VN', { language: 'en', competitionIds: [s.competitionId] }));
      const events: TournamentEvent[] = body.data.events;
      const promotion = events.filter((e) => e.tournament.group_id === `${s.competitionId}_playoff_promotion`);
      const relegation = events.filter((e) => e.tournament.group_id === `${s.competitionId}_playoff_relegation`);
      expect(promotion).toHaveLength(s.promotionCount);
      expect(relegation).toHaveLength(s.relegationCount);

      const groupIds = new Set(events.map((e) => e.tournament.group_id).filter(Boolean));
      expect(groupIds.size, `${s.name} phải tách đúng 2 section (2 group_id khác nhau)`).toBe(2);

      for (const e of relegation) {
        expect(e.tournament.category.name).toBe(`${s.country} • Play-Off Relegation`);
      }
      for (const e of promotion) {
        expect(e.tournament.category.name).toMatch(new RegExp(`^${s.country} • Play-Off .+`));
      }
    });
  }
});

test.describe('US-5734 · playoff label · trận lên hạng với tên giải trên đầy đủ (batch mở rộng lần 2)', () => {
  for (const s of PROMOTION_FULL_LABEL_SAMPLES) {
    test(`PL-14 [${s.name}]: nhãn lên hạng = "${s.expectedLabel}"`, async ({ request }) => {
      const { body } = await get(request, scheduledV2(s.date, 'VN', { language: 'en', competitionIds: [s.competitionId] }));
      const events: TournamentEvent[] = body.data.events;
      const promotion = events.filter((e) => e.tournament.group_id === `${s.competitionId}_playoff_promotion`);
      expect(promotion.length, `${s.name} phải có ít nhất 1 trận lên hạng ngày ${s.date}`).toBeGreaterThan(0);
      for (const e of promotion) {
        expect(e.tournament.category.name).toBe(s.expectedLabel);
        expect(e.tournament.id).toBe(s.competitionId);
      }
    });
  }
});

test.describe('US-5734 · playoff label · thêm trận trụ hạng (batch mở rộng lần 2)', () => {
  for (const s of RELEGATION_EXTRA_SAMPLES) {
    test(`PL-15 [${s.name}]: nhãn trụ hạng = "${s.country} • Play-Off Relegation"`, async ({ request }) => {
      const { body } = await get(request, scheduledV2(s.date, 'VN', { language: 'en', competitionIds: [s.competitionId] }));
      const events: TournamentEvent[] = body.data.events;
      const relegation = events.filter((e) => e.tournament.group_id === `${s.competitionId}_playoff_relegation`);
      expect(relegation.length, `${s.name} phải có ít nhất 1 trận trụ hạng ngày ${s.date}`).toBeGreaterThan(0);
      for (const e of relegation) {
        expect(e.tournament.category.name).toBe(`${s.country} • Play-Off Relegation`);
      }
    });
  }
});

test.describe('US-5734 · playoff label · case gần ngày hiện tại (dễ chạy lại định kỳ)', () => {
  for (const s of RECENT_DATE_SAMPLES) {
    test(`PL-20 [${s.name}]: nhãn trụ hạng = "${s.country} • Play-Off Relegation" (ngày ${s.date}, gần hiện tại)`, async ({ request }) => {
      const { body } = await get(request, scheduledV2(s.date, 'VN', { language: 'en', competitionIds: [s.competitionId] }));
      const events: TournamentEvent[] = body.data.events;
      const relegation = events.filter((e) => e.tournament.group_id === `${s.competitionId}_playoff_relegation`);
      expect(relegation.length, `${s.name} phải có ít nhất 1 trận trụ hạng ngày ${s.date}`).toBeGreaterThan(0);
      for (const e of relegation) {
        expect(e.tournament.category.name).toBe(`${s.country} • Play-Off Relegation`);
        expect(e.tournament.id).toBe(s.competitionId);
      }
    });
  }
});

test.describe('US-5734 · playoff label · giới hạn đã biết (KHÔNG phải bug, theo đúng comment QC)', () => {
  /**
   * Ireland First Division "Semifinals" 28/10/2026 — TheSports không có vùng xếp hạng/tên vòng
   * chung chung (roundInfo.round=1, không phải tên bán kết thật) cho giải này, nên API KHÔNG
   * gắn nhãn dù đây THẬT RA là lượt về của cặp play-off 2 lượt (có AGG, agg_score.related_id).
   * Đây là giới hạn đã biết Jira ghi rõ "không phải bug" — test này LOCK lại hành vi hiện tại.
   */
  test('PL-16 [Ireland First Division]: trận lượt về có AGG nhưng KHÔNG có nhãn play-off (giới hạn đã biết)', async ({ request }) => {
    const { body } = await get(request, scheduledV2('2026-10-28', 'VN', {
      language: 'en',
      competitionIds: ['jy2us9to6jp3bmq'],
    }));
    const events: TournamentEvent[] = body.data.events;
    expect(events.length).toBeGreaterThan(0);
    const withAgg = events.filter((e) => e.agg_score?.related_id);
    expect(withAgg.length, 'Phải có ít nhất 1 trận lượt về (có AGG) để case này còn ý nghĩa').toBeGreaterThan(0);
    for (const e of withAgg) {
      // Giới hạn đã biết: KHÔNG có nhãn, dù là play-off thật ngoài đời.
      expect(e.tournament.category.name).toBe('Ireland');
      expect(e.tournament.group_id).toBeFalsy();
    }
  });
});

test.describe('US-5734 · playoff label · sortByMatchTime=true không hiện nhãn (xác nhận chủ đích, KHÔNG phải bug)', () => {
  /**
   * HÀNH VI ĐÚNG THEO CHỦ ĐÍCH (xác nhận trực tiếp qua trao đổi với QC/PO, 2026-11-02): khi gọi
   * scheduled-events-pagination-v2 với sortByMatchTime=true, nhãn play-off (category.name,
   * group_id) KHÔNG hiện — category.name trả về tên quốc gia trần ("Spain", "Finland"), group_id
   * = null/undefined. Đây là quyết định business: luồng "sắp theo giờ" không gắn nhãn play-off.
   *
   * Lưu ý lịch sử điều tra: ban đầu tôi nghi đây là bug vì TDD (đọc toàn bộ 9 mục, bản v0.9)
   * không nhắc tới sortByMatchTime ở bất kỳ đâu — không trong "Out of scope" (mục 1.3), không
   * trong "Failure Modes" (mục 5.6), không trong Testing Strategy (mục 7). Việc TDD im lặng
   * hoàn toàn khiến tôi suy luận (sai) rằng đây là thiếu sót code. Đã được xác nhận trực tiếp
   * (không qua TDD) rằng đây là chủ đích — tài liệu TDD chỉ chưa ghi lại quyết định này.
   *
   * BÀI HỌC: TDD không nhắc tới 1 trường hợp không đồng nghĩa nó là bug — cần hỏi người nắm rõ
   * business logic trước khi kết luận, đặc biệt khi hành vi không vi phạm bất kỳ assertion nào
   * trong tài liệu (ở đây: TDD chỉ nói "áp dụng mọi giải có dữ liệu", không nói "mọi luồng").
   *
   * Test case dưới đây LOCK LẠI hành vi hiện tại (đã xác nhận đúng chủ đích) để phát hiện nếu
   * sau này có thay đổi ngoài ý muốn.
   */
  test('PL-17 [Segunda RFEF]: sortByMatchTime=true không hiện nhãn play-off (đúng chủ đích)', async ({ request }) => {
    const base = await get(request, scheduledV2('2026-05-10', 'VN', { language: 'en', competitionIds: ['y3d7s6dohjtm560'] }));
    const sorted = await get(request, scheduledV2('2026-05-10', 'VN', { language: 'en', competitionIds: ['y3d7s6dohjtm560'], sortByMatchTime: true }));

    const baseEvents: TournamentEvent[] = base.body.data.events;
    const sortedEvents: TournamentEvent[] = sorted.body.data.events;

    // Cùng bộ event.id ở cả 2 response (chỉ khác thứ tự) — xác nhận đây đúng là cùng dữ liệu.
    const baseIds = new Set(baseEvents.map((e: any) => e.id));
    const sortedIds = new Set(sortedEvents.map((e: any) => e.id));
    expect(sortedIds).toEqual(baseIds);

    const baseLabeled = baseEvents.filter((e) => e.tournament.group_id);
    expect(baseLabeled.length, 'Luồng mặc định phải có nhãn (đã verify ở PL-01..PL-04)').toBeGreaterThan(0);

    // Đúng chủ đích: luồng sortByMatchTime không hiện nhãn cho CHÍNH các trận đã có nhãn ở luồng mặc định.
    const sortedLabeled = sortedEvents.filter((e) => e.tournament.group_id);
    expect(sortedLabeled, 'sortByMatchTime=true không hiện group_id/category.name play-off (đúng chủ đích)').toHaveLength(0);
    for (const e of sortedEvents) {
      expect(e.tournament.category.name).toBe('Spain');
    }
  });

  test('PL-18 [Veikkausliiga]: tái hiện hành vi tương tự ở giải khác (xác nhận không phải ngẫu nhiên)', async ({ request }) => {
    const { body } = await get(request, scheduledV2('2026-10-25', 'VN', {
      language: 'en',
      competitionIds: ['c9dxsq8o72t1o5r'],
      sortByMatchTime: true,
    }));
    const events: TournamentEvent[] = body.data.events;
    expect(events.length).toBeGreaterThan(0);
    const labeled = events.filter((e) => e.tournament.group_id);
    expect(labeled, 'Hành vi tái hiện ở Veikkausliiga — xác nhận pattern nhất quán, đúng chủ đích').toHaveLength(0);
  });

  test('PL-19 [type=finish]: hành vi không hiện nhãn áp dụng ở MỌI giá trị type, không chỉ type=all', async ({ request }) => {
    const { body } = await get(request, scheduledV2('2026-05-10', 'VN', {
      type: 'finish',
      language: 'en',
      competitionIds: ['y3d7s6dohjtm560'],
      sortByMatchTime: true,
    }));
    const events: TournamentEvent[] = body.data.events;
    // Đúng số trận vẫn được filter đúng theo type=finish (10/10, vì tất cả đã kết thúc) —
    // chỉ riêng NHÃN không hiện, filter type vẫn hoạt động bình thường.
    expect(events).toHaveLength(10);
    const labeled = events.filter((e) => e.tournament.group_id);
    expect(labeled, 'Hành vi áp dụng kể cả khi kết hợp type=finish — không phụ thuộc giá trị type, đúng chủ đích').toHaveLength(0);
  });
});

test.describe('US-5734 · playoff label · tab live-v2', () => {
  test('PL-11: live-v2 trả 200, cấu trúc hợp lệ (chỉ test được khi có trận play-off đang đá — ghi log nếu không có)', async ({ request }) => {
    const { status, body } = await get(request, liveV2('VN', 'en'));
    expect(status).toBe(200);
    expect(body.code).toBe(1);
    const events: TournamentEvent[] = body.data.events ?? [];
    // Chỉ group_id đúng suffix _playoff_promotion/_playoff_relegation mới là play-off —
    // group_id dạng "<tid>_<num>" (vòng bảng) hoặc "<tid>_<stage>_<num>" không phải play-off.
    const playoffLive = events.filter((e) => {
      const gid = e.tournament.group_id;
      return gid?.endsWith('_playoff_promotion') || gid?.endsWith('_playoff_relegation');
    });
    if (playoffLive.length === 0) {
      console.log('[US-5734 PL-11] Không có trận play-off đang live lúc chạy test — không thể verify nhãn trên tab live. Cần chạy lại khi có trận play-off trong giờ thi đấu.');
    } else {
      for (const e of playoffLive) {
        expect(e.tournament.category.name).toContain('Play-Off');
      }
    }
  });
});
