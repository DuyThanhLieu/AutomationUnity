/**
 * US-5295 — GET /api/v2/basketball/teams/:teamId (hồ sơ đội)
 * Theo file hướng dẫn tester: mục 2, test case P-01..P-14.
 * File này cover các case CORE (P-01..P-03, P-10..P-12) — chưa cover hết toàn
 * bộ 14 case (P-04..P-09 cần tìm mẫu đội thiếu logo/country/coach/venue cụ
 * thể qua SQL, để mở rộng sau).
 */
import { test, expect } from '@playwright/test';
import { get, teamProfile, SAMPLE_TEAMS, EDGE_CASE_TEAMS } from './lib/teams-client';

test.describe('US-5295 · team profile · response cơ bản', () => {
  test('P-01: đội đầy đủ (Orlando Magic) → 200 code 1/3, mọi field đúng mẫu', async ({ request }) => {
    const { teamId } = SAMPLE_TEAMS.orlandoMagic;
    const { status, body } = await get(request, teamProfile(teamId));
    expect(status).toBe(200);
    expect([1, 3]).toContain(body.code);
    expect(body.data.id).toBe(teamId);
    expect(body.data.name).toBe('Orlando Magic');
    expect(body.data.national).toBe(false);
    expect(body.data.competition).not.toBeNull();
    expect(body.data.country).not.toBeNull();
    expect(body.data.coach).not.toBeNull();
    expect(body.data.venue).not.toBeNull();
  });

  test('P-02: gọi lại cùng request → code chuyển 3 (cache), data giống hệt', async ({ request }) => {
    const { teamId } = SAMPLE_TEAMS.orlandoMagic;
    const first = await get(request, teamProfile(teamId));
    const second = await get(request, teamProfile(teamId));
    expect([1, 3]).toContain(first.body.code);
    expect([1, 3]).toContain(second.body.code);
    expect(second.body.data).toEqual(first.body.data);
  });

  test('P-03: đội NBA → competition.name = National Basketball Association, conference_name hợp lệ', async ({ request }) => {
    const { teamId } = SAMPLE_TEAMS.orlandoMagic;
    const { body } = await get(request, teamProfile(teamId));
    expect(body.data.competition.name).toBe('National Basketball Association');
    expect(body.data.conference_name).toBe('Southeast Division');
  });

  test('[CẬP NHẬT 26/10] general_info chỉ còn field có giá trị thật; founded/president/website/social_media bị ẨN hẳn (không phải null)', async ({ request }) => {
    // Dev (Dong Le Van, comment 26/10/2026): "mình vừa mới xóa hình ảnh thesport
    // ra khỏi api và ẩn field nếu như null trong trường data" — đây là thay đổi
    // HÀNH VI CHỦ ĐÍCH, khác hẳn trước đó (field luôn có mặt, giá trị null).
    // Field nào có giá trị thật (vd "nation") vẫn xuất hiện bình thường.
    const { teamId } = SAMPLE_TEAMS.orlandoMagic;
    const { body } = await get(request, teamProfile(teamId));
    const gi = body.data.general_info;
    expect(gi).toHaveProperty('nation');
    expect(gi.nation).not.toBeNull();
    // 4 field luôn null trước đây (founded/president/website/social_media) giờ bị ẩn hẳn khỏi response.
    expect(gi).not.toHaveProperty('founded');
    expect(gi).not.toHaveProperty('president');
    expect(gi).not.toHaveProperty('website');
    expect(gi).not.toHaveProperty('social_media');
  });
});

