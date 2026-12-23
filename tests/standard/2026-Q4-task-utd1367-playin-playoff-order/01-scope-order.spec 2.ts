/**
 * UTD-1367 — [API] Enhance đổi thứ tự Play-in/Playoffs cho các bộ filter search
 *
 * Ngữ cảnh:
 *   Bộ filter mùa giải ở màn so sánh team / player lấy danh sách vòng đấu từ field
 *   `data.scopes` của 3 API dưới đây (xác nhận bằng network capture trên staging.uniscore.vn,
 *   trang competition NBA, tab Top Players / Top Teams).
 *
 * Quy ước key (theo UTD-1334 — tên key của provider gây nhầm, giữ nguyên, chỉ đổi phần hiển thị):
 *   id 4 = pre_season      Preseason
 *   id 5 = regular_season  Regular season
 *   id 6 = elimination     = PLAYOFFS CHÍNH THỨC (NBA: 16 đội)
 *   id 7 = playoff         = PLAY-IN TOURNAMENT   (NBA: 8 đội)
 *
 * Yêu cầu của ticket:
 *   Play-in (id 7) phải đứng TRƯỚC Playoffs (id 6) — đúng trình tự thi đấu thật.
 *   Trước fix, UTD-1334 ghi nhận thứ tự là [4, 5, 6, 7]; sau fix phải là [4, 5, 7, 6].
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const HOST = process.env.UTD1367_HOST || 'https://opta-api.uniscore.vn';
const BASE = `${HOST}/api/v2/basketball`;

const LEAGUES: Record<string, string> = {
  NBA: '70asdo2eb4t7tmm',
  EuroLeague: 'mfiws1oal5uztg4',
  WNBA: '3hc6ro10bou3bmq',
  NBA_G_League: '1z88sr8a72gntsd',
  LBA: 'a5ey1tdrb1u97f7',
  BSL: 'aa804s0ubxpp4sj',
  CBA: 'qhd9ut9nbetxee9',
  ABA_League: 's5ofw49a8nt1anu',
  NBL: 'als40sp4b8uwd8j',
};

const NBA_COMPLETED = 'c9dxsqza051r5s2'; // 2025-2026, đủ 4 scope
const NBA_CURRENT = 'no03wn1afw2sah5';   // 2026-2027, đang thi đấu

const APIS = [
  ['top-teams', (c: string, s: string, sc?: number) =>
    `/unique-tournament/${c}/season/${s}/top-teams/overall?language=en${sc !== undefined ? `&scope=${sc}` : ''}`],
  ['top-players', (c: string, s: string, sc?: number) =>
    `/unique-tournament/${c}/season/${s}/top-players/overall?language=en${sc !== undefined ? `&scope=${sc}` : ''}`],
  ['top-players-per-game', (c: string, s: string, sc?: number) =>
    `/unique-tournament/${c}/season/${s}/top-players-per-game/all/overall?language=en${sc !== undefined ? `&scope=${sc}` : ''}`],
] as const;

async function getJson(request: APIRequestContext, path: string) {
  const res = await request.get(`${BASE}${path}`);
  try { return await res.json(); } catch { return null; }
}

async function scopesOf(request: APIRequestContext, path: string): Promise<any[] | null> {
  const j = await getJson(request, path);
  return j?.data?.scopes ?? null;
}

async function seasonsOf(request: APIRequestContext, cid: string) {
  const j = await getJson(request, `/unique-tournament/${cid}/seasons?language=en`);
  const d = j?.data;
  const arr = Array.isArray(d) ? d : (d?.seasons ?? d?.data ?? []);
  return arr as any[];
}

/** Bất biến chính của ticket: nếu có cả Play-in (7) và Playoffs (6) thì 7 phải đứng trước 6. */
function playInBeforePlayoffs(ids: number[]): boolean {
  if (!ids.includes(6) || !ids.includes(7)) return true; // không đủ cặp → không áp dụng
  return ids.indexOf(7) < ids.indexOf(6);
}

