/**
 * US-5297 — GET /teams/:teamId/unique-tournament/:competitionId/season/:seasonId/top-players/overall
 * Theo file hướng dẫn tester: mục 5, test case T-01..T-23.
 * Tham số/lỗi 400/404/logic scope giống hệt API 3 (US-5296).
 */
import { test, expect } from '@playwright/test';
import { get, teamTopPlayers, SAMPLE_TEAMS, SAMPLE_TOP_PLAYER, EDGE_CASE_TEAMS } from './lib/teams-client';

const LEADER_KEYS = ['points', 'rebounds', 'assists', 'steals', 'blocks', 'field_goal_percentage', 'free_throw_percentage', 'three_point_percentage'];

test.describe('US-5297 · top players · response cơ bản', () => {
  test('T-02: mẫu chuẩn Boston NBA 2024-2025 scope 5 — leader points = Tatum, value 26.83, games_played 72', async ({ request }) => {
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.bostonCeltics;
    const { body } = await get(request, teamTopPlayers(teamId, competitionId, seasonId, 5));
    const pointsLeader = body.data.leaders.points;
    expect(pointsLeader.player_id).toBe(SAMPLE_TOP_PLAYER.bostonTatumPlayerId);
    expect(pointsLeader.name).toBe('J. Tatum');
    expect(pointsLeader.value).toBe(26.83);
    expect(pointsLeader.games_played).toBe(72);
  });

  test('T-07: cầu thủ 1/1 ném field goal → có thể dẫn đầu value 100, attempts 1', async ({ request }) => {
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.bostonCeltics;
    const { body } = await get(request, teamTopPlayers(teamId, competitionId, seasonId, 5));
    const fgLeader = body.data.leaders.field_goal_percentage;
    // Mẫu thật đã verify: D.Skapintsev value=100, attempts=1, games_played=1.
    expect(fgLeader.value).toBe(100);
    expect(fgLeader.attempts).toBe(1);
    expect(fgLeader.games_played).toBe(1);
  });

  test('[CẬP NHẬT 26/10] T-14/T-15: name ưu tiên short_name; avatar_url (ảnh TheSport) đã bị XOÁ hẳn khỏi response', async ({ request }) => {
    // Dev (Dong Le Van, comment 26/10/2026): "mình vừa mới xóa hình ảnh thesport
    // ra khỏi api" — áp dụng cả cho leader player, không chỉ team logo.
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.bostonCeltics;
    const { body } = await get(request, teamTopPlayers(teamId, competitionId, seasonId, 5));
    for (const key of LEADER_KEYS) {
      const leader = body.data.leaders[key];
      if (leader && leader.name) {
        expect(typeof leader.name).toBe('string');
        expect(leader, `${key} không được còn avatar_url`).not.toHaveProperty('avatar_url');
      }
    }
  });

  test('T-16: mỗi leader được chọn ĐỘC LẬP theo đúng chỉ số của nó (không phải cùng 1 người cho tất cả)', async ({ request }) => {
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.bostonCeltics;
    const { body } = await get(request, teamTopPlayers(teamId, competitionId, seasonId, 5));
    const names = LEADER_KEYS.map((k) => body.data.leaders[k]?.name).filter(Boolean);
    const uniqueNames = new Set(names);
    // Mẫu Boston thật: Tatum (points/rebounds/assists), Brown (steals), Porzingis (blocks), Skapintsev (FG%), Hauser (FT%/3P%) — ít nhất 4 người khác nhau.
    expect(uniqueNames.size).toBeGreaterThanOrEqual(4);
  });

  test('T-01: đội có player stats, scope=5 → code 1/3, đủ 8 leader key', async ({ request }) => {
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.orlandoMagic;
    const { status, body } = await get(request, teamTopPlayers(teamId, competitionId, seasonId, 5));
    expect(status).toBe(200);
    expect([1, 2, 3]).toContain(body.code);
    if (body.code === 2) {
      test.skip(true, 'Mùa mẫu không có player stats cho scope này');
    }
    for (const key of LEADER_KEYS) {
      expect(body.data.leaders, `thiếu leader ${key}`).toHaveProperty(key);
    }
  });

  test('T-03: gọi lại T-01 → code 3, data giống hệt', async ({ request }) => {
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.orlandoMagic;
    const first = await get(request, teamTopPlayers(teamId, competitionId, seasonId, 5));
    test.skip(first.body.code === 2, 'Mùa mẫu không có player stats');
    const second = await get(request, teamTopPlayers(teamId, competitionId, seasonId, 5));
    expect(second.body.data).toEqual(first.body.data);
  });

  test('T-04: player_id trong response phải là chuỗi đã mã hoá (không phải raw id TheSports)', async ({ request }) => {
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.orlandoMagic;
    const { body } = await get(request, teamTopPlayers(teamId, competitionId, seasonId, 5));
    test.skip(body.code === 2, 'Mùa mẫu không có player stats');
    for (const key of LEADER_KEYS) {
      const leader = body.data.leaders[key];
      if (leader) {
        expect(leader.player_id, `${key}.player_id phải là chuỗi ref_id hợp lệ (a-z0-9)`).toMatch(/^[a-z0-9]{1,20}$/);
      }
    }
  });

  test('[CẬP NHẬT 26/10] 5 chỉ số đếm (points/rebounds/assists/steals/blocks) KHÔNG có field attempts (trước đây null); 3 chỉ số % có attempts số', async ({ request }) => {
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.orlandoMagic;
    const { body } = await get(request, teamTopPlayers(teamId, competitionId, seasonId, 5));
    test.skip(body.code === 2, 'Mùa mẫu không có player stats');
    const countKeys = ['points', 'rebounds', 'assists', 'steals', 'blocks'];
    const pctKeys = ['field_goal_percentage', 'free_throw_percentage', 'three_point_percentage'];
    for (const key of countKeys) {
      const leader = body.data.leaders[key];
      if (leader) expect(leader, `${key} không được có field attempts`).not.toHaveProperty('attempts');
    }
    for (const key of pctKeys) {
      const leader = body.data.leaders[key];
      if (leader) expect(leader.attempts, `${key}.attempts phải là số`).not.toBeNull();
    }
  });
});

