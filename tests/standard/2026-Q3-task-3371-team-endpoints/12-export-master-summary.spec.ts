/**
 * US-3371 — REPORT TỔNG TASK CUỐI CÙNG, gộp toàn bộ hành trình test từ đầu
 * đến cuối (11 file test trước đó):
 *   01: so sánh Go vs NestJS cơ bản, 4 team mẫu, 25 route READY TO TEST
 *   03: mở rộng độ bao phủ, 10 team, phát hiện bug marketValue (đã fix)
 *   05: retest sau fix lần 1 (US-4373, US-4382, US-3402 marketValue)
 *   06-07: đào sâu vòng 1 — phát hiện BUG #4 (injuries-history rỗng),
 *          BUG #5 (slug ký tự đặc biệt)
 *   08-09: đào sâu vòng 2 — phát hiện BUG #6 (honors points/position),
 *          BUG #7 (injury reason/injury_id), mở rộng phạm vi team.name
 *   10: test cực đại 25 route x 10 team (210 test case)
 *   11: retest cuối cùng sau khi dev báo "fix all"
 *   (tiếp) retest riêng lẻ nhiều lần theo yêu cầu, test lại toàn bộ 1 lần nữa
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-3371-team-endpoints/12-export-master-summary.spec.ts --project=chrome
 */
import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-3371-team-endpoints';

const BUG_HISTORY = [
  {
    id: 1,
    route: ':ref_id (US-4373)',
    bug: 'Thiếu field "has_standing_prediction"',
    found: 'Vòng 1 (01-go-vs-nestjs-compare)',
    status: 'ĐÃ FIX',
    note: 'Verify lại PASS 4/4 team mẫu, field khớp 100% giữa Go và NestJS.',
  },
  {
    id: 2,
    route: ':ref_id/performance (US-4382)',
    bug: 'Field "points" tính SAI HOÀN TOÀN (công thức khác, không phải sai số làm tròn)',
    found: 'Vòng 1 (01-go-vs-nestjs-compare)',
    status: 'ĐÃ FIX',
    note: 'Verify lại PASS 4/4 team mẫu, "points" khớp 100%.',
  },
  {
    id: 3,
    route: ':team_id/players (US-3402)',
    bug: 'marketValue lệch cho 2/25 cầu thủ Switzerland',
    found: 'Vòng mở rộng (03-expanded-coverage)',
    status: 'ĐÃ FIX',
    note: 'Dev xác nhận "dính cache" — verify lại không còn cầu thủ nào lệch marketValue.',
  },
  {
    id: 4,
    route: ':teamId/injuries-history (US-4395)',
    bug: 'Go LUÔN trả mảng RỖNG, mất hoàn toàn dữ liệu (NestJS có tới 384 record)',
    found: 'Vòng test cực đại (10-export-max-coverage-report)',
    status: 'ĐÃ FIX',
    note: 'BUG NGHIÊM TRỌNG NHẤT TOÀN TASK. Verify lại khớp 100% trên 5 team (Barcelona 262, Real Madrid 384, Brighton 201, South Korea 38, Sport Recife 2 record).',
  },
  {
    id: 5,
    route: 'Nhiều route (slug team/player/manager)',
    bug: 'Ký tự đặc biệt (., \', (, )) không bị loại bỏ khi tạo slug — vd "A.S Ariana" → Go "a.s-ariana" thay vì "as-ariana"',
    found: 'Vòng test cực đại (10-export-max-coverage-report)',
    status: 'ĐÃ FIX',
    note: 'Verify lại 4/4 case (A.S Ariana, Nautico (PE), Newell\'s Old Boys, G. Segoviana) đều khớp 100% với NestJS.',
  },
  {
    id: 6,
    route: ':competitorId/honors/:option (US-4388)',
    bug: 'Field "points"/"position" sai (lệch theo tỷ lệ bất thường ~1.67-2.16x, nghi cùng gốc US-4382)',
    found: 'Vòng đào sâu (06-deep-dive-untested-gaps)',
    status: 'CÒN BUG — route vẫn "READY ON DEV"',
    note: 'Xác nhận lệch trên 3/10 team (Real Madrid 12/106, Barcelona 11/106, JS Kabylie 2/27), nhất quán qua mọi lần retest. US-4388 (Jira) vẫn ở trạng thái "READY ON DEV", CHƯA chuyển sang "READY TO TEST" — chưa thuộc phạm vi test chính thức của task. Sẽ test lại đầy đủ khi route chính thức sẵn sàng.',
  },
  {
    id: 7,
    route: 'top-players/position (US-3408)',
    bug: 'Field "team.name" sai (trả tên đầy đủ "Deportivo Riestra" thay vì tên rút gọn "Dep. Riestra")',
    found: 'Vòng test cực đại (10-export-max-coverage-report)',
    status: 'ĐÃ FIX',
    note: 'Dev báo "ES timeout, query lại là được" — verify lại khớp 100% trên Dep. Riestra, Barcelona, Sport Recife, JS Kabylie.',
  },
  {
    id: 8,
    route: ':teamId/injury (US-3403)',
    bug: 'Field "reason"/"injury_id" sai (tên loại chấn thương bị map khác, vd "Muscle bruise" → "Muscle Injury")',
    found: 'Vòng đào sâu 2 (08-deep-dive-round2)',
    status: 'ĐÃ FIX',
    note: 'Verify lại 0/5 lệch trên Barcelona — khớp 100% (reason, injury_id, missed_matches, type đều đúng).',
  },
];

