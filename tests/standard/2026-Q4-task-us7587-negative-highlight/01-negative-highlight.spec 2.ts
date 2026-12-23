/**
 * US-7587 — [API][Football|Basketball][Match stats|Players/Team Comparison]
 * Update highlight màu cho những thông số tiêu cực
 *
 * Quy tắc (comment dev 26/11/2026): thông số negative thì đảo highlight (bên THẤP hơn được
 * highlight). 5 endpoint:
 *   1. Football Team   : GET /team/:id/.../statistics/overall-v2        → data.negative_stats {key:bool}
 *   2. Football Player  : GET /player/:id/.../statistics/overall-v2      → data.negative_stats, áp cho
 *                          cả statistics/match/total/per_90
 *   3. Basketball Player: GET /players/:id/.../statistics/comparison     → statistics_type mỗi field
 *   4. Basketball Team  : GET /teams/:id/.../top-players/overall (leader)→ statistics_type mỗi leader
 *   5. Basketball Team  : GET /teams/:id/.../statistics/overall          → data.negative_stats {key:bool}
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const HOST = process.env.US7587_HOST || 'https://opta-api.uniscore.vn';
const FB = `${HOST}/api/v2/football`;
const BB = `${HOST}/api/v2/basketball`;

// Football
const FB_TEAM = '1z88sr5oo8ontsd';     // Lyon
const FB_PLAYER = '270vqal16j0s6pk';   // Florian Thauvin
const FB_CID = 'bm0nxitovzu9p9u';      // Ligue 1
const FB_SID = 'o8tzjglug90s006';

// Basketball
const BB_CID = '70asdo2eb4t7tmm';      // NBA
const BB_SID = 'no03wn1afw2sah5';
const BB_TEAM = '2wogs0bawkcr1xj';     // Lakers
const BB_PLAYER = 'c467w8raxkmnt8p';   // LeBron James

async function getJson(request: APIRequestContext, url: string) {
  const res = await request.get(url);
  try { return await res.json(); } catch { return null; }
}

// ══════════════════════ 1. Football Team ══════════════════════
test.describe('US-7587 · 1. Football Team overall-v2', () => {
  test.setTimeout(180_000);

  test('FT-01: có field negative_stats, map {key: bool}', async ({ request }) => {
    const j = await getJson(request, `${FB}/team/${FB_TEAM}/unique-tournament/${FB_CID}/season/${FB_SID}/statistics/overall-v2?language=en`);
    const ns = j?.data?.negative_stats;
    expect(ns, 'thiếu negative_stats').toBeTruthy();
    for (const v of Object.values(ns)) expect(typeof v).toBe('boolean');
  });

  test('FT-02: các field thẻ phạt/thủng lưới/mất bóng đều negative=true', async ({ request }) => {
    const j = await getJson(request, `${FB}/team/${FB_TEAM}/unique-tournament/${FB_CID}/season/${FB_SID}/statistics/overall-v2?language=en`);
    const ns = j?.data?.negative_stats ?? {};
    for (const key of ['fouls', 'goal_conceded', 'goals_against', 'red_cards', 'yellow_cards', 'offsides', 'poss_losts']) {
      expect(ns[key], `${key} phải là negative`).toBe(true);
    }
  });

  test('FT-03: key của negative_stats khớp key của statistics (trừ metadata)', async ({ request }) => {
    const j = await getJson(request, `${FB}/team/${FB_TEAM}/unique-tournament/${FB_CID}/season/${FB_SID}/statistics/overall-v2?language=en`);
    const stKeys = new Set(Object.keys(j?.data?.statistics ?? {}));
    const nsKeys = new Set(Object.keys(j?.data?.negative_stats ?? {}));
    const extra = [...nsKeys].filter((k) => !stKeys.has(k));
    expect(extra, 'negative_stats có key thừa không tồn tại trong statistics').toEqual([]);
  });
});

// ══════════════════════ 2. Football Player ══════════════════════
test.describe('US-7587 · 2. Football Player overall-v2', () => {
  test.setTimeout(180_000);

  test('FP-01: có negative_stats, áp cho cả statistics/match/total/per_90', async ({ request }) => {
    const j = await getJson(request, `${FB}/player/${FB_PLAYER}/unique-tournament/${FB_CID}/season/${FB_SID}/statistics/overall-v2?language=en`);
    const ns = j?.data?.negative_stats;
    expect(ns).toBeTruthy();

    const allKeys = new Set<string>();
    for (const g of ['statistics', 'match']) {
      const grp = j?.data?.[g];
      if (grp && typeof grp === 'object') Object.keys(grp).forEach((k) => allKeys.add(k));
    }
    for (const g of ['total', 'per_90']) {
      const grp = j?.data?.[g];
      if (grp && typeof grp === 'object') {
        for (const sub of Object.values(grp)) {
          if (sub && typeof sub === 'object') Object.keys(sub).forEach((k) => allKeys.add(k));
        }
      }
    }
    const missing = [...allKeys].filter((k) => !(k in ns) && k !== 'recent_form' && k !== 'player_id');
    expect(missing, 'thiếu negative_stats cho key thống kê thật').toEqual([]);
  });

  test('FP-02: các chỉ số lỗi/mất bóng/bỏ lỡ đều negative=true', async ({ request }) => {
    const j = await getJson(request, `${FB}/player/${FB_PLAYER}/unique-tournament/${FB_CID}/season/${FB_SID}/statistics/overall-v2?language=en`);
    const ns = j?.data?.negative_stats ?? {};
    for (const key of ['big_chances_missed', 'dispossessed', 'errors_leading_to_goal', 'own_goals', 'times_dribbled_past', 'fouls', 'red_cards']) {
      expect(ns[key], `${key} phải là negative`).toBe(true);
    }
  });

  test('FP-03: quét 15 cầu thủ — negative_stats nhất quán (flag tĩnh theo field)', async ({ request }) => {
    const tp = await getJson(request, `${FB}/unique-tournament/${FB_CID}/season/${FB_SID}/top-players/overall?language=en`);
    const tpl = tp?.data?.topPlayers ?? {};
    const pids = new Set<string>();
    for (const arr of Object.values(tpl) as any[]) {
      if (Array.isArray(arr)) for (const x of arr.slice(0, 5)) if (x.player?.id) pids.add(x.player.id);
    }
    const sample = [...pids].slice(0, 15);
    expect(sample.length).toBeGreaterThan(5);

    let base: any = null;
    const bad: string[] = [];
    for (const pid of sample) {
      const j = await getJson(request, `${FB}/player/${pid}/unique-tournament/${FB_CID}/season/${FB_SID}/statistics/overall-v2?language=en`);
      const ns = j?.data?.negative_stats;
      if (!ns) continue;
      if (!base) { base = ns; continue; }
      for (const k of Object.keys(base)) {
        if (base[k] !== ns[k]) bad.push(`${pid}: ${k} = ${ns[k]} ≠ ${base[k]}`);
      }
    }
    expect(bad, 'negative_stats không nhất quán giữa các cầu thủ').toEqual([]);
  });
});

// ══════════════════════ 3. Basketball Player comparison ══════════════════════
test.describe('US-7587 · 3. Basketball Player comparison', () => {
  test.setTimeout(180_000);

  test('BP-01: mỗi field có statistics_type positive/negative', async ({ request }) => {
    const j = await getJson(request, `${BB}/players/${BB_PLAYER}/unique-tournament/${BB_CID}/season/${BB_SID}/statistics/comparison?language=en`);
    const st = j?.data?.statistics ?? {};
    let checked = 0;
    const bad: string[] = [];
    for (const [g, fields] of Object.entries(st) as any) {
      if (!fields || typeof fields !== 'object') continue;
      for (const [k, v] of Object.entries(fields) as any) {
        checked++;
        if (!['positive', 'negative'].includes(v?.statistics_type)) bad.push(`${g}.${k}: ${v?.statistics_type}`);
      }
    }
    expect(checked).toBeGreaterThan(10);
    expect(bad).toEqual([]);
  });

  test('BP-02: turnovers và personal_fouls là negative, average_rating là positive', async ({ request }) => {
    const j = await getJson(request, `${BB}/players/${BB_PLAYER}/unique-tournament/${BB_CID}/season/${BB_SID}/statistics/comparison?language=en`);
    const st = j?.data?.statistics ?? {};
    expect(st.others?.turnovers?.statistics_type).toBe('negative');
    expect(st.others?.personal_fouls?.statistics_type).toBe('negative');
    expect(st.general?.average_rating?.statistics_type).toBe('positive');
  });

  test('BP-03: quét 15 cầu thủ NBA — statistics_type nhất quán theo field', async ({ request }) => {
    const tp = await getJson(request, `${BB}/unique-tournament/${BB_CID}/season/${BB_SID}/top-players/overall?language=en&scope=5`);
    const items: any[] = tp?.data?.top_players?.rating ?? [];
    const pids = items.slice(0, 15).map((x) => x.player.id);
    expect(pids.length).toBeGreaterThan(5);

    let base: Record<string, string> | null = null;
    const bad: string[] = [];
    for (const pid of pids) {
      const j = await getJson(request, `${BB}/players/${pid}/unique-tournament/${BB_CID}/season/${BB_SID}/statistics/comparison?language=en`);
      const st = j?.data?.statistics ?? {};
      const flat: Record<string, string> = {};
      for (const [g, fields] of Object.entries(st) as any) {
        if (!fields || typeof fields !== 'object') continue;
        for (const [k, v] of Object.entries(fields) as any) flat[`${g}.${k}`] = v?.statistics_type;
      }
      if (!base) { base = flat; continue; }
      for (const k of Object.keys(base)) {
        if (base[k] !== flat[k]) bad.push(`${pid}: ${k} = ${flat[k]} ≠ ${base[k]}`);
      }
    }
    expect(bad, 'statistics_type không nhất quán giữa các cầu thủ').toEqual([]);
  });
});

// ══════════════════════ 4. Basketball Team leader ══════════════════════
test.describe('US-7587 · 4. Basketball Team top-players/overall (leader)', () => {
  test.setTimeout(180_000);

  test('BL-01: mỗi leader có statistics_type positive/negative', async ({ request }) => {
    const j = await getJson(request, `${BB}/teams/${BB_TEAM}/unique-tournament/${BB_CID}/season/${BB_SID}/top-players/overall?language=en&scope=5`);
    const leaders = j?.data?.leaders ?? {};
    const keys = Object.keys(leaders);
    expect(keys.length).toBe(8);
    for (const k of keys) {
      expect(['positive', 'negative']).toContain(leaders[k].statistics_type);
    }
  });

  test('BL-02: 8 leader hiện tại đều là chỉ số tích cực (points/rebounds/assists/steals/blocks/%)', async ({ request }) => {
    const j = await getJson(request, `${BB}/teams/${BB_TEAM}/unique-tournament/${BB_CID}/season/${BB_SID}/top-players/overall?language=en&scope=5`);
    const leaders = j?.data?.leaders ?? {};
    for (const [k, v] of Object.entries(leaders) as any) {
      expect(v.statistics_type, `${k} nên là positive — không có chỉ số tiêu cực trong 8 leader cố định`).toBe('positive');
    }
  });

  test('BL-03: quét 15 đội — statistics_type nhất quán', async ({ request }) => {
    const st = await getJson(request, `${BB}/competitions/${BB_CID}/season/${BB_SID}/standings?language=en`);
    const teams = new Map<string, string>();
    const walk = (o: any) => {
      if (Array.isArray(o)) return o.forEach(walk);
      if (o && typeof o === 'object') {
        if (o.team?.id) teams.set(o.team.id, o.team.name);
        Object.values(o).forEach(walk);
      }
    };
    walk(st?.data);
    const sample = [...teams.keys()].slice(0, 15);
    expect(sample.length).toBeGreaterThan(5);

    let base: Record<string, string> | null = null;
    const bad: string[] = [];
    for (const tid of sample) {
      const j = await getJson(request, `${BB}/teams/${tid}/unique-tournament/${BB_CID}/season/${BB_SID}/top-players/overall?language=en&scope=5`);
      const leaders = j?.data?.leaders ?? {};
      const flat: Record<string, string> = {};
      for (const [k, v] of Object.entries(leaders) as any) flat[k] = v.statistics_type;
      if (!base) { base = flat; continue; }
      for (const k of Object.keys(base)) {
        if (base[k] !== flat[k]) bad.push(`${tid}: ${k} = ${flat[k]} ≠ ${base[k]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

// ══════════════════════ 5. Basketball Team statistics/overall ══════════════════════
test.describe('US-7587 · 5. Basketball Team statistics/overall', () => {
  test.setTimeout(180_000);

  test('BT-01: có negative_stats map {key: bool}', async ({ request }) => {
    const j = await getJson(request, `${BB}/teams/${BB_TEAM}/unique-tournament/${BB_CID}/season/${BB_SID}/statistics/overall?scope=5&language=en`);
    const ns = j?.data?.negative_stats;
    expect(ns).toBeTruthy();
    for (const v of Object.values(ns)) expect(typeof v).toBe('boolean');
  });

  test('BT-02: defensiveRating=true (negative), averageRating=false (positive)', async ({ request }) => {
    const j = await getJson(request, `${BB}/teams/${BB_TEAM}/unique-tournament/${BB_CID}/season/${BB_SID}/statistics/overall?scope=5&language=en`);
    const ns = j?.data?.negative_stats ?? {};
    expect(ns.defensiveRating).toBe(true);
    expect(ns.averageRating).toBe(false);
  });

  test('BT-03: key negative_stats khớp key statistics (trừ metadata)', async ({ request }) => {
    const j = await getJson(request, `${BB}/teams/${BB_TEAM}/unique-tournament/${BB_CID}/season/${BB_SID}/statistics/overall?scope=5&language=en`);
    const stKeys = new Set(Object.keys(j?.data?.statistics ?? {}));
    const nsKeys = new Set(Object.keys(j?.data?.negative_stats ?? {}));
    const metadata = ['ageReferenceDate', 'ageSampleCount', 'heightSampleCount', 'scope'];
    const missing = [...stKeys].filter((k) => !nsKeys.has(k) && !metadata.includes(k));
    expect(missing, 'thiếu negative_stats cho key thống kê thật').toEqual([]);
  });
});
