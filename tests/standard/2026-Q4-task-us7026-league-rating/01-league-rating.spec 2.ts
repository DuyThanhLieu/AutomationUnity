/**
 * US-7026 — [API][Basketball][League] Trả rating: tab Top Players và Top Stats của giải
 * (Sub-task của US-6879 — Công thức tính Rating Basketball)
 *
 * Ba route liên quan (ticket ghi rõ route đội dùng CHUNG playerranking.Stats nên phải test cả):
 *   A. GET /unique-tournament/:c/season/:s/top-players/overall            (tab Top Players, US-5018)
 *   B. GET /unique-tournament/:c/season/:s/top-players-per-game/all/overall (tab Top Stats, US-5429)
 *   C. GET /teams/:t/unique-tournament/:c/season/:s/stats/top-players     (route đội, US-7025)
 *
 * Yêu cầu kiểm:
 *   1. `rating` đứng ĐẦU stat_order và top_players, TRƯỚC `points`
 *   2. Rating TB mùa = AVG, làm tròn 1 chữ số
 *   3. Top Stats: `statistic` phải nhận số thập phân (trước đây là int)
 *   4. Áp điều kiện số trận như rate stat khác (>= 25% số trận của người nhiều nhất)
 *   5. Không có dữ liệu → trả null, KHÔNG trả 0
 *   6. Không phá vỡ các stat sẵn có
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const HOST = process.env.US7026_HOST || 'https://opta-api.uniscore.vn';
const BASE = `${HOST}/api/v2/basketball`;

const NBA = '70asdo2eb4t7tmm';
const SEASON_CURRENT = 'no03wn1afw2sah5'; // 2026-2027
const SEASON_DONE = 'c9dxsqza051r5s2';    // 2025-2026, đủ 4 scope
const LAKERS = '2wogs0bawkcr1xj';

/** Đủ 10 giải từ GET /competition/top-leagues (staging, 26/11/2026). */
const LEAGUES: Record<string, string> = {
  NBA: '70asdo2eb4t7tmm',
  EuroLeague: 'mfiws1oal5uztg4',
  WNBA: '3hc6ro10bou3bmq',
  NBA_G_League: '1z88sr8a72gntsd',
  Spain_ACB: 'y3d7s6talepm560',
  LBA: 'a5ey1tdrb1u97f7',
  BSL: 'aa804s0ubxpp4sj',
  CBA: 'qhd9ut9nbetxee9',
  ABA_League: 's5ofw49a8nt1anu',
  NBL: 'als40sp4b8uwd8j',
};

/** Mùa có dữ liệu rating: từ 2024-2025 trở đi (xác nhận bằng quét 343 response, 26/11/2026).
 *  Mùa cũ hơn KHÔNG có rating — là giới hạn của nguồn dữ liệu
 *  `basketball_match_statistics_player_ratings`, không phải lỗi. Khi đó API bỏ hẳn key
 *  `rating` khỏi stat_order và top_players, đúng yêu cầu "không có dữ liệu thì null". */
function seasonMayHaveRating(year: string): boolean {
  const y = parseInt(String(year).slice(0, 4), 10);
  return Number.isFinite(y) && y >= 2024;
}

function decimals(v: number): number {
  const s = String(v);
  if (!s.includes('.') || s.includes('e')) return 0;
  return s.split('.')[1].replace(/0+$/, '').length;
}

async function getJson(request: APIRequestContext, path: string) {
  const res = await request.get(`${BASE}${path}`);
  try { return await res.json(); } catch { return null; }
}

const topPlayers = (c: string, s: string, scope = 5) =>
  `/unique-tournament/${c}/season/${s}/top-players/overall?language=en&scope=${scope}`;
const topStats = (c: string, s: string, scope = 5) =>
  `/unique-tournament/${c}/season/${s}/top-players-per-game/all/overall?language=en&scope=${scope}`;
const teamTopPlayers = (t: string, c: string, s: string, scope = 5) =>
  `/teams/${t}/unique-tournament/${c}/season/${s}/stats/top-players?scope=${scope}&language=en`;

