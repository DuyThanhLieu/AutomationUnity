/**
 * US-5021 — [APP][Basketball][Team detail] So sánh Team (sub-task của story
 * cha US-4976). Jira chỉ có link swagger:
 * https://test-go-staging-api.uniscore.vn/api/v2/basketball/teams/_/swagger/
 *
 * Không có TDD riêng, không có API "/compare" — tính năng "So sánh Team" trên
 * APP dùng lại các endpoint single-team hiện có để FE tự ghép 2 đội song song.
 * US-5020 đã test: profile, team-statistics/seasons, statistics/overall,
 * top-players/overall. 3 endpoint CÒN LẠI chưa test (chính là dữ liệu "So
 * sánh" thật sự: phong độ, danh hiệu, đội hình):
 *   - GET /teams/{ref_id}/performance   (phong độ gần đây + điểm theo kèo mở cửa)
 *   - GET /teams/{ref_id}/titles        (danh hiệu)
 *   - GET /teams/{ref_id}/squad-info    (sĩ số, tuổi/chiều cao TB, cầu thủ ngoại)
 *
 * PHÁT HIỆN QUAN TRỌNG — swagger docs SAI mã `code` cho cả 3 endpoint:
 *   Swagger ghi "code 1 (OK) or 4 (none)" / "4 (no squad)", nhưng verify thật
 *   21/10/2026: trường hợp "không có dữ liệu" LUÔN trả code=2, KHÔNG BAO GIỜ
 *   là 4 (đã thử titles/squad-info cho 5+ đội khác nhau + id không tồn tại).
 *   Cần báo dev sửa lại docs cho khớp hành vi thật, tránh FE check sai code.
 */
import { test, expect } from '@playwright/test';
import { get } from './lib/teams-client';
import { SAMPLE_TEAMS, EDGE_CASE_TEAMS } from './lib/teams-client';

const performance = (teamId: string) => `/teams/${teamId}/performance`;
const titles = (teamId: string) => `/teams/${teamId}/titles`;
const squadInfo = (teamId: string) => `/teams/${teamId}/squad-info`;

test.describe('US-5021 · performance (phong độ gần đây)', () => {
  test('đội có trận đã đấu → code 1, events là mảng trận gần nhất, points keyed theo eventId', async ({ request }) => {
    const res = await get(request, performance(SAMPLE_TEAMS.orlandoMagic.teamId));
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(1);
    expect(Array.isArray(res.body.data.events)).toBe(true);
    expect(res.body.data.events.length).toBeGreaterThan(0);
    expect(typeof res.body.data.points).toBe('object');
  });

  test('mỗi event có đủ homeTeam/awayTeam {id,name,shortName,slug} và winnerCode', async ({ request }) => {
    const res = await get(request, performance(SAMPLE_TEAMS.orlandoMagic.teamId));
    for (const e of res.body.data.events) {
      expect(typeof e.id).toBe('string');
      expect(typeof e.winnerCode).toBe('number');
      for (const team of [e.homeTeam, e.awayTeam]) {
        expect(team).toHaveProperty('id');
        expect(team).toHaveProperty('name');
        expect(team).toHaveProperty('shortName');
        expect(team).toHaveProperty('slug');
      }
    }
  });

  test('đội đang xét (Orlando Magic) phải xuất hiện ở homeTeam HOẶC awayTeam của MỌI trận trả về', async ({ request }) => {
    const teamId = SAMPLE_TEAMS.orlandoMagic.teamId;
    const res = await get(request, performance(teamId));
    for (const e of res.body.data.events) {
      const involved = e.homeTeam.id === teamId || e.awayTeam.id === teamId;
      expect(involved, `event ${e.id} không có team ${teamId}`).toBe(true);
    }
  });

  test('points: mỗi eventId trong points phải tương ứng với 1 event trong danh sách (không có điểm mồ côi)', async ({ request }) => {
    const res = await get(request, performance(SAMPLE_TEAMS.orlandoMagic.teamId));
    const eventIds = new Set(res.body.data.events.map((e: any) => e.id));
    for (const pointEventId of Object.keys(res.body.data.points)) {
      expect(eventIds.has(pointEventId), `points có eventId ${pointEventId} không khớp event nào`).toBe(true);
    }
  });

  test('points là số (có thể âm, dương, hoặc thập phân) — không phải chuỗi hay null', async ({ request }) => {
    const res = await get(request, performance(SAMPLE_TEAMS.orlandoMagic.teamId));
    for (const [, value] of Object.entries(res.body.data.points)) {
      expect(typeof value).toBe('number');
    }
  });

  test('đội không có trận đã đấu (national team) → code phù hợp, events rỗng hoặc data null, không lỗi 500', async ({ request }) => {
    const res = await get(request, performance(EDGE_CASE_TEAMS.nationalTeam.teamId));
    expect(res.status).toBe(200);
    expect([1, 2]).toContain(res.body.code);
    if (res.body.code === 2) {
      expect(res.body.data === null || res.body.data.events.length === 0).toBe(true);
    }
  });

  test('team id không tồn tại → code 2, data.events rỗng (không lỗi 404/500)', async ({ request }) => {
    const res = await get(request, performance('nonexistent_team_id_xyz'));
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(2);
    expect(res.body.data.events).toEqual([]);
  });
});

