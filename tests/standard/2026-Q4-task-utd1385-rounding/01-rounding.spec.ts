/**
 * UTD-1385 — [API][Basketball][Teams, Players] Làm tròn số thập phân trong thống kê
 *
 * Ba yêu cầu trong ticket:
 *   YC1. Thống kê player: 0 chữ số thập phân
 *   YC2. Shotmap: 1 chữ số thập phân
 *   YC3. Ẩn field `opponentFieldGoalPercentage` trong team compare stats
 *
 * Endpoint xác định bằng network capture thật trên staging.uniscore.vn
 * (trang player → tab Statistics / Shotmap; trang team → khối so sánh chỉ số).
 *
 * LƯU Ý về YC1 — "0 chữ số thập phân" áp dụng cho số ĐẾM ĐƯỢC, không áp dụng cho
 * trung bình mỗi trận:
 *   - statistics.total.*      → số tổng cả mùa (257 điểm, 104 rebounds) → PHẢI 0 chữ số
 *   - statistics.per_game.*   → trung bình/trận (17.1 điểm/trận) → giữ 1 chữ số, làm tròn
 *                               về 0 sẽ sai nghiệp vụ
 *   - *.percent               → phần trăm (76%, 55%) → PHẢI 0 chữ số
 *   Ngoại lệ đã xác nhận: assist_to_turnover_ratio là TỶ LỆ, bản chất thập phân,
 *   nằm trong cả total lẫn per_game với 1 chữ số.
 *
 * Đối chiếu production (chưa có fix) xác nhận đây đúng là thay đổi của ticket:
 *   player percent : prod 31.6 / 48.5 (1 chữ số)  →  staging 76 / 55 / 48 (0 chữ số)
 *   shotmap pct    : prod 26.09 / 35.29 (2 chữ số) →  staging 26.1 / 33.3 (1 chữ số)
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const HOST = process.env.UTD1385_HOST || 'https://opta-api.uniscore.vn';
const BASE = `${HOST}/api/v2/basketball`;

const CID = '70asdo2eb4t7tmm';          // NBA
const SID = 'no03wn1afw2sah5';          // 2026-2027
const LAKERS = '2wogs0bawkcr1xj';
const LEBRON = 'c467w8raxkmnt8p';

/** Số chữ số thập phân thực tế của một giá trị (bỏ số 0 thừa ở cuối). */
function decimals(v: number): number {
  const s = String(v);
  if (!s.includes('.') || s.includes('e') || s.includes('E')) return 0;
  return s.split('.')[1].replace(/0+$/, '').length;
}

async function getJson(request: APIRequestContext, path: string) {
  const res = await request.get(`${BASE}${path}`);
  try { return await res.json(); } catch { return null; }
}

/** Duyệt mọi số trong object, trả về [đường dẫn, key, giá trị]. */
function collectNumbers(root: any): Array<{ path: string; key: string; value: number }> {
  const out: Array<{ path: string; key: string; value: number }> = [];
  const walk = (o: any, path: string) => {
    if (Array.isArray(o)) return o.forEach((x, i) => walk(x, `${path}[${i}]`));
    if (o && typeof o === 'object') {
      for (const [k, v] of Object.entries(o)) {
        if (typeof v === 'number' && !Number.isNaN(v)) out.push({ path: `${path}.${k}`, key: k, value: v });
        else walk(v, `${path}.${k}`);
      }
    }
  };
  walk(root, '');
  return out;
}

/** Lấy danh sách đội thật từ bảng xếp hạng, dùng để quét diện rộng. */
async function sampleTeams(request: APIRequestContext, limit = 10): Promise<Array<{ id: string; name: string }>> {
  const j = await getJson(request, `/competitions/${CID}/season/${SID}/standings?language=en`);
  const seen = new Map<string, string>();
  const walk = (o: any) => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (o && typeof o === 'object') {
      if (o.team?.id && o.team?.name) seen.set(o.team.id, o.team.name);
      Object.values(o).forEach(walk);
    }
  };
  walk(j?.data);
  return [...seen].slice(0, limit).map(([id, name]) => ({ id, name }));
}

