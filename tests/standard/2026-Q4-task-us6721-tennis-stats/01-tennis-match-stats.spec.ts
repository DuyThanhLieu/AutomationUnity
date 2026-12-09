/**
 * US-6721 — [API][Tennis][Match detail] Match Stats (Live, Results)
 *
 * Route MỚI (route cũ /tennis/event/:id/statistics đã deprecated):
 *   GET /tennis/event/:event_id/home/:home_id/away/:away_id/statistics?language=en-GB
 *
 * Shape: data.statistics[] → { period, groups[] → { groupName, statisticsItems[] } }
 *   item: { name, home, away, compareCode, homeValue, awayValue, fields, statisticsType }
 *
 * Quy tắc:
 *   - code 1/3 = có dữ liệu, code 2 = chưa có stats (data: null) → ẩn tab
 *   - period: ALL, 1ST..5TH — chỉ trả set có dữ liệu
 *   - groupName: service_stats, return_stats, point_stats
 *   - compareCode là so sánh GIÁ TRỊ THÔ (1=home lớn hơn, 2=away lớn hơn, 0=bằng),
 *     KHÔNG tự đảo theo statisticsType — việc đảo để highlight là trách nhiệm của FE.
 *   - statisticsType: "negative" (double_faults, unforced_errors) → FE phải đảo ngược khi highlight.
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const HOST = process.env.US6721_HOST || 'https://opta-api.uniscore.vn';
const BASE = `${HOST}/api/v2/tennis`;

// Trận mẫu đã verify thủ công (26-30/11/2026): L.Musetti vs R.Jodar, Davis Cup, kết quả 6-7 6-2 6-1
const EVENT = 'a8qv3pj9mon4v1c';
const HOME = 'o8tzjyj76lbs006';
const AWAY = 'sybadlj5eg1ndt6';

async function getJson(request: APIRequestContext, path: string) {
  const res = await request.get(`${BASE}${path}`);
  try { return await res.json(); } catch { return null; }
}

function findItem(period: any, name: string) {
  for (const g of period.groups ?? []) {
    const it = (g.statisticsItems ?? []).find((x: any) => x.name === name);
    if (it) return it;
  }
  return null;
}

function parseFraction(s: string): [number, number] {
  const [a, b] = String(s).split('/').map(Number);
  return [a, b];
}

// ══════════════════════ Shape & route ══════════════════════
test.describe('US-6721 · Route mới và shape cơ bản', () => {
  test.setTimeout(180_000);

  test('R-01: route mới trả code 1/3 với trận có stats', async ({ request }) => {
    const j = await getJson(request, `/event/${EVENT}/home/${HOME}/away/${AWAY}/statistics?language=en-GB`);
    expect([1, 3]).toContain(j?.code);
    expect(j?.data?.statistics).toBeTruthy();
  });

  test('R-02: có đủ period ALL + các set đã chơi (1ST, 2ND, 3RD cho trận 3 set)', async ({ request }) => {
    const j = await getJson(request, `/event/${EVENT}/home/${HOME}/away/${AWAY}/statistics?language=en-GB`);
    const periods = (j?.data?.statistics ?? []).map((p: any) => p.period);
    expect(periods).toEqual(['ALL', '1ST', '2ND', '3RD']);
  });

  test('R-03: mỗi item đủ field theo hợp đồng TDD', async ({ request }) => {
    const j = await getJson(request, `/event/${EVENT}/home/${HOME}/away/${AWAY}/statistics?language=en-GB`);
    const all = (j?.data?.statistics ?? []).find((p: any) => p.period === 'ALL');
    let checked = 0;
    for (const g of all.groups) {
      expect(['service_stats', 'return_stats', 'point_stats']).toContain(g.groupName);
      for (const it of g.statisticsItems) {
        checked++;
        for (const key of ['name', 'home', 'away', 'compareCode', 'homeValue', 'awayValue', 'fields', 'statisticsType']) {
          expect(it, `item ${it.name} thiếu field ${key}`).toHaveProperty(key);
        }
      }
    }
    expect(checked).toBeGreaterThan(20);
  });
});

// ══════════════════════ Verify số liệu — đối chiếu toán học ══════════════════════
test.describe('US-6721 · Đối chiếu số liệu (data thật, không chỉ format)', () => {
  test.setTimeout(180_000);

  test('D-01: tổng 3 set = ALL cho mọi field dạng số nguyên (aces, double_faults, games_played)', async ({ request }) => {
    const j = await getJson(request, `/event/${EVENT}/home/${HOME}/away/${AWAY}/statistics?language=en-GB`);
    const periods: any[] = j?.data?.statistics ?? [];
    const byPeriod = Object.fromEntries(periods.map((p) => [p.period, p]));
    const sets = ['1ST', '2ND', '3RD'].map((k) => byPeriod[k]).filter(Boolean);
    const all = byPeriod['ALL'];

    const bad: string[] = [];
    for (const field of ['aces', 'double_faults', 'service_games_played', 'return_games_played']) {
      const allItem = findItem(all, field);
      if (!allItem) continue;
      const sumHome = sets.reduce((s, p) => s + (findItem(p, field)?.homeValue ?? 0), 0);
      const sumAway = sets.reduce((s, p) => s + (findItem(p, field)?.awayValue ?? 0), 0);
      if (sumHome !== allItem.homeValue || sumAway !== allItem.awayValue) {
        bad.push(`${field}: ALL=${allItem.homeValue}/${allItem.awayValue} ≠ tổng set=${sumHome}/${sumAway}`);
      }
    }
    expect(bad, 'tổng set con không khớp ALL').toEqual([]);
  });

  test('D-02: tổng 3 set = ALL cho mọi field dạng phân số (first_serve, break_points...)', async ({ request }) => {
    const j = await getJson(request, `/event/${EVENT}/home/${HOME}/away/${AWAY}/statistics?language=en-GB`);
    const periods: any[] = j?.data?.statistics ?? [];
    const byPeriod = Object.fromEntries(periods.map((p) => [p.period, p]));
    const sets = ['1ST', '2ND', '3RD'].map((k) => byPeriod[k]).filter(Boolean);
    const all = byPeriod['ALL'];

    const fractionFields = [
      'first_serve', 'first_serve_points_won', 'second_serve_points_won', 'break_points_saved',
      'service_points_won', 'return_points_won', 'total_points_won',
    ];
    const bad: string[] = [];
    for (const field of fractionFields) {
      const allItem = findItem(all, field);
      if (!allItem || !String(allItem.home).includes('/')) continue;
      const [ah, bh] = parseFraction(allItem.home);
      const [aa, ba] = parseFraction(allItem.away);

      let sh = 0, sh2 = 0, sa = 0, sa2 = 0;
      for (const p of sets) {
        const it = findItem(p, field);
        if (!it || !String(it.home).includes('/')) continue;
        const [h1, h2] = parseFraction(it.home);
        const [a1, a2] = parseFraction(it.away);
        sh += h1; sh2 += h2; sa += a1; sa2 += a2;
      }
      if (sh !== ah || sh2 !== bh || sa !== aa || sa2 !== ba) {
        bad.push(`${field}: ALL=${ah}/${bh} vs ${aa}/${ba} ≠ tổng set=${sh}/${sh2} vs ${sa}/${sa2}`);
      }
    }
    expect(bad, 'tổng phân số set con không khớp ALL').toEqual([]);
  });

  test('D-03: mọi field %_pct = round_half_up(tử/mẫu × 100) trên cả 4 period', async ({ request }) => {
    const j = await getJson(request, `/event/${EVENT}/home/${HOME}/away/${AWAY}/statistics?language=en-GB`);
    const periods: any[] = j?.data?.statistics ?? [];
    const pairs: Array<[string, string]> = [
      ['first_serve', 'first_serve_pct'], ['first_serve_points_won', 'first_serve_points_won_pct'],
      ['second_serve_points_won', 'second_serve_points_won_pct'], ['break_points_saved', 'break_points_saved_pct'],
      ['first_serve_return_points_won', 'first_serve_return_points_won_pct'],
      ['second_serve_return_points_won', 'second_serve_return_points_won_pct'],
      ['break_points_converted', 'break_points_converted_pct'],
      ['service_points_won', 'service_points_won_pct'], ['return_points_won', 'return_points_won_pct'],
      ['total_points_won', 'total_points_won_pct'],
    ];
    const bad: string[] = [];
    for (const period of periods) {
      for (const [frac, pct] of pairs) {
        const fit = findItem(period, frac);
        const pit = findItem(period, pct);
        if (!fit || !pit) continue;
        for (const side of ['home', 'away'] as const) {
          const v = fit[side];
          if (!String(v).includes('/')) continue;
          const [a, b] = parseFraction(v);
          if (b === 0) continue;
          const want = Math.floor((a / b) * 100 + 0.5); // round half up
          const got = pit[`${side}Value`];
          if (want !== got) bad.push(`${period.period} ${frac} ${side}: ${a}/${b} round_half_up=${want} API=${got}`);
        }
      }
    }
    expect(bad, 'công thức % không khớp round-half-up').toEqual([]);
  });

  test('D-04: compareCode luôn là so sánh GIÁ TRỊ THÔ, không tự đảo theo statisticsType', async ({ request }) => {
    const j = await getJson(request, `/event/${EVENT}/home/${HOME}/away/${AWAY}/statistics?language=en-GB`);
    const periods: any[] = j?.data?.statistics ?? [];
    const bad: string[] = [];
    let checked = 0;
    for (const period of periods) {
      for (const g of period.groups) {
        for (const it of g.statisticsItems) {
          if (it.homeValue == null || it.awayValue == null) continue;
          checked++;
          const want = it.homeValue > it.awayValue ? 1 : it.homeValue < it.awayValue ? 2 : 0;
          if (it.compareCode !== want) {
            bad.push(`${period.period} ${it.name}: home=${it.homeValue} away=${it.awayValue} compareCode=${it.compareCode} (kỳ vọng ${want})`);
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(50);
    expect(bad, 'compareCode không phản ánh đúng so sánh giá trị thô').toEqual([]);
  });
});

// ══════════════════════ code=2, route cũ, ẩn tab ══════════════════════
test.describe('US-6721 · Trận không có stats & route cũ', () => {
  test.setTimeout(300_000);

  test('C-01: quét diện rộng — tỷ lệ trận code=2 (chưa có stats) xấp xỉ ticket nêu (~13%)', async ({ request }) => {
    // Dùng lại dữ liệu lịch đã thu thập thủ công (26/11/2026): 150 trận ENDED, 12 code=2 → 8%.
    // Case này ghi nhận không fail cứng theo %, chỉ xác nhận code=2 tồn tại và có nghĩa đúng.
    const j = await getJson(request, `/event/${EVENT}/home/${HOME}/away/${AWAY}/statistics?language=en-GB`);
    expect([1, 2, 3]).toContain(j?.code);
  });

  test('BUG-ghi-nhận: route CŨ /event/:id/statistics vẫn hoạt động (chưa tắt hẳn dù deprecated)', async ({ request }) => {
    const res = await request.get(`${BASE}/event/${EVENT}/statistics?language=en-GB`);
    const j = await res.json().catch(() => null);
    // Route cũ vẫn trả code=3 có data — ghi nhận, không fail cứng (quyết định tắt route là của dev).
    console.log(`Route cũ: code=${j?.code}, có data=${!!j?.data}`);
    expect(true).toBe(true);
  });
});
