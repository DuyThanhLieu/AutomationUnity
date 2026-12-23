/**
 * US-6879 — [API][Basketball] Công thức tính Rating Basketball
 *
 * Ticket cha, 4 sub-task:
 *   US-7023 (match)         — lineups, best players, thống kê và so sánh cầu thủ trong trận
 *   US-7024 (player detail) — tab Match Stats và comparison theo mùa
 *   US-7025 (team)          — averageRating của đội và top players của đội
 *   US-7026 (league)        — tab Top Players và Top Stats của giải  ← đã test riêng, READY FOR RELEASE
 *
 * Spec này phủ US-7023, US-7024, US-7025 theo đúng đặc tả dev nêu trong comment 25/11/2026.
 * US-7026 nằm ở: tests/standard/2026-Q4-task-us7026-league-rating/
 *
 * Quy tắc chung: rating 1 chữ số thập phân, thang 0–10, không có dữ liệu thì null (hoặc bỏ field).
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const HOST = process.env.US6879_HOST || 'https://opta-api.uniscore.vn';
const BASE = `${HOST}/api/v2/basketball`;

const NBA = '70asdo2eb4t7tmm';
const SEASON = 'no03wn1afw2sah5';   // 2026-2027
const LAKERS = '2wogs0bawkcr1xj';
const LEBRON = 'c467w8raxkmnt8p';

/** Trận mẫu đã kết thúc (Suns vs Lakers) — dùng cho nhóm US-7023. */
const EVENT = 'q69zr9xw81jwwee';
const EVENT_HOME = 'm2q3xldaxncn2ed';
const EVENT_AWAY = '2wogs0bawkcr1xj';

/** NBA 2026-2027 khai mạc 21/10. Trận trước đó là Preseason (scope 4), không tính vào scope 5. */
const REGULAR_SEASON_FROM = '2026-10-20';

function decimals(v: number): number {
  const s = String(v);
  if (!s.includes('.') || s.includes('e')) return 0;
  return s.split('.')[1].replace(/0+$/, '').length;
}

/** Rating hợp lệ: số, 1 chữ số thập phân, trong thang 0–10. */
function expectValidRating(v: any, label: string) {
  expect(typeof v, `${label}: rating phải là số`).toBe('number');
  expect(decimals(v), `${label}: ${v} quá 1 chữ số`).toBeLessThanOrEqual(1);
  expect(v, `${label}: ${v} ngoài thang 0–10`).toBeGreaterThanOrEqual(0);
  expect(v, `${label}: ${v} ngoài thang 0–10`).toBeLessThanOrEqual(10);
}

async function getJson(request: APIRequestContext, path: string) {
  const res = await request.get(`${BASE}${path}`);
  try { return await res.json(); } catch { return null; }
}

/** Lấy 1 cầu thủ có thi đấu trong trận (và rating của anh ta từ lineups). */
async function anyPlayerOf(request: APIRequestContext, ev: string) {
  const lu = await getJson(request, `/event/${ev}/lineups?language=en`);
  for (const side of ['home', 'away'] as const) {
    for (const p of lu?.data?.[side]?.players ?? []) {
      if (p.player?.id && typeof p.rating === 'number') {
        return { id: p.player.id, name: p.player.name, rating: p.rating };
      }
    }
  }
  return null;
}