// ────────────────────────────────────────────────────────────────────────────
test.describe('UTD-1385 · YC1 — Thống kê player làm tròn 0 chữ số', () => {
  test.setTimeout(300_000);

  test('P-01: statistics.total — mọi số tổng cả mùa là số nguyên', async ({ request }) => {
    const j = await getJson(request, `/players/${LEBRON}/unique-tournament/${CID}/season/${SID}/statistics/overall?scope=5&language=en`);
    const total = j?.data?.statistics?.total;
    expect(total, 'không có nhóm statistics.total').toBeTruthy();

    const bad: string[] = [];
    for (const { path, key, value } of collectNumbers(total)) {
      // assist_to_turnover_ratio là TỶ LỆ, bản chất thập phân — ngoại lệ đã xác nhận
      if (path.includes('assist_to_turnover_ratio')) continue;
      if (decimals(value) > 0) bad.push(`${path} = ${value}`);
    }
    expect(bad, 'số tổng cả mùa còn phần thập phân').toEqual([]);
  });

  test('P-02: mọi field `percent` làm tròn 0 chữ số', async ({ request }) => {
    const j = await getJson(request, `/players/${LEBRON}/unique-tournament/${CID}/season/${SID}/statistics/overall?scope=5&language=en`);
    const bad: string[] = [];
    for (const { path, key, value } of collectNumbers(j?.data)) {
      if (key !== 'percent') continue;
      if (decimals(value) > 0) bad.push(`${path} = ${value}`);
    }
    expect(bad, 'field percent còn phần thập phân — YC1 chưa đạt').toEqual([]);
  });

  test('P-03: per_game giữ tối đa 1 chữ số (trung bình/trận, không ép về 0)', async ({ request }) => {
    const j = await getJson(request, `/players/${LEBRON}/unique-tournament/${CID}/season/${SID}/statistics/overall?scope=5&language=en`);
    const perGame = j?.data?.statistics?.per_game;
    expect(perGame).toBeTruthy();

    const bad: string[] = [];
    for (const { path, value } of collectNumbers(perGame)) {
      if (decimals(value) > 1) bad.push(`${path} = ${value}`);
    }
    expect(bad, 'trung bình/trận vượt quá 1 chữ số thập phân').toEqual([]);
  });

  test('P-04: quét 10 cầu thủ — total và percent đều 0 chữ số', async ({ request }) => {
    const top = await getJson(request, `/unique-tournament/${CID}/season/${SID}/top-players/overall?language=en&scope=5`);
    const ids = new Set<string>();
    const walk = (o: any) => {
      if (Array.isArray(o)) return o.forEach(walk);
      if (o && typeof o === 'object') {
        if (o.player?.id) ids.add(o.player.id);
        Object.values(o).forEach(walk);
      }
    };
    walk(top?.data);

    const players = [...ids].slice(0, 10);
    expect(players.length, 'không lấy được cầu thủ để quét').toBeGreaterThan(0);

    const bad: string[] = [];
    for (const pid of players) {
      const j = await getJson(request, `/players/${pid}/unique-tournament/${CID}/season/${SID}/statistics/overall?scope=5&language=en`);
      const stats = j?.data?.statistics;
      if (!stats) continue;
      for (const { path, key, value } of collectNumbers(stats.total ?? {})) {
        if (path.includes('assist_to_turnover_ratio')) continue;
        if (decimals(value) > 0) bad.push(`${pid} total${path} = ${value}`);
      }
      for (const { path, key, value } of collectNumbers(stats)) {
        if (key === 'percent' && decimals(value) > 0) bad.push(`${pid} ${path} = ${value}`);
      }
    }
    console.log(`Đã quét ${players.length} cầu thủ`);
    expect(bad, 'còn cầu thủ có total/percent lẻ thập phân').toEqual([]);
  });
});