const NOT_BUGS = [
  { route: ':ref_id/transfers (US-3404)', detail: 'Thiếu field transferDesc/transferFeeDescriptionKey', reason: 'Dev xác nhận: field mới bổ sung sau ở opta-api (US-4664), bản Go đã port trước đó — sẽ bổ sung sau, không phải bug.' },
  { route: ':teamId/transfers-v2 (US-3407)', detail: 'Go trả toàn bộ lịch sử thay vì giới hạn 10 item', reason: 'Dev xác nhận: đã chuyển sang dùng query param, FE có gọi đúng param đó — không phải bug.' },
  { route: 'events/last, events/next (US-4400, US-4401)', detail: 'Thiếu field "data.code"', reason: 'Dev xác nhận: legacy nhét code vào trong data sai thiết kế, Go để code ở ngoài response là đúng — không phải bug.' },
  { route: 'Legacy alias api/v2/team/:ref_id/performance', detail: 'Go trả 404, NestJS vẫn hoạt động', reason: 'Dev xác nhận: chỉ là thiếu cấu hình nginx/ingress, route chính api/v2/football/team/:ref_id/performance đã hoạt động đúng — không chặn task.' },
];

test.describe('[US-3371] Report tổng task cuối cùng (Excel)', () => {
  test('Xuất TESTREPORT_US3371_MasterSummary.xlsx', async () => {
    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 32 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Task', v: 'US-3371 — [Go] Migrate Team endpoints → api-football-teams. Migrate 44 route team-scoped từ legacy opta-api (NestJS) sang api-football-teams (Go). Domain traffic cao nhất (2,408,824 req/24h), ~15x player domain.' },
          { k: 'Phạm vi test chính thức', v: '25 route có subtask trạng thái "READY TO TEST" (JQL parent=US-3371). 13 route "READY ON DEV" chưa deploy, chưa thuộc phạm vi test. 4 route CANCEL không test.' },
          { k: 'Domain', v: 'NestJS (baseline): opta-api.uniscore.vn | Go (staging): test-go-staging-api.uniscore.vn' },
          { k: 'Tổng số vòng test đã thực hiện', v: '12 file test/report qua nhiều vòng: so sánh cơ bản (4 team) → mở rộng độ bao phủ (10 team) → đào sâu 2 vòng tìm khoảng trống chưa test → test cực đại (25 route x 10 team, 210 test case) → retest sau mỗi lần dev báo fix → test lại toàn bộ 1 lần cuối để xác nhận không có regression.' },
          { k: '🟢 KẾT QUẢ CUỐI CÙNG', v: '8 bug được phát hiện xuyên suốt quá trình test. 7/8 ĐÃ FIX ĐÚNG (verify lại xác nhận). 1/8 còn lại (honors points/position, US-4388) chưa fix nhưng route này vẫn đang "READY ON DEV" — CHƯA THUỘC PHẠM VI TEST CHÍNH THỨC, sẽ test lại khi route sẵn sàng.' },
          { k: 'Trong phạm vi 25 route READY TO TEST', v: 'KHÔNG CÒN BUG NÀO. Toàn bộ 7 bug thuộc phạm vi chính thức đã được fix và verify lại nhiều lần, kể cả sau khi test lại toàn bộ suite 1 lần cuối để tìm regression — không phát hiện bug mới hay bug tái xuất hiện.' },
          { k: 'Bug nghiêm trọng nhất đã phát hiện và fix', v: ':teamId/injuries-history (US-4395) — Go từng LUÔN trả mảng rỗng cho MỌI team, mất hoàn toàn dữ liệu (có team tới 384 record bị mất). Route này từng bị báo "PASS" ở lần test đầu chỉ vì 4 team mẫu gốc tình cờ không có lịch sử chấn thương — bài học: test route trả mảng cần ít nhất 1 team CÓ dữ liệu thật.' },
          { k: 'Bài học phương pháp quan trọng', v: 'Nhiều lần verify lại cho thấy một số "lệch" không phải bug mà là nhiễu dữ liệu real-time (đồng bộ trễ 1 trận, sinh nhật cầu thủ rơi giữa 2 lần gọi). Luôn verify lại nhiều lần/nhiều team trước khi kết luận bug để tránh báo nhầm.' },
          { k: 'Việc còn lại', v: 'Chờ route :competitorId/honors/:option (US-4388) chuyển từ "READY ON DEV" sang "READY TO TEST", sau đó test lại đầy đủ (hiện đã biết trước: points/position sai, lệch 3/10 team đã test thử).' },
        ],
        wrapText: true,
      },
      {
        name: 'Lịch sử 8 bug phát hiện',
        columns: [
          { header: '#', key: 'id', width: 6 },
          { header: 'Route', key: 'route', width: 30 },
          { header: 'Bug', key: 'bug', width: 55 },
          { header: 'Phát hiện ở vòng', key: 'found', width: 28 },
          { header: 'Trạng thái', key: 'status', width: 26 },
          { header: 'Ghi chú', key: 'note', width: 70 },
        ],
        rows: BUG_HISTORY,
        wrapText: true,
      },
      {
        name: 'Không phải bug (dev xác nhận)',
        columns: [
          { header: 'Route', key: 'route', width: 32 },
          { header: 'Hiện tượng', key: 'detail', width: 50 },
          { header: 'Lý do không phải bug', key: 'reason', width: 90 },
        ],
        rows: NOT_BUGS,
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US3371_MasterSummary.xlsx', sheets);
  });
});