// ───────────────────────────── YC1: vị trí rating ─────────────────────────────
test.describe('US-7026 · Rating đứng đầu, trước points', () => {
  test.setTimeout(300_000);

  test('POS-01 [Top Players]: stat_order[0] = rating, đứng trước points', async ({ request }) => {
    const j = await getJson(request, topPlayers(NBA, SEASON_CURRENT));
    const order: string[] = j?.data?.stat_order ?? [];
    expect(order.length, 'stat_order rỗng').toBeGreaterThan(0);
    expect(order[0], 'rating phải đứng đầu stat_order').toBe('rating');
    expect(order.indexOf('rating')).toBeLessThan(order.indexOf('points'));
  });

  test('POS-02 [Top Players]: top_players cũng mở đầu bằng rating', async ({ request }) => {
    const j = await getJson(request, topPlayers(NBA, SEASON_CURRENT));
    const keys = Object.keys(j?.data?.top_players ?? {});
    expect(keys[0], 'top_players phải mở đầu bằng rating').toBe('rating');
    expect(keys.indexOf('rating')).toBeLessThan(keys.indexOf('points'));
  });

  test('POS-03 [Top Stats]: stat_order[0] = rating, đứng trước points', async ({ request }) => {
    const j = await getJson(request, topStats(NBA, SEASON_CURRENT));
    const order: string[] = j?.data?.stat_order ?? [];
    expect(order[0], 'rating phải đứng đầu stat_order của Top Stats').toBe('rating');
    expect(order.indexOf('rating')).toBeLessThan(order.indexOf('points'));
  });

  test('POS-04 [route đội US-7025]: dùng chung playerranking.Stats, rating cũng đứng đầu', async ({ request }) => {
    const j = await getJson(request, teamTopPlayers(LAKERS, NBA, SEASON_CURRENT));
    const order: string[] = j?.data?.stat_order ?? [];
    expect(order.length, 'route đội không trả stat_order').toBeGreaterThan(0);
    expect(order[0], 'route đội phải đổi theo — rating đứng đầu').toBe('rating');
    expect(order.indexOf('rating')).toBeLessThan(order.indexOf('points'));
  });
});

// ───────────────────────── YC2+3: giá trị và kiểu số ─────────────────────────
test.describe('US-7026 · Giá trị rating', () => {
  test.setTimeout(300_000);

  test('VAL-01 [Top Players]: rating TB mùa làm tròn 1 chữ số, trong thang 0–10', async ({ request }) => {
    const j = await getJson(request, topPlayers(NBA, SEASON_CURRENT));
    const items: any[] = j?.data?.top_players?.rating ?? [];
    expect(items.length, 'không có mục rating nào').toBeGreaterThan(0);

    const bad: string[] = [];
    for (const it of items) {
      const v = it.stat;
      if (typeof v !== 'number') { bad.push(`${it.player?.name}: stat không phải số (${v})`); continue; }
      if (decimals(v) > 1) bad.push(`${it.player?.name}: ${v} quá 1 chữ số`);
      if (v < 0 || v > 10) bad.push(`${it.player?.name}: ${v} ngoài thang 0–10`);
    }
    expect(bad, 'rating sai định dạng hoặc ngoài thang').toEqual([]);
  });

  test('VAL-02 [Top Players]: xếp hạng giảm dần theo rating', async ({ request }) => {
    const j = await getJson(request, topPlayers(NBA, SEASON_CURRENT));
    const vals: number[] = (j?.data?.top_players?.rating ?? []).map((x: any) => x.stat);
    for (let i = 1; i < vals.length; i++) {
      expect(vals[i], `vị trí ${i} (${vals[i]}) lớn hơn vị trí trước (${vals[i - 1]})`).toBeLessThanOrEqual(vals[i - 1]);
    }
  });

  test('VAL-03 [Top Stats]: `statistic` nhận số thập phân (đã đổi khỏi int)', async ({ request }) => {
    const j = await getJson(request, topStats(NBA, SEASON_CURRENT));
    const items: any[] = j?.data?.top_players?.rating ?? [];
    expect(items.length).toBeGreaterThan(0);

    for (const it of items) {
      expect(typeof it.statistic, `${it.player?.name}: statistic phải là số`).toBe('number');
      expect(decimals(it.statistic), `${it.player?.name}: ${it.statistic} quá 1 chữ số`).toBeLessThanOrEqual(1);
      expect(it.statistic).toBeGreaterThanOrEqual(0);
      expect(it.statistic).toBeLessThanOrEqual(10);
    }

    // Phải có ít nhất 1 giá trị thập phân thật — chứng minh không còn bị ép về int
    const hasFraction = items.some((x) => decimals(x.statistic) === 1);
    expect(hasFraction, 'mọi statistic đều là số nguyên — có thể vẫn đang ép kiểu int').toBe(true);
  });

  test('VAL-04: AVG mùa không bao giờ vượt rating cao nhất 1 trận của cùng cầu thủ', async ({ request }) => {
    const [tp, ts] = await Promise.all([
      getJson(request, topPlayers(NBA, SEASON_CURRENT)),
      getJson(request, topStats(NBA, SEASON_CURRENT)),
    ]);
    const avg = new Map<string, { name: string; v: number }>();
    for (const it of tp?.data?.top_players?.rating ?? []) {
      avg.set(it.player.id, { name: it.player.name, v: it.stat });
    }

    // Một cầu thủ có thể xuất hiện NHIỀU LẦN trong Top Stats (nhiều trận khác nhau),
    // nên phải lấy giá trị LỚN NHẤT làm "rating cao nhất 1 trận".
    const best = new Map<string, number>();
    for (const it of ts?.data?.top_players?.rating ?? []) {
      const pid = it.player.id;
      best.set(pid, Math.max(best.get(pid) ?? -1, it.statistic));
    }

    const bad: string[] = [];
    let compared = 0;
    for (const [pid, mx] of best) {
      const a = avg.get(pid);
      if (!a) continue;
      compared++;
      if (a.v > mx) bad.push(`${a.name}: AVG ${a.v} > max 1 trận ${mx}`);
    }
    console.log(`So khớp ${compared} cầu thủ có mặt ở cả hai tab`);
    expect(compared, 'không có cầu thủ nào để đối chiếu').toBeGreaterThan(0);
    expect(bad, 'AVG mùa lớn hơn rating cao nhất 1 trận — sai logic').toEqual([]);
  });
});