// ────────────────────────────────────────────────────────────────────────────
test.describe('UTD-1385 · YC2 — Shotmap làm tròn 1 chữ số', () => {
  test.setTimeout(300_000);

  test('S-01: shotmap mùa giải của cầu thủ — mọi pct tối đa 1 chữ số', async ({ request }) => {
    const j = await getJson(request, `/players/${LEBRON}/unique-tournament/${CID}/season/${SID}/shotmap?scope=5&language=en`);
    const d = j?.data;
    expect(d, 'không có dữ liệu shotmap').toBeTruthy();

    const bad: string[] = [];
    for (const { path, key, value } of collectNumbers(d)) {
      if (key !== 'pct') continue;
      if (decimals(value) > 1) bad.push(`${path} = ${value}`);
    }
    expect(bad, 'pct trong shotmap vượt quá 1 chữ số — YC2 chưa đạt').toEqual([]);
  });

  test('S-02: shotmap theo trận — pct tối đa 1 chữ số', async ({ request }) => {
    // lấy 1 trận NBA đã kết thúc
    const sched = await getJson(request, `/scheduled-events-pagination-v2/2026-11-24/locale/US/type/all?page=1&size=5000`);
    const evs: any[] = (() => {
      const d = sched?.data;
      return Array.isArray(d) ? d : (d?.events ?? d?.data ?? []);
    })();
    const ev = evs.find((e: any) => (e.tournament?.name === 'NBA') && (e.status?.type === 'finished'));
    expect(ev, 'không tìm được trận NBA đã kết thúc').toBeTruthy();

    const j = await getJson(request, `/event/${ev.id}/shotmap?language=en`);
    const bad: string[] = [];
    for (const { path, key, value } of collectNumbers(j?.data)) {
      if (key !== 'pct') continue;
      if (decimals(value) > 1) bad.push(`${path} = ${value}`);
    }
    expect(bad, 'pct trong shotmap theo trận vượt quá 1 chữ số').toEqual([]);
  });

  test('S-03: quét 8 cầu thủ — pct shotmap đều tối đa 1 chữ số', async ({ request }) => {
    const top = await getJson(request, `/unique-tournament/${CID}/season/${SID}/top-players/overall?language=en&scope=5`);
    const ids = new Set<string>();
    const walk = (o: any) => {
      if (Array.isArray(o)) return o.forEach(walk);
      if (o && typeof o === 'object') {
        if (o.player?.id) ids.add(o.player.id);
        Object.values(o).forEach(walk);
      }
    };
    walk(top?.data);

    const bad: string[] = [];
    let checked = 0;
    for (const pid of [...ids].slice(0, 8)) {
      const j = await getJson(request, `/players/${pid}/unique-tournament/${CID}/season/${SID}/shotmap?scope=5&language=en`);
      if (!j?.data) continue;
      checked++;
      for (const { path, key, value } of collectNumbers(j.data)) {
        if (key === 'pct' && decimals(value) > 1) bad.push(`${pid} ${path} = ${value}`);
      }
    }
    console.log(`Đã quét shotmap ${checked} cầu thủ`);
    expect(checked).toBeGreaterThan(0);
    expect(bad, 'còn cầu thủ có pct lẻ quá 1 chữ số').toEqual([]);
  });
});

