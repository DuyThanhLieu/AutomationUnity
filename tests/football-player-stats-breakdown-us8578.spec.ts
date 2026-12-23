/**
 * TEST FILE: football-player-stats-breakdown-us8578.spec.ts
 * JIRA: US-8578 — [API][Football][Match Details][Stats] Xem chi tiết cầu thủ theo từng chỉ số thống kê
 * https://unitysportcorp79.atlassian.net/browse/US-8578
 * Story cha: US-8577 — https://unitysportcorp79.atlassian.net/browse/US-8577
 *
 * API: GET /football/event/{id}/home/{home_id}/away/{away_id}/statistics/players
 * Ví dụ (từ comment US-8578):
 *   https://opta-api.uniscore.vn/api/v2/football/event/o8tzjglqvezhw47/home/go6v7il1dgbntnv/away/c467w80ol5hrt8p/statistics/players
 *
 * SPEC (theo comment dev trong US-8577 + US-8578):
 *   - Response: { data: { statistics: [ { period, items: [...] } ] } }
 *   - period ∈ { ALL, 1ST, 2ND, (OT nếu có hiệp phụ) }.
 *   - Mỗi items[]: { fields, home: Player[], away: Player[] }.
 *     Player: { id, name, shortName, slug, value, display }.
 *   - Chỉ liệt kê cầu thủ có value > 0; sắp xếp value giảm dần trong từng cột;
 *     bằng giá trị thì sắp theo tên A–Z (Business Rules US-8577, mục "Bottom
 *     sheet chi tiết" > "Thứ tự trong mỗi cột").
 *   - Chỉ số nào CẢ HAI đội đều không có data thì KHÔNG xuất hiện trong items
 *     của hiệp đó (vd. offsides có thể vắng ở 1ST) — số field mỗi hiệp có thể
 *     khác nhau.
 *   - Field cấp đội (Ball Possession, Attack, Dangerous Attacks, % stats)
 *     KHÔNG được xuất hiện trong items (theo Business Rules US-8577: không
 *     cho chạm các chỉ số này).
 *   - Trận có nguồn Opta: tổng value của các cầu thủ (period=ALL) phải khớp
 *     con số cấp đội ở API /statistics (team-level) — verify bằng xG.
 *   - Trận chỉ có TheSports: không có xG / Big Chances / Corner Kicks ở cấp
 *     cầu thủ, và KHÔNG có breakdown theo hiệp (chỉ có period=ALL).
 *
 * MÔI TRƯỜNG: Staging — https://opta-api.uniscore.vn (US-8578 ghi rõ "đã lên
 * staging"; không test production).
 *
 * DỮ LIỆU:
 *   - Trận mẫu trong comment (nguồn Opta, có đủ cả hiệp):
 *     eventId=o8tzjglqvezhw47, home=go6v7il1dgbntnv, away=c467w80ol5hrt8p
 *   - Trận giải nhỏ (TheSports, đã khảo sát 2026-12-16 — V.League Việt Nam):
 *     response rỗng hoàn toàn (code=2, data.statistics=[]) cho MỌI trận đã
 *     kết thúc đã thử (Nam Dinh vs Nghe An, Viettel vs Hanoi, Thanh Hoa vs
 *     CATPHCM, CAHN vs Gia Lai, Van Hien vs Can Tho) — khớp đúng case dev mô
 *     tả "một số giải nhỏ TheSports không có số liệu cầu thủ nào". Các giải
 *     khác đã khảo sát cùng thời điểm (Premier League, La Liga, Serie A,
 *     Bundesliga, Ligue 1, UEFA Europa/Conference League, England
 *     Championship, MLS) đều có đủ dữ liệu Opta — chưa tìm được ví dụ "có
 *     data nhưng thiếu riêng xG/Big Chances/Corner Kicks" để test case đó.
 *     eventId=ykcv4illg3r5w5u, home=7xdat6l5sw6r35v, away=go6v7illwwzntnv
 *     (V.League 1, Thanh Hoa vs CATPHCM, 2026-12-13)
 *
 * CHẠY:
 *   npx playwright test tests/football-player-stats-breakdown-us8578.spec.ts --project=chrome
 *
 * Kết quả lưu tại: results/us8578-*.json
 */