test.describe('US-5021 · titles (danh hiệu)', () => {
  test('đội có danh hiệu (Boston Celtics, Cleveland Cavaliers) → code 1, mảng TeamTitle đầy đủ field', async ({ request }) => {
    const res = await get(request, titles(SAMPLE_TEAMS.bostonCeltics.teamId));
    expect(res.status).toBe(200);
    expect([1, 3]).toContain(res.body.code); // 1=OK, 3=served from cache (theo swagger)
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);

    const title = res.body.data[0];
    expect(typeof title.id).toBe('string');
    expect(typeof title.honor_id).toBe('string');
    expect(typeof title.honor_name).toBe('string');
    expect(typeof title.competition_id).toBe('string');
    expect(typeof title.competition_name).toBe('string');
    expect(typeof title.total).toBe('number');
    expect(typeof title.season).toBe('string');
    expect(typeof title.last).toBe('string');
  });

  test('[GHI NHẬN — SWAGGER SAI] đội không có danh hiệu → code THẬT là 2 (data null), KHÔNG PHẢI code 4 như docs mô tả', async ({ request }) => {
    // Swagger: "code 1 (OK) or 4 (none, data null)". Verify thật trên 2+ đội
    // khác nhau (Orlando Magic, national team sample) và id giả: luôn ra 2.
    const res = await get(request, titles(SAMPLE_TEAMS.orlandoMagic.teamId));
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(2);
    expect(res.body.data).toBeNull();
  });

  test('id.title luôn bằng chính team_ref_id đã truyền vào (field "id" là của team, không phải title)', async ({ request }) => {
    const teamId = SAMPLE_TEAMS.bostonCeltics.teamId;
    const res = await get(request, titles(teamId));
    for (const t of res.body.data) {
      expect(t.id).toBe(teamId);
    }
  });

  test('total (số lần vô địch) là số nguyên dương', async ({ request }) => {
    const res = await get(request, titles(SAMPLE_TEAMS.bostonCeltics.teamId));
    for (const t of res.body.data) {
      expect(Number.isInteger(t.total)).toBe(true);
      expect(t.total).toBeGreaterThan(0);
    }
  });

  test('team id không tồn tại → code 2, data null (không lỗi)', async ({ request }) => {
    const res = await get(request, titles('nonexistent_team_id_xyz'));
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(2);
    expect(res.body.data).toBeNull();
  });
});