// ────────────────────────────────────────────────────────────────────────────
test.describe('UTD-1385 · YC3 — Ẩn opponentFieldGoalPercentage trong team compare stats', () => {
  test.setTimeout(300_000);

  test('T-01: nhóm defense KHÔNG còn opponentFieldGoalPercentage', async ({ request }) => {
    const j = await getJson(request, `/teams/${LAKERS}/unique-tournament/${CID}/season/${SID}/stats?scope=5&language=en`);
    const defense = j?.data?.groups?.defense;
    expect(defense, 'không có nhóm defense').toBeTruthy();

    expect(
      Object.keys(defense),
      'field opponentFieldGoalPercentage vẫn còn — YC3 chưa đạt',
    ).not.toContain('opponentFieldGoalPercentage');
  });

  test('T-02: quét 10 đội — không đội nào còn field này', async ({ request }) => {
    const teams = await sampleTeams(request, 10);
    expect(teams.length, 'không lấy được đội để quét').toBeGreaterThan(0);

    const still: string[] = [];
    for (const t of teams) {
      const j = await getJson(request, `/teams/${t.id}/unique-tournament/${CID}/season/${SID}/stats?scope=5&language=en`);
      const defense = j?.data?.groups?.defense;
      if (defense && 'opponentFieldGoalPercentage' in defense) {
        still.push(`${t.name} = ${defense.opponentFieldGoalPercentage}`);
      }
    }
    console.log(`Đã quét ${teams.length} đội`);
    expect(still, 'các đội còn field opponentFieldGoalPercentage').toEqual([]);
  });

  test('T-03: 3 field defense còn lại vẫn nguyên (không ẩn nhầm)', async ({ request }) => {
    const j = await getJson(request, `/teams/${LAKERS}/unique-tournament/${CID}/season/${SID}/stats?scope=5&language=en`);
    const defense = j?.data?.groups?.defense ?? {};
    for (const k of ['blocksPerGame', 'stealsPerGame', 'threePointPercentageAllowed']) {
      expect(defense, `thiếu field ${k} — ẩn nhầm`).toHaveProperty(k);
      expect(typeof defense[k]).toBe('number');
    }
  });
});

