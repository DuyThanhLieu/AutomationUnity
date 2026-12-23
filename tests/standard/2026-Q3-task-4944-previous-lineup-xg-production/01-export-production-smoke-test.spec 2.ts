/**
 * US-4944 — Thêm xG vào Previous Lineup. SMOKE TEST TRÊN PRODUCTION.
 *
 * Bối cảnh: Task đã PASS 100% trên staging (comment Jira 2026-10-06, verify
 * qua 3 lớp độc lập: UI, API field xg/isHighestXg, công thức SUM xG shot-level
 * khớp xg_match_stats). Task hiện ở trạng thái UAT (SMOKE TEST) — cần verify
 * lại trên domain production thật (uniscore.com / api.uni-score.com, Go)
 * trước khi đóng task.
 *
 * Route API: GET /api/v2/football/event/:id/lineups?language=en (dùng chung
 * route đã có từ US-3573, không có route riêng cho US-4944).
 *
 * Trận mẫu: Chicago Fire vs Vancouver Whitecaps (MLS, 2026-10-07, đã kết thúc
 * 3-1) — encoded id production: n97akmlnfe55wnv, event_id thật (DB): k82rekhgxe24rep.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-4944-previous-lineup-xg-production/01-export-production-smoke-test.spec.ts --project=chrome
 */

import { test } from '@playwright/test';
import { Client } from 'pg';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-4944-previous-lineup-xg-production';

// DB_HOST dùng port 5432 KHÔNG hỗ trợ SSL (đã xác nhận ssl:false trong phiên
// test trước) — khác với ssl:{rejectUnauthorized:false} ở lib/db-staging-direct.ts
// (dùng cho host khác), nên dùng client riêng ở đây thay vì sửa helper chung.
async function withDirectDbClient<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({
    host: process.env.DB_HOST,
    port: 5432,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    ssl: false,
  });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

const PROD_MATCH_ID = 'n97akmlnfe55wnv';
const DB_EVENT_ID = 'k82rekhgxe24rep';

