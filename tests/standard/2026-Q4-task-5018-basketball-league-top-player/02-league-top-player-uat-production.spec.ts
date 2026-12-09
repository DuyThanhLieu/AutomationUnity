/**
 * US-5018 — UAT trên production. GET /unique-tournament/:competitionId/
 * season/:seasonId/top-players/overall — tab "Top Player" trên League Detail.
 *
 * Đã PASS 7/8 trên staging (opta-api.uniscore.vn, xem 01-league-top-player.spec.ts)
 * + 1 bug lock (LTP-08). KẾT LUẬN: logic/mapping player↔team ĐÚNG (sau khi rút
 * lại nghi ngờ sai do kiến thức tĩnh lỗi thời — xem header file staging), CHỈ
 * CÒN 1 bug thật: Tony Bradley vẫn bị gán team cũ "New York Knicks" (đáng lẽ
 * Utah Jazz, đã chuyển từ 17/10/2026) — cùng gốc dữ liệu provider stale với
 * bug đã ghi nhận ở US-4814 (2 endpoint độc lập đọc chung 1 nguồn, cùng giá
 * trị appearances=22).
 *
 * DOMAIN PRODUCTION: api.uni-score.com (khác domain staging opta-api.uniscore.vn).
 * Verify thủ công (2026-11-06): bug Tony Bradley TÁI HIỆN Y HỆT trên production
 * (team="New York Knicks", appearances=22) — xác nhận lỗi provider đã lan ra
 * cả production, không chỉ staging.
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const PROD_BASE = 'https://api.uni-score.com/api/v2/basketball';

async function get(request: APIRequestContext, path: string) {
  const res = await request.get(`${PROD_BASE}${path}`);
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // body không phải JSON
  }
  return { status: res.status(), body: json };
}

const leagueTopPlayer = (competitionId: string, seasonId: string, scope?: number, language?: string) => {
  const params = new URLSearchParams();
  if (scope !== undefined) params.set('scope', String(scope));
  if (language) params.set('language', language);
  const qs = params.toString();
  return `/unique-tournament/${competitionId}/season/${seasonId}/top-players/overall${qs ? `?${qs}` : ''}`;
};

const SAMPLE = {
  competitionId: '70asdo2eb4t7tmm',
  seasonId: 'no03wn1afw2sah5',
};

/** Player → team đã verify bằng database basketball thật (2026-11-02, xem file staging). */
const KNOWN_REAL_TEAM: Record<string, string> = {
  'Jaylen Brown': 'Philadelphia 76ers',
  'James Harden': 'Cleveland Cavaliers',
  'Tyler Herro': 'Milwaukee Bucks',
  'Jayson Tatum': 'Boston Celtics',
  'Anthony Edwards': 'Minnesota Timberwolves',
  'RJ Barrett': 'Toronto Raptors',
  'Austin Reaves': 'Los Angeles Lakers',
  'Paolo Banchero': 'Orlando Magic',
  'Jalen Williams': 'Oklahoma City Thunder',
  'Kyrie Irving': 'Dallas Mavericks',
};

test.describe('US-5018 · UAT production · league top-player tab · response cơ bản', () => {
  test('LTP-01 [PROD]: mẫu Jira (scope=4) → 200, stat_order khớp keys top_players', async ({ request }) => {
    const { status, body } = await get(request, leagueTopPlayer(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    expect(status).toBe(200);
    expect(body.code).toBe(1);
    expect(Object.keys(body.data.top_players)).toEqual(body.data.stat_order);
    expect(body.data.scopes.find((s: any) => s.id === 4)?.key).toBe('pre_season');
  });

  test('LTP-02 [PROD]: competition_id không hợp lệ → error_code 40006', async ({ request }) => {
    const { body } = await get(request, leagueTopPlayer('INVALID', SAMPLE.seasonId, 4, 'en-GB'));
    expect(body.code).toBe(0);
    expect(body.error_code).toBe(40006);
    expect(body.data).toBeNull();
  });

  test('LTP-03 [PROD]: thiếu scope → vẫn trả 200 + data', async ({ request }) => {
    const { status, body } = await get(request, leagueTopPlayer(SAMPLE.competitionId, SAMPLE.seasonId, undefined, 'en-GB'));
    expect(status).toBe(200);
    expect(body.data).not.toBeNull();
  });
});

test.describe('US-5018 · UAT production · tính đúng đắn dữ liệu', () => {
  test('LTP-04 [PROD]: mỗi nhóm trong 39 nhóm stat sắp xếp GIẢM DẦN theo field "stat"', async ({ request }) => {
    const { body } = await get(request, leagueTopPlayer(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    for (const [statName, players] of Object.entries(body.data.top_players) as [string, any[]][]) {
      for (let i = 0; i < players.length - 1; i++) {
        expect(players[i].stat, `${statName}[${i}] phải >= [${i + 1}]`).toBeGreaterThanOrEqual(players[i + 1].stat);
      }
    }
  });

  test('LTP-05 [PROD]: field "stat" khớp statistics[statKey] khi tên field trùng khớp trực tiếp', async ({ request }) => {
    const { body } = await get(request, leagueTopPlayer(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    for (const [statName, players] of Object.entries(body.data.top_players) as [string, any[]][]) {
      for (const p of players) {
        if (statName in p.statistics) {
          expect(p.statistics[statName], `${statName} — ${p.player.name}`).toBe(p.stat);
        }
      }
    }
  });

  test('LTP-06 [PROD]: top scorer khớp đúng team theo database basketball (trừ bug Tony Bradley đã biết)', async ({ request }) => {
    const { body } = await get(request, leagueTopPlayer(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    const pointsGroup = body.data.top_players.points as any[];

    const mismatches: string[] = [];
    for (const p of pointsGroup) {
      const expectedTeam = KNOWN_REAL_TEAM[p.player.name];
      if (expectedTeam && p.team.name !== expectedTeam) {
        mismatches.push(`${p.player.name}: API trả "${p.team.name}", thực tế "${expectedTeam}"`);
      }
    }

    if (mismatches.length > 0) {
      console.error(`[US-5018 LTP-06 PROD BUG] ${mismatches.length} player bị gán sai team:\n` + mismatches.join('\n'));
    }

    expect(mismatches, 'Top scorer không được gán sai team so với thực tế').toHaveLength(0);
  });

  test('LTP-07 [PROD]: gọi lại cùng request → data giống hệt (idempotent)', async ({ request }) => {
    const first = await get(request, leagueTopPlayer(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    const second = await get(request, leagueTopPlayer(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    expect(second.body.data).toEqual(first.body.data);
  });

  test('LTP-08 [PROD][BUG — Tony Bradley, lan từ staging sang production]: API vẫn gán anh ở New York Knicks (team cũ) thay vì Utah Jazz', async ({ request }) => {
    const { body } = await get(request, leagueTopPlayer(SAMPLE.competitionId, SAMPLE.seasonId, 4, 'en-GB'));
    const allPlayers = Object.values(body.data.top_players as Record<string, any[]>).flat();
    const bradleyEntry = allPlayers.find((p: any) => p.player.name === 'Tony Bradley');

    expect(bradleyEntry, 'Tony Bradley phải xuất hiện trong ít nhất 1 nhóm stat').toBeTruthy();
    // Bug tái hiện trên production: vẫn là Knicks (team cũ), chưa cập nhật sang Jazz.
    expect(bradleyEntry.team.name, 'Bug: vẫn gán Knicks trên production — team đúng phải là Utah Jazz').toBe('New York Knicks');
  });
});
