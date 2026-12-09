/**
 * US-3371 — Report cho vòng test ĐÀO SÂU THÊM (06-deep-dive-untested-gaps.spec.ts).
 * Tìm ra 2 BUG MỚI chưa từng được ghi nhận ở các vòng test trước (01, 03):
 *
 *   BUG MỚI #1 — :competitorId/honors/:option (US-4388): field "points" và
 *   "position" SAI HOÀN TOÀN cho nhiều honor, cùng nhóm lỗi với US-4382
 *   (:ref_id/performance field "points") — rất có thể CÙNG GỐC RỄ (logic tính
 *   điểm xếp hạng mùa giải bị sai công thức ở tầng Go). Xác nhận trên cả
 *   Real Madrid (12/106 honor lệch) và Barcelona (11/106 lệch).
 *
 *   BUG MỚI #2 — :ref_id/unique-tournament/.../top-players/position (US-3408):
 *   field "team.name"/"team.shortName" trong object cầu thủ SAI — Go trả tên
 *   đầy đủ ("Deportivo Riestra") trong khi NestJS + route gốc :ref_id đều
 *   thống nhất dùng tên rút gọn ("Dep. Riestra"). Route gốc :ref_id KHÔNG bị
 *   lỗi này — chỉ riêng route top-players/position lấy tên đội từ nguồn khác.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-3371-team-endpoints/07-export-deep-dive-report.spec.ts --project=chrome
 */
import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';
import { BASE, getJson } from './lib/team-client';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-3371-team-endpoints';

function flattenHonors(body: any): Array<{ season: string; comp: string; honor_id: string; points: number; position: number }> {
  const out: any[] = [];
  for (const seasonGroup of body?.data ?? []) {
    for (const item of seasonGroup?.data ?? []) {
      out.push({ season: item.season, comp: item.competition_name, honor_id: item.honor_id, points: item.points, position: item.position });
    }
  }
  return out;
}