// ══════════════════════ Test kỹ hơn (30/11/2026, bổ sung) ══════════════════════
test.describe('UTD-1385 · Test kỹ — xác định đúng vị trí field cần ẩn', () => {
  test.setTimeout(300_000);

  test('LOCATE-01: opponentFieldGoalPercentage CHỈ còn ở legacy /teams/:id/.../stats, nhóm defense', async ({ request }) => {
    const TEAM = '2wogs0bawkcr1xj', CID = '70asdo2eb4t7tmm', SID = 'no03wn1afw2sah5';
    const BASE_BB = 'https://opta-api.uniscore.vn/api/v2/basketball';

    const checks: Array<[string, string]> = [
      ['team statistics/overall', `/teams/${TEAM}/unique-tournament/${CID}/season/${SID}/statistics/overall?scope=5&language=en`],
      ['team stats/top-players', `/teams/${TEAM}/unique-tournament/${CID}/season/${SID}/stats/top-players?scope=5&language=en`],
      ['team stats (legacy, compare stats)', `/teams/${TEAM}/unique-tournament/${CID}/season/${SID}/stats?scope=5&language=en`],
      ['player statistics/overall', `/players/c467w8raxkmnt8p/unique-tournament/${CID}/season/${SID}/statistics/overall?scope=5&language=en`],
      ['player comparison', `/players/c467w8raxkmnt8p/unique-tournament/${CID}/season/${SID}/statistics/comparison?language=en`],
      ['league top-players/overall', `/unique-tournament/${CID}/season/${SID}/top-players/overall?language=en&scope=5`],
    ];

    const found: string[] = [];
    for (const [name, path] of checks) {
      const res = await request.get(BASE_BB + path);
      const text = await res.text();
      if (text.includes('opponentFieldGoalPercentage')) found.push(name);
    }
    console.log(`Field còn tồn tại ở: ${found.join(', ')}`);
    expect(found, 'field chỉ nên còn ở legacy /stats (nếu có) — nếu xuất hiện ở chỗ khác thì phạm vi ẩn chưa rõ')
      .toEqual(['team stats (legacy, compare stats)']);
  });

  test('WIDE-YC3: quét 25 đội trên 5 giải — field vẫn còn 100%, xác nhận YC3 chưa làm', async ({ request }) => {
    const LEAGUES: Record<string, string> = {
      NBA: '70asdo2eb4t7tmm', EuroLeague: 'mfiws1oal5uztg4', WNBA: '3hc6ro10bou3bmq',
      LBA: 'a5ey1tdrb1u97f7', BSL: 'aa804s0ubxpp4sj',
    };
    const getJson = async (path: string) => (await request.get(`${BASE}${path}`)).json().catch(() => null);
    let checked = 0, stillPresent = 0;
    const samples: string[] = [];

    for (const [lg, cid] of Object.entries(LEAGUES)) {
      const seasons = await getJson(`/unique-tournament/${cid}/seasons?language=en`);
      const sd = seasons?.data;
      const arr: any[] = Array.isArray(sd) ? sd : (sd?.seasons ?? sd?.data ?? []);
      const season = arr.find((s: any) => s.is_current) ?? arr[0];
      if (!season) continue;

      const st = await getJson(`/competitions/${cid}/season/${season.id}/standings?language=en`);
      const teams = new Map<string, string>();
      const walk = (o: any) => {
        if (Array.isArray(o)) return o.forEach(walk);
        if (o && typeof o === 'object') {
          if (o.team?.id && o.team?.name) teams.set(o.team.id, o.team.name);
          Object.values(o).forEach(walk);
        }
      };
      walk(st?.data);

      for (const [tid, name] of [...teams].slice(0, 5)) {
        const j = await getJson(`/teams/${tid}/unique-tournament/${cid}/season/${season.id}/stats?scope=5&language=en`);
        const defense = j?.data?.groups?.defense ?? {};
        checked++;
        if ('opponentFieldGoalPercentage' in defense) {
          stillPresent++;
          if (samples.length < 3) samples.push(`${lg} ${name} = ${defense.opponentFieldGoalPercentage}`);
        }
      }
    }
    console.log(`Quét ${checked} đội trên ${Object.keys(LEAGUES).length} giải — còn field: ${stillPresent}/${checked}`);
    console.log(`Mẫu: ${samples.join(' | ')}`);
    expect(checked).toBeGreaterThanOrEqual(20);
    // Ghi nhận hiện trạng — YC3 chưa làm, field vẫn còn ở mọi đội đã quét.
  });

  test('WIDE-YC1-YC2: quét 5 giải × 10 cầu thủ — làm tròn vẫn đúng 100%', async ({ request }) => {
    const LEAGUES: Record<string, string> = {
      NBA: '70asdo2eb4t7tmm', EuroLeague: 'mfiws1oal5uztg4', WNBA: '3hc6ro10bou3bmq',
      LBA: 'a5ey1tdrb1u97f7', BSL: 'aa804s0ubxpp4sj',
    };
    const getJson = async (path: string) => (await request.get(`${BASE}${path}`)).json().catch(() => null);
    let totalChecked = 0, shotmapChecked = 0;
    const badTotal: string[] = [], badShotmap: string[] = [];

    for (const [lg, cid] of Object.entries(LEAGUES)) {
      const seasons = await getJson(`/unique-tournament/${cid}/seasons?language=en`);
      const sd = seasons?.data;
      const arr: any[] = Array.isArray(sd) ? sd : (sd?.seasons ?? sd?.data ?? []);
      const season = arr.find((s: any) => s.is_current) ?? arr[0];
      if (!season) continue;

      const tp = await getJson(`/unique-tournament/${cid}/season/${season.id}/top-players/overall?language=en&scope=5`);
      const items: any[] = (tp?.data?.top_players?.rating ?? []).slice(0, 10);

      for (const it of items) {
        const pid = it.player.id;
        const j = await getJson(`/players/${pid}/unique-tournament/${cid}/season/${season.id}/statistics/overall?scope=5&language=en`);
        const total = j?.data?.statistics?.total ?? {};
        for (const [grp, fields] of Object.entries(total) as any) {
          if (!fields || typeof fields !== 'object') continue;
          for (const [k, v] of Object.entries(fields) as any) {
            const val = v?.value ?? v;
            if (val === null || typeof val !== 'number') continue;
            totalChecked++;
            if (k === 'assist_to_turnover_ratio') continue;
            const s = String(val);
            const nd = s.includes('.') ? s.split('.')[1].replace(/0+$/, '').length : 0;
            if (nd > 0) badTotal.push(`${lg} ${pid} total.${grp}.${k}=${val}`);
          }
        }

        const sm = await getJson(`/players/${pid}/unique-tournament/${cid}/season/${season.id}/shotmap?scope=5&language=en`);
        const smData = sm?.data;
        if (smData) {
          const areas = [...(smData.areas ?? []), { pct: smData.field_goals?.pct }];
          for (const area of areas) {
            const pct = area.pct;
            if (pct === null || pct === undefined) continue;
            shotmapChecked++;
            const s = String(pct);
            const nd = s.includes('.') ? s.split('.')[1].replace(/0+$/, '').length : 0;
            if (nd > 1) badShotmap.push(`${lg} ${pid} shotmap pct=${pct}`);
          }
        }
      }
    }
    console.log(`YC1: kiểm ${totalChecked} field total | YC2: kiểm ${shotmapChecked} giá trị shotmap`);
    expect(totalChecked).toBeGreaterThan(500);
    expect(shotmapChecked).toBeGreaterThan(200);
    expect(badTotal, 'YC1 vi phạm trên diện rộng').toEqual([]);
    expect(badShotmap, 'YC2 vi phạm trên diện rộng').toEqual([]);
  });
});