test.describe('US-5297 · top players · tie-break (hoà điểm/hoà %)', () => {
  test('T-05: 2 cầu thủ hoà points/court ở đầu bảng → chọn raw player_id NHỎ HƠN', async ({ request }) => {
    const { teamId, competitionId, seasonId, scope, expectedWinnerPlayerId } = EDGE_CASE_TEAMS.tiePoints;
    const { body } = await get(request, teamTopPlayers(teamId, competitionId, seasonId, scope));
    expect(body.data.leaders.points.player_id).toBe(expectedWinnerPlayerId);
    expect(body.data.leaders.points.value).toBeCloseTo(25.31, 2);
  });

  test('T-06: 2 cầu thủ hoà field_goal% (cùng made/attempts/court) → chọn raw player_id NHỎ HƠN', async ({ request }) => {
    const { teamId, competitionId, seasonId, scope, expectedWinnerPlayerId } = EDGE_CASE_TEAMS.tieFieldGoalPct;
    const { body } = await get(request, teamTopPlayers(teamId, competitionId, seasonId, scope));
    expect(body.data.leaders.field_goal_percentage.player_id).toBe(expectedWinnerPlayerId);
    expect(body.data.leaders.field_goal_percentage.value).toBeCloseTo(67.29, 2);
    expect(body.data.leaders.field_goal_percentage.attempts).toBe(107);
  });
});

test.describe('US-5297 · top players · lỗi & validate (giống logic API 3)', () => {
  test('T-17: có player rows, không gửi scope → 400', async ({ request }) => {
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.orlandoMagic;
    const { status } = await get(request, teamTopPlayers(teamId, competitionId, seasonId));
    expect(status).toBe(400);
  });

  test('T-18: scope abc/rỗng/99999 → 400', async ({ request }) => {
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.orlandoMagic;
    for (const badScope of ['', 'abc', '99999']) {
      const { status } = await get(request, `${teamTopPlayers(teamId, competitionId, seasonId)}?scope=${badScope}`);
      expect(status, `scope=${badScope} phải trả 400`).toBe(400);
    }
  });

  test('T-19: scope không có row (sai giải/mùa) → code 2, data null', async ({ request }) => {
    const { teamId, seasonId } = SAMPLE_TEAMS.orlandoMagic;
    const { competitionId: koshigayaCompId } = SAMPLE_TEAMS.koshigayaAlphas;
    const { status, body } = await get(request, teamTopPlayers(teamId, koshigayaCompId, seasonId, 5));
    expect(status).toBe(200);
    expect(body.code).toBe(2);
    expect(body.data).toBeNull();
  });

  test('T-20: đội không tồn tại → 404', async ({ request }) => {
    const { competitionId, seasonId } = SAMPLE_TEAMS.orlandoMagic;
    const { status } = await get(request, teamTopPlayers('zzzzzzzzzzzzzzz', competitionId, seasonId, 5));
    expect(status).toBe(404);
  });

  test('T-21: ID sai định dạng ở team_ref_id → 400 (lỗi đầu tiên)', async ({ request }) => {
    const { competitionId, seasonId } = SAMPLE_TEAMS.orlandoMagic;
    const { status, body } = await get(request, teamTopPlayers('BAD TEAM ID', competitionId, seasonId, 5));
    expect(status).toBe(400);
    expect(body.data).toBeNull();
  });

  test('T-23: scope khác nhau cho kết quả riêng (không gộp)', async ({ request }) => {
    const { teamId, competitionId, seasonId } = SAMPLE_TEAMS.bostonCeltics;
    const scope5 = await get(request, teamTopPlayers(teamId, competitionId, seasonId, 5));
    const scope7 = await get(request, teamTopPlayers(teamId, competitionId, seasonId, 7));
    if (scope5.body.code !== 2 && scope7.body.code !== 2) {
      expect(scope5.body.data.scope).toBe(5);
      expect(scope7.body.data.scope).toBe(7);
    }
  });
});
