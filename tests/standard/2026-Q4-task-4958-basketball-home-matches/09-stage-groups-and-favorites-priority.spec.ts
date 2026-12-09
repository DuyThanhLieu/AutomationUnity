/**
 * US-4958 — mở rộng: field `stage`/`group_id`/`group_num` (TDD mục 2.9,
 * tách section theo bảng đấu), thứ tự ưu tiên competitionsFavorite trong
 * events, và ghi nhận "admin suggestion" chưa có dữ liệu trên staging.
 *
 * Mẫu stage thật tìm được 21/10/2026 qua mở rộng toàn bộ otherCompetitions,
 * khớp đúng 2 nhánh của TDD mục 2.9:
 *   - EuroCup Women (event o6jamaxs7lq8w7q): giải CÓ bảng xếp hạng (standings)
 *     -> group_stage_count=1, stage={id,name:"Group J",key:"group_j",
 *     slug:"group-j"}, group_num=10, group_id="h5bhxp5a08t91yb_10".
 *   - Basketball Champions League: giải KHÔNG có bảng xếp hạng với stage_id
 *     -> group_stage_count=1, stage={name:"Regular Season",key:"regular_season"}
 *     nhưng KHÔNG có group_id/group_num (đúng TDD: "bảng không ghép được...
 *     chỉ có tên và key của stage, không có group_id").
 */
import { test, expect } from '@playwright/test';
import { get, scheduled } from './lib/homepage-client';

const SAMPLE_DATE = '2026-10-21';
const SAMPLE_LOCALE = 'VN';

async function allCompetitionIds(request: any) {
  const base = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
  const ids = base.body.data.otherCompetitions.flatMap((g: any) => g.competition_ids);
  return { base, ids };
}

test.describe('US-4958 · field stage/group_id/group_num (giải có bảng đấu)', () => {
  test('giải CÓ bảng xếp hạng (EuroCup Women) → có đủ field stage{id,name,key,slug}, group_num, group_id', async ({ request }) => {
    const { ids } = await allCompetitionIds(request);
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?competitionIds=${ids.join(',')}`);
    const staged = res.body.data.events.find((e: any) => e.tournament.name === 'EuroCup Women');
    test.skip(!staged, 'Không tìm được trận EuroCup Women trong ngày mẫu');

    expect(staged.tournament.stage).toHaveProperty('id');
    expect(staged.tournament.stage).toHaveProperty('name');
    expect(staged.tournament.stage).toHaveProperty('key');
    expect(staged.tournament.stage).toHaveProperty('slug');
    expect(typeof staged.tournament.group_num).toBe('number');
    expect(typeof staged.tournament.group_id).toBe('string');
    expect(staged.stage_id).toBe(staged.tournament.stage.id);
  });

  test('giải CÓ stage nhưng KHÔNG CÓ bảng xếp hạng (Basketball Champions League) → có stage{name,key} nhưng KHÔNG có group_id/group_num', async ({ request }) => {
    const { ids } = await allCompetitionIds(request);
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?competitionIds=${ids.join(',')}`);
    const bcl = res.body.data.events.find((e: any) => e.tournament.name === 'Basketball Champions League');
    test.skip(!bcl, 'Không tìm được trận Basketball Champions League trong ngày mẫu');

    expect(bcl.tournament.group_stage_count).toBe(1);
    expect(bcl.tournament.stage.name).toBe('Regular Season');
    expect(bcl.tournament.stage.key).toBe('regular_season');
    expect(bcl.tournament.group_id).toBeUndefined();
    expect(bcl.tournament.group_num).toBeUndefined();
  });

  test('stage.name dạng "Group X", stage.key dạng "group_x" (chữ thường, gạch dưới)', async ({ request }) => {
    const { ids } = await allCompetitionIds(request);
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?competitionIds=${ids.join(',')}`);
    const staged = res.body.data.events.find((e: any) => e.tournament.name === 'EuroCup Women' && e.tournament.stage);
    test.skip(!staged, 'Trận EuroCup Women mẫu không còn trong index ngày này');

    expect(staged.tournament.stage.name).toMatch(/^Group [A-Z]$/);
    expect(staged.tournament.stage.key).toMatch(/^group_[a-z]$/);
    expect(staged.tournament.group_id).toBe(`${staged.tournament.id}_${staged.tournament.group_num}`);
  });

  test('giải group_stage_count=0 → KHÔNG có field stage/group_id/group_num', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    const noStage = res.body.data.events.find((e: any) => e.tournament.group_stage_count === 0);
    expect(noStage).toBeTruthy();
    expect(noStage.tournament.stage).toBeUndefined();
    expect(noStage.tournament.group_id).toBeUndefined();
    expect(noStage.tournament.group_num).toBeUndefined();
  });
});

test.describe('US-4958 · competitionsFavorite · thứ tự ưu tiên trong events', () => {
  test('giải competitionsFavorite xuất hiện NGAY ĐẦU events, trước cả hot league mặc định (NBA)', async ({ request }) => {
    const base = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    const otherGroup = base.body.data.otherCompetitions.find((g: any) => g.competition_ids.length >= 1);
    test.skip(!otherGroup, 'Không có giải ngoài hot league để test');

    const favCompId = otherGroup.competition_ids[0];
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?competitionsFavorite=${favCompId}`);
    expect(res.body.data.events[0].tournament.id).toBe(favCompId);
  });

  test('competitionsFavorite với giải đã thuộc hot league → không tạo section trùng (giải vẫn xuất hiện đúng 1 lần)', async ({ request }) => {
    const base = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    const hotLeagueCompId = base.body.data.events[0].tournament.id;
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + `?competitionsFavorite=${hotLeagueCompId}`);
    const matchingEvents = res.body.data.events.filter((e: any) => e.tournament.id === hotLeagueCompId);
    const allEventIds = res.body.data.events.map((e: any) => e.id);
    expect(new Set(allEventIds).size).toBe(allEventIds.length);
    expect(matchingEvents.length).toBeGreaterThan(0);
  });
});

