/**
 * UTD-1361 — Liệt kê TOÀN BỘ field trên UI bị highlight sai.
 *
 * Quy ước đã chốt: BE trả compareCode = bên cần highlight (đã tính sẵn, kể cả negative).
 * FE chỉ việc tô theo compareCode. Nhưng FE đang reverse thêm khi statisticsType=negative
 * => mọi field negative bị tô nhầm bên.
 *
 * Spec này mở nhiều trận trên staging, đọc màu thật từng dòng stats,
 * đối chiếu với compareCode của API để liệt kê field nào sai trên UI.
 */
import { test } from '@playwright/test';

const API = 'https://opta-api.uniscore.vn/api/v2/basketball';
const HIGHLIGHT = 'rgb(231, 248, 254)';

const MATCHES = [
  { url: 'https://staging.uniscore.vn/en/basketball/match/knicks-bucks/a8qv35x048h2w1c',
    id: 'a8qv35x048h2w1c', home: 'h5bhxp5a96rr35v', away: '2l31xg2al2qsjyf', label: 'Knicks vs Bucks' },
];

test('UTD-1361: liệt kê field bị highlight sai trên UI', async ({ page, request }) => {
  for (const m of MATCHES) {
    // 1) API: lấy compareCode của period ALL
    const res = await request.get(`${API}/event/${m.id}/home/${m.home}/away/${m.away}/statistics?language=en`);
    const body = await res.json();
    const all = body.data.statistics.find((p: any) => p.period === 'ALL');
    const apiItems: Record<string, any> = {};
    for (const g of all.groups || []) {
      for (const it of g.statisticsItems || []) {
        apiItems[String(it.name).toLowerCase().replace(/[^a-z]/g, '')] = it;
      }
    }

    // 2) UI: đọc màu từng dòng
    await page.goto(m.url, { waitUntil: 'domcontentloaded' });
    const tab = page.getByRole('tab', { name: /stats/i }).first();
    if (await tab.count()) await tab.click();
    await page.waitForTimeout(4000);

    // cuộn hết trang để lazy-load mọi dòng stats
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 400) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(2000);

    const uiRows = await page.evaluate(() => {
      const out: any[] = [];
      const seen = new Set<string>();
      for (const el of Array.from(document.querySelectorAll('*'))) {
        if (el.children.length !== 0) continue;
        const label = (el.textContent || '').trim();
        if (!label || label.length > 40 || /^\d/.test(label)) continue;
        if (!/^[A-Za-z][A-Za-z .%'-]+$/.test(label)) continue;

        let row: Element | null = el;
        for (let i = 0; i < 6 && row; i++) {
          const nums = (row.textContent || '').match(/\d+/g);
          if (nums && nums.length >= 2) break;
          row = row.parentElement;
        }
        if (!row) continue;

        const leaves = Array.from(row.querySelectorAll('*')).filter(
          (n) => n.children.length === 0 && /^[\d.%]+$/.test((n.textContent || '').trim()),
        );
        const vals = leaves
          .map((n) => ({
            value: (n.textContent || '').trim(),
            x: Math.round((n as HTMLElement).getBoundingClientRect().left),
            color: getComputedStyle(n as Element).color,
          }))
          .sort((a, b) => a.x - b.x);
        if (vals.length < 2) continue;
        if (seen.has(label)) continue;
        seen.add(label);
        out.push({ label, home: vals[0], away: vals[vals.length - 1] });
      }
      return out;
    });

    console.log(`\n================ ${m.label} ================`);
    console.log(`UI: ${m.url}`);
    const wrong: string[] = [];
    const right: string[] = [];
    for (const r of uiRows) {
      const key = r.label.toLowerCase().replace(/[^a-z]/g, '');
      const api = apiItems[key];
      if (!api) continue;
      if (api.homeValue === api.awayValue) continue;
      const uiHighlights = r.home.color === HIGHLIGHT ? 'home' : r.away.color === HIGHLIGHT ? 'away' : 'none';
      const beSays = api.compareCode === 1 ? 'home' : api.compareCode === 2 ? 'away' : 'tie';
      const line = `${r.label} [${api.statisticsType}] home=${api.homeValue} away=${api.awayValue} | BE bảo tô: ${beSays} | UI tô: ${uiHighlights}`;
      if (uiHighlights !== 'none' && uiHighlights !== beSays) wrong.push(line);
      else right.push(line);
    }
    console.log('\n--- FIELD BỊ TÔ SAI TRÊN UI ---');
    wrong.forEach((l) => console.log('  ❌ ' + l));
    console.log('\n--- FIELD TÔ ĐÚNG ---');
    right.forEach((l) => console.log('  ✓ ' + l));
  }
});