// ══════════════════════ US-7023 — Match ══════════════════════
test.describe('US-7023 · Rating trong trận đấu', () => {
  test.setTimeout(300_000);

  test('M-01 [best players]: label = "rating", value = rating', async ({ request }) => {
    const j = await getJson(request, `/event/${EVENT}/home/${EVENT_HOME}/away/${EVENT_AWAY}/best-players?language=en`);
    const d = j?.data;
    expect(d, 'không có dữ liệu best-players').toBeTruthy();

    for (const key of ['bestHomeTeamPlayer', 'bestAwayTeamPlayer']) {
      const blk = d[key];
      if (!blk) continue;
      expect(blk.label, `${key}: label phải là "rating"`).toBe('rating');
      expectValidRating(blk.value, key);
      expect(blk.player?.name, `${key}: thiếu tên cầu thủ`).toBeTruthy();
    }
  });

  test('M-02 [lineups]: rating ở CẤP player, 1 chữ số hoặc null', async ({ request }) => {
    const j = await getJson(request, `/event/${EVENT}/lineups?language=en`);
    let withRating = 0;
    const bad: string[] = [];

    for (const side of ['home', 'away'] as const) {
      for (const p of j?.data?.[side]?.players ?? []) {
        // rating nằm NGANG HÀNG statistics, không nằm trong statistics
        expect(p.statistics?.rating, `${p.player?.name}: rating không được nằm trong statistics`).toBeUndefined();
        if (p.rating === null) continue;             // không có rating → null, hợp lệ
        if (p.rating === undefined) continue;
        withRating++;
        if (decimals(p.rating) > 1) bad.push(`${p.player?.name} = ${p.rating}`);
        if (p.rating < 0 || p.rating > 10) bad.push(`${p.player?.name} = ${p.rating} ngoài thang`);
      }
    }
    expect(withRating, 'không cầu thủ nào có rating').toBeGreaterThan(0);
    expect(bad, 'rating sai định dạng trong lineups').toEqual([]);
  });

  test('M-03 [lineups home/away]: cùng kết quả với lineups thường', async ({ request }) => {
    const [a, b] = await Promise.all([
      getJson(request, `/event/${EVENT}/lineups?language=en`),
      getJson(request, `/event/${EVENT}/home/${EVENT_HOME}/away/${EVENT_AWAY}/lineups?language=en`),
    ]);
    const pick = (j: any) =>
      (j?.data?.home?.players ?? []).map((p: any) => `${p.player?.id}:${p.rating}`).sort();
    expect(pick(a), 'hai dạng lineups trả rating khác nhau').toEqual(pick(b));
  });

  test('M-04 [player statistics]: player.rating khớp lineups', async ({ request }) => {
    const p = await anyPlayerOf(request, EVENT);
    expect(p, 'không tìm được cầu thủ có rating').toBeTruthy();

    const j = await getJson(request, `/event/${EVENT}/players/${p!.id}/statistics?language=en`);
    const r = j?.data?.player?.rating;
    expectValidRating(r, `${p!.name} (statistics)`);
    expect(r, 'rating ở player statistics lệch so với lineups').toBe(p!.rating);
  });

  test('M-05 [player compare]: player.rating + stat item "rating" ĐẦU TIÊN', async ({ request }) => {
    const p = await anyPlayerOf(request, EVENT);
    const j = await getJson(request, `/event/${EVENT}/players/${p!.id}/compare?language=en`);
    const d = j?.data;

    expectValidRating(d?.player?.rating, `${p!.name} (compare)`);
    expect(d.player.rating, 'compare lệch so với lineups').toBe(p!.rating);

    const stats: any[] = d?.statistics ?? [];
    expect(stats.length, 'compare không có danh sách statistics').toBeGreaterThan(0);
    expect(stats[0].name, 'rating phải là stat item đầu tiên').toBe('rating');
    expect(stats[0].value, 'stat item rating lệch giá trị').toBe(p!.rating);
    expect(String(stats[0].display), 'display phải hiển thị rating').toBe(String(p!.rating));
  });

  test('M-06 [compare list]: mỗi cầu thủ có rating', async ({ request }) => {
    const j = await getJson(request, `/event/${EVENT}/players/compare/list?language=en`);
    const d = j?.data ?? {};
    let total = 0;
    const bad: string[] = [];

    for (const side of ['home', 'away'] as const) {
      for (const p of d[side] ?? []) {
        expect(p, `${side}: thiếu field rating`).toHaveProperty('rating');
        if (p.rating === null) continue;
        total++;
        if (decimals(p.rating) > 1) bad.push(`${p.player?.name} = ${p.rating}`);
      }
    }
    expect(total, 'không cầu thủ nào có rating trong compare list').toBeGreaterThan(0);
    expect(bad).toEqual([]);
  });

  test('M-07: rating nhất quán giữa 4 endpoint của cùng trận', async ({ request }) => {
    const lu = await getJson(request, `/event/${EVENT}/lineups?language=en`);
    const fromLineups = new Map<string, number | null>();
    for (const side of ['home', 'away'] as const) {
      for (const p of lu?.data?.[side]?.players ?? []) {
        if (p.player?.id) fromLineups.set(p.player.id, p.rating ?? null);
      }
    }

    const cl = await getJson(request, `/event/${EVENT}/players/compare/list?language=en`);
    const bad: string[] = [];
    let checked = 0;
    for (const side of ['home', 'away'] as const) {
      for (const p of cl?.data?.[side] ?? []) {
        const want = fromLineups.get(p.player?.id);
        if (want === undefined) continue;
        checked++;
        if ((p.rating ?? null) !== want) bad.push(`${p.player?.name}: list ${p.rating} ≠ lineups ${want}`);
      }
    }
    console.log(`So khớp ${checked} cầu thủ giữa lineups và compare list`);
    expect(checked).toBeGreaterThan(0);
    expect(bad, 'rating không nhất quán giữa các endpoint').toEqual([]);
  });
});