test.describe('[US-3371] Report đào sâu — 2 bug mới phát hiện (Excel)', () => {
  test('Xuất TESTREPORT_US3371_DeepDiveNewBugs.xlsx', async ({ request }) => {
    // ---- BUG MỚI #1: honors points/position — Real Madrid + Barcelona ----
    const TEAMS_HONORS = [
      { id: 'h5bhxp8o914r35v', label: 'Real Madrid' },
      { id: 'h5bhxp8o920r35v', label: 'Barcelona' },
    ];
    const honorsMismatchRows: any[] = [];
    let totalHonors = 0;
    let totalMismatch = 0;
    for (const { id, label } of TEAMS_HONORS) {
      const [nest, go] = await Promise.all([getJson(request, BASE.nestjs, `/team/${id}/honors/player`), getJson(request, BASE.go, `/team/${id}/honors/player`)]);
      const nestFlat = flattenHonors(nest.body);
      const goFlat = flattenHonors(go.body);
      const goMap = new Map(goFlat.map((g) => [`${g.season}|${g.honor_id}`, g]));
      totalHonors += nestFlat.length;
      for (const n of nestFlat) {
        const g = goMap.get(`${n.season}|${n.honor_id}`);
        if (!g) continue;
        if (n.points !== g.points || n.position !== g.position) {
          totalMismatch++;
          const ratio = n.points !== 0 ? (g.points / n.points).toFixed(2) : 'N/A (NestJS=0)';
          honorsMismatchRows.push({ team: label, comp: n.comp, season: n.season, nestPoints: n.points, goPoints: g.points, nestPos: n.position, goPos: g.position, ratio });
        }
      }
    }

    // ---- BUG MỚI #2: team name trong top-players/position — Dep. Riestra ----
    const DEP_RIESTRA = 'go6v7ill63cntnv';
    const COMP = 's4luxy1omvtedsb';
    const SEASON = 'ykcv4il1dvzs1xj';
    const [nestRef, goRef] = await Promise.all([getJson(request, BASE.nestjs, `/team/${DEP_RIESTRA}`), getJson(request, BASE.go, `/team/${DEP_RIESTRA}`)]);
    const [nestTop, goTop] = await Promise.all([
      getJson(request, BASE.nestjs, `/team/${DEP_RIESTRA}/unique-tournament/${COMP}/season/${SEASON}/top-players/position?position=Forward`),
      getJson(request, BASE.go, `/team/${DEP_RIESTRA}/unique-tournament/${COMP}/season/${SEASON}/top-players/position?position=Forward`),
    ]);
    const nestRefName = nestRef.body?.data?.team?.name;
    const goRefName = goRef.body?.data?.team?.name;
    const nestTopName = nestTop.body?.data?.[0]?.team?.name;
    const goTopName = goTop.body?.data?.[0]?.team?.name;

    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 32 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Task', v: 'US-3371 — vòng test ĐÀO SÂU THÊM, tập trung vào khoảng trống chưa test kỹ: route param phụ trên nhiều team, phân trang bảng B, edge case tham số bất thường.' },
          { k: 'BUG MỚI #1 — :competitorId/honors/:option (US-4388) — field "points"/"position" SAI', v: `Xác nhận trên 2 team: Real Madrid (12/106 honor lệch, 11.3%), Barcelona (11/106 lệch, 10.4%). Tổng: ${totalMismatch}/${totalHonors} honor lệch (${((totalMismatch / totalHonors) * 100).toFixed(1)}%). Pattern: Go trả points GẤP ~1.67-2.16 lần NestJS (không phải tỷ lệ cố định x2, giống mô tả US-4382 "không phải sai số làm tròn"). Field "position" cũng sai theo (nhiều trường hợp Go trả position=1 dù NestJS trả 2 hoặc 5).` },
          { k: 'Nghi vấn nguyên nhân #1', v: 'RẤT CÓ THỂ CÙNG GỐC RỄ với bug US-4382 đã biết (field "points" ở route :ref_id/performance) — cùng tên field "points", cùng kiểu sai (không phải lỗi làm tròn mà lệch theo tỷ lệ bất thường). Khả năng cao: logic tính điểm xếp hạng mùa giải ở tầng Go bị sai công thức, ảnh hưởng MỌI route có field "points" liên quan đến thành tích team trong mùa giải, không chỉ riêng route performance.' },
          { k: 'BUG MỚI #2 — top-players/position (US-3408) — field "team.name" SAI', v: `Team Dep. Riestra: route gốc :ref_id đúng tên rút gọn ở CẢ 2 bên ("${nestRefName}" = "${goRefName}"), nhưng route top-players/position: NestJS vẫn trả "${nestTopName}", Go trả SAI thành "${goTopName}" (tên đầy đủ thay vì rút gọn).` },
          { k: 'Nghi vấn nguyên nhân #2', v: 'Route top-players/position có thể lấy field "team.name"/"shortName" từ MỘT NGUỒN/BẢNG KHÁC với route gốc :ref_id (join sai bảng, hoặc dùng full name thay vì short name field). Phạm vi hẹp — chỉ xác nhận 1 team (Dep. Riestra); Sport Recife và JS Kabylie test riêng ở route :ref_id KHÔNG lệch (nhưng chưa test 2 team này qua chính route top-players/position để xác nhận phạm vi đầy đủ).' },
          { k: 'Các khoảng khác đã test thêm, KHÔNG phát hiện bug', v: 'Phân trang events/last, events/next ở page=2,3 (Barcelona, Real Madrid): PASS, không trùng lặp event giữa các trang. 12 edge case tham số bất thường (id rỗng, ký tự đặc biệt, id dài 500 ký tự, page âm/0/chữ/cực lớn, season/competition không khớp, honors option không hợp lệ): PASS, không có lỗi 500 ở route nào. top-players/overall, top-five-best-players trên Real Madrid: PASS, khớp 100%.' },
          { k: 'Đề xuất', v: '(1) Log bug mới cho US-4388 (honors points/position sai) — gợi ý dev kiểm tra có dùng chung logic tính điểm với US-4382 không, để sửa 1 lần cho cả 2 route. (2) Log bug mới cho US-3408 (team name sai trong top-players/position) — kiểm tra lại tất cả route trả nested "team" object bên trong player/honor item, không chỉ route gốc :ref_id, vì dễ bị bỏ sót khi chỉ test field chính.' },
        ],
        wrapText: true,
      },
      {
        name: 'Chi tiết BUG honors points',
        columns: [
          { header: 'Team', key: 'team', width: 16 },
          { header: 'Competition', key: 'comp', width: 24 },
          { header: 'Season', key: 'season', width: 12 },
          { header: 'NestJS points', key: 'nestPoints', width: 14 },
          { header: 'Go points', key: 'goPoints', width: 12 },
          { header: 'NestJS position', key: 'nestPos', width: 16 },
          { header: 'Go position', key: 'goPos', width: 14 },
          { header: 'Tỷ lệ Go/NestJS', key: 'ratio', width: 16 },
        ],
        rows: honorsMismatchRows,
        wrapText: true,
      },
      {
        name: 'Chi tiết BUG team name',
        columns: [
          { header: 'Mục', key: 'k', width: 40 },
          { header: 'NestJS', key: 'nest', width: 30 },
          { header: 'Go', key: 'go', width: 30 },
        ],
        rows: [
          { k: 'Route gốc :ref_id — team.name', nest: nestRefName, go: goRefName },
          { k: 'Route top-players/position — team.name (player[0])', nest: nestTopName, go: goTopName },
        ],
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US3371_DeepDiveNewBugs.xlsx', sheets);
  });
});