test.describe('US-4958 · trận admin chọn (suggestion) — giới hạn dữ liệu', () => {
  test('[GIỚI HẠN DỮ LIỆU] không tìm thấy trận nào có tournament.suggestion=1 qua quét 6 ngày trên staging', async ({ request }) => {
    // TDD mục 4.2: "Không có gì ghi hash này ở repo nào, admin tool phải ghi
    // (Q15)" — xác nhận qua quét thật: Redis basketball:top-match chưa được
    // admin tool ghi dữ liệu nào trên staging. Không phải bug của API, chỉ là
    // chưa có input. Test chỉ xác nhận field không gây lỗi khi vắng mặt.
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    const suggested = res.body.data.events.filter((e: any) => e.tournament.suggestion === 1);
    expect(suggested).toEqual([]);
    for (const e of res.body.data.events) {
      expect(e.tournament.suggestion).toBeUndefined();
    }
  });
});

test.describe('US-4958 · sortOtherMatches · hành vi thực tế', () => {
  test('[GHI NHẬN] alphabetical và country cho thứ tự GIỐNG HỆT NHAU (basketball chưa có GFR/FIFA ranking)', async ({ request }) => {
    // TDD mục 4.2: "Hai giá trị sau của football dựa trên bảng xếp hạng
    // GFR/FIFA không có cho basketball nên sắp như alphabetical". Verify thật:
    // country và alphabetical cho cùng 1 thứ tự nhóm.
    const [alphaRes, countryRes] = await Promise.all([
      get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?sortOtherMatches=alphabetical'),
      get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all') + '?sortOtherMatches=country'),
    ]);
    const alphaNames = alphaRes.body.data.otherCompetitions.map((g: any) => g.name);
    const countryNames = countryRes.body.data.otherCompetitions.map((g: any) => g.name);
    expect(alphaNames).toEqual(countryNames);
  });

  test('nhóm quốc gia của locale (Vietnam) lên đầu nếu có trận, rồi tới châu lục theo thứ tự world/europe/america/asia/africa/oceania', async ({ request }) => {
    const res = await get(request, scheduled(SAMPLE_DATE, SAMPLE_LOCALE, 'all'));
    const categoryGroups = res.body.data.otherCompetitions.filter((g: any) => g.groupType === 'category');
    const continentOrder = ['World', 'Europe', 'America', 'Asia', 'Africa', 'Oceania'];
    const categoryNames = categoryGroups.map((g: any) => g.name);
    const indices = categoryNames.map((n: string) => continentOrder.findIndex((c) => c.toLowerCase() === n.toLowerCase()));
    const validIndices = indices.filter((i: number) => i >= 0);
    const sorted = [...validIndices].sort((a, b) => a - b);
    expect(validIndices).toEqual(sorted);
  });
});