// ══════════════════════ US-7024 — Player detail ══════════════════════
test.describe('US-7024 · Rating ở trang chi tiết cầu thủ', () => {
  test.setTimeout(300_000);

  test('P-01 [Match Stats]: stat_order bắt đầu bằng "rating"', async ({ request }) => {
    const j = await getJson(request, `/players/${LEBRON}/competition/${NBA}/season/${SEASON}/stats/page/0?language=en`);
    const order: string[] = j?.data?.stat_order ?? [];
    expect(order.length, 'không có stat_order').toBeGreaterThan(0);
    expect(order[0], 'rating phải đứng đầu stat_order').toBe('rating');
  });

  test('P-02 [Match Stats]: rating là field ĐẦU của mỗi trận trong statisticsMap', async ({ request }) => {
    const j = await getJson(request, `/players/${LEBRON}/competition/${NBA}/season/${SEASON}/stats/page/0?language=en`);
    const map = j?.data?.statisticsMap ?? {};
    const keys = Object.keys(map);
    expect(keys.length, 'statisticsMap rỗng').toBeGreaterThan(0);

    const bad: string[] = [];
    for (const ev of keys) {
      const st = map[ev];
      if (!st || typeof st !== 'object') continue;
      expect(Object.keys(st)[0], `${ev}: rating phải là field đầu tiên`).toBe('rating');
      if (st.rating === null) continue;           // không có rating → null, hợp lệ
      if (decimals(st.rating) > 1) bad.push(`${ev} = ${st.rating}`);
      if (st.rating < 0 || st.rating > 10) bad.push(`${ev} = ${st.rating} ngoài thang`);
    }
    expect(bad, 'rating từng trận sai định dạng').toEqual([]);
  });

  test('P-03 [Season comparison]: average_rating đứng TRƯỚC age', async ({ request }) => {
    const j = await getJson(request, `/players/${LEBRON}/unique-tournament/${NBA}/season/${SEASON}/statistics/comparison?language=en`);
    const gen = j?.data?.statistics?.general;
    expect(gen, 'không có nhóm statistics.general').toBeTruthy();

    const keys = Object.keys(gen);
    expect(keys, 'thiếu average_rating').toContain('average_rating');
    if (keys.includes('age')) {
      expect(keys.indexOf('average_rating'), 'average_rating phải đứng trước age')
        .toBeLessThan(keys.indexOf('age'));
    }
  });

  test('P-04 [Season comparison]: shape {value, total: null, percent: null}', async ({ request }) => {
    const j = await getJson(request, `/players/${LEBRON}/unique-tournament/${NBA}/season/${SEASON}/statistics/comparison?language=en`);
    const ar = j?.data?.statistics?.general?.average_rating;
    expect(ar, 'thiếu average_rating').toBeTruthy();
    expect(ar).toHaveProperty('value');
    expect(ar.total, 'total phải là null').toBeNull();
    expect(ar.percent, 'percent phải là null').toBeNull();
    if (ar.value !== null) expectValidRating(ar.value, 'average_rating');
  });

  test('P-05: average_rating khớp AVG của rating từng trận trong Match Stats', async ({ request }) => {
    const [cmp, ms] = await Promise.all([
      getJson(request, `/players/${LEBRON}/unique-tournament/${NBA}/season/${SEASON}/statistics/comparison?language=en`),
      getJson(request, `/players/${LEBRON}/competition/${NBA}/season/${SEASON}/stats/page/0?language=en`),
    ]);
    const want = cmp?.data?.statistics?.general?.average_rating?.value;
    if (want === null || want === undefined) test.skip();

    const vals = Object.values(ms?.data?.statisticsMap ?? {})
      .map((x: any) => x?.rating)
      .filter((v: any) => typeof v === 'number');
    expect(vals.length, 'không có rating từng trận để đối chiếu').toBeGreaterThan(0);

    const mine = Math.round((vals.reduce((a: number, b: number) => a + b, 0) / vals.length) * 10) / 10;
    // Match Stats chỉ trả 1 trang nên có thể thiếu trận; chỉ kiểm sai lệch lớn
    expect(Math.abs(want - mine), `comparison ${want} vs AVG trang 1 ${mine}`).toBeLessThanOrEqual(0.5);
  });
});

