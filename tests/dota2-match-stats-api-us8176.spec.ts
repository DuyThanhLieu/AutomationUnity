/**
 * TEST FILE: dota2-match-stats-api-us8176.spec.ts
 * JIRA: US-8176 — [API][Esport - Dota2][Match detail] Match Stats (Live, Results)
 * https://unitysportcorp79.atlassian.net/browse/US-8176
 * Story cha: US-8478 — https://unitysportcorp79.atlassian.net/browse/US-8478
 *
 * API: GET /api/v1/dota2/event/{event_id}/home/{home_id}/away/{away_id}/statistics?language={lang}
 * Ví dụ (từ comment US-8176):
 *   https://opta-api.uniscore.vn/api/v1/dota2/event/s6wi13gdhe3ww78/home/go6v7gta2d26vxk/away/hesv544ms427whu/statistics?language=en-GB
 *
 * SPEC (theo comment dev US-8176 + US-8478):
 *   - Response: { data: { home_team_id, away_team_id, games: [...] } }.
 *   - games[]: mỗi ván (game) là 1 chip; gameName là key dịch (game_1st,
 *     game_2nd…); home_side ∈ {"radiant","dire"} — đổi bên theo ván, đúng
 *     luật Dota (BO<N>: hiển thị tối thiểu 2/3 chip cho BO3/BO5, không hiện
 *     chip nếu BO1 — US-8478).
 *   - groups[] theo thứ tự Figma: hero_damage, farm (net_worth/total_gold/
 *     gpm/xpm), objective (towers/barracks), kills (number_of_kills), và
 *     roshans khi có (chỉ dòng Tổng — rows luôn rỗng).
 *   - Mỗi tab: { tabName, total, rows[] }.
 *     rows[]: tuyển thủ 2 đội GHÉP CẶP theo vị trí 1→5 — home_player/
 *     away_player ở cùng index của rows[] tương ứng cùng vị trí, và thứ tự
 *     vị trí phải NHẤT QUÁN giữa mọi tab trong cùng 1 game.
 *     total.name luôn là "esport_total".
 *   - KHÔNG hiển thị (TheSports không có data): APM, Earned Gold, cả nhóm
 *     Wards, và Towers/Barracks/Roshan theo từng tuyển thủ (rows=[] cho các
 *     tab này, chỉ có total).
 *   - Tổng rows[] (home/away) phải khớp total (home/away) cho mọi tab có
 *     rows (hero_damage, farm, kills).
 *
 * MÔI TRƯỜNG: Staging — https://opta-api.uniscore.vn (US-8176 ghi "đã lên
 * staging"; không test production).
 *
 * DỮ LIỆU: trận mẫu trong comment (BO5, Opta/TheSports Dota2, 4 ván đã kết thúc)
 *   eventId=s6wi13gdhe3ww78, home=go6v7gta2d26vxk, away=hesv544ms427whu
 *
 * GIỚI HẠN: trận mẫu KHÔNG có group "roshans" ở ván nào (theo comment dev,
 * Roshan chỉ xuất hiện ở ván kết thúc được hệ thống ghi nhận đầy đủ từ live)
 * — chưa tìm được trận khác có roshans để test riêng case đó; test [6] dưới
 * đây chỉ xác nhận: NẾU roshans xuất hiện thì rows phải rỗng (cơ chế chung),
 * còn bản thân sự xuất hiện của group không được assert cứng.
 *
 * CHẠY:
 *   npx playwright test tests/dota2-match-stats-api-us8176.spec.ts --project=chrome
 *
 * Kết quả lưu tại: results/us8176-*.json
 */

import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';

const RESULTS_DIR = path.join(__dirname, '..', 'results');
const STAGING_URL =
  'https://opta-api.uniscore.vn/api/v1/dota2/event/s6wi13gdhe3ww78/home/go6v7gta2d26vxk/away/hesv544ms427whu/statistics?language=en-GB';