test.describe('US-5021 · squad-info (thông tin đội hình)', () => {
  test('đội đầy đủ dữ liệu (Orlando Magic) → code 1, đủ 4 field đúng kiểu', async ({ request }) => {
    const res = await get(request, squadInfo(SAMPLE_TEAMS.orlandoMagic.teamId));
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(1);
    expect(typeof res.body.data.players).toBe('number');
    expect(typeof res.body.data.average_age).toBe('number');
    expect(typeof res.body.data.average_height).toBe('number');
    expect(typeof res.body.data.foreign_players).toBe('number');
  });

  test('players và foreign_players là số nguyên không âm; foreign_players <= players', async ({ request }) => {
    const res = await get(request, squadInfo(SAMPLE_TEAMS.orlandoMagic.teamId));
    const { players, foreign_players } = res.body.data;
    expect(Number.isInteger(players)).toBe(true);
    expect(Number.isInteger(foreign_players)).toBe(true);
    expect(players).toBeGreaterThan(0);
    expect(foreign_players).toBeGreaterThanOrEqual(0);
    expect(foreign_players).toBeLessThanOrEqual(players);
  });

  test('average_age trong khoảng hợp lý cho vận động viên chuyên nghiệp (18-45 tuổi)', async ({ request }) => {
    const res = await get(request, squadInfo(SAMPLE_TEAMS.orlandoMagic.teamId));
    expect(res.body.data.average_age).toBeGreaterThanOrEqual(18);
    expect(res.body.data.average_age).toBeLessThanOrEqual(45);
  });

  test('average_height trong khoảng hợp lý cho cầu thủ bóng rổ (180-230 cm)', async ({ request }) => {
    const res = await get(request, squadInfo(SAMPLE_TEAMS.orlandoMagic.teamId));
    expect(res.body.data.average_height).toBeGreaterThanOrEqual(180);
    expect(res.body.data.average_height).toBeLessThanOrEqual(230);
  });

  test('[GHI NHẬN — SWAGGER SAI] đội thiếu squad data → code THẬT là 2, KHÔNG PHẢI code 4 như docs mô tả', async ({ request }) => {
    const res = await get(request, squadInfo(EDGE_CASE_TEAMS.missingCoachVenue.teamId));
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(2);
    expect(res.body.data).toBeNull();
  });

  test('team id không tồn tại → code 2, data null (nhất quán với performance/titles)', async ({ request }) => {
    const res = await get(request, squadInfo('nonexistent_team_id_xyz'));
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(2);
    expect(res.body.data).toBeNull();
  });
});

test.describe('US-5021 · so sánh 2 team song song (luồng FE thật dùng cho "So sánh Team")', () => {
  test('gọi đồng thời performance+titles+squad-info cho 2 đội khác nhau → không trộn lẫn dữ liệu', async ({ request }) => {
    const teamA = SAMPLE_TEAMS.orlandoMagic.teamId;
    const teamB = SAMPLE_TEAMS.bostonCeltics.teamId; // có titles thật

    const [perfA, perfB, titlesA, titlesB, squadA, squadB] = await Promise.all([
      get(request, performance(teamA)),
      get(request, performance(teamB)),
      get(request, titles(teamA)),
      get(request, titles(teamB)),
      get(request, squadInfo(teamA)),
      get(request, squadInfo(teamB)),
    ]);

    for (const e of perfA.body.data.events) {
      expect(e.homeTeam.id === teamA || e.awayTeam.id === teamA).toBe(true);
    }
    for (const e of perfB.body.data.events) {
      expect(e.homeTeam.id === teamB || e.awayTeam.id === teamB).toBe(true);
    }

    expect(titlesA.body.code).toBe(2);
    expect([1, 3]).toContain(titlesB.body.code); // 1=OK, 3=served from cache
    expect(titlesB.body.data[0].id).toBe(teamB);

    // squad-info không trả kèm team id trong body (chỉ 4 số liệu), nên "không
    // trộn lẫn" được xác nhận qua request/response pairing đúng teamId ở URL
    // (đã verify qua performance/titles ở trên dùng id tường minh) — ở đây chỉ
    // xác nhận cả 2 request độc lập đều trả dữ liệu hợp lệ, không bị cache lẫn.
    expect(squadA.status).toBe(200);
    expect(squadB.status).toBe(200);
    expect(squadA.body.code).toBe(1);
    expect(squadB.body.code).toBe(1);
  });
});
