/**
 * UOB-690 — [API][Popup Player] Bản đồ ném rổ
 *
 * Bug gốc (báo 23/11/2026):
 *   Doncic 9/20 — shotmap chỉ hiện 17 cú (8/17), thiếu 1 cú ném 2 điểm trúng ở Q2 05:23.
 *   API loại nhầm cú này vì toạ độ nằm ngay sau rổ.
 *
 *   Các trường hợp KHÔNG phải bug (đã xác minh trong ticket):
 *     Randle 9/20, Davis 16/26, Hunter 12/16 — dữ liệu đủ, chỉ là provider (Opta) ghi
 *     mọi cú sát rổ (layup, dunk) cùng một toạ độ nên chồng lên nhau thành 1 chấm.
 *
 * Endpoint (bắt qua network từ staging.uniscore.vn, Box Score -> chạm cầu thủ):
 *   GET /api/v2/basketball/event/{eventId}/players/{playerId}/shotmap
 *   GET /api/v2/basketball/event/{eventId}/lineups           (thống kê hits/shots)
 *   GET /api/v2/basketball/event/{eventId}/shotmap           (mức đội, có field `dropped`)
 *
 * Tiêu chí PASS: số cú ném trong shotmap phải BẰNG thống kê chính thức.
 *   shotmap.ALL.shots.length        === statistics.shots  (FGA)
 *   shotmap.ALL.shots.filter(made)  === statistics.hits   (FGM)
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const HOST = process.env.UOB690_HOST || 'https://opta-api.uniscore.vn';
const BASE = `${HOST}/api/v2/basketball`;

/** Các trận NBA dùng làm mẫu kiểm. */
const EVENTS = (process.env.UOB690_EVENTS || [
  'b44vv6x7tw50rxp', // Lakers vs Jazz 19/11 — có Luka Doncic
  'sybad7xe2e7pvhq', // Lakers vs Hornets 18/11
  '9zuz9mx47e65rm3', // Lakers vs Kings 21/11
  'hesv5mx9vxmywhu', // Lakers vs Jazz 24/11
].join(',')).split(',').filter(Boolean);

type P = { id: string; name: string; fga: number; fgm: number };

async function getJson(request: APIRequestContext, url: string) {
  const res = await request.get(url);
  if (!res.ok()) return null;
  try { return await res.json(); } catch { return null; }
}

/** Lấy cầu thủ + thống kê ném từ lineups. */
async function getPlayers(request: APIRequestContext, ev: string): Promise<P[]> {
  const lu = await getJson(request, `${BASE}/event/${ev}/lineups?language=en`);
  const out: P[] = [];
  const walk = (o: any) => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (o && typeof o === 'object') {
      const id = o.id ?? o.player_id ?? o.player?.id;
      const name = o.name ?? o.player?.name;
      const st = o.statistics ?? o.stats;
      if (id && name && st && typeof st === 'object' && 'shots' in st) {
        out.push({ id, name, fga: st.shots, fgm: st.hits });
      }
      Object.values(o).forEach(walk);
    }
  };
  walk(lu?.data);
  return out;
}

async function getShots(request: APIRequestContext, ev: string, pid: string) {
  const sm = await getJson(request, `${BASE}/event/${ev}/players/${pid}/shotmap?language=en`);
  const all = (sm?.data?.periods ?? []).find((x: any) => x.period === 'ALL');
  const shots: any[] = all?.shots ?? [];
  return { total: shots.length, made: shots.filter((s) => s.made).length, shots };
}