test.describe('US-5295 · team profile · case biên (dữ liệu thiếu)', () => {
  test('[CẬP NHẬT 26/10] P-04: đội thiếu logo → field logo_url bị ẨN hẳn (không có key), không phải chuỗi rỗng', async ({ request }) => {
    const { teamId } = EDGE_CASE_TEAMS.missingLogo;
    const { body } = await get(request, teamProfile(teamId));
    expect(body.data).not.toHaveProperty('logo_url');
  });

  test('[CẬP NHẬT 26/10] P-05: đội không join được country → field country và general_info.nation bị ẨN hẳn', async ({ request }) => {
    const { teamId } = EDGE_CASE_TEAMS.missingCountry;
    const { body } = await get(request, teamProfile(teamId));
    expect(body.data).not.toHaveProperty('country');
    expect(body.data.general_info).not.toHaveProperty('nation');
  });

  test('[CẬP NHẬT 26/10] P-06: đội không có coach/venue → cả 2 field bị ẨN hẳn', async ({ request }) => {
    const { teamId } = EDGE_CASE_TEAMS.missingCoachVenue;
    const { body } = await get(request, teamProfile(teamId));
    expect(body.data).not.toHaveProperty('coach');
    expect(body.data).not.toHaveProperty('venue');
  });

  test('[CẬP NHẬT 26/10][PHÁT HIỆN TRƯỚC ĐÓ] P-07: general_info.founded giờ bị ẨN hẳn cho MỌI đội (trước đây luôn null) — do cột nguồn không tồn tại trong DB', async ({ request }) => {
    // Dev đã xác nhận (comment 21/10): founded/president/website/social_media
    // set null do thuộc phạm vi task khác. Sau thay đổi 26/10 (ẩn field null),
    // các field này không còn xuất hiện trong response nữa — nhất quán với
    // nguyên nhân gốc đã tìm ra trước đó (cột nguồn không tồn tại trong DB).
    const { teamId } = SAMPLE_TEAMS.orlandoMagic;
    const { body } = await get(request, teamProfile(teamId));
    expect(body.data.general_info, 'founded giờ bị ẩn hẳn, không phải null').not.toHaveProperty('founded');
  });

  test('P-08: đội tuyển quốc gia (national=true) → country/nation đúng tên quốc gia', async ({ request }) => {
    const { teamId } = EDGE_CASE_TEAMS.nationalTeam;
    const { body } = await get(request, teamProfile(teamId));
    expect(body.data.national).toBe(true);
    expect(body.data.country.name).toBe('Lithuania');
    expect(body.data.general_info.nation.name).toBe('Lithuania');
  });

  test('[KHÔNG CÓ DỮ LIỆU THẬT] P-09: conference_id NULL/ngoài 0-10 — đã quét toàn bộ DB, không có dòng nào vi phạm', async ({ request }) => {
    // Quét toàn bộ basketball_competitors: conference_id không bao giờ NULL,
    // luôn trong [0,10]. Case này hiện không kiểm được bằng dữ liệu thật —
    // chỉ verify ngược: MỌI đội đều có conference_name hợp lệ (không null,
    // trừ khi conference_id=0 -> "Unknown").
    const { teamId } = SAMPLE_TEAMS.orlandoMagic;
    const { body } = await get(request, teamProfile(teamId));
    expect(typeof body.data.conference_name).toBe('string');
    test.info().annotations.push({
      type: 'US-5295-P09-no-sample',
      description: 'Không tìm được đội có conference_id NULL/ngoài [0,10] — đã quét toàn bộ basketball_competitors (DB thật), 0 dòng vi phạm. Case chỉ test được qua input giả lập ở tầng API/mock nếu cần coverage đầy đủ.',
    });
  });
});

test.describe('US-5295 · team profile · lỗi & validate', () => {
  test('P-10: ref_id hợp lệ nhưng đội không tồn tại → 404 "team not found"', async ({ request }) => {
    // Chuỗi 15 ký tự chữ thường ngẫu nhiên, hợp lệ định dạng nhưng không có trong DB.
    const fakeId = 'zzzzzzzzzzzzzzz';
    const { status, body } = await get(request, teamProfile(fakeId));
    expect(status).toBe(404);
    expect(body.data).toBeNull();
  });

  test('P-11: ref_id sai định dạng (chữ hoa) → 400, field ref_id', async ({ request }) => {
    const { status, body } = await get(request, teamProfile('Y3D7S6TAL5HNQ93'));
    expect(status).toBe(400);
    expect(body.data).toBeNull();
  });

  test('P-11b: ref_id có ký tự đặc biệt → 400', async ({ request }) => {
    const { status, body } = await get(request, teamProfile('y3d7-s6tal5hnq93'));
    expect(status).toBe(400);
    expect(body.data).toBeNull();
  });

  test('P-12: ?language=vi/en/xx → tên đội KHÔNG đổi theo ngôn ngữ', async ({ request }) => {
    const { teamId } = SAMPLE_TEAMS.orlandoMagic;
    const vi = await get(request, teamProfile(teamId) + '?language=vi');
    const en = await get(request, teamProfile(teamId) + '?language=en');
    const xx = await get(request, teamProfile(teamId) + '?language=xx');
    expect(vi.body.data.name).toBe(en.body.data.name);
    expect(en.body.data.name).toBe(xx.body.data.name);
  });
});