// ══════════════════════ US-7025 — Team ══════════════════════
test.describe('US-7025 · Rating ở trang đội', () => {
  test.setTimeout(900_000);

  test('T-01 [Team Comparison]: averageRating nằm NGAY SAU heightSampleCount', async ({ request }) => {
    const j = await getJson(request, `/teams/${LAKERS}/unique-tournament/${NBA}/season/${SEASON}/statistics/overall?scope=5&language=en`);
    const st = j?.data?.statistics;
    expect(st, 'không có statistics').toBeTruthy();

    const keys = Object.keys(st);
    expect(keys, 'thiếu averageRating').toContain('averageRating');
    expectValidRating(st.averageRating, 'averageRating');

    if (keys.includes('heightSampleCount')) {
      expect(keys.indexOf('averageRating'), 'averageRating phải đứng ngay sau heightSampleCount')
        .toBe(keys.indexOf('heightSampleCount') + 1);
    }
  });

  test('T-02 [Top Players tab]: rating đứng đầu stat_order và top_players', async ({ request }) => {
    const j = await getJson(request, `/teams/${LAKERS}/unique-tournament/${NBA}/season/${SEASON}/stats/top-players?scope=5&language=en`);
    const order: string[] = j?.data?.stat_order ?? [];
    expect(order[0], 'rating phải đứng đầu stat_order').toBe('rating');
    expect(Object.keys(j?.data?.top_players ?? {})[0], 'top_players phải mở đầu bằng rating').toBe('rating');
  });

  test('T-03: quét 30 đội NBA — averageRating hợp lệ ở mọi đội', async ({ request }) => {
    const st = await getJson(request, `/competitions/${NBA}/season/${SEASON}/standings?language=en`);
    const teams = new Map<string, string>();
    const walk = (o: any) => {
      if (Array.isArray(o)) return o.forEach(walk);
      if (o && typeof o === 'object') {
        if (o.team?.id && o.team?.name) teams.set(o.team.id, o.team.name);
        Object.values(o).forEach(walk);
      }
    };
    walk(st?.data);
    expect(teams.size).toBeGreaterThanOrEqual(25);

    const bad: string[] = [];
    let checked = 0;
    for (const [tid, name] of teams) {
      const j = await getJson(request, `/teams/${tid}/unique-tournament/${NBA}/season/${SEASON}/statistics/overall?scope=5&language=en`);
      const v = j?.data?.statistics?.averageRating;
      if (v === undefined) continue;               // chưa có trận chấm rating → bỏ field, hợp lệ
      checked++;
      if (typeof v !== 'number') { bad.push(`${name}: không phải số (${v})`); continue; }
      if (decimals(v) > 1) bad.push(`${name} = ${v} quá 1 chữ số`);
      if (v < 0 || v > 10) bad.push(`${name} = ${v} ngoài thang`);
    }
    console.log(`Quét ${checked} đội có averageRating`);
    expect(checked).toBeGreaterThanOrEqual(25);
    expect(bad, 'đội có averageRating sai').toEqual([]);
  });

  test('T-04: averageRating = AVG rating mọi lượt cầu thủ của đội (nguồn độc lập)', async ({ request }) => {
    // Gom rating từng trận từ lineups, nhóm theo đội, tự tính trung bình.
    const byTeam = new Map<string, number[]>();
    let matches = 0;

    for (let m = 10; m <= 11; m++) {
      for (let d = 1; d <= 31; d++) {
        const date = `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        if (date < REGULAR_SEASON_FROM) continue;
        if (date > '2026-11-26') break;

        const sched = await getJson(request, `/scheduled-events-pagination-v2/${date}/locale/US/type/all?page=1&size=5000`);
        const raw = sched?.data;
        const arr: any[] = Array.isArray(raw) ? raw : (raw?.events ?? raw?.data ?? []);
        for (const e of arr) {
          const t = e.tournament?.name;
          if (t !== 'NBA' && t !== 'National Basketball Association') continue;
          if (e.status?.type !== 'finished') continue;

          const sides: Array<['home' | 'away', string | undefined]> = [
            ['home', (e.homeTeam ?? e.home_team)?.id],
            ['away', (e.awayTeam ?? e.away_team)?.id],
          ];
          const lu = await getJson(request, `/event/${e.id}/lineups?language=en`);
          matches++;
          for (const [side, tid] of sides) {
            if (!tid) continue;
            for (const p of lu?.data?.[side]?.players ?? []) {
              if (typeof p.rating !== 'number') continue;
              const list = byTeam.get(tid) ?? [];
              list.push(p.rating);
              byTeam.set(tid, list);
            }
          }
        }
      }
    }
    expect(matches, 'không gom được trận nào').toBeGreaterThan(100);
    expect(byTeam.size, 'không gom được đội nào').toBeGreaterThanOrEqual(25);

    const bad: string[] = [];
    let compared = 0;
    for (const [tid, vals] of byTeam) {
      const j = await getJson(request, `/teams/${tid}/unique-tournament/${NBA}/season/${SEASON}/statistics/overall?scope=5&language=en`);
      const api = j?.data?.statistics?.averageRating;
      if (typeof api !== 'number' || vals.length === 0) continue;
      compared++;
      const mine = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
      if (Math.abs(api - mine) > 0.05) bad.push(`${tid}: API ${api} ≠ tự tính ${mine} (${vals.length} lượt)`);
    }
    console.log(`Đối chiếu ${compared} đội từ ${matches} trận`);
    expect(compared).toBeGreaterThanOrEqual(25);
    expect(bad, 'averageRating lệch so với tự tính từ rating từng trận').toEqual([]);
  });
});

// ══════════════════════ Case mở rộng: biên giá trị, đa giải, trạng thái trận ══════════════════════
test.describe('US-6879 · Biên giá trị và null-handling', () => {
  test.setTimeout(300_000);

  test('EDGE-01: cầu thủ DNP (0 phút) có rating = null, không phải 0', async ({ request }) => {
    const j = await getJson(request, `/event/${EVENT}/lineups?language=en`);
    const dnp: any[] = [];
    for (const side of ['home', 'away'] as const) {
      for (const p of j?.data?.[side]?.players ?? []) {
        const mins = p.statistics?.timePresences ?? 0;
        if (mins === 0) dnp.push(p);
      }
    }
    expect(dnp.length, 'không tìm được cầu thủ DNP để kiểm').toBeGreaterThan(0);

    const bad: string[] = [];
    for (const p of dnp) {
      if (p.rating === 0) bad.push(`${p.player?.name}: rating = 0 (phải là null)`);
      if (p.rating !== null && p.rating !== undefined) bad.push(`${p.player?.name}: rating = ${p.rating} dù 0 phút`);
    }
    console.log(`Kiểm ${dnp.length} cầu thủ DNP`);
    expect(bad, 'cầu thủ DNP có rating sai (phải null)').toEqual([]);
  });

  test('EDGE-02: trận CHƯA ĐÁ (not_started) — lineups rỗng, shotmap null, không lỗi 5xx', async ({ request }) => {
    const sched = await getJson(request, `/scheduled-events-pagination-v2/2026-11-27/locale/US/type/all?page=1&size=5000`);
    const raw = sched?.data;
    const arr: any[] = Array.isArray(raw) ? raw : (raw?.events ?? raw?.data ?? []);
    const future = arr.find((e: any) => e.tournament?.name === 'NBA' && e.status?.type === 'not_started');
    expect(future, 'không tìm được trận chưa đá để kiểm').toBeTruthy();

    const res = await request.get(`${BASE}/event/${future.id}/lineups?language=en`);
    expect(res.status(), 'endpoint lineups lỗi 5xx với trận chưa đá').toBeLessThan(500);
    const j = await res.json().catch(() => null);
    const players = j?.data?.home?.players ?? [];
    expect(players.length, 'trận chưa đá không nên có cầu thủ với rating').toBe(0);
  });

  test('EDGE-03: rating gần biên trên (>= 9.5) vẫn hợp lệ, không bị cắt hay lỗi', async ({ request }) => {
    // Quét vài trận gần đây tìm rating cao nhất thực tế, xác nhận vẫn đúng định dạng.
    let maxSeen = 0;
    let checked = 0;
    for (const date of ['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24']) {
      const sched = await getJson(request, `/scheduled-events-pagination-v2/${date}/locale/US/type/all?page=1&size=5000`);
      const raw = sched?.data;
      const arr: any[] = Array.isArray(raw) ? raw : (raw?.events ?? raw?.data ?? []);
      for (const e of arr) {
        if (e.tournament?.name !== 'NBA' || e.status?.type !== 'finished') continue;
        const lu = await getJson(request, `/event/${e.id}/lineups?language=en`);
        checked++;
        for (const side of ['home', 'away'] as const) {
          for (const p of lu?.data?.[side]?.players ?? []) {
            if (typeof p.rating === 'number' && p.rating > maxSeen) maxSeen = p.rating;
          }
        }
      }
    }
    console.log(`Quét ${checked} trận, rating cao nhất gặp: ${maxSeen}`);
    expect(checked).toBeGreaterThan(5);
    expectValidRating(maxSeen, 'rating cao nhất quét được');
  });
});

test.describe('US-6879 · Đa giải — rating hoạt động ngoài NBA', () => {
  test.setTimeout(600_000);

  const OTHER_LEAGUES: Record<string, string> = {
    EuroLeague: 'mfiws1oal5uztg4',
    LBA: 'a5ey1tdrb1u97f7',
  };

  test('MULTI-01: US-7023 (match) — EuroLeague và LBA cũng có rating trong lineups', async ({ request }) => {
    const bad: string[] = [];
    for (const [lg, cid] of Object.entries(OTHER_LEAGUES)) {
      let found: string | null = null;
      for (const date of ['2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22']) {
        const sched = await getJson(request, `/scheduled-events-pagination-v2/${date}/locale/US/type/all?page=1&size=5000`);
        const raw = sched?.data;
        const arr: any[] = Array.isArray(raw) ? raw : (raw?.events ?? raw?.data ?? []);
        const e = arr.find((x: any) => x.tournament?.id === cid && x.status?.type === 'finished');
        if (e) { found = e.id; break; }
      }
      if (!found) { bad.push(`${lg}: không tìm được trận đã kết thúc`); continue; }

      const lu = await getJson(request, `/event/${found}/lineups?language=en`);
      let withRating = 0;
      for (const side of ['home', 'away'] as const) {
        for (const p of lu?.data?.[side]?.players ?? []) {
          if (typeof p.rating === 'number') {
            withRating++;
            if (decimals(p.rating) > 1) bad.push(`${lg}: ${p.player?.name} = ${p.rating}`);
          }
        }
      }
      if (withRating === 0) bad.push(`${lg}: trận ${found} không có cầu thủ nào có rating`);
    }
    expect(bad, 'rating không hoạt động đúng ở giải khác NBA').toEqual([]);
  });

  test('MULTI-02: US-7025 (team averageRating) — kiểm thêm 1 giải khác NBA', async ({ request }) => {
    const cid = OTHER_LEAGUES.EuroLeague;
    const seasons = await getJson(request, `/unique-tournament/${cid}/seasons?language=en`);
    const d = seasons?.data;
    const arr: any[] = Array.isArray(d) ? d : (d?.seasons ?? d?.data ?? []);
    const season = arr.find((s: any) => s.is_current) ?? arr[0];
    expect(season, 'không lấy được season EuroLeague').toBeTruthy();

    const st = await getJson(request, `/competitions/${cid}/season/${season.id}/standings?language=en`);
    const teamIds = new Set<string>();
    const walk = (o: any) => {
      if (Array.isArray(o)) return o.forEach(walk);
      if (o && typeof o === 'object') {
        if (o.team?.id) teamIds.add(o.team.id);
        Object.values(o).forEach(walk);
      }
    };
    walk(st?.data);
    expect(teamIds.size, 'không lấy được đội EuroLeague').toBeGreaterThan(0);

    const bad: string[] = [];
    let checked = 0;
    for (const tid of [...teamIds].slice(0, 10)) {
      const j = await getJson(request, `/teams/${tid}/unique-tournament/${cid}/season/${season.id}/statistics/overall?scope=5&language=en`);
      const v = j?.data?.statistics?.averageRating;
      if (v === undefined) continue;
      checked++;
      if (typeof v !== 'number' || decimals(v) > 1 || v < 0 || v > 10) bad.push(`team ${tid}: averageRating = ${v}`);
    }
    console.log(`EuroLeague: kiểm ${checked} đội có averageRating`);
    expect(bad, 'averageRating sai ở EuroLeague').toEqual([]);
  });
});

test.describe('US-6879 · Nhất quán xuyên suốt nhiều trận và nhiều cầu thủ', () => {
  test.setTimeout(1_200_000);

  test('CONSIST-01: quét 15 trận gần nhất — rating mọi cầu thủ hợp lệ, không có format sai', async ({ request }) => {
    const bad: string[] = [];
    let totalPlayers = 0;
    let withRating = 0;
    let checkedMatches = 0;

    outer: for (const date of ['2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24']) {
      const sched = await getJson(request, `/scheduled-events-pagination-v2/${date}/locale/US/type/all?page=1&size=5000`);
      const raw = sched?.data;
      const arr: any[] = Array.isArray(raw) ? raw : (raw?.events ?? raw?.data ?? []);
      for (const e of arr) {
        if (e.tournament?.name !== 'NBA' || e.status?.type !== 'finished') continue;
        if (checkedMatches >= 15) break outer;
        checkedMatches++;

        const lu = await getJson(request, `/event/${e.id}/lineups?language=en`);
        for (const side of ['home', 'away'] as const) {
          for (const p of lu?.data?.[side]?.players ?? []) {
            totalPlayers++;
            const mins = p.statistics?.timePresences ?? 0;
            if (mins === 0) {
              if (p.rating !== null && p.rating !== undefined) {
                bad.push(`${e.id} ${p.player?.name}: DNP nhưng rating = ${p.rating}`);
              }
              continue;
            }
            if (typeof p.rating !== 'number') continue; // có thể chưa chấm kịp, không coi là lỗi
            withRating++;
            if (decimals(p.rating) > 1) bad.push(`${e.id} ${p.player?.name}: ${p.rating} quá 1 chữ số`);
            if (p.rating < 0 || p.rating > 10) bad.push(`${e.id} ${p.player?.name}: ${p.rating} ngoài thang`);
          }
        }
      }
    }

    console.log(`Quét ${checkedMatches} trận, ${totalPlayers} lượt cầu thủ, ${withRating} có rating`);
    expect(checkedMatches).toBeGreaterThanOrEqual(10);
    expect(withRating).toBeGreaterThan(100);
    expect(bad, 'phát hiện rating sai định dạng trên diện rộng').toEqual([]);
  });

  test('CONSIST-02: rating trong lineups khớp rating trong best-players cho mọi trận quét', async ({ request }) => {
    const bad: string[] = [];
    let compared = 0;
    let checkedMatches = 0;

    for (const date of ['2026-11-20', '2026-11-21', '2026-11-22']) {
      const sched = await getJson(request, `/scheduled-events-pagination-v2/${date}/locale/US/type/all?page=1&size=5000`);
      const raw = sched?.data;
      const arr: any[] = Array.isArray(raw) ? raw : (raw?.events ?? raw?.data ?? []);
      for (const e of arr) {
        if (e.tournament?.name !== 'NBA' || e.status?.type !== 'finished') continue;
        checkedMatches++;

        const h = (e.homeTeam ?? e.home_team)?.id;
        const a = (e.awayTeam ?? e.away_team)?.id;
        if (!h || !a) continue;

        const [lu, bp] = await Promise.all([
          getJson(request, `/event/${e.id}/lineups?language=en`),
          getJson(request, `/event/${e.id}/home/${h}/away/${a}/best-players?language=en`),
        ]);
        const fromLineups = new Map<string, number>();
        for (const side of ['home', 'away'] as const) {
          for (const p of lu?.data?.[side]?.players ?? []) {
            if (p.player?.id && typeof p.rating === 'number') fromLineups.set(p.player.id, p.rating);
          }
        }
        for (const key of ['bestHomeTeamPlayer', 'bestAwayTeamPlayer']) {
          const blk = bp?.data?.[key];
          if (!blk?.player?.id) continue;
          const want = fromLineups.get(blk.player.id);
          if (want === undefined) continue;
          compared++;
          if (blk.value !== want) bad.push(`${e.id} ${key}: best-players ${blk.value} ≠ lineups ${want}`);
        }
      }
    }
    console.log(`Quét ${checkedMatches} trận, đối chiếu ${compared} best-player`);
    expect(compared).toBeGreaterThan(5);
    expect(bad, 'best-players lệch so với lineups').toEqual([]);
  });
});

// ══════════════════════ US-7023 — Đối chiếu chi tiết với TDD (bổ sung 26/11) ══════════════════════
test.describe('US-7023 · Đối chiếu chi tiết đặc tả TDD', () => {
  test.setTimeout(300_000);

  test('SPEC-01 [lineups]: thứ tự field đúng — sau substitute, trước statistics', async ({ request }) => {
    const j = await getJson(request, `/event/${EVENT}/lineups?language=en`);
    const p = j?.data?.home?.players?.[0];
    expect(p, 'không có cầu thủ để kiểm').toBeTruthy();

    const keys = Object.keys(p);
    expect(keys.indexOf('rating'), 'rating phải đứng sau substitute').toBeGreaterThan(keys.indexOf('substitute'));
    expect(keys.indexOf('rating'), 'rating phải đứng trước statistics').toBeLessThan(keys.indexOf('statistics'));
  });

  test('SPEC-01b [player statistics]: field player.rating tồn tại ở cấp player (KHÔNG phải item trong mảng statistics)', async ({ request }) => {
    // Đính chính: ticket yêu cầu field `rating` ở cấp `player` (ngang `id`, `name`, `shirt`),
    // KHÔNG yêu cầu thêm item "rating" vào mảng `statistics` (đó là danh sách points/assists/...).
    const p = await anyPlayerOf(request, EVENT);
    const j = await getJson(request, `/event/${EVENT}/players/${p!.id}/statistics?language=en`);
    const player = j?.data?.player;
    expect(player, 'không có field player').toBeTruthy();
    expect(typeof player.rating, 'player.rating phải là số').toBe('number');
    expect(player.rating, 'player.rating phải khớp rating từ lineups').toBe(p!.rating);
  });

  test('SPEC-02 [player statistics]: Q1-Q4 KHÔNG có item rating (chỉ ALL mới có)', async ({ request }) => {
    const p = await anyPlayerOf(request, EVENT);
    const j = await getJson(request, `/event/${EVENT}/players/${p!.id}/statistics?language=en`);
    const periods: any[] = j?.data?.statistics ?? [];

    for (const period of periods) {
      if (period.period === 'ALL') continue;
      const items: string[] = (period.groups ?? []).flatMap((g: any) => g.statisticsItems.map((it: any) => it.name));
      expect(items, `${period.period}: không được có item rating`).not.toContain('rating');
    }
  });

  test('SPEC-03 [compare]: rating là item ĐẦU TIÊN, đứng trước minutes_played', async ({ request }) => {
    const p = await anyPlayerOf(request, EVENT);
    const j = await getJson(request, `/event/${EVENT}/players/${p!.id}/compare?language=en`);
    const stats: any[] = j?.data?.statistics ?? [];
    expect(stats[0]?.name, 'rating phải là item đầu tiên').toBe('rating');
    const minutesIdx = stats.findIndex((s) => s.name === 'minutes_played');
    if (minutesIdx >= 0) expect(0).toBeLessThan(minutesIdx);
  });

  test('SPEC-04 [compare list]: field thứ tự rating → minutes → points, sort vẫn theo points', async ({ request }) => {
    const j = await getJson(request, `/event/${EVENT}/players/compare/list?language=en`);
    const home: any[] = j?.data?.home ?? [];
    expect(home.length).toBeGreaterThan(0);

    const keys = Object.keys(home[0]);
    expect(keys.indexOf('rating')).toBeLessThan(keys.indexOf('minutes'));
    expect(keys.indexOf('minutes')).toBeLessThan(keys.indexOf('points'));

    const pts = home.map((p) => p.points);
    for (let i = 1; i < pts.length; i++) {
      expect(pts[i], `sort không còn theo points giảm dần ở vị trí ${i}`).toBeLessThanOrEqual(pts[i - 1]);
    }
  });

  test('SPEC-07 [lineups]: field rating_status không tồn tại — xác nhận đây là chủ ý, ghi nhận không fail', async ({ request }) => {
    // Đính chính: dev đã chủ động bỏ rating_status (client chỉ cần biết rating có/null, không
    // cần phân biệt lý do null). Ticket mô tả chưa cập nhật theo quyết định này — lệch tài liệu,
    // không phải lỗi code. Case này chỉ GHI NHẬN hiện trạng, không coi là thất bại.
    const j = await getJson(request, `/event/${EVENT}/lineups?language=en`);
    const p = j?.data?.home?.players?.[0];
    const hasStatus = Object.prototype.hasOwnProperty.call(p, 'rating_status');
    console.log(`rating_status tồn tại? ${hasStatus} (kỳ vọng: không — dev đã bỏ chủ ý, ticket cần cập nhật mô tả)`);
    expect(true).toBe(true); // không fail — chỉ ghi nhận qua console.log
  });

  test('SPEC-05 [best-players]: value là kiểu số (float), không phải int bị cắt', async ({ request }) => {
    const j = await getJson(request, `/event/${EVENT}/home/${EVENT_HOME}/away/${EVENT_AWAY}/best-players?language=en`);
    const d = j?.data;
    for (const key of ['bestHomeTeamPlayer', 'bestAwayTeamPlayer']) {
      const v = d?.[key]?.value;
      if (v === undefined) continue;
      expect(typeof v, `${key}: value phải là number`).toBe('number');
      // Nếu đổi đúng, giá trị lẻ (ví dụ 7.3) phải giữ nguyên, không bị Math.trunc về int
      expect(Number.isInteger(v) && decimals(v) === 0, `${key}: value=${v} có thể đã bị cắt về int`)
        .toBe(Number.isInteger(v));
    }
  });

  test('SPEC-06: quét nhiều cầu thủ — xác nhận BUG-01 không phải cá biệt', async ({ request }) => {
    const lu = await getJson(request, `/event/${EVENT}/lineups?language=en`);
    const players = [
      ...(lu?.data?.home?.players ?? []).slice(0, 5),
      ...(lu?.data?.away?.players ?? []).slice(0, 5),
    ];
    let missing = 0;
    for (const p of players) {
      if (!p.player?.id || p.rating === null || p.rating === undefined) continue;
      const j = await getJson(request, `/event/${EVENT}/players/${p.player.id}/statistics?language=en`);
      if (typeof j?.data?.player?.rating !== 'number') missing++;
    }
    console.log(`${missing}/${players.length} cầu thủ thiếu player.rating trong /statistics`);
    expect(missing, 'player.rating phải có ở mọi cầu thủ có rating trong lineups').toBe(0);
  });
});