test.describe('UOB-690 · Shotmap cầu thủ đủ số cú ném', () => {
  test.setTimeout(300_000);

  for (const ev of EVENTS) {
    test(`SM-01 [${ev}]: mọi cầu thủ có shotmap khớp thống kê`, async ({ request }) => {
      const players = await getPlayers(request, ev);
      expect(players.length, `trận ${ev} không lấy được lineups`).toBeGreaterThan(0);

      const bad: string[] = [];
      let checked = 0;

      for (const p of players) {
        if (!p.fga) continue; // không ném thì bỏ qua
        const { total, made } = await getShots(request, ev, p.id);
        checked++;
        if (total !== p.fga || made !== p.fgm) {
          bad.push(`${p.name}: shotmap ${made}/${total} ≠ stats ${p.fgm}/${p.fga} (thiếu ${p.fga - total})`);
        }
      }

      console.log(`${ev}: kiểm ${checked} cầu thủ có ném, lệch ${bad.length}`);
      expect(checked, 'phải có cầu thủ để kiểm').toBeGreaterThan(0);
      expect(bad, 'shotmap thiếu cú ném — API đang loại nhầm (bug UOB-690 tái phát)').toEqual([]);
    });
  }
});

test.describe('UOB-690 · Không loại cú ném ở mức đội', () => {
  test.setTimeout(180_000);

  for (const ev of EVENTS) {
    test(`SM-02 [${ev}]: dropped = 0 và tổng areas khớp attempted`, async ({ request }) => {
      const sm = await getJson(request, `${BASE}/event/${ev}/shotmap?language=en`);
      const d = sm?.data;
      expect(d, `trận ${ev} không có shotmap`).toBeTruthy();

      // dropped = số cú ném bị API loại bỏ. Phải bằng 0.
      expect(d.dropped, `API loại ${d.dropped} cú ném — bug UOB-690`).toBe(0);

      for (const side of ['home', 'away'] as const) {
        const all = d[side]?.by_period?.ALL;
        if (!all) continue;
        const attempted = all.field_goals?.attempted ?? 0;
        // mỗi area có {area, made, attempted, pct, points}
        const fromAreas = (all.areas ?? []).reduce((s: number, a: any) => s + (a.attempted ?? 0), 0);
        const madeFromAreas = (all.areas ?? []).reduce((s: number, a: any) => s + (a.made ?? 0), 0);
        expect(fromAreas, `${side}: tổng attempted từ areas (${fromAreas}) ≠ field_goals.attempted (${attempted})`).toBe(attempted);
        expect(madeFromAreas, `${side}: tổng made từ areas ≠ field_goals.made`).toBe(all.field_goals?.made ?? 0);
      }
    });
  }
});

test.describe('UOB-690 · Chất lượng dữ liệu toạ độ', () => {
  test.setTimeout(180_000);

  test('SM-03: mỗi cú ném có đủ x, y, made, period, clock', async ({ request }) => {
    const ev = EVENTS[0];
    const players = await getPlayers(request, ev);
    const withShots = players.filter((p) => p.fga > 0).slice(0, 8);

    for (const p of withShots) {
      const { shots } = await getShots(request, ev, p.id);
      for (const s of shots) {
        expect(typeof s.x, `${p.name}: x không phải số`).toBe('number');
        expect(typeof s.y, `${p.name}: y không phải số`).toBe('number');
        expect(typeof s.made, `${p.name}: made không phải boolean`).toBe('boolean');
        expect(s.period, `${p.name}: thiếu period`).toBeTruthy();
        expect(s.clock, `${p.name}: thiếu clock`).toBeTruthy();
      }
    }
  });

  test('SM-04: tổng cú ném các quarter = cú ném ALL', async ({ request }) => {
    const ev = EVENTS[0];
    const players = await getPlayers(request, ev);
    for (const p of players.filter((x) => x.fga > 0).slice(0, 10)) {
      const sm = await getJson(request, `${BASE}/event/${ev}/players/${p.id}/shotmap?language=en`);
      const periods: any[] = sm?.data?.periods ?? [];
      const all = periods.find((x) => x.period === 'ALL')?.shots?.length ?? 0;
      const sum = periods.filter((x) => x.period !== 'ALL')
                         .reduce((s, x) => s + (x.shots?.length ?? 0), 0);
      expect(sum, `${p.name}: tổng quarter (${sum}) ≠ ALL (${all})`).toBe(all);
    }
  });
});