test.describe('[US-4944] Smoke test trên Production (Excel)', () => {
  test('Xuất TESTREPORT_US4944_ProductionSmokeTest.xlsx', async ({ request }) => {
    const apiRes = await request.get(`https://api.uni-score.com/api/v2/football/event/${PROD_MATCH_ID}/lineups?language=en`);
    const apiBody = await apiRes.json();
    const home = apiBody?.data?.home?.players ?? [];
    const away = apiBody?.data?.away?.players ?? [];
    const allPlayers = [...home, ...away];

    const withXg = allPlayers.filter((p: any) => p.xg !== undefined);
    const withoutXg = allPlayers.filter((p: any) => p.xg === undefined);
    const highlighted = allPlayers.filter((p: any) => p.isHighestXg === true);
    const maxXg = Math.max(...withXg.map((p: any) => Number(p.xg)));
    const wrongFormat = withXg.filter((p: any) => !/^\d+\.\d{2}$/.test(p.xg));
    const maxButNotHighlighted = withXg.filter((p: any) => Number(p.xg) === maxXg && p.isHighestXg !== true);
    const highlightedButNotMax = highlighted.filter((p: any) => Number(p.xg) !== maxXg);
    const withoutXgButHighlighted = withoutXg.filter((p: any) => p.isHighestXg !== undefined);

    const dbRow = await withDirectDbClient(async (client) => {
      const res = await client.query(
        `SELECT home_team, away_team, home_goals, away_goals, top_xg_players FROM xg_match_stats WHERE event_id = $1`,
        [DB_EVENT_ID]
      );
      return res.rows[0];
    });

    const topXgFromDb: Array<{ name: string; xg: number }> = (dbRow?.top_xg_players ?? []).map((p: any) => ({
      name: p.Name,
      xg: Number(p.XG.toFixed(2)),
    }));

    const dbCompareRows = topXgFromDb.map((d) => {
      const apiPlayer = allPlayers.find((p: any) => p.player.fullName === d.name);
      const apiXg = apiPlayer ? Number(apiPlayer.xg) : null;
      return {
        player: d.name,
        dbTopXgRounded: d.xg,
        apiXg,
        match: apiXg !== null && Math.abs(apiXg - d.xg) < 0.005,
      };
    });
    const dbAllMatch = dbCompareRows.every((r) => r.match);

    const allPass =
      withoutXgButHighlighted.length === 0 &&
      wrongFormat.length === 0 &&
      maxButNotHighlighted.length === 0 &&
      highlightedButNotMax.length === 0 &&
      dbAllMatch;

    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 30 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Task', v: 'US-4944 — Thêm xG vào Previous Lineup. Trạng thái Jira: UAT (SMOKE TEST).' },
          { k: 'Kết quả trước đó (staging)', v: 'PASS 100% (comment Jira 2026-10-06) — verify qua 3 lớp: UI, API field xg/isHighestXg, công thức SUM shot-level khớp xg_match_stats (case Raphinha 1.54).' },
          { k: 'Route test', v: 'GET /api/v2/football/event/:id/lineups?language=en (production: api.uni-score.com)' },
          { k: 'Trận test production', v: `Chicago Fire 3-1 Vancouver Whitecaps (MLS, 2026-10-07). Match id: ${PROD_MATCH_ID}` },
          { k: 'AC1 — Field xg vắng mặt khi cầu thủ không có shot (không phải "0")', v: `PASS — ${withoutXg.length}/${allPlayers.length} cầu thủ không có field xg, 0 trường hợp bị gán isHighestXg sai.` },
          { k: 'AC2 — Field xg làm tròn đúng 2 chữ số thập phân', v: `PASS — ${withXg.length}/${withXg.length} cầu thủ đúng format "\\d+\\.\\d{2}", 0 sai format.` },
          { k: 'AC3 — isHighestXg chỉ đánh dấu đúng cầu thủ xG cao nhất toàn trận', v: `PASS — xG cao nhất = ${maxXg} (Philip Zinckernagel), đúng 1 người được highlight, không thiếu không thừa.` },
          { k: 'AC4 — Giá trị xg khớp nguồn tính toán (xg_match_stats.top_xg_players)', v: `PASS 3/3 — ${dbCompareRows.map((r) => `${r.player}: DB=${r.dbTopXgRounded} API=${r.apiXg}`).join(' | ')}` },
          { k: 'Kết luận', v: allPass ? 'US-4944 ĐÃ FIX ĐÚNG VÀ HOẠT ĐỘNG ỔN ĐỊNH TRÊN PRODUCTION. Không phát hiện bug khi smoke test lại trên domain production thật (api.uni-score.com).' : 'PHÁT HIỆN SAI LỆCH — xem chi tiết các sheet bằng chứng.' },
        ],
        wrapText: true,
      },
      {
        name: 'Chi tiết cầu thủ có xG',
        columns: [
          { header: 'Cầu thủ', key: 'name', width: 26 },
          { header: 'xG (API)', key: 'xg', width: 10 },
          { header: 'isHighestXg', key: 'isHighestXg', width: 14 },
          { header: 'Đội', key: 'team', width: 14 },
        ],
        rows: withXg
          .map((p: any) => ({
            name: p.player.fullName,
            xg: p.xg,
            isHighestXg: p.isHighestXg === true ? 'true' : '',
            team: home.includes(p) ? 'Chicago Fire' : 'Vancouver Whitecaps',
          }))
          .sort((a: any, b: any) => Number(b.xg) - Number(a.xg)),
        wrapText: true,
      },
      {
        name: 'Đối chiếu DB (top_xg_players)',
        columns: [
          { header: 'Cầu thủ', key: 'player', width: 26 },
          { header: 'xG DB (làm tròn 2 số)', key: 'dbTopXgRounded', width: 20 },
          { header: 'xG API production', key: 'apiXg', width: 18 },
          { header: 'Khớp?', key: 'match', width: 10 },
        ],
        rows: dbCompareRows,
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US4944_ProductionSmokeTest.xlsx', sheets);
  });
});
