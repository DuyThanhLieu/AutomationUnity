/**
 * US-7024 — [API][Basketball][Player detail] Trả rating: tab Match Stats và comparison theo mùa
 * (Sub-task của US-6879)
 *
 * Hai route theo TDD:
 *   A. GET /players/:id/competition/:c/season/:s/stats/page/:page   (tab Match Stats)
 *      → rating đứng ĐẦU stat_order: ["rating","points","rebounds","assists","blocks","steals"]
 *        và là field đầu tiên trong statisticsMap[<event>] (null khi không có, KHÔNG trả 0)
 *   B. GET /players/:id/unique-tournament/:c/season/:s/statistics/comparison
 *      → thêm average_rating, ITEM ĐẦU TIÊN của group `general`, trước `age`
 *        shape {value, total: null, percent: null}
 *
 * "Không làm" (ticket ghi rõ KHÔNG nên có rating):
 *   - GET /players/:id/unique-tournament/:c/season/:s/statistics/overall
 *   - GET /players/:id/statistics/seasons
 *
 * Verify thêm: tổng field trong comparison.statistics phải là 22 (21 cũ + average_rating),
 * khớp đúng con số ticket nêu ("QA đang đếm 21 field, thêm thành 22, báo QA").
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const HOST = process.env.US7024_HOST || 'https://opta-api.uniscore.vn';
const BASE = `${HOST}/api/v2/basketball`;

const NBA = '70asdo2eb4t7tmm';
const SEASON = 'no03wn1afw2sah5';
const LEBRON = 'c467w8raxkmnt8p';

function decimals(v: number): number {
  const s = String(v);
  if (!s.includes('.') || s.includes('e')) return 0;
  return s.split('.')[1].replace(/0+$/, '').length;
}

async function getJson(request: APIRequestContext, path: string) {
  const res = await request.get(`${BASE}${path}`);
  try { return await res.json(); } catch { return null; }
}

// ══════════════════════ Route A — Match Stats ══════════════════════
test.describe('US-7024 · Match Stats (tab trận đấu)', () => {
  test.setTimeout(300_000);

  test('MS-01: stat_order đúng CHÍNH XÁC thứ tự 6 phần tử đầu', async ({ request }) => {
    const j = await getJson(request, `/players/${LEBRON}/competition/${NBA}/season/${SEASON}/stats/page/0?language=en`);
    const order: string[] = j?.data?.stat_order ?? [];
    expect(order.slice(0, 6)).toEqual(['rating', 'points', 'rebounds', 'assists', 'blocks', 'steals']);
  });

  test('MS-02: statisticsMap — rating là field ĐẦU TIÊN của mỗi trận', async ({ request }) => {
    const j = await getJson(request, `/players/${LEBRON}/competition/${NBA}/season/${SEASON}/stats/page/0?language=en`);
    const map = j?.data?.statisticsMap ?? {};
    const events = Object.keys(map);
    expect(events.length, 'statisticsMap rỗng').toBeGreaterThan(0);

    const bad: string[] = [];
    for (const ev of events) {
      const keys = Object.keys(map[ev] ?? {});
      if (keys[0] !== 'rating') bad.push(`${ev}: field đầu là ${keys[0]}, không phải rating`);
    }
    expect(bad).toEqual([]);
  });

  test('MS-03: rating null thì đúng là null, KHÔNG BAO GIỜ trả 0', async ({ request }) => {
    // Stephen Curry có ít nhất 1 trận rating=null dù có thi đấu (đã xác nhận thủ công)
    const CURRY = 's5ofw49ag04r5ek';
    const j = await getJson(request, `/players/${CURRY}/competition/${NBA}/season/${SEASON}/stats/page/0?language=en`);
    const map = j?.data?.statisticsMap ?? {};
    const vals = Object.values(map).map((x: any) => x?.rating);

    expect(vals.some((v) => v === null), 'không tìm được ca null để kiểm — cần đổi cầu thủ mẫu').toBe(true);
    for (const v of vals) {
      expect(v, 'rating không được là 0 — phải null khi chưa chấm').not.toBe(0);
    }
  });

  test('MS-04: rating có giá trị thì tối đa 1 chữ số, trong thang 0-10', async ({ request }) => {
    const j = await getJson(request, `/players/${LEBRON}/competition/${NBA}/season/${SEASON}/stats/page/0?language=en`);
    const map = j?.data?.statisticsMap ?? {};
    const bad: string[] = [];
    for (const [ev, st] of Object.entries(map) as any) {
      const r = st?.rating;
      if (r === null || r === undefined) continue;
      if (decimals(r) > 1) bad.push(`${ev}: ${r} quá 1 chữ số`);
      if (r < 0 || r > 10) bad.push(`${ev}: ${r} ngoài thang 0-10`);
    }
    expect(bad).toEqual([]);
  });

  test('MS-05: quét 45 cầu thủ trên 3 giải — 0 ca rating=0 sai, stat_order & vị trí đúng mọi nơi', async ({ request }) => {
    const LEAGUES: Record<string, string> = { NBA, EuroLeague: 'mfiws1oal5uztg4', LBA: 'a5ey1tdrb1u97f7' };
    const bad: string[] = [];
    let checkedPlayers = 0;
    let totalMatches = 0;
    let nullCount = 0;

    for (const [lg, cid] of Object.entries(LEAGUES)) {
      const seasons = await getJson(request, `/unique-tournament/${cid}/seasons?language=en`);
      const sd = seasons?.data;
      const arr: any[] = Array.isArray(sd) ? sd : (sd?.seasons ?? sd?.data ?? []);
      const season = arr.find((s) => s.is_current) ?? arr[0];
      if (!season) continue;

      const top = await getJson(request, `/unique-tournament/${cid}/season/${season.id}/top-players/overall?language=en&scope=5`);
      const items: any[] = (top?.data?.top_players?.rating ?? []).slice(0, 15);

      for (const it of items) {
        const pid = it.player.id;
        const j = await getJson(request, `/players/${pid}/competition/${cid}/season/${season.id}/stats/page/0?language=en`);
        const order: string[] = j?.data?.stat_order ?? [];
        if (order.length && JSON.stringify(order.slice(0, 6)) !== JSON.stringify(['rating', 'points', 'rebounds', 'assists', 'blocks', 'steals'])) {
          bad.push(`${lg} ${it.player.name}: stat_order sai`);
        }
        const map = j?.data?.statisticsMap ?? {};
        checkedPlayers++;
        for (const [ev, st] of Object.entries(map) as any) {
          totalMatches++;
          const keys = Object.keys(st);
          if (keys[0] !== 'rating') bad.push(`${lg} ${it.player.name} ${ev}: field đầu không phải rating`);
          if (st.rating === 0) bad.push(`${lg} ${it.player.name} ${ev}: rating=0 (phải null)`);
          if (st.rating === null) nullCount++;
        }
      }
    }
    console.log(`Quét ${checkedPlayers} cầu thủ, ${totalMatches} lượt trận, ${nullCount} ca null`);
    expect(checkedPlayers).toBeGreaterThan(30);
    expect(bad, 'phát hiện vi phạm trên diện rộng').toEqual([]);
  });
});

// ══════════════════════ Route B — Season comparison ══════════════════════
test.describe('US-7024 · Season comparison', () => {
  test.setTimeout(300_000);

  test('CMP-01: average_rating là item ĐẦU TIÊN của group general, trước age', async ({ request }) => {
    const j = await getJson(request, `/players/${LEBRON}/unique-tournament/${NBA}/season/${SEASON}/statistics/comparison?language=en`);
    const gen = j?.data?.statistics?.general;
    const keys = Object.keys(gen ?? {});
    expect(keys[0], 'average_rating phải là field đầu tiên của general').toBe('average_rating');
    expect(keys, 'phải có age').toContain('age');
  });

  test('CMP-02: shape đúng {value, total: null, percent: null}', async ({ request }) => {
    const j = await getJson(request, `/players/${LEBRON}/unique-tournament/${NBA}/season/${SEASON}/statistics/comparison?language=en`);
    const ar = j?.data?.statistics?.general?.average_rating;
    expect(ar).toBeTruthy();
    expect(ar.total, 'total phải null').toBeNull();
    expect(ar.percent, 'percent phải null').toBeNull();
    if (ar.value !== null) {
      expect(typeof ar.value).toBe('number');
      expect(decimals(ar.value)).toBeLessThanOrEqual(1);
    }
  });

  test('CMP-03: tổng field toàn bộ statistics = 22 (21 field cũ + average_rating, đúng số QA US-5435 nêu)', async ({ request }) => {
    const j = await getJson(request, `/players/${LEBRON}/unique-tournament/${NBA}/season/${SEASON}/statistics/comparison?language=en`);
    const st = j?.data?.statistics ?? {};
    let total = 0;
    for (const group of Object.values(st) as any[]) {
      if (group && typeof group === 'object') total += Object.keys(group).length;
    }
    expect(total, 'tổng field phải là 22 theo ticket (21 cũ + average_rating)').toBe(22);
  });

  test('CMP-04: average_rating khớp AVG rating từng trận trong Match Stats (đối chiếu 2 route)', async ({ request }) => {
    const [cmp, ms] = await Promise.all([
      getJson(request, `/players/${LEBRON}/unique-tournament/${NBA}/season/${SEASON}/statistics/comparison?language=en`),
      getJson(request, `/players/${LEBRON}/competition/${NBA}/season/${SEASON}/stats/page/0?language=en`),
    ]);
    const want = cmp?.data?.statistics?.general?.average_rating?.value;
    if (want === null || want === undefined) test.skip();

    const vals = Object.values(ms?.data?.statisticsMap ?? {})
      .map((x: any) => x?.rating)
      .filter((v: any) => typeof v === 'number');
    expect(vals.length).toBeGreaterThan(0);

    const mine = Math.round((vals.reduce((a: number, b: number) => a + b, 0) / vals.length) * 10) / 10;
    // Match Stats chỉ 1 trang, có thể thiếu vài trận so với cả mùa — chấp nhận sai số nhỏ
    expect(Math.abs(want - mine)).toBeLessThanOrEqual(0.3);
  });
});

// ══════════════════════ "Không làm" — xác nhận 2 route KHÔNG có rating ══════════════════════
test.describe('US-7024 · Xác nhận phạm vi "không làm"', () => {
  test.setTimeout(180_000);

  test('NOT-01: statistics/overall KHÔNG được có field rating', async ({ request }) => {
    const j = await getJson(request, `/players/${LEBRON}/unique-tournament/${NBA}/season/${SEASON}/statistics/overall?scope=5&language=en`);
    const s = JSON.stringify(j).toLowerCase();
    expect(s.includes('"rating"'), 'statistics/overall KHÔNG nên có rating theo ticket').toBe(false);
  });

  test('NOT-02: statistics/seasons KHÔNG được có field rating', async ({ request }) => {
    const j = await getJson(request, `/players/${LEBRON}/statistics/seasons?language=en`);
    const s = JSON.stringify(j).toLowerCase();
    expect(s.includes('"rating"'), 'statistics/seasons KHÔNG nên có rating theo ticket').toBe(false);
  });
});
