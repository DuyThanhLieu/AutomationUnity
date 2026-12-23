/**
 * UTD-1361 — Xác định chính xác bên trái/phải trên UI là home hay away,
 * rồi đối chiếu highlight với compareCode của API.
 *
 * Trận mẫu: Knicks (home) vs Bucks (away) — a8qv35x048h2w1c
 * API ALL period: rebounds 59-32 cc=1(home), turnovers 10-12 cc=1(home, negative),
 *                 fouls 13-25 cc=1(home, negative)
 */
import { test } from '@playwright/test';

const MATCH_URL = 'https://staging.uniscore.vn/en/basketball/match/knicks-bucks/a8qv35x048h2w1c';

test('UTD-1361: map vị trí trái/phải sang home/away và đọc highlight', async ({ page }) => {
  await page.goto(MATCH_URL, { waitUntil: 'domcontentloaded' });
  const statsTab = page.getByRole('tab', { name: /stats/i }).first();
  if (await statsTab.count()) await statsTab.click();
  await page.waitForTimeout(4000);

  const result = await page.evaluate(() => {
    const wanted = ['Rebounds', 'Turnovers', 'Fouls', 'Assists', 'Blocks'];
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
      const values = leaves.map((n) => {
        const r = (n as HTMLElement).getBoundingClientRect();
        const cs = getComputedStyle(n as Element);
        return { value: (n.textContent || '').trim(), x: Math.round(r.left), color: cs.color };
      });
      values.sort((a, b) => a.x - b.x); // trái -> phải
      if (values.length >= 2) out.push({ field: text, left: values[0], right: values[values.length - 1] });
    }

    // tìm tên 2 đội để biết bên trái là ai
    const teamNames = Array.from(document.querySelectorAll('*'))
      .filter((n) => n.children.length === 0)
      .map((n) => ({ t: (n.textContent || '').trim(), x: Math.round((n as HTMLElement).getBoundingClientRect().left) }))
      .filter((o) => /Knicks|Bucks/i.test(o.t));

    return { rows: out, teamNames };
  });

  console.log('=== TEAM NAME POSITIONS ===');
  console.log(JSON.stringify(result.teamNames.slice(0, 6), null, 2));
  console.log('=== STAT ROWS (left -> right) ===');
  console.log(JSON.stringify(result.rows, null, 2));
});