// ─────────────────── YC4: điều kiện số trận như rate stat ───────────────────
test.describe('US-7026 · Điều kiện số trận', () => {
  test.setTimeout(300_000);

  test('MIN-01: mọi mục rating đều playedEnough = true', async ({ request }) => {
    const j = await getJson(request, topPlayers(NBA, SEASON_CURRENT));
    const items: any[] = j?.data?.top_players?.rating ?? [];
    const bad = items.filter((x) => x.playedEnough === false).map((x) => `${x.player?.name} (${x.stat})`);
    expect(bad, 'có cầu thủ chưa đủ số trận vẫn lọt vào bảng rating').toEqual([]);
  });

  test('MIN-02: ngưỡng lọc của rating chặt hơn stat không áp ngưỡng', async ({ request }) => {
    const j = await getJson(request, topPlayers(NBA, SEASON_CURRENT));
    const tp = j?.data?.top_players ?? {};
    const apps = (k: string) => (tp[k] ?? []).map((x: any) => x.statistics?.appearances).filter((n: any) => typeof n === 'number');

    const ratingApps = apps('rating');
    expect(ratingApps.length, 'rating không có appearances').toBeGreaterThan(0);

    const minRating = Math.min(...ratingApps);
    const maxRating = Math.max(...ratingApps);
    // Ticket: ">= 25% số trận của người nhiều nhất"
    expect(minRating, `appearances thấp nhất (${minRating}) dưới 25% của cao nhất (${maxRating})`)
      .toBeGreaterThanOrEqual(maxRating * 0.25);
  });
});