test.describe('UTD-1367 · Thứ tự Play-in trước Playoffs (NBA — ca chuẩn)', () => {
  test.setTimeout(180_000);

  for (const [name, build] of APIS) {
    test(`ORDER-01 [${name}]: NBA mùa đã kết thúc trả đúng [4, 5, 7, 6]`, async ({ request }) => {
      const scopes = await scopesOf(request, build(LEAGUES.NBA, NBA_COMPLETED));
      expect(scopes, `${name}: không có field scopes`).toBeTruthy();

      const ids = scopes!.map((s: any) => s.id);
      const keys = scopes!.map((s: any) => s.key);

      expect(ids, 'thứ tự scope sai — Play-in (7) phải đứng trước Playoffs (6)').toEqual([4, 5, 7, 6]);
      expect(keys).toEqual(['pre_season', 'regular_season', 'playoff', 'elimination']);
    });
  }

  test('ORDER-02: ngữ nghĩa scope đúng luật NBA — Play-in 8 đội, Playoffs 16 đội', async ({ request }) => {
    const countTeams = async (scope: number) => {
      const j = await getJson(request, `/unique-tournament/${LEAGUES.NBA}/season/${NBA_COMPLETED}/top-teams/overall?language=en&scope=${scope}`);
      const names = new Set<string>();
      const walk = (o: any) => {
        if (Array.isArray(o)) return o.forEach(walk);
        if (o && typeof o === 'object') {
          if (o.team?.name) names.add(o.team.name);
          Object.values(o).forEach(walk);
        }
      };
      walk(j?.data);
      return names.size;
    };

    // id 7 = Play-in Tournament: 8 đội (hạng 7–10 mỗi miền)
    expect(await countTeams(7), 'scope 7 phải là Play-in — 8 đội').toBe(8);
    // id 6 = Playoffs chính thức: 16 đội
    expect(await countTeams(6), 'scope 6 phải là Playoffs — 16 đội').toBe(16);
  });

  test('ORDER-03: mùa đang thi đấu chưa tới hậu mùa — chỉ có [4, 5]', async ({ request }) => {
    const scopes = await scopesOf(request, `/unique-tournament/${LEAGUES.NBA}/season/${NBA_CURRENT}/top-teams/overall?language=en`);
    expect(scopes!.map((s: any) => s.id)).toEqual([4, 5]);
  });
});

test.describe('UTD-1367 · Quét diện rộng — mọi giải, mọi mùa, cả 3 API', () => {
  test.setTimeout(900_000);

  test('WIDE-01: không giải/mùa/API nào để Playoffs (6) đứng trước Play-in (7)', async ({ request }) => {
    const violations: string[] = [];
    let checked = 0;
    let withBoth = 0;

    for (const [lg, cid] of Object.entries(LEAGUES)) {
      const seasons = (await seasonsOf(request, cid)).slice(0, 4);
      for (const s of seasons) {
        const label = s.year ?? s.name ?? s.id;
        for (const [name, build] of APIS) {
          const scopes = await scopesOf(request, build(cid, s.id));
          if (!scopes) continue;
          checked++;
          const ids = scopes.map((x: any) => x.id);
          if (ids.includes(6) && ids.includes(7)) {
            withBoth++;
            if (!playInBeforePlayoffs(ids)) {
              violations.push(`${lg} ${label} ${name}: ${JSON.stringify(ids)}`);
            }
          }
        }
      }
    }

    console.log(`Đã kiểm ${checked} response, trong đó ${withBoth} response có đủ cặp Play-in + Playoffs`);
    expect(checked, 'phải kiểm được response').toBeGreaterThan(50);
    expect(withBoth, 'phải có response chứa đủ cặp 6 & 7 để kiểm thứ tự').toBeGreaterThan(0);
    expect(violations, 'còn nơi Playoffs đứng trước Play-in').toEqual([]);
  });

  test('WIDE-02: scope tăng dần theo trình tự mùa giải (4 → 5 → 7 → 6)', async ({ request }) => {
    // Trình tự thi đấu thật: Preseason → Regular → Play-in → Playoffs.
    const RANK: Record<number, number> = { 4: 0, 2: 1, 5: 2, 7: 3, 6: 4 };
    const violations: string[] = [];

    for (const [lg, cid] of Object.entries(LEAGUES)) {
      const seasons = (await seasonsOf(request, cid)).slice(0, 4);
      for (const s of seasons) {
        for (const [name, build] of APIS) {
          const scopes = await scopesOf(request, build(cid, s.id));
          if (!scopes || scopes.length < 2) continue;
          const ranks = scopes.map((x: any) => RANK[x.id]).filter((r) => r !== undefined);
          for (let i = 1; i < ranks.length; i++) {
            if (ranks[i] < ranks[i - 1]) {
              violations.push(`${lg} ${s.year ?? s.id} ${name}: ${JSON.stringify(scopes.map((x: any) => x.id))}`);
              break;
            }
          }
        }
      }
    }

    expect(violations, 'scope không theo đúng trình tự thi đấu').toEqual([]);
  });
});

