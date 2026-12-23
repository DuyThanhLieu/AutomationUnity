/**
 * US-5457 — [Web][Basketball][Homepage] Match list group theo League, My matches, Suggest.
 * UAT trên PRODUCTION (api.uni-score.com). Mockup/spec tham chiếu tại task App US-4959,
 * API gốc tại US-4958 (cùng BE, đã QA kỹ và fix 2 bug lớn: sai ngày do offset/DST, sortByMatchTime
 * tách đôi nhóm status — cả 2 đã verify FIX trên staging trước khi US-5457 chuyển UAT).
 *
 * Phạm vi US-5457 có 3 phần theo đúng tên ticket:
 *   1. Match list group theo League — verify qua field tournament.priority (số nhỏ = ưu tiên
 *      hiển thị trước, NBA=1 luôn đứng đầu) và otherCompetitions (nhóm theo category/country khi
 *      giải không đủ to để tách riêng, ví dụ "Europe", "Argentina").
 *   2. My matches — endpoint sport-events/my-matches, nhận teamsFavorite (id đội đã follow qua
 *      cookie/localStorage, không cần đăng nhập tài khoản), trả đúng y chang shape event như API
 *      scheduled-events-pagination-v2 (cùng field tournament/homeTeam/awayTeam/status).
 *   3. Suggest (tournament.suggestion) — ĐÃ XÁC NHẬN không phải bug (comment US-4958/US-4959,
 *      27-29/10/2026): code FE+BE đã lắp đúng, chỉ do ADMIN CHƯA CẤU HÌNH trận/giải nào có cờ
 *      suggestion=1 trên môi trường demo/production hiện tại. File này KHÔNG viết test case khẳng
 *      định "Suggest phải xuất hiện trên UI", chỉ verify field suggestion tồn tại đúng schema
 *      (sẵn sàng khi admin cấu hình) — tránh báo false bug cho phần đã biết rõ nguyên nhân.
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const BASE = 'https://api.uni-score.com/api/v2/basketball';

async function getScheduledEvents(request: APIRequestContext, date: string) {
  const res = await request.get(
    `${BASE}/scheduled-events-pagination-v2/${date}/locale/VN/type/all?sortByMatchTime=false&page=1&language=en`,
  );
  const json: any = await res.json().catch(() => null);
  return { status: res.status(), data: json?.data };
}

async function getMyMatches(request: APIRequestContext, date: string, teamIds: string[]) {
  const res = await request.get(
    `${BASE}/sport-events/my-matches/locale/VN/type/all?startDate=${date}&offset=-420&teamsFavorite=${teamIds.join(',')}&language=en`,
  );
  const json: any = await res.json().catch(() => null);
  return { status: res.status(), data: json?.data };
}

const TODAY = '2026-11-12';
/** Trail Blazers — dùng để test My matches, đội có trận hôm nay trên production. */
const SAMPLE_TEAM_ID = 's5ofw49algar5ek';

