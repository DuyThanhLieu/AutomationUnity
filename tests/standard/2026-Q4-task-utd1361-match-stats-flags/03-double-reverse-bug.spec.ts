/**
 * UTD-1361 — [BUG] Basketball: highlight sai cho field statisticsType=negative do ĐẢO 2 LẦN.
 *
 * Chuẩn đúng (theo mẫu Sofascore user cung cấp, và theo football):
 *   BE trả compareCode = so sánh SỐ HỌC thuần (ai lớn hơn), KHÔNG đảo theo statisticsType.
 *   FE/client tự reverse khi statisticsType=negative để highlight số nhỏ hơn.
 *
 * Thực tế basketball (staging 2026-11-19):
 *   BE ĐÃ tự đảo compareCode cho negative (turnovers/fouls) → FE đảo tiếp → highlight sai bên.
 *
 * Trận mẫu: Knicks (home, trái) vs Bucks (away, phải) — a8qv35x048h2w1c
 *   API: turnovers home=10 away=12, compareCode=1 (home)  ← đã bị đảo, số học phải là 2 (away)
 *   UI : highlight bên PHẢI (Bucks, 12)                    ← sai, đội ít turnover (Knicks, 10) mới đúng
 *   Đối chứng positive: rebounds 59-32 cc=1 → UI highlight trái (59) ✅ đúng
 *
 * Football KHÔNG bị (BE giữ compareCode theo số học) — xem 01/02 spec và báo cáo API.
 */
import { test, expect } from '@playwright/test';

const API = 'https://opta-api.uniscore.vn/api/v2/basketball';
const EVENT = 'a8qv35x048h2w1c';
const HOME = 'h5bhxp5a96rr35v'; // Knicks
const AWAY = '2l31xg2al2qsjyf'; // Bucks
const MATCH_URL = 'https://staging.uniscore.vn/en/basketball/match/knicks-bucks/a8qv35x048h2w1c';

const HIGHLIGHT_COLOR = 'rgb(231, 248, 254)';

test('BUG-01: API đảo sẵn compareCode cho field negative (lẽ ra phải giữ nguyên số học)', async ({ request }) => {
  const res = await request.get(`${API}/event/${EVENT}/home/${HOME}/away/${AWAY}/statistics?language=en`);
  const body = await res.json();
  const all = body.data.statistics.find((p: any) => p.period === 'ALL');
  const items = all.groups.flatMap((g: any) => g.statisticsItems);

  const turnovers = items.find((i: any) => i.name === 'turnovers');
  expect(turnovers.statisticsType).toBe('negative');
  // số học: away (12) > home (10) => compareCode đúng phải là 2
  const arithmetic = turnovers.homeValue > turnovers.awayValue ? 1 : 2;
  expect(arithmetic).toBe(2);
  // nhưng API trả 1 => đã bị đảo ở BE
  expect(turnovers.compareCode).toBe(1);
});

test('BUG-02: UI highlight SAI bên cho Turnovers (đảo 2 lần), trong khi Rebounds positive vẫn đúng', async ({ page }) => {
  await page.goto(MATCH_URL, { waitUntil: 'domcontentloaded' });
  const statsTab = page.getByRole('tab', { name: /stats/i }).first();
  if (await statsTab.count()) await statsTab.click();
  await page.waitForTimeout(4000);

  const rows = await page.evaluate(() => {
    const wanted = ['Rebounds', 'Turnovers'];
    const out: any[] = [];
    for (const el of Array.from(document.querySelectorAll('*'))) {
      if (el.children.length !== 0) continue;
      const text = (el.textContent || '').trim();
      if (!wanted.includes(text)) continue;
      let row: Element | null = el;
      for (let i = 0; i < 6 && row; i++) {
        const nums = (row.textContent || '').match(/\d+/g);
        if (nums && nums.length >= 2) break;
        row = row.parentElement;
      }
      if (!row) continue;
      const leaves = Array.from(row.querySelectorAll('*')).filter(
        (n) => n.children.length === 0 && /^\d+$/.test((n.textContent || '').trim()),
      );
      const values = leaves
        .map((n) => ({
          value: (n.textContent || '').trim(),
          x: Math.round((n as HTMLElement).getBoundingClientRect().left),
          color: getComputedStyle(n as Element).color,
        }))
        .sort((a, b) => a.x - b.x);
      if (values.length >= 2) out.push({ field: text, home: values[0], away: values[values.length - 1] });
    }
    return out;
  });

  const rebounds = rows.find((r: any) => r.field === 'Rebounds');
  const turnovers = rows.find((r: any) => r.field === 'Turnovers');
  expect(rebounds, 'không đọc được dòng Rebounds').toBeTruthy();
  expect(turnovers, 'không đọc được dòng Turnovers').toBeTruthy();

  // Đối chứng positive: home 59 > away 32 => phải highlight home (bên trái)
  expect(rebounds.home.value).toBe('59');
  expect(rebounds.home.color).toBe(HIGHLIGHT_COLOR);

  // BUG: negative, home 10 < away 12 => đúng ra phải highlight home (10),
  // nhưng UI đang highlight away (12).
  expect(turnovers.home.value).toBe('10');
  expect(turnovers.away.value).toBe('12');
  expect(
    turnovers.home.color,
    'BUG UTD-1361: Turnovers (negative) phải highlight đội có số NHỎ hơn (Knicks 10), nhưng UI highlight Bucks 12',
  ).toBe(HIGHLIGHT_COLOR);
});