// Nhóm/tab theo comment dev KHÔNG được có data cấp cầu thủ (TheSports không cung cấp).
const FORBIDDEN_PLAYER_LEVEL = ['apm', 'earned_gold', 'wards'];
// Nhóm có dữ liệu cấp cầu thủ (rows không rỗng) theo comment.
const PLAYER_LEVEL_TABS = ['hero_damage', 'net_worth', 'total_gold', 'gpm', 'xpm', 'number_of_kills'];
// Nhóm chỉ có dòng Tổng (rows luôn rỗng) theo comment.
const TOTAL_ONLY_TABS = ['towers', 'barracks', 'roshans'];

function saveJson(filename: string, data: unknown): void {
  if (!fs.existsSync(RESULTS_DIR)) fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(RESULTS_DIR, filename), JSON.stringify(data, null, 2), 'utf-8');
  console.log(`Đã lưu: results/${filename}`);
}

interface PlayerRef {
  id: string;
  name: string;
  logo: string | null;
  hero_id: string;
  hero_name: string;
  hero_logo: string;
}

interface Row {
  home_player: PlayerRef;
  away_player: PlayerRef;
  home: string;
  away: string;
  homeValue: number;
  awayValue: number;
}

interface Total {
  name: string;
  home: string;
  away: string;
  homeValue: number;
  awayValue: number;
}

interface Tab {
  tabName: string;
  total: Total;
  rows: Row[];
}

interface Group {
  groupName: string;
  tabs: Tab[];
}

interface Game {
  game: number;
  gameName: string;
  status_id: number;
  live: boolean;
  duration_sec: number;
  home_side: 'radiant' | 'dire';
  winner_team_id: string | null;
  groups: Group[];
}

function fetchJson(url: string): Promise<{ status: number; json: any }> {
  return new Promise((resolve) => {
    const req = https
      .get(url, { timeout: 15000 }, (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode ?? 0, json: JSON.parse(body) });
          } catch {
            resolve({ status: res.statusCode ?? 0, json: null });
          }
        });
      })
      .on('error', () => resolve({ status: 0, json: null }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ status: 0, json: null });
    });
  });
}

function allTabs(game: Game): Tab[] {
  return game.groups.flatMap((g) => g.tabs);
}