// ──────────────────────── YC5: null khi không có dữ liệu ────────────────────
test.describe('US-7026 · Không có dữ liệu thì null, không trả 0', () => {
  test.setTimeout(600_000);

  test('NULL-01: không mục rating nào có giá trị 0 giả', async ({ request }) => {
    const bad: string[] = [];
    for (const [lg, cid] of Object.entries(LEAGUES)) {
      const seasons = await getJson(request, `/unique-tournament/${cid}/seasons?language=en`);
      const d = seasons?.data;
      const arr: any[] = Array.isArray(d) ? d : (d?.seasons ?? d?.data ?? []);
      for (const s of arr.slice(0, 3)) {
        const j = await getJson(request, topPlayers(cid, s.id));
        const items: any[] = j?.data?.top_players?.rating ?? [];
        for (const it of items) {
          if (it.stat === 0) bad.push(`${lg} ${s.year ?? s.id}: ${it.player?.name} rating = 0`);
        }
      }
    }
    expect(bad, 'có rating = 0 — phải trả null khi thiếu dữ liệu').toEqual([]);
  });

  test('NULL-02: season rỗng thì bỏ hẳn key rating, không dựng mục rỗng', async ({ request }) => {
    // NBL có season không có dữ liệu nào (stat_order rỗng) — dùng làm ca kiểm
    const seasons = await getJson(request, `/unique-tournament/als40sp4b8uwd8j/seasons?language=en`);
    const d = seasons?.data;
    const arr: any[] = Array.isArray(d) ? d : (d?.seasons ?? d?.data ?? []);

    let emptyFound = 0;
    for (const s of arr.slice(0, 5)) {
      const j = await getJson(request, topPlayers('als40sp4b8uwd8j', s.id));
      const order: string[] = j?.data?.stat_order ?? [];
      const tpl = j?.data?.top_players ?? {};
      if (order.length === 0) {
        emptyFound++;
        // season không có dữ liệu: không được dựng mục rating rỗng hay rating = 0
        expect(Object.keys(tpl).length, 'season rỗng nhưng top_players lại có key').toBe(0);
      } else {
        expect(order[0]).toBe('rating');
      }
    }
    console.log(`NBL: ${emptyFound} season không có dữ liệu`);
  });
});