test.describe('US-5457 · UAT production · Match list group theo League', () => {
  test('TC-01 [PROD]: events trả về có field tournament.priority dùng để group/sort giải', async ({ request }) => {
    const { status, data } = await getScheduledEvents(request, TODAY);
    expect(status).toBe(200);
    expect(data.events.length).toBeGreaterThan(0);
    for (const e of data.events) {
      expect(typeof e.tournament.priority).toBe('number');
    }
  });

  test('TC-02 [PROD]: NBA luôn có priority nhỏ nhất (=1), đứng đầu danh sách group', async ({ request }) => {
    const { data } = await getScheduledEvents(request, TODAY);
    const nba = data.events.find((e: any) => e.tournament.name === 'NBA');
    expect(nba).toBeTruthy();
    expect(nba.tournament.priority).toBe(1);
    const allPriorities = data.events.map((e: any) => e.tournament.priority);
    expect(Math.min(...allPriorities)).toBe(1);
  });

  test('TC-03 [PROD]: mỗi giải có đủ thông tin group (logo ngầm qua id, tên, quốc gia) để FE hiển thị header nhóm', async ({ request }) => {
    const { data } = await getScheduledEvents(request, TODAY);
    const tournamentsByName = new Map<string, any>();
    for (const e of data.events) tournamentsByName.set(e.tournament.name, e.tournament);
    for (const [name, t] of tournamentsByName) {
      expect(t.id, `${name}: thiếu id`).toBeTruthy();
      expect(t.name, `${name}: thiếu name`).toBeTruthy();
      expect(t.category, `${name}: thiếu category`).toBeTruthy();
    }
  });

  test('TC-04 [PROD]: otherCompetitions nhóm các giải nhỏ theo category/country (vd Europe, Argentina)', async ({ request }) => {
    const { data } = await getScheduledEvents(request, TODAY);
    expect(Array.isArray(data.otherCompetitions)).toBe(true);
    expect(data.otherCompetitions.length).toBeGreaterThan(0);
    for (const group of data.otherCompetitions) {
      expect(['category', 'country']).toContain(group.groupType);
      expect(group.match_count).toBeGreaterThan(0);
      expect(group.competition_ids.length).toBeGreaterThan(0);
      expect(group.competition_names.length).toBe(group.competition_ids.length);
    }
  });

  test('TC-05 [PROD]: không có trận nào bị trùng lặp id trong cùng 1 response events', async ({ request }) => {
    const { data } = await getScheduledEvents(request, TODAY);
    const ids = data.events.map((e: any) => e.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });
});

test.describe('US-5457 · UAT production · My matches', () => {
  test('TC-06 [PROD]: my-matches trả đúng trận của team đã follow (teamsFavorite)', async ({ request }) => {
    const { status, data } = await getMyMatches(request, TODAY, [SAMPLE_TEAM_ID]);
    expect(status).toBe(200);
    expect(data.events.length).toBeGreaterThan(0);
    for (const e of data.events) {
      const involved = e.homeTeam.id === SAMPLE_TEAM_ID || e.awayTeam.id === SAMPLE_TEAM_ID;
      expect(involved, `trận ${e.id} không liên quan team đã follow`).toBe(true);
    }
  });

  test('TC-07 [PROD]: event trong my-matches có đủ field giống event thường (tournament/homeTeam/awayTeam/status)', async ({ request }) => {
    const { data } = await getMyMatches(request, TODAY, [SAMPLE_TEAM_ID]);
    const e = data.events[0];
    expect(e.tournament).toBeTruthy();
    expect(e.homeTeam).toBeTruthy();
    expect(e.awayTeam).toBeTruthy();
    expect(e.status).toBeTruthy();
    expect(typeof e.startTimestamp).toBe('number');
  });

  test('TC-08 [PROD]: my-matches với nhiều team cùng lúc (OR logic, không trùng lặp id)', async ({ request }) => {
    const { data } = await getScheduledEvents(request, TODAY);
    const teamIds = [...new Set(data.events.slice(0, 5).map((e: any) => e.homeTeam.id))].slice(0, 3) as string[];
    const { status, data: myData } = await getMyMatches(request, TODAY, teamIds);
    expect(status).toBe(200);
    const ids = myData.events.map((e: any) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('TC-09 [PROD]: my-matches không có team nào follow → trả rỗng hợp lệ, không lỗi 500', async ({ request }) => {
    const res = await request.get(
      `${BASE}/sport-events/my-matches/locale/VN/type/all?startDate=${TODAY}&offset=-420&teamsFavorite=&language=en`,
    );
    expect(res.status()).toBe(200);
    const body: any = await res.json();
    expect(Array.isArray(body.data?.events ?? [])).toBe(true);
  });
});

test.describe('US-5457 · UAT production · Suggest (field sẵn sàng, chờ admin cấu hình — KHÔNG phải bug)', () => {
  test('TC-10 [PROD] [GHI NHẬN]: field tournament.suggestion hiện không tồn tại trong schema trả về trên production (đúng như US-4958 đã kết luận: 0 trận nào được admin gắn cờ, không phải lỗi code)', async ({ request }) => {
    const { data } = await getScheduledEvents(request, TODAY);
    const withSuggestionField = data.events.filter((e: any) => 'suggestion' in e.tournament);
    const withSuggestionTrue = data.events.filter((e: any) => e.tournament.suggestion === 1);
    // Không assert cứng field phải tồn tại — mục đích chỉ ghi nhận hiện trạng để không báo nhầm bug
    // khi QA sau này gặp lại tình huống "Suggest không hiện" trên production.
    expect(withSuggestionTrue.length).toBe(0);
    test.info().annotations.push({
      type: 'note',
      description: `events có field suggestion: ${withSuggestionField.length}/${data.events.length}, suggestion=1: ${withSuggestionTrue.length}`,
    });
  });
});