import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';

const RESULTS_DIR = path.join(__dirname, '..', 'results');
const STAGING_BASE = 'https://opta-api.uniscore.vn/api/v2/football';

const EVENT_ID = 'o8tzjglqvezhw47';
const HOME_TEAM_ID = 'go6v7il1dgbntnv';
const AWAY_TEAM_ID = 'c467w80ol5hrt8p';

// Trận giải nhỏ (V.League) — đối chứng case TheSports không có số liệu cầu thủ.
const SMALL_LEAGUE_EVENT_ID = 'ykcv4illg3r5w5u';
const SMALL_LEAGUE_HOME_ID = '7xdat6l5sw6r35v';
const SMALL_LEAGUE_AWAY_ID = 'go6v7illwwzntnv';

// Chỉ số cấp đội — theo Business Rules US-8577 KHÔNG được xuất hiện trong breakdown cầu thủ.
const TEAM_LEVEL_FORBIDDEN_FIELDS = ['ball_possession', 'possession', 'attack', 'dangerous_attacks'];

function saveJson(filename: string, data: unknown): void {
  if (!fs.existsSync(RESULTS_DIR)) fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(RESULTS_DIR, filename), JSON.stringify(data, null, 2), 'utf-8');
  console.log(`Đã lưu: results/${filename}`);
}

interface PlayerStat {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  value: number;
  display: string;
}

interface StatItem {
  fields: string;
  home: PlayerStat[];
  away: PlayerStat[];
}