// ──────────── Verify độc lập: tự tính AVG từ rating từng trận ────────────
test.describe('US-7026 · Đối chiếu nguồn độc lập (rating từng trận)', () => {
  test.setTimeout(1_800_000);

  /**
   * `GET /event/{id}/lineups` trả `rating` của từng cầu thủ trong trận, ở CẤP player
   * (ngang hàng `statistics`, KHÔNG nằm trong `statistics`).
   * Tự cộng lại để kiểm giá trị API, thay vì chỉ so hai API với nhau.
   *
   * Mốc ngày: NBA 2026-2027 khai mạc 21/10/2026. Trận trước đó là Preseason (scope 4),
   * không được tính vào scope 5. Gộp nhầm Preseason sẽ làm AVG thấp đi ~0.1–0.4.
   */
  const REGULAR_SEASON_FROM = '2026-10-20';

  test('INDEP-01: AVG mùa của API khớp AVG tự tính từ rating từng trận', async ({ request }) => {
    // 1) gom trận NBA đã kết thúc của mùa hiện tại
    const events: string[] = [];
    for (let m = 10; m <= 11; m++) {
      for (let d = 1; d <= 31; d++) {
        const date = `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        if (date < REGULAR_SEASON_FROM) continue;
        if (date > '2026-11-26') break;
        const j = await getJson(request, `/scheduled-events-pagination-v2/${date}/locale/US/type/all?page=1&size=5000`);
        const raw = j?.data;
        const arr: any[] = Array.isArray(raw) ? raw : (raw?.events ?? raw?.data ?? []);
        for (const e of arr) {
          const t = e.tournament?.name;
          if ((t === 'NBA' || t === 'National Basketball Association') && e.status?.type === 'finished') {
            if (!e.tournament?.season_id || e.tournament.season_id === SEASON_CURRENT) events.push(e.id);
          }
        }
      }
    }
    expect(events.length, 'không gom được trận nào').toBeGreaterThan(100);

    // 2) gom rating từng trận theo cầu thủ
    const byPlayer = new Map<string, number[]>();
    for (const ev of events) {
      const lu = await getJson(request, `/event/${ev}/lineups?language=en`);
      for (const side of ['home', 'away'] as const) {
        for (const p of lu?.data?.[side]?.players ?? []) {
          const pid = p.player?.id;
          const r = p.rating;              // rating ở CẤP player
          if (!pid || typeof r !== 'number') continue;
          const list = byPlayer.get(pid) ?? [];
          list.push(r);
          byPlayer.set(pid, list);
        }
      }
    }
    expect(byPlayer.size, 'không thu được rating từng trận').toBeGreaterThan(100);

    // 3) đối chiếu với API
    const j = await getJson(request, topPlayers(NBA, SEASON_CURRENT));
    const items: any[] = j?.data?.top_players?.rating ?? [];
    expect(items.length).toBeGreaterThan(0);

    const bad: string[] = [];
    let matched = 0;
    for (const it of items) {
      const v = byPlayer.get(it.player.id);
      if (!v || v.length === 0) continue;
      const mine = Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10;
      matched++;
      if (Math.abs(it.stat - mine) > 0.05) {
        bad.push(`${it.player.name}: API ${it.stat} ≠ tự tính ${mine} (${v.length} trận)`);
      }
    }
    console.log(`Đối chiếu ${matched} cầu thủ từ ${events.length} trận, ${byPlayer.size} cầu thủ có rating`);
    expect(matched, 'không khớp được cầu thủ nào').toBeGreaterThanOrEqual(25);
    expect(bad, 'AVG của API lệch so với tự tính từ rating từng trận').toEqual([]);
  });

  test('INDEP-02: `appearances` là tổng số PHÚT, ngưỡng 25% áp lên phút', async ({ request }) => {
    const j = await getJson(request, topPlayers(NBA, SEASON_CURRENT));
    const items: any[] = j?.data?.top_players?.rating ?? [];
    expect(items.length).toBeGreaterThan(0);

    // appearances phải lớn hơn hẳn số trận có thể có trong mùa → là phút, không phải trận
    const apps = items.map((x) => x.statistics?.appearances).filter((n) => typeof n === 'number');
    expect(Math.min(...apps), 'appearances quá nhỏ để là số phút').toBeGreaterThan(100);

    // mọi mục trong bảng đều đạt >= 25% của người nhiều nhất
    const mx = Math.max(...apps);
    for (const a of apps) {
      expect(a, `${a} < 25% của ${mx}`).toBeGreaterThanOrEqual(mx * 0.25);
    }
  });
});

// ─────────────────────── YC6: không phá vỡ stat sẵn có ───────────────────────
test.describe('US-7026 · Regression — stat sẵn có không đổi', () => {
  test.setTimeout(600_000);

  test('REG-01: các stat đếm được vẫn là số nguyên', async ({ request }) => {
    const j = await getJson(request, topStats(NBA, SEASON_CURRENT));
    const tp = j?.data?.top_players ?? {};
    const bad: string[] = [];
    for (const [k, arr] of Object.entries(tp)) {
      if (k === 'rating' || !Array.isArray(arr)) continue;
      if (k.includes('accuracy') || k.includes('percent')) continue; // rate stat được phép lẻ
      for (const it of arr as any[]) {
        if (typeof it.statistic === 'number' && decimals(it.statistic) > 0) {
          bad.push(`${k}: ${it.player?.name} = ${it.statistic}`);
        }
      }
    }
    expect(bad, 'stat đếm được bị đổi thành số thập phân').toEqual([]);
  });

  test('REG-02: 4 scope của mùa đã kết thúc đều có rating đứng đầu', async ({ request }) => {
    for (const scope of [4, 5, 6, 7]) {
      const j = await getJson(request, topPlayers(NBA, SEASON_DONE, scope));
      const order: string[] = j?.data?.stat_order ?? [];
      if (order.length === 0) continue; // scope không có dữ liệu
      expect(order[0], `scope=${scope}: rating không đứng đầu`).toBe('rating');
      const items: any[] = j?.data?.top_players?.rating ?? [];
      for (const it of items) {
        expect(decimals(it.stat), `scope=${scope} ${it.player?.name}: ${it.stat}`).toBeLessThanOrEqual(1);
      }
    }
  });

  test('REG-03: quét 10 giải × mọi season — rating đúng vị trí và định dạng', async ({ request }) => {
    const bad: string[] = [];
    let withData = 0;
    let withRating = 0;

    for (const [lg, cid] of Object.entries(LEAGUES)) {
      const seasons = await getJson(request, `/unique-tournament/${cid}/seasons?language=en`);
      const d = seasons?.data;
      const arr: any[] = Array.isArray(d) ? d : (d?.seasons ?? d?.data ?? []);

      for (const s of arr) {
        const year = String(s.year ?? s.name ?? '');
        const j = await getJson(request, topPlayers(cid, s.id));
        const order: string[] = j?.data?.stat_order ?? [];
        if (order.length === 0) continue;
        withData++;

        const hasRating = order.includes('rating');
        if (hasRating) {
          withRating++;
          if (order[0] !== 'rating') bad.push(`${lg} ${year}: rating có nhưng không đứng đầu (${order[0]})`);
          for (const it of j?.data?.top_players?.rating ?? []) {
            if (decimals(it.stat) > 1) bad.push(`${lg} ${year}: ${it.player?.name} = ${it.stat}`);
            if (it.stat === 0) bad.push(`${lg} ${year}: ${it.player?.name} rating = 0`);
          }
        } else if (seasonMayHaveRating(year)) {
          // Mùa từ 2024-25 trở đi mà thiếu rating mới đáng ngờ
          bad.push(`${lg} ${year}: mùa gần đây nhưng KHÔNG có rating`);
        }
      }
    }

    console.log(`Quét ${withData} season có dữ liệu, ${withRating} season có rating`);
    expect(withData, 'không quét được season nào').toBeGreaterThan(100);
    expect(bad, 'giải có rating sai vị trí/định dạng, hoặc mùa gần đây thiếu rating').toEqual([]);
  });

  test('REG-04: mùa cũ không có rating thì bỏ HẲN key, không dựng mục rỗng', async ({ request }) => {
    // NBA 2023-2024 trở về trước: nguồn dữ liệu rating chưa có.
    const seasons = await getJson(request, `/unique-tournament/${NBA}/seasons?language=en`);
    const d = seasons?.data;
    const arr: any[] = Array.isArray(d) ? d : (d?.seasons ?? d?.data ?? []);
    const old = arr.filter((s) => !seasonMayHaveRating(String(s.year ?? ''))).slice(0, 3);
    expect(old.length, 'không tìm được mùa cũ để kiểm').toBeGreaterThan(0);

    for (const s of old) {
      const j = await getJson(request, topPlayers(NBA, s.id));
      const order: string[] = j?.data?.stat_order ?? [];
      const tp = j?.data?.top_players ?? {};
      if (order.length === 0) continue;

      // Không có rating thì phải vắng mặt hoàn toàn ở cả hai chỗ
      expect(order, `${s.year}: rating lọt vào stat_order dù không có dữ liệu`).not.toContain('rating');
      expect(Object.keys(tp), `${s.year}: top_players có key rating rỗng`).not.toContain('rating');
      // Các stat khác vẫn phải đầy đủ — không bị ảnh hưởng
      expect(order.length, `${s.year}: mất stat khác`).toBeGreaterThan(10);
    }
  });

  test('REG-05: quét toàn bộ 30 đội NBA ở route đội', async ({ request }) => {
    const j = await getJson(request, `/competitions/${NBA}/season/${SEASON_CURRENT}/standings?language=en`);
    const teams = new Map<string, string>();
    const walk = (o: any) => {
      if (Array.isArray(o)) return o.forEach(walk);
      if (o && typeof o === 'object') {
        if (o.team?.id && o.team?.name) teams.set(o.team.id, o.team.name);
        Object.values(o).forEach(walk);
      }
    };
    walk(j?.data);
    expect(teams.size, 'không lấy được đội từ bảng xếp hạng').toBeGreaterThanOrEqual(25);

    const bad: string[] = [];
    let checked = 0;
    for (const [tid, name] of teams) {
      const r = await getJson(request, teamTopPlayers(tid, NBA, SEASON_CURRENT));
      const order: string[] = r?.data?.stat_order ?? [];
      if (order.length === 0) continue;
      checked++;
      if (order[0] !== 'rating') { bad.push(`${name}: stat_order[0] = ${order[0]}`); continue; }

      const items: any[] = r?.data?.top_players?.rating ?? [];
      const vals = items.map((x) => x.stat).filter((v) => typeof v === 'number');
      for (const v of vals) {
        if (decimals(v) > 1) bad.push(`${name}: ${v} quá 1 chữ số`);
        if (v === 0) bad.push(`${name}: rating = 0`);
        if (v < 0 || v > 10) bad.push(`${name}: ${v} ngoài thang 0–10`);
      }
      for (let i = 1; i < vals.length; i++) {
        if (vals[i] > vals[i - 1]) { bad.push(`${name}: không sắp giảm dần`); break; }
      }
    }
    console.log(`Quét ${checked} đội NBA`);
    expect(checked, 'không đội nào trả dữ liệu').toBeGreaterThanOrEqual(25);
    expect(bad, 'route đội có rating sai').toEqual([]);
  });

  test('REG-06: Top Stats — quét nhiều giải, có giá trị thập phân thật', async ({ request }) => {
    const bad: string[] = [];
    let checked = 0;
    let fractional = 0;

    for (const [lg, cid] of Object.entries(LEAGUES)) {
      const seasons = await getJson(request, `/unique-tournament/${cid}/seasons?language=en`);
      const d = seasons?.data;
      const arr: any[] = Array.isArray(d) ? d : (d?.seasons ?? d?.data ?? []);
      for (const s of arr.slice(0, 4)) {
        const j = await getJson(request, topStats(cid, s.id));
        const order: string[] = j?.data?.stat_order ?? [];
        if (order.length === 0) continue;
        checked++;
        if (order[0] !== 'rating') { bad.push(`${lg} ${s.year}: stat_order[0] = ${order[0]}`); continue; }

        for (const it of j?.data?.top_players?.rating ?? []) {
          const v = it.statistic;
          if (typeof v !== 'number') { bad.push(`${lg} ${s.year}: statistic không phải số`); continue; }
          if (decimals(v) > 1) bad.push(`${lg} ${s.year}: ${it.player?.name} = ${v}`);
          if (v < 0 || v > 10) bad.push(`${lg} ${s.year}: ${v} ngoài thang`);
          if (decimals(v) === 1) fractional++;
        }
      }
    }
    console.log(`Quét ${checked} giải-mùa, ${fractional} giá trị thập phân thật`);
    expect(checked).toBeGreaterThan(10);
    expect(fractional, 'không có giá trị thập phân nào — có thể vẫn ép kiểu int').toBeGreaterThan(50);
    expect(bad, 'Top Stats có rating sai').toEqual([]);
  });

  test('REG-07: đối chiếu AVG ≤ max 1 trận trên nhiều giải', async ({ request }) => {
    const bad: string[] = [];
    let compared = 0;
    let pairs = 0;

    for (const [lg, cid] of Object.entries(LEAGUES)) {
      const seasons = await getJson(request, `/unique-tournament/${cid}/seasons?language=en`);
      const d = seasons?.data;
      const arr: any[] = Array.isArray(d) ? d : (d?.seasons ?? d?.data ?? []);
      for (const s of arr.slice(0, 3)) {
        const [tp, ts] = await Promise.all([
          getJson(request, topPlayers(cid, s.id)),
          getJson(request, topStats(cid, s.id)),
        ]);
        const avg = new Map<string, { name: string; v: number }>();
        for (const it of tp?.data?.top_players?.rating ?? []) {
          avg.set(it.player.id, { name: it.player.name, v: it.stat });
        }
        const tsr: any[] = ts?.data?.top_players?.rating ?? [];
        if (avg.size === 0 || tsr.length === 0) continue;
        pairs++;

        const best = new Map<string, number>();
        for (const it of tsr) {
          best.set(it.player.id, Math.max(best.get(it.player.id) ?? -1, it.statistic));
        }
        for (const [pid, mx] of best) {
          const a = avg.get(pid);
          if (!a) continue;
          compared++;
          if (a.v > mx) bad.push(`${lg} ${s.year}: ${a.name} AVG ${a.v} > max ${mx}`);
        }
      }
    }
    console.log(`Đối chiếu ${pairs} cặp giải-mùa, ${compared} cầu thủ`);
    expect(pairs).toBeGreaterThan(10);
    expect(compared).toBeGreaterThan(50);
    expect(bad, 'AVG mùa lớn hơn rating cao nhất 1 trận').toEqual([]);
  });
});
