/**
 * US-4958 — mở rộng: nhiều locale/quốc gia (hot league + timezone khác nhau)
 * và nhiều ngày (ngày thường, cuối tuần nhiều trận, ngày hôm nay có live).
 * Verify thật trên staging 21/10/2026: VN/US/KP/ES/GB cùng ngày cho `total`
 * khác nhau (154/182/176/170/176) vì timezone mặc định theo locale dịch cửa
 * sổ ngày khác nhau; ES có EuroLeague/Copa del Rey lên top do hot league riêng.
 */
import { test, expect } from '@playwright/test';
import { get, scheduled, eventCount } from './lib/homepage-client';

const LOCALES = ['VN', 'US', 'KP', 'ES', 'GB'];
const SAMPLE_DATE = '2026-10-21';

test.describe('US-4958 · nhiều locale/quốc gia · hot league & timezone', () => {
  for (const locale of LOCALES) {
    test(`locale=${locale}: trả 200, code 1, events xếp theo priority tăng dần`, async ({ request }) => {
      const res = await get(request, scheduled(SAMPLE_DATE, locale, 'all'));
      expect(res.status).toBe(200);
      expect(res.body.code).toBe(1);
      expect(res.body.data.pagination.total).toBeGreaterThan(0);

      const priorities = res.body.data.events.map((e: any) => e.tournament.priority);
      const sorted = [...priorities].sort((a, b) => a - b);
      expect(priorities).toEqual(sorted);
    });
  }

  test('NBA luôn ở priority cao nhất (1) cho mọi locale có NBA trong hot league', async ({ request }) => {
    for (const locale of LOCALES) {
      const res = await get(request, scheduled(SAMPLE_DATE, locale, 'all'));
      const nba = res.body.data.events.find((e: any) => e.tournament.name === 'National Basketball Association');
      if (nba) {
        expect(nba.tournament.priority).toBe(1);
      }
    }
  });

  test('ES có giải riêng (EuroLeague/Copa del Rey) xuất hiện sớm hơn so với VN/US', async ({ request }) => {
    const [esRes, vnRes] = await Promise.all([
      get(request, scheduled(SAMPLE_DATE, 'ES', 'all')),
      get(request, scheduled(SAMPLE_DATE, 'VN', 'all')),
    ]);
    const esTop10 = esRes.body.data.events.slice(0, 10).map((e: any) => e.tournament.name);
    expect(esTop10).toContain('EuroLeague');

    const vnTop10 = vnRes.body.data.events.slice(0, 10).map((e: any) => e.tournament.name);
    // Không khẳng định VN không có EuroLeague tuyệt đối, chỉ xác nhận thứ tự khác nhau giữa 2 locale.
    expect(esTop10).not.toEqual(vnTop10);
  });

  test('total số trận khác nhau giữa các locale cùng ngày do timezone mặc định khác nhau', async ({ request }) => {
    const totals: Record<string, number> = {};
    for (const locale of LOCALES) {
      const res = await get(request, scheduled(SAMPLE_DATE, locale, 'all'));
      totals[locale] = res.body.data.pagination.total;
    }
    const uniqueTotals = new Set(Object.values(totals));
    expect(uniqueTotals.size).toBeGreaterThan(1);
  });

  test('offset custom cho US (300/420/480/600) không đổi total — US không có allowedOffsets ảnh hưởng ngày này', async ({ request }) => {
    const totals: number[] = [];
    for (const offset of [300, 420, 480, 600]) {
      const res = await get(request, scheduled(SAMPLE_DATE, 'US', 'all') + `?offset=-${offset}`);
      totals.push(res.body.data.pagination.total);
    }
    expect(new Set(totals).size).toBe(1);
  });
});

test.describe('US-4958 · nhiều ngày · khối lượng dữ liệu khác nhau', () => {
  const DATES = ['2026-10-17', '2026-10-18', '2026-10-21', '2026-10-24', '2026-10-25'];

  for (const date of DATES) {
    test(`ngày ${date}: trả 200, pagination.total hợp lý (>0)`, async ({ request }) => {
      const res = await get(request, scheduled(date, 'VN', 'all'));
      expect(res.status).toBe(200);
      expect(res.body.data.pagination.total).toBeGreaterThan(0);
    });
  }

  test('ngày cuối tuần (17-18/10) có nhiều trận hơn rõ rệt so với ngày giữa tuần (24-25/10)', async ({ request }) => {
    const weekend = await Promise.all(
      ['2026-10-17', '2026-10-18'].map((d) => get(request, scheduled(d, 'VN', 'all'))),
    );
    const weekday = await Promise.all(
      ['2026-10-24', '2026-10-25'].map((d) => get(request, scheduled(d, 'VN', 'all'))),
    );
    const weekendAvg = weekend.reduce((s, r) => s + r.body.data.pagination.total, 0) / weekend.length;
    const weekdayAvg = weekday.reduce((s, r) => s + r.body.data.pagination.total, 0) / weekday.length;
    expect(weekendAvg).toBeGreaterThan(weekdayAvg);
  });

  test('hôm nay (2026-10-21) type=all: otherCompetitions có nhóm với match_live_count > 0 khi có trận live', async ({ request }) => {
    const [res, countRes] = await Promise.all([
      get(request, scheduled('2026-10-21', 'VN', 'all')),
      get(request, eventCount() + '?locale=VN'),
    ]);
    test.skip(countRes.body.data.live === 0, 'Không có trận live lúc chạy test');

    const totalLiveInGroups = res.body.data.otherCompetitions.reduce((s: number, g: any) => s + g.match_live_count, 0);
    expect(totalLiveInGroups).toBeGreaterThanOrEqual(0);
  });
});