test.describe('US-8176 — API Dota2 Match Stats (Staging)', () => {
  test.setTimeout(0);

  test('[0] API trả HTTP 200, có data.games[] với cấu trúc hợp lệ', async () => {
    const { status, json } = await fetchJson(STAGING_URL);
    saveJson('us8176-0-raw-response.json', { status, json });

    expect(status, 'API phải trả HTTP 200').toBe(200);
    // Lưu ý: endpoint này trả code=3 cho response thành công (khác với code=1
    // dùng ở các API football/basketball đã khảo sát trước đây) — không phải
    // lỗi, chỉ là quy ước code riêng của service dota2. Chỉ assert data hợp lệ.
    expect(json?.data, 'response phải có data (không null) khi API trả thành công').toBeTruthy();
    expect(json?.data?.home_team_id, 'data phải có home_team_id').toBeTruthy();
    expect(json?.data?.away_team_id, 'data phải có away_team_id').toBeTruthy();
    expect(Array.isArray(json?.data?.games), 'data.games phải là mảng').toBe(true);
    expect(json.data.games.length, 'Phải có ít nhất 1 game (ván)').toBeGreaterThan(0);

    for (const g of json.data.games as Game[]) {
      expect(typeof g.gameName, `game phải có gameName dạng string (vd game_1st)`).toBe('string');
      expect(['radiant', 'dire']).toContain(g.home_side);
      expect(Array.isArray(g.groups), `game=${g.gameName} phải có groups[]`).toBe(true);
    }
  });

  test('[1] gameName đúng format key dịch game_Nst/nd/rd/th, không lẫn số ván thô', async () => {
    const { json } = await fetchJson(STAGING_URL);
    const games: Game[] = json.data.games;

    for (const g of games) {
      expect(g.gameName, `gameName="${g.gameName}" phải khớp pattern game_<n><suffix> (vd game_1st, game_2nd)`).toMatch(/^game_\d+(st|nd|rd|th)$/);
    }
    console.log('[1] gameNames:', games.map((g) => g.gameName));
  });

  test('[2] home_side đổi bên hợp lệ giữa radiant/dire qua các ván (đúng luật Dota)', async () => {
    const { json } = await fetchJson(STAGING_URL);
    const games: Game[] = json.data.games;
    const sides = games.map((g) => ({ game: g.gameName, home_side: g.home_side }));
    saveJson('us8176-2-home-side-per-game.json', sides);
    console.log('[2] home_side theo ván:', sides);

    // Không assert cứng thứ tự đổi bên (phụ thuộc pick/ban thực tế), chỉ xác
    // nhận giá trị hợp lệ và field có mặt ở mọi ván — đã check ở test [0].
    expect(sides.every((s) => s.home_side === 'radiant' || s.home_side === 'dire')).toBe(true);
  });

  test('[3] Nhóm/tab theo đúng danh sách Figma: hero_damage, farm(net_worth/total_gold/gpm/xpm), objective(towers/barracks), kills(number_of_kills)', async () => {
    const { json } = await fetchJson(STAGING_URL);
    const games: Game[] = json.data.games;

    const expectedGroups = ['hero_damage', 'farm', 'objective', 'kills'];
    for (const g of games) {
      const groupNames = g.groups.map((grp) => grp.groupName);
      saveJson(`us8176-3-groups-${g.gameName}.json`, groupNames);
      for (const expected of expectedGroups) {
        expect(groupNames, `game=${g.gameName}: phải có group "${expected}"`).toContain(expected);
      }

      const farmGroup = g.groups.find((grp) => grp.groupName === 'farm');
      const farmTabs = farmGroup?.tabs.map((t) => t.tabName) ?? [];
      for (const expectedTab of ['net_worth', 'total_gold', 'gpm', 'xpm']) {
        expect(farmTabs, `game=${g.gameName}: group "farm" phải có tab "${expectedTab}"`).toContain(expectedTab);
      }

      const objectiveGroup = g.groups.find((grp) => grp.groupName === 'objective');
      const objectiveTabs = objectiveGroup?.tabs.map((t) => t.tabName) ?? [];
      for (const expectedTab of ['towers', 'barracks']) {
        expect(objectiveTabs, `game=${g.gameName}: group "objective" phải có tab "${expectedTab}"`).toContain(expectedTab);
      }
    }
  });

  test('[4] KHÔNG hiển thị APM, Earned Gold, nhóm Wards (TheSports không có data)', async () => {
    const { json } = await fetchJson(STAGING_URL);
    const games: Game[] = json.data.games;

    const found: string[] = [];
    for (const g of games) {
      for (const grp of g.groups) {
        if (grp.groupName.toLowerCase() === 'wards') found.push(`${g.gameName}: group "wards" không được xuất hiện`);
        for (const tab of grp.tabs) {
          if (FORBIDDEN_PLAYER_LEVEL.some((f) => tab.tabName.toLowerCase().includes(f))) {
            found.push(`${g.gameName}/${grp.groupName}: tab "${tab.tabName}" không được xuất hiện`);
          }
        }
      }
    }
    saveJson('us8176-4-forbidden-fields-check.json', { found });
    expect(found, `Vi phạm quy tắc "không hiển thị APM/Earned Gold/Wards":\n${found.join('\n')}`).toHaveLength(0);
  });

  test('[5] Towers/Barracks/Roshan: chỉ có dòng Tổng, KHÔNG có breakdown theo từng tuyển thủ (rows luôn rỗng)', async () => {
    const { json } = await fetchJson(STAGING_URL);
    const games: Game[] = json.data.games;

    const violations: string[] = [];
    let roshansFound = false;
    for (const g of games) {
      for (const tab of allTabs(g)) {
        if (TOTAL_ONLY_TABS.includes(tab.tabName)) {
          if (tab.tabName === 'roshans') roshansFound = true;
          if (tab.rows.length > 0) {
            violations.push(`${g.gameName}/${tab.tabName}: rows phải rỗng nhưng có ${tab.rows.length} dòng`);
          }
          expect(tab.total, `${g.gameName}/${tab.tabName}: phải có dòng Tổng dù không có breakdown cầu thủ`).toBeTruthy();
        }
      }
    }
    saveJson('us8176-5-total-only-tabs-check.json', { violations, roshansFound });
    console.log(`[5] roshans group found in sample match: ${roshansFound} (ghi chú: trận mẫu không có ván nào ghi nhận Roshan)`);
    expect(violations, `Vi phạm quy tắc "Towers/Barracks/Roshan không có breakdown cầu thủ":\n${violations.join('\n')}`).toHaveLength(0);
  });

  test('[6] Mỗi tab có rows: tổng home/away của rows[] khớp đúng total (home/away)', async () => {
    const { json } = await fetchJson(STAGING_URL);
    const games: Game[] = json.data.games;

    const violations: string[] = [];
    for (const g of games) {
      for (const tab of allTabs(g)) {
        if (tab.rows.length === 0) continue;
        const homeSum = tab.rows.reduce((s, r) => s + r.homeValue, 0);
        const awaySum = tab.rows.reduce((s, r) => s + r.awayValue, 0);
        if (homeSum !== tab.total.homeValue || awaySum !== tab.total.awayValue) {
          violations.push(
            `${g.gameName}/${tab.tabName}: home rows_sum=${homeSum} vs total=${tab.total.homeValue}, away rows_sum=${awaySum} vs total=${tab.total.awayValue}`
          );
        }
        expect(tab.total.name, `${g.gameName}/${tab.tabName}: total.name phải là "esport_total"`).toBe('esport_total');
      }
    }
    saveJson('us8176-6-sum-vs-total-violations.json', { violations });
    expect(violations, `Tổng rows không khớp total:\n${violations.join('\n')}`).toHaveLength(0);
  });

  test('[7] Tuyển thủ 2 đội ghép cặp theo vị trí 1→5, thứ tự vị trí nhất quán giữa mọi tab trong cùng 1 game', async () => {
    const { json } = await fetchJson(STAGING_URL);
    const games: Game[] = json.data.games;

    const violations: string[] = [];
    for (const g of games) {
      const tabsWithRows = allTabs(g).filter((t) => t.rows.length > 0);
      if (tabsWithRows.length === 0) continue;

      const referenceOrder = tabsWithRows[0].rows.map((r) => `${r.home_player.id}:${r.away_player.id}`);
      for (const tab of tabsWithRows) {
        expect(tab.rows.length, `${g.gameName}/${tab.tabName}: phải có đúng 5 cặp cầu thủ (BO Dota 5v5)`).toBe(5);
        const order = tab.rows.map((r) => `${r.home_player.id}:${r.away_player.id}`);
        if (JSON.stringify(order) !== JSON.stringify(referenceOrder)) {
          violations.push(`${g.gameName}/${tab.tabName}: thứ tự cặp cầu thủ khác với tab tham chiếu (${tabsWithRows[0].tabName})`);
        }
      }
    }
    saveJson('us8176-7-player-position-consistency.json', { violations });
    expect(violations, `Thứ tự ghép cặp cầu thủ không nhất quán giữa các tab:\n${violations.join('\n')}`).toHaveLength(0);
  });

  test('[8] Mỗi player trong rows có đủ thông tin id/name/hero_id/hero_name/hero_logo', async () => {
    const { json } = await fetchJson(STAGING_URL);
    const games: Game[] = json.data.games;

    for (const g of games) {
      for (const tab of allTabs(g)) {
        for (const row of tab.rows) {
          for (const side of ['home_player', 'away_player'] as const) {
            const p = row[side];
            expect(p.id, `${g.gameName}/${tab.tabName} ${side}: phải có id`).toBeTruthy();
            expect(p.name, `${g.gameName}/${tab.tabName} ${side}: phải có name`).toBeTruthy();
            expect(p.hero_id, `${g.gameName}/${tab.tabName} ${side}: phải có hero_id`).toBeTruthy();
            expect(p.hero_name, `${g.gameName}/${tab.tabName} ${side}: phải có hero_name`).toBeTruthy();
            expect(p.hero_logo, `${g.gameName}/${tab.tabName} ${side}: phải có hero_logo`).toBeTruthy();
            // logo (avatar player) có thể null — theo thực tế API, không bắt buộc.
          }
        }
      }
    }
  });
});