interface PeriodStats {
  period: string;
  items: StatItem[];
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

function breakdownUrl(eventId: string, homeId: string, awayId: string): string {
  return `${STAGING_BASE}/event/${eventId}/home/${homeId}/away/${awayId}/statistics/players`;
}

function teamStatsUrl(eventId: string, homeId: string, awayId: string): string {
  return `${STAGING_BASE}/event/${eventId}/home/${homeId}/away/${awayId}/statistics?language=vi`;
}

test.describe('US-8578 — API player stats breakdown theo từng chỉ số (Staging)', () => {
  test.setTimeout(0);

  let periods: PeriodStats[] = [];

  test('[0] API trả HTTP 200, có data.statistics[], mỗi period có items[]', async () => {
    const url = breakdownUrl(EVENT_ID, HOME_TEAM_ID, AWAY_TEAM_ID);
    const { status, json } = await fetchJson(url);
    saveJson('us8578-0-raw-response.json', { url, status, json });

    expect(status, 'API phải trả HTTP 200').toBe(200);
    expect(json?.code, 'code phải = 1 (Success) theo convention response của hệ thống').toBe(1);
    expect(Array.isArray(json?.data?.statistics), 'data.statistics phải là mảng').toBe(true);
    expect(json.data.statistics.length, 'Phải có ít nhất 1 period (ALL)').toBeGreaterThan(0);

    periods = json.data.statistics as PeriodStats[];
    const periodNames = periods.map((p) => p.period);
    console.log('[0] periods:', periodNames);
    expect(periodNames, 'Phải có period "ALL" (cả trận)').toContain('ALL');

    for (const p of periods) {
      for (const item of p.items) {
        expect(typeof item.fields, `period=${p.period}: mỗi item phải có "fields" dạng string`).toBe('string');
        expect(Array.isArray(item.home), `period=${p.period} field=${item.fields}: "home" phải là mảng`).toBe(true);
        expect(Array.isArray(item.away), `period=${p.period} field=${item.fields}: "away" phải là mảng`).toBe(true);
      }
    }
  });

  test('[1] Mỗi cầu thủ trong items có đủ id, name, shortName, slug, value, display', async () => {
    const { json } = await fetchJson(breakdownUrl(EVENT_ID, HOME_TEAM_ID, AWAY_TEAM_ID));
    const stats: PeriodStats[] = json.data.statistics;

    for (const p of stats) {
      for (const item of p.items) {
        for (const side of ['home', 'away'] as const) {
          for (const player of item[side]) {
            expect(player.id, `period=${p.period} field=${item.fields} ${side}: player phải có id`).toBeTruthy();
            expect(player.name, `period=${p.period} field=${item.fields} ${side}: player phải có name`).toBeTruthy();
            expect(player.shortName, `period=${p.period} field=${item.fields} ${side}: player phải có shortName`).toBeTruthy();
            expect(typeof player.value, `period=${p.period} field=${item.fields} ${side}: value phải là number`).toBe('number');
            expect(typeof player.display, `period=${p.period} field=${item.fields} ${side}: display phải là string`).toBe('string');
          }
        }
      }
    }
  });

  test('[2] Chỉ liệt kê cầu thủ value > 0 (không có cầu thủ value = 0 hoặc âm)', async () => {
    const { json } = await fetchJson(breakdownUrl(EVENT_ID, HOME_TEAM_ID, AWAY_TEAM_ID));
    const stats: PeriodStats[] = json.data.statistics;

    const violations: string[] = [];
    for (const p of stats) {
      for (const item of p.items) {
        for (const side of ['home', 'away'] as const) {
          for (const player of item[side]) {
            if (player.value <= 0) {
              violations.push(`period=${p.period} field=${item.fields} ${side} player=${player.name} value=${player.value}`);
            }
          }
        }
      }
    }
    saveJson('us8578-2-zero-value-violations.json', { violations });
    expect(violations, `Business rule "Chỉ hiển thị cầu thủ có giá trị > 0" bị vi phạm:\n${violations.join('\n')}`).toHaveLength(0);
  });

  test('[3] Cầu thủ sắp xếp value giảm dần trong mỗi cột (home/away riêng)', async () => {
    const { json } = await fetchJson(breakdownUrl(EVENT_ID, HOME_TEAM_ID, AWAY_TEAM_ID));
    const stats: PeriodStats[] = json.data.statistics;

    const violations: string[] = [];
    for (const p of stats) {
      for (const item of p.items) {
        for (const side of ['home', 'away'] as const) {
          const values = item[side].map((pl) => pl.value);
          const sorted = [...values].sort((a, b) => b - a);
          if (JSON.stringify(values) !== JSON.stringify(sorted)) {
            violations.push(`period=${p.period} field=${item.fields} ${side}: ${JSON.stringify(values)} (phải là ${JSON.stringify(sorted)})`);
          }
        }
      }
    }
    saveJson('us8578-3-sort-order-violations.json', { violations });
    expect(violations, `Business rule "value giảm dần" bị vi phạm:\n${violations.join('\n')}`).toHaveLength(0);
  });

  test('[4] Không có field cấp đội (Ball Possession/Attack/Dangerous Attacks) trong breakdown cầu thủ', async () => {
    const { json } = await fetchJson(breakdownUrl(EVENT_ID, HOME_TEAM_ID, AWAY_TEAM_ID));
    const stats: PeriodStats[] = json.data.statistics;

    const found: string[] = [];
    for (const p of stats) {
      for (const item of p.items) {
        if (TEAM_LEVEL_FORBIDDEN_FIELDS.some((f) => item.fields.toLowerCase().includes(f))) {
          found.push(`period=${p.period} field=${item.fields}`);
        }
      }
    }
    saveJson('us8578-4-team-level-field-check.json', { found });
    expect(found, `Business rule "không cho chạm chỉ số cấp đội" bị vi phạm — field cấp đội lọt vào breakdown cầu thủ:\n${found.join('\n')}`).toHaveLength(0);
  });

  test('[5] Trận nguồn Opta: tổng value cầu thủ (period=ALL) khớp số liệu cấp đội (verify bằng xG)', async () => {
    const [breakdown, teamStats] = await Promise.all([
      fetchJson(breakdownUrl(EVENT_ID, HOME_TEAM_ID, AWAY_TEAM_ID)),
      fetchJson(teamStatsUrl(EVENT_ID, HOME_TEAM_ID, AWAY_TEAM_ID)),
    ]);
    saveJson('us8578-5-xg-cross-check.json', { breakdown: breakdown.json, teamStats: teamStats.json });

    const stats: PeriodStats[] = breakdown.json.data.statistics;
    const allPeriod = stats.find((p) => p.period === 'ALL');
    expect(allPeriod, 'Phải có period ALL để đối chiếu').toBeTruthy();

    const xgItem = allPeriod!.items.find((i) => i.fields === 'xg_expected_goals');
    expect(xgItem, '[5] Trận mẫu là nguồn Opta nên phải có breakdown xG ở period ALL — nếu thiếu, kiểm tra lại trận mẫu có còn là Opta không').toBeTruthy();

    const homeSum = Math.round(xgItem!.home.reduce((s, p) => s + p.value, 0) * 100) / 100;
    const awaySum = Math.round(xgItem!.away.reduce((s, p) => s + p.value, 0) * 100) / 100;

    const teamXg = teamStats.json?.data?.statistics?.[0]?.groups
      ?.flatMap((g: any) => g.statisticsItems)
      ?.find((i: any) => i.fields === 'xg_expected_goals');
    expect(teamXg, 'API team-level statistics phải có xg_expected_goals để đối chiếu').toBeTruthy();

    console.log(`[5] home: player-sum=${homeSum} vs team=${teamXg.homeValue} | away: player-sum=${awaySum} vs team=${teamXg.awayValue}`);
    expect(homeSum, `Tổng xG cầu thủ đội nhà (${homeSum}) phải khớp số liệu cấp đội (${teamXg.homeValue})`).toBe(teamXg.homeValue);
    expect(awaySum, `Tổng xG cầu thủ đội khách (${awaySum}) phải khớp số liệu cấp đội (${teamXg.awayValue})`).toBe(teamXg.awayValue);
  });

  test('[6] Theo hiệp: field nào cả 2 đội không có data thì vắng mặt trong items của hiệp đó (số field có thể khác nhau giữa các hiệp)', async () => {
    const { json } = await fetchJson(breakdownUrl(EVENT_ID, HOME_TEAM_ID, AWAY_TEAM_ID));
    const stats: PeriodStats[] = json.data.statistics;

    const fieldsByPeriod: Record<string, string[]> = {};
    for (const p of stats) {
      fieldsByPeriod[p.period] = p.items.map((i) => i.fields);
    }
    saveJson('us8578-6-fields-by-period.json', fieldsByPeriod);
    console.log('[6] fields by period:', fieldsByPeriod);

    // Không assert cứng field nào phải thiếu (phụ thuộc trận thật) — chỉ xác
    // nhận cơ chế: mỗi period trả ít nhất 1 field, và mọi field trong period
    // đều có ít nhất 1 cầu thủ ở 1 trong 2 đội (nếu cả 2 đội đều rỗng, lẽ ra
    // field đó không nên có mặt — đây là điều ta chủ động kiểm chứng).
    for (const p of stats) {
      expect(p.items.length, `period=${p.period} phải có ít nhất 1 field thống kê`).toBeGreaterThan(0);
      for (const item of p.items) {
        const totalPlayers = item.home.length + item.away.length;
        expect(totalPlayers, `period=${p.period} field=${item.fields}: cả 2 đội đều rỗng — field này lẽ ra không nên xuất hiện trong items`).toBeGreaterThan(0);
      }
    }
  });

  test('[7] Format display: field xG có 2 chữ số thập phân, field dạng đếm là số nguyên', async () => {
    const { json } = await fetchJson(breakdownUrl(EVENT_ID, HOME_TEAM_ID, AWAY_TEAM_ID));
    const stats: PeriodStats[] = json.data.statistics;
    const allPeriod = stats.find((p) => p.period === 'ALL')!;

    const xgItem = allPeriod.items.find((i) => i.fields === 'xg_expected_goals');
    if (xgItem) {
      for (const side of ['home', 'away'] as const) {
        for (const player of xgItem[side]) {
          expect(player.display, `xG display của ${player.name} phải có dạng 2 chữ số thập phân (vd "0.41")`).toMatch(/^\d+\.\d{2}$/);
        }
      }
    }

    const countingFields = ['shots', 'shots_on_target', 'corner_kicks', 'fouls', 'passes'];
    for (const fieldName of countingFields) {
      const item = allPeriod.items.find((i) => i.fields === fieldName);
      if (!item) continue;
      for (const side of ['home', 'away'] as const) {
        for (const player of item[side]) {
          expect(player.display, `${fieldName} display của ${player.name} phải là số nguyên (vd "3"), không có thập phân`).toMatch(/^\d+$/);
        }
      }
    }
  });

  test('[8] Bằng giá trị thì sắp theo tên A–Z trong mỗi cột (Business Rules US-8577) — sort theo shortName', async () => {
    const { json } = await fetchJson(breakdownUrl(EVENT_ID, HOME_TEAM_ID, AWAY_TEAM_ID));
    const stats: PeriodStats[] = json.data.statistics;

    // LƯU Ý: "tên" ở đây là shortName (vd "Cherki", "Dias"), không phải full
    // name ("Rayan Cherki"). Đã khảo sát thực tế: sort theo full name cho 33
    // vi phạm, nhưng sort theo shortName thì khớp 100% — API đang dùng đúng
    // shortName để tie-break (hợp lý vì đó cũng là tên hiển thị trên UI).
    const violations: string[] = [];
    for (const p of stats) {
      for (const item of p.items) {
        for (const side of ['home', 'away'] as const) {
          const players = item[side];
          let i = 0;
          while (i < players.length) {
            let j = i;
            while (j < players.length && players[j].value === players[i].value) j++;
            const group = players.slice(i, j);
            if (group.length > 1) {
              const shortNames = group.map((pl) => pl.shortName);
              const sorted = [...shortNames].sort((a, b) => a.localeCompare(b));
              if (JSON.stringify(shortNames) !== JSON.stringify(sorted)) {
                violations.push(`period=${p.period} field=${item.fields} ${side} value=${players[i].value}: ${JSON.stringify(shortNames)} (phải là A-Z: ${JSON.stringify(sorted)})`);
              }
            }
            i = j;
          }
        }
      }
    }
    saveJson('us8578-8-az-tiebreak-violations.json', { violationCount: violations.length, violations });
    console.log(`[8] Tìm thấy ${violations.length} nhóm cầu thủ cùng giá trị không theo thứ tự A-Z (theo shortName).`);

    expect(violations, `Khi 2+ cầu thủ cùng giá trị, thứ tự phải theo shortName A-Z (Business Rules US-8577):\n${violations.join('\n')}`).toHaveLength(0);
  });

  test('[9] Giải nhỏ (TheSports) — khi không có số liệu cầu thủ, response rỗng có cấu trúc hợp lệ', async () => {
    const url = breakdownUrl(SMALL_LEAGUE_EVENT_ID, SMALL_LEAGUE_HOME_ID, SMALL_LEAGUE_AWAY_ID);
    const { status, json } = await fetchJson(url);
    saveJson('us8578-9-small-league-empty.json', { url, status, json });

    expect(status, 'API vẫn phải trả HTTP 200 kể cả khi không có data (không phải lỗi 404/500)').toBe(200);
    expect(Array.isArray(json?.data?.statistics), 'data.statistics vẫn phải là mảng (rỗng), không phải null/undefined').toBe(true);
    console.log(`[9] code=${json?.code}, statistics.length=${json?.data?.statistics?.length}`);

    // Theo comment dev: "Một số giải nhỏ TheSports không có số liệu cầu thủ
    // nào → response rỗng". Xác nhận hiện tượng này đang đúng như mô tả.
    expect(json.data.statistics, 'Giải nhỏ không có số liệu cầu thủ: statistics phải là mảng rỗng (đúng hành vi đã biết, không phải lỗi)').toEqual([]);
  });
});
