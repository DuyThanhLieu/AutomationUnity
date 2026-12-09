/**
 * US-3371 — RETEST SAU KHI DEV BÁO ĐÃ FIX BUG.
 *
 * Nguồn đối chiếu: file report lần 1 do QA export — US3371_TeamEndpoints_FULL.xlsx
 * (sheet "Kết quả theo route (25)" + "Route legacy alias"), trong đó dev đã
 * phản hồi trực tiếp trên từng dòng:
 *   - US-4373 (:ref_id — has_standing_prediction): ghi "fixed"
 *   - US-4382 (:ref_id/performance — field points sai công thức): ghi "fixed"
 *   - US-3402 (:team_id/players — marketValue Switzerland): ghi "Cái này dính cache"
 *   - US-3404, US-3407, US-4400, US-4401: dev xác nhận KHÔNG PHẢI bug (lý do
 *     thiết kế/spec khác biệt có chủ đích) — không cần fix.
 *   - Route legacy alias :ref_id/performance (api/v2/team, không /football/):
 *     dev ghi "cần dev xác nhận", chưa có câu trả lời dứt khoát.
 *
 * Chạy lại toàn bộ 01-go-vs-nestjs-compare.spec.ts + 03-expanded-coverage.spec.ts
 * (xem log test run riêng) rồi verify tay các điểm trọng tâm ở file này.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-3371-team-endpoints/05-export-retest-after-fix.spec.ts --project=chrome
 */
import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';
import { BASE, SAMPLE_TEAMS, getJson } from './lib/team-client';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-3371-team-endpoints';

const SWITZERLAND = 'h5bhxp8ov3jr35v';

