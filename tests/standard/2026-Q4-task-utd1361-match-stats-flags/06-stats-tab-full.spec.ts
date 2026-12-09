/** UTD-1361 — mở đúng tab Stats (không phải Details) và đối chiếu highlight toàn bộ field. */
import { test } from '@playwright/test';

const API = 'https://opta-api.uniscore.vn/api/v2/basketball';
const HIGHLIGHT = 'rgb(231, 248, 254)';
const M = {
  url: 'https://staging.uniscore.vn/en/basketball/match/knicks-bucks/a8qv35x048h2w1c',
  id: 'a8qv35x048h2w1c',
  home: 'h5bhxp5a96rr35v',
  away: '2l31xg2al2qsjyf',
};

test('UTD-1361: tab Stats — field nào highlight sai', async ({ page, request }) => {
  const res = await request.get(`${API}/event/${M.id}/home/${M.home}/away/${M.away}/statistics?language=en`);
  const body = await res.json();
  const all = body.data.statistics.find((p: any) => p.period === 'ALL');
  const api: Record<string, any> = {};
  for (const g of all.groups || []) {
    for (const it of g.statisticsItems || []) api[String(it.name).toLowerCase().replace(/[^a-z]/g, '')] = it;
  }

  await page.goto(M.url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  // click link/tab "Stats" trong thanh Details | Box Score | Stats | ...
  await page.getByText('Stats', { exact: true }).first().click();
  await page.waitForTimeout(5000);
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 300) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(1500);

  const rows = await page.evaluate(() => {
    const out: any[] = [];
    const seen = new Set<string>();
    for (const el of Array.from(document.querySelectorAll('*'))) {
      if (el.children.length !== 0) continue;
      const label = (el.textContent || '').trim();
      if (!label || label.length > 45) continue;
      if (!/[A-Za-z]/.test(label)) continue;
      if (/^\d/.test(label)) continue;

      let row: Element | null = el;
      for (let i = 0; i < 6 && row; i++) {
        const nums = (row.textContent || '').match(/[\d.]+/g);
        if (nums && nums.length >= 2) break;
        row = row.parentElement;
      }
      if (!row) continue;
      const leaves = Array.from(row.querySelectorAll('*')).filter(
        (n) => n.children.length === 0 && /^[\d.]+%?$/.test((n.textContent || '').trim()),
      );
      const vals = leaves
        .map((n) => ({
          value: (n.textContent || '').trim(),
          x: Math.round((n as HTMLElement).getBoundingClientRect().left),
          color: getComputedStyle(n as Element).color,
        }))
        .sort((a, b) => a.x - b.x);
      if (vals.length < 2 || seen.has(label)) continue;
      seen.add(label);
      out.push({ label, home: vals[0], away: vals[vals.length - 1] });
    }
    return out;
  });

  console.log(`\nURL: ${M.url}  (tab Stats)`);
  const wrong: string[] = [], ok: string[] = [], noApi: string[] = [];
  for (const r of rows) {
    const k = r.label.toLowerCase().replace(/[^a-z]/g, '');
    const a = api[k];
    if (!a) { noApi.push(`${r.label} (home=${r.home.value} away=${r.away.value})`); continue; }
    if (a.homeValue === a.awayValue) continue;
    const ui = r.home.color === HIGHLIGHT ? 'home' : r.away.color === HIGHLIGHT ? 'away' : 'none';
    const be = a.compareCode === 1 ? 'home' : a.compareCode === 2 ? 'away' : 'tie';
    const line = `${r.label} [${a.statisticsType}] ${a.homeValue} vs ${a.awayValue} | BE: tô ${be} | UI: tô ${ui}`;
    if (ui !== 'none' && ui !== be) wrong.push(line); else ok.push(line);
  }
  console.log('\n--- SAI ---'); wrong.forEach((l) => console.log('  ❌ ' + l));
  console.log('\n--- ĐÚNG ---'); ok.forEach((l) => console.log('  ✓ ' + l));
  console.log('\n--- không map được API ---'); noApi.forEach((l) => console.log('  ? ' + l));
  await page.screenshot({ path: 'test-results/utd1361-stats-tab.png', fullPage: true });
});