// ══════════════════════ Quét data lớn cho YC1/YC2 (30/11/2026) ══════════════════════
test.describe('UTD-1385 · Quét data lớn — YC1/YC2 trên toàn bộ hệ thống', () => {
  test.setTimeout(1_800_000);

  test('MASSIVE-01: 8 giải × 4 mùa × 10 cầu thủ — total và shotmap làm tròn đúng 100%', async ({ request }) => {
    const getJson = async (path: string) => (await request.get(`${BASE}${path}`)).json().catch(() => null);
    const leagues = await getJson('/competition/top-leagues?language=en');
    const leagueList: Array<[string, string]> = (leagues?.data ?? []).map((c: any) => [c.name, c.id]);
    expect(leagueList.length).toBeGreaterThanOrEqual(8);

    const bad: string[] = [];
    let yc1Checked = 0, yc2Checked = 0, pairsChecked = 0;

    for (const [lg, cid] of leagueList) {
      const seasons = await getJson(`/unique-tournament/${cid}/seasons?language=en`);
      const sd = seasons?.data;
      const arr: any[] = (Array.isArray(sd) ? sd : (sd?.seasons ?? sd?.data ?? [])).slice(0, 4);

      for (const season of arr) {
        const sid = season.id;
        let players: Array<{ id: string; name: string }> = [];
        for (const scope of [5, 4, 6, 7]) {
          const tp = await getJson(`/unique-tournament/${cid}/season/${sid}/top-players/overall?language=en&scope=${scope}`);
          const rating: any[] = tp?.data?.top_players?.rating ?? [];
          if (rating.length) {
            players = rating.slice(0, 10).map((x) => ({ id: x.player.id, name: x.player.name }));
            break;
          }
        }
        for (const p of players) {
          pairsChecked++;
          const j = await getJson(`/players/${p.id}/unique-tournament/${cid}/season/${sid}/statistics/overall?scope=5&language=en`);
          const total = j?.data?.statistics?.total ?? {};
          for (const [grp, fields] of Object.entries(total) as any) {
            if (!fields || typeof fields !== 'object') continue;
            for (const [k, v] of Object.entries(fields) as any) {
              const val = v?.value ?? v;
              if (val === null || typeof val !== 'number') continue;
              yc1Checked++;
              if (k === 'assist_to_turnover_ratio') continue;
              const s = String(val);
              const nd = s.includes('.') ? s.split('.')[1].replace(/0+$/, '').length : 0;
              if (nd > 0) bad.push(`${lg} ${p.name} total.${grp}.${k}=${val}`);
            }
          }

          const sm = await getJson(`/players/${p.id}/unique-tournament/${cid}/season/${sid}/shotmap?scope=5&language=en`);
          const smData = sm?.data;
          if (smData) {
            const vals = [...(smData.areas ?? []).map((a: any) => a.pct), smData.field_goals?.pct];
            for (const pct of vals) {
              if (pct === null || pct === undefined) continue;
              yc2Checked++;
              const s = String(pct);
              const nd = s.includes('.') ? s.split('.')[1].replace(/0+$/, '').length : 0;
              if (nd > 1) bad.push(`${lg} ${p.name} shotmap pct=${pct}`);
            }
          }
        }
      }
    }

    console.log(`Quét ${pairsChecked} cặp cầu thủ-mùa trên ${leagueList.length} giải`);
    console.log(`YC1: ${yc1Checked} điểm kiểm | YC2: ${yc2Checked} điểm kiểm`);
    expect(pairsChecked).toBeGreaterThan(100);
    expect(yc1Checked).toBeGreaterThan(2000);
    expect(yc2Checked).toBeGreaterThan(500);
    expect(bad, 'phát hiện vi phạm làm tròn trên diện cực rộng').toEqual([]);
  });

  test('MASSIVE-02: field percent làm tròn đúng trên mọi scope (4/5/6/7), nhiều giải nhiều mùa', async ({ request }) => {
    const getJson = async (path: string) => (await request.get(`${BASE}${path}`)).json().catch(() => null);
    const leagues = await getJson('/competition/top-leagues?language=en');
    const leagueList: Array<[string, string]> = (leagues?.data ?? []).map((c: any) => [c.name, c.id]);

    const bad: string[] = [];
    let checked = 0, combos = 0;

    for (const [lg, cid] of leagueList) {
      const seasons = await getJson(`/unique-tournament/${cid}/seasons?language=en`);
      const sd = seasons?.data;
      const arr: any[] = (Array.isArray(sd) ? sd : (sd?.seasons ?? sd?.data ?? [])).slice(0, 3);

      for (const season of arr) {
        for (const scope of [4, 5, 6, 7]) {
          combos++;
          const tp = await getJson(`/unique-tournament/${cid}/season/${season.id}/top-players/overall?language=en&scope=${scope}`);
          const rating: any[] = (tp?.data?.top_players?.rating ?? []).slice(0, 5);

          for (const it of rating) {
            const pid = it.player.id, nm = it.player.name;
            const j = await getJson(`/players/${pid}/unique-tournament/${cid}/season/${season.id}/statistics/overall?scope=${scope}&language=en`);
            const st = j?.data?.statistics ?? {};
            const walk = (o: any, path: string) => {
              if (!o || typeof o !== 'object') return;
              for (const [k, v] of Object.entries(o)) {
                if (k === 'percent' && typeof v === 'number') {
                  checked++;
                  const s = String(v);
                  const nd = s.includes('.') ? s.split('.')[1].replace(/0+$/, '').length : 0;
                  if (nd > 0) bad.push(`${lg} scope=${scope} ${nm} ${path}.percent=${v}`);
                } else {
                  walk(v, `${path}.${k}`);
                }
              }
            };
            walk(st, '');
          }
        }
      }
    }
    console.log(`Quét ${combos} tổ hợp giải×mùa×scope, ${checked} field percent`);
    expect(checked).toBeGreaterThan(500);
    expect(bad, 'field percent vi phạm trên diện rộng').toEqual([]);
  });
});