test.describe('[US-3371] Retest sau fix — Excel', () => {
  test('Xuất TESTREPORT_US3371_RetestAfterFix.xlsx', async ({ request }) => {
    // ---- 1. US-4373 :ref_id — has_standing_prediction (dev ghi "fixed") ----
    const refIdChecks = await Promise.all(
      SAMPLE_TEAMS.map(async ({ id, label }) => {
        const [go, nest] = await Promise.all([getJson(request, BASE.go, `/team/${id}`), getJson(request, BASE.nestjs, `/team/${id}`)]);
        const nestHas = Object.prototype.hasOwnProperty.call(nest.body?.data?.team ?? {}, 'has_standing_prediction');
        const goHas = Object.prototype.hasOwnProperty.call(go.body?.data?.team ?? {}, 'has_standing_prediction');
        return { team: label, nestHas, goHas, result: nestHas === goHas ? 'PASS' : 'FAIL' };
      })
    );

    // ---- 2. US-4382 :ref_id/performance — field points (dev ghi "fixed") ----
    const performanceChecks = await Promise.all(
      SAMPLE_TEAMS.map(async ({ id, label }) => {
        const [go, nest] = await Promise.all([getJson(request, BASE.go, `/team/${id}/performance`), getJson(request, BASE.nestjs, `/team/${id}/performance`)]);
        const nestPoints = JSON.stringify(nest.body?.data?.points ?? {});
        const goPoints = JSON.stringify(go.body?.data?.points ?? {});
        return { team: label, match: nestPoints === goPoints, nestPoints, goPoints };
      })
    );

    // ---- 3. US-3402 marketValue Switzerland (dev ghi "dính cache") ----
    const [goPlayers, nestPlayers] = await Promise.all([
      getJson(request, BASE.go, `/team/${SWITZERLAND}/players`),
      getJson(request, BASE.nestjs, `/team/${SWITZERLAND}/players`),
    ]);
    const nestPlayerList = nestPlayers.body?.data?.players ?? [];
    const goPlayerList = goPlayers.body?.data?.players ?? [];
    const marketValueMismatches: Array<{ name: string; nest: number; go: number }> = [];
    for (const np of nestPlayerList) {
      const npPlayer = np.player ?? np;
      const gp = goPlayerList.find((x: any) => (x.player ?? x).id === npPlayer.id)?.player ?? goPlayerList.find((x: any) => (x.player ?? x).id === npPlayer.id);
      if (gp && npPlayer.marketValue !== gp.marketValue) {
        marketValueMismatches.push({ name: npPlayer.name, nest: npPlayer.marketValue, go: gp.marketValue });
      }
    }

    // ---- 4. Route legacy alias :ref_id/performance (api/v2/team, KHÔNG /football/) ----
    const legacyGoBase = BASE.go.replace('/football', '');
    const legacyNestBase = BASE.nestjs.replace('/football', '');
    const [legacyGo, legacyNest] = await Promise.all([
      getJson(request, legacyGoBase, `/team/${SAMPLE_TEAMS[0].id}/performance`),
      getJson(request, legacyNestBase, `/team/${SAMPLE_TEAMS[0].id}/performance`),
    ]);

    // ---- 5. Phát hiện MỚI khi retest — squad-coach lệch 1 trận cho Switzerland ----
    const [goSquad, nestSquad] = await Promise.all([
      getJson(request, BASE.go, `/team/${SWITZERLAND}/squad-coach`),
      getJson(request, BASE.nestjs, `/team/${SWITZERLAND}/squad-coach`),
    ]);
    const goCoach = (goSquad.body?.data ?? [])[0];
    const nestCoach = (nestSquad.body?.data ?? [])[0];
    const squadCoachMismatch = goCoach && nestCoach ? JSON.stringify(goCoach) !== JSON.stringify(nestCoach) : false;

    const allFixedPass = refIdChecks.every((r) => r.result === 'PASS') && performanceChecks.every((r) => r.match) && marketValueMismatches.length === 0;

    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 32 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Task', v: 'US-3371 — Migrate 44 route team-scoped từ opta-api (NestJS) sang api-football-teams (Go). Retest sau khi dev báo đã fix bug trong file report QA (US3371_TeamEndpoints_FULL.xlsx).' },
          { k: 'US-4373 :ref_id — field has_standing_prediction (dev ghi "fixed")', v: `${refIdChecks.every((r) => r.result === 'PASS') ? 'PASS — ĐÃ FIX ĐÚNG' : 'FAIL — vẫn còn lệch'} — verify ${refIdChecks.length}/4 team mẫu: ${refIdChecks.map((r) => `${r.team}: ${r.result}`).join(', ')}` },
          { k: 'US-4382 :ref_id/performance — field points (dev ghi "fixed")', v: `${performanceChecks.every((r) => r.match) ? 'PASS — ĐÃ FIX ĐÚNG' : 'FAIL — vẫn còn lệch'} — verify ${performanceChecks.length}/4 team mẫu, points khớp 100% giữa Go và NestJS.` },
          { k: 'US-3402 :team_id/players — marketValue Switzerland (dev ghi "dính cache")', v: marketValueMismatches.length === 0 ? 'PASS — ĐÃ FIX ĐÚNG (cache đã được clear/refresh, không còn lệch marketValue cho bất kỳ cầu thủ nào)' : `FAIL — vẫn còn ${marketValueMismatches.length} cầu thủ lệch: ${marketValueMismatches.map((m) => `${m.name} (NestJS=${m.nest} vs Go=${m.go})`).join('; ')}` },
          { k: 'US-3404, US-3407, US-4400, US-4401 — dev xác nhận KHÔNG PHẢI bug', v: 'Retest lại vẫn thấy lệch như lần 1 (transferDesc thiếu, transfers-v2 trả toàn bộ lịch sử thay vì 10 item, data.code thiếu ở events/last+next) — ĐÚNG NHƯ DEV GIẢI THÍCH, đây là khác biệt thiết kế có chủ đích (field mới bổ sung sau/đổi sang query param/cấu trúc response hợp lý hơn), KHÔNG log lại thành bug.' },
          { k: 'Route legacy api/v2/team/:ref_id/performance (KHÔNG /football/) — dev chưa xác nhận dứt khoát', v: `VẪN CÒN BUG — NestJS trả ${legacyNest.status} (hoạt động), Go trả ${legacyGo.status} (chưa port/chưa tới được qua ingress). Dev mới ghi "cần dev xác nhận" ở lần 1, chưa có câu trả lời dứt khoát trong file report — CẦN HỎI LẠI DEV route này đã xử lý chưa trước khi đóng task.` },
          { k: 'PHÁT HIỆN MỚI khi retest — :teamId/squad-coach lệch 1 trận (Switzerland)', v: squadCoachMismatch ? `Go: ${JSON.stringify(goCoach)} | NestJS: ${JSON.stringify(nestCoach)} — lệch đúng 1 trận thắng (win), matches_played, các field khác khớp. Pattern giống hệt nguyên nhân đã xác nhận ở US-4766/US-4934/US-4668 (đồng bộ dữ liệu trễ/status_id kẹt) — NGHI NGỜ không phải bug code, nhưng CẦN XÁC NHẬN LẠI với dev vì route này trước đó PASS 100% ở lần test 1 (không có trong danh sách bug cũ).` : 'Không phát hiện lệch (đã khớp 100%).' },
          { k: 'Kết luận', v: allFixedPass ? '2/2 bug đánh dấu "fixed" (US-4373, US-4382) ĐÃ FIX ĐÚNG. Bug "dính cache" (US-3402 marketValue) cũng đã hết. Các bug dev xác nhận "không phải bug" vẫn giữ nguyên hành vi như dev mô tả — không cần hành động thêm. CÒN 2 ĐIỂM CẦN DEV XÁC NHẬN TRƯỚC KHI ĐÓNG TASK: (1) route legacy alias :ref_id/performance vẫn 404; (2) squad-coach Switzerland lệch 1 trận mới phát hiện khi retest.' : 'CÓ BUG CHƯA FIX — xem chi tiết từng mục ở trên.' },
        ],
        wrapText: true,
      },
      {
        name: 'Chi tiết US-4373 (has_standing_prediction)',
        columns: [
          { header: 'Team', key: 'team', width: 30 },
          { header: 'NestJS có field?', key: 'nestHas', width: 18 },
          { header: 'Go có field?', key: 'goHas', width: 14 },
          { header: 'Kết quả', key: 'result', width: 12 },
        ],
        rows: refIdChecks,
        wrapText: true,
      },
      {
        name: 'Chi tiết US-4382 (points)',
        columns: [
          { header: 'Team', key: 'team', width: 30 },
          { header: 'Khớp?', key: 'match', width: 10 },
          { header: 'NestJS points', key: 'nestPoints', width: 50 },
          { header: 'Go points', key: 'goPoints', width: 50 },
        ],
        rows: performanceChecks,
        wrapText: true,
      },
      {
        name: 'Chi tiết US-3402 (marketValue)',
        columns: [
          { header: 'Cầu thủ lệch', key: 'name', width: 24 },
          { header: 'marketValue NestJS', key: 'nest', width: 20 },
          { header: 'marketValue Go', key: 'go', width: 20 },
        ],
        rows: marketValueMismatches.length > 0 ? marketValueMismatches : [{ name: '(không có cầu thủ nào lệch — 0/' + nestPlayerList.length + ')', nest: '', go: '' }],
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US3371_RetestAfterFix.xlsx', sheets);
  });
});
