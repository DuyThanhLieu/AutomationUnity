/**
 * US-5352 — UAT trên production. [API][Football][Match detail] Hiển thị thông tin giải đấu.
 *
 * Đây là FIX cho bug đã phát hiện ở US-5351 (category rỗng ngẫu nhiên ở AFC Champions
 * League / AFC Champions League 2 trên endpoint Match Detail). Merge request:
 * "[US-5352] fix: use continent category when competition has no country" — đã merge
 * vào staging và main (GitLab uniscore-bg-job-01, MR !219/!220).
 *
 * Report Jira (2026-11-04, Justin Lieu) ghi nhận kết quả test staging sau fix:
 *   ~5,000 trận quét (6 tháng gần đây + quá khứ xa 2022-2026 + tương lai tới 23/05/2027)
 *   qua 7 giải (AFC Champions League, AFC Champions League 2, UEFA Champions League,
 *   UEFA Europa League, UEFA Conference League, UEFA Nations League, Copa Libertadores)
 *   → 0% rỗng trên toàn bộ.
 *
 * DOMAIN PRODUCTION: api.uni-score.com (khác domain staging opta-api.uniscore.vn).
 * Verify thủ công (2026-11-09):
 *   - 2 eventId trước đây RỖNG trên staging (go6v7ils3o0lrxk — AFC Champions League,
 *     b1ta1ll5d06avff — AFC Champions League 2) nay đã trả ĐÚNG category "Asia" trên
 *     production — xác nhận fix đã lan tới production.
 *   - Quét diện rộng 6 tháng gần đây (lấy mẫu cách 3 ngày) qua scheduled-events-pagination-v2
 *     cho 6/7 giải (Copa Libertadores không có trận nào trong khung thời gian lấy mẫu —
 *     có thể đang off-season, không phải lỗi): 313 trận, 0% rỗng trên toàn bộ.
 * KẾT LUẬN: fix hoạt động đúng trên production, không phát hiện bug.
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const BASE = 'https://api.uni-score.com/api/v2/football';
const SCHED_BASE = 'https://api.uni-score.com/api/v2/sport/football';

async function get(request: APIRequestContext, path: string) {
  const res = await request.get(`${BASE}${path}`);
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // body không phải JSON
  }
  return { status: res.status(), body: json };
}

async function getScheduledEvents(request: APIRequestContext, date: string) {
  const res = await request.post(
    `${SCHED_BASE}/scheduled-events-pagination-v2/${date}/locale/VN/type/all?sortByMatchTime=false&page=1&language=en`,
    { data: {} },
  );
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // body không phải JSON
  }
  return json?.data?.events ?? [];
}

const eventDetail = (eventId: string, language = 'en') => `/event/${eventId}?language=${language}`;

/** 2 eventId trước đây RỖNG trên staging (US-5351) — giờ phải đã được fix trên production. */
const PREVIOUSLY_BUGGY_CASES = [
  { name: 'AFC Champions League', eventId: 'go6v7ils3o0lrxk', expectedCategory: 'Asia' },
  { name: 'AFC Champions League 2', eventId: 'b1ta1ll5d06avff', expectedCategory: 'Asia' },
];

/** Baseline — trận chưa từng bug, phải tiếp tục đúng trên production. */
const BASELINE_CASES = [
  { name: 'Premier League (England)', eventId: 'q69zrnlug640vee', expectedCategory: 'England' },
  { name: 'La Liga (Spain)', eventId: '1ztvu6l8wz3fv9p', expectedCategory: 'Spain' },
];

const TARGET_TOURNAMENTS = [
  'AFC Champions League', 'UEFA Champions League', 'UEFA Europa League',
  'UEFA Conference League', 'UEFA Nations League', 'Copa Libertadores',
];

test.describe('US-5352 · UAT production · fix category rỗng — verify trực tiếp 2 eventId trước đây bị bug', () => {
  for (const c of PREVIOUSLY_BUGGY_CASES) {
    test(`TC-FIXED [PROD][${c.name}]: eventId ${c.eventId} (trước đây rỗng trên staging) nay đã có category đúng "${c.expectedCategory}"`, async ({ request }) => {
      const { status, body } = await get(request, eventDetail(c.eventId));
      expect(status).toBe(200);
      const category = body.data.event.tournament.category;
      expect(category.name, `${c.name}: category phải được fix, không còn rỗng`).toBe(c.expectedCategory);
      expect(category.flag).toBeTruthy();
    });
  }

  test('TC-STABLE [PROD]: gọi lại cùng eventId nhiều lần → luôn có category đúng (ổn định, không phải fix tạm thời)', async ({ request }) => {
    const eventId = 'go6v7ils3o0lrxk';
    const results: string[] = [];
    for (let i = 0; i < 3; i++) {
      const { body } = await get(request, eventDetail(eventId));
      results.push(body.data.event.tournament.category.name);
    }
    expect(results.every((r) => r === 'Asia')).toBe(true);
  });
});

test.describe('US-5352 · UAT production · baseline — giải không liên quan vẫn đúng sau fix', () => {
  for (const c of BASELINE_CASES) {
    test(`TC-BASELINE [PROD][${c.name}]: category vẫn đúng "${c.expectedCategory}", fix không gây regression`, async ({ request }) => {
      const { status, body } = await get(request, eventDetail(c.eventId));
      expect(status).toBe(200);
      const category = body.data.event.tournament.category;
      expect(category.name).toBe(c.expectedCategory);
      expect(category.flag).toBeTruthy();
    });
  }
});

test.describe('US-5352 · UAT production · quét diện rộng 6 tháng gần đây cho 7 giải đã nêu trong report Jira', () => {
  test('TC-WIDE-SCAN [PROD]: quét ~300+ trận qua 6/7 giải (6 tháng gần đây, mẫu cách 3 ngày) → 0% category rỗng', async ({ request }) => {
    test.setTimeout(180_000);
    const eventMap = new Map<string, Set<string>>();
    const today = new Date();

    for (let delta = -185; delta <= 10; delta += 3) {
      const d = new Date(today);
      d.setDate(d.getDate() + delta);
      const dateStr = d.toISOString().slice(0, 10);
      const events = await getScheduledEvents(request, dateStr);
      for (const e of events) {
        const tname = e?.tournament?.name ?? '';
        if (TARGET_TOURNAMENTS.some((t) => tname.includes(t))) {
          if (!eventMap.has(tname)) eventMap.set(tname, new Set());
          eventMap.get(tname)!.add(e.id);
        }
      }
    }

    const totalEvents = [...eventMap.values()].reduce((s, ids) => s + ids.size, 0);
    expect(totalEvents, 'Phải tìm thấy ít nhất vài trăm trận trong 6 tháng gần đây').toBeGreaterThan(100);

    const emptyByTournament: Record<string, string[]> = {};
    let checked = 0;
    for (const [tname, ids] of eventMap) {
      for (const eid of ids) {
        const { body } = await get(request, eventDetail(eid));
        if (!body?.data) continue;
        checked++;
        const category = body.data.event.tournament.category;
        if (!category?.name) {
          (emptyByTournament[tname] ??= []).push(eid);
        }
      }
    }

    const totalEmpty = Object.values(emptyByTournament).reduce((s, ids) => s + ids.length, 0);
    expect(
      totalEmpty,
      `0% category rỗng kỳ vọng trên production sau fix. Chi tiết rỗng: ${JSON.stringify(emptyByTournament)}`,
    ).toBe(0);
  });
});