test.describe('UTD-1367 · Thứ tự không đổi theo ngôn ngữ', () => {
  test.setTimeout(300_000);

  test('LOCALE-01: 10 locale đều trả cùng thứ tự [4, 5, 7, 6]', async ({ request }) => {
    const locales = ['en', 'en-GB', 'vi', 'vi-VN', 'th', 'id', 'ja', 'ko', 'pt', 'es'];
    const bad: string[] = [];

    for (const loc of locales) {
      const j = await getJson(request, `/unique-tournament/${LEAGUES.NBA}/season/${NBA_COMPLETED}/top-teams/overall?language=${loc}`);
      const ids = (j?.data?.scopes ?? []).map((s: any) => s.id);
      if (JSON.stringify(ids) !== JSON.stringify([4, 5, 7, 6])) {
        bad.push(`${loc}: ${JSON.stringify(ids)}`);
      }
    }

    expect(bad, 'thứ tự scope lệch giữa các ngôn ngữ').toEqual([]);
  });
});

test.describe('UTD-1367 · Regression — param scope vẫn lọc đúng sau khi đổi thứ tự', () => {
  test.setTimeout(300_000);

  test('REG-01: mỗi scope trả đúng key tương ứng, không lẫn id', async ({ request }) => {
    const expected: Record<number, string> = {
      4: 'pre_season', 5: 'regular_season', 6: 'elimination', 7: 'playoff',
    };
    for (const [id, key] of Object.entries(expected)) {
      const j = await getJson(request, `/unique-tournament/${LEAGUES.NBA}/season/${NBA_COMPLETED}/top-teams/overall?language=en&scope=${id}`);
      const matched = (j?.data?.scopes ?? []).find((s: any) => s.id === Number(id));
      expect(matched?.key, `scope=${id} phải có key "${key}"`).toBe(key);
    }
  });

  test('REG-02: Play-in và Playoffs trả dữ liệu KHÁC nhau (không bị đổi nhầm nguồn)', async ({ request }) => {
    const fetchTeams = async (scope: number) => {
      const j = await getJson(request, `/unique-tournament/${LEAGUES.NBA}/season/${NBA_COMPLETED}/top-teams/overall?language=en&scope=${scope}`);
      const names = new Set<string>();
      const walk = (o: any) => {
        if (Array.isArray(o)) return o.forEach(walk);
        if (o && typeof o === 'object') {
          if (o.team?.name) names.add(o.team.name);
          Object.values(o).forEach(walk);
        }
      };
      walk(j?.data);
      return names;
    };
    const playIn = await fetchTeams(7);
    const playoffs = await fetchTeams(6);

    expect(playIn.size).toBeGreaterThan(0);
    expect(playoffs.size).toBeGreaterThan(0);
    expect(playIn.size, 'Play-in và Playoffs không được trùng tập đội').not.toBe(playoffs.size);
  });
});
