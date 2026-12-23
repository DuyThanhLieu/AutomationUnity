/**
 * US-4939 — RE-TEST SAU KHI DEV BÁO ĐÃ FIX, VÀ SAU KHI DEV ĐÃ CLEAR CACHE.
 *
 * Kết quả vòng 1 (ngay sau fix): FIX MỘT PHẦN. Case mẫu (Gnabry, Bellingham)
 * đúng, nhưng quét diện rộng 765 cầu thủ vẫn còn 46.5% lệch (354/765) —
 * giảm từ 56.0% trước fix nhưng chưa hết.
 *
 * Kết quả vòng 2 (sau khi dev clear cache): KHÔNG ĐỔI SO VỚI VÒNG 1.
 * Quét lại đúng 765 cầu thủ: vẫn 46.5% (354/765), CÙNG pattern lỗi hàng
 * đầu "International Club Friendly <-> UEFA Champions League" (34 lần,
 * giống hệt số liệu vòng 1). Verify tay lại 4 case cụ thể (Sven Ulreich,
 * Sacha Boey, Treymaurice Nyoni, Giorgi Mamardashvili) — cả 4 vẫn trả về
 * response SAI Y HỆT, dù dev xác nhận đã clear cache.
 *
 * => KẾT LUẬN: Việc clear cache KHÔNG giải quyết được vấn đề. Đây là bằng
 * chứng mạnh cho thấy nguyên nhân KHÔNG NẰM Ở CACHE, mà nhiều khả năng là
 * dữ liệu derived/rollup (bảng precomputed competition priority) chưa
 * được backfill/tính lại cho các player_id này — xem chi tiết các giả
 * thuyết kỹ thuật ở sheet "Giả thuyết kỹ thuật" (đã loại trừ giả thuyết
 * "competition_id khác nhau": verify competition_id của International Club
 * Friendly giống hệt nhau — jqcfxzpoopuzp9p — ở cả case đã fix và chưa fix).
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-4939-player-competition-sort/02-export-retest-after-fix.spec.ts --project=chrome
 */

import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-4939-player-competition-sort';

test.describe('[US-4939] Re-test sau khi dev báo fix (Excel)', () => {
  test('Xuất TESTREPORT_US4939_RetestAfterFix.xlsx', async () => {
    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 30 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Task', v: 'US-4939 — Sắp xếp thứ tự giải đấu trong Player Detail. Dev báo đã fix bug "International Club Friendly" bị gán priority sai, SAU ĐÓ dev báo đã clear cache.' },
          { k: 'Case mẫu ban đầu (dùng để báo bug) — ĐÃ FIX ĐÚNG', v: 'Serge Gnabry (Bayern, id gk7aeqlfho3r6iv): International Club Friendly nay đúng vị trí cuối (thứ 7), khớp 100% với trận thật (02/08/2025). Jude Bellingham (Real Madrid, id 6hqac9lq51oevme): Supercopa España nay đúng đứng trước Copa del Rey, khớp thời gian thật. KHÔNG đổi qua cả 2 vòng test (trước và sau clear cache).' },
          { k: 'VÒNG 1 (ngay sau fix) — CHƯA TRIỆT ĐỂ', v: 'Quét lại 490 cầu thủ đã test trước khi fix: 130 case ĐÃ FIX, 138 case VẪN CÒN SAI, 77 case MỚI PHÁT SINH SAI (cần xác minh thêm). Tỷ lệ tổng 765 cầu thủ: 46.5% lệch (354/765), giảm từ 56.0% trước fix.' },
          { k: 'VÒNG 2 (SAU KHI DEV CLEAR CACHE) — KHÔNG ĐỔI SO VỚI VÒNG 1', v: 'Quét lại đúng 765 cầu thủ: VẪN 46.5% (354/765) — giống hệt số liệu vòng 1, không giảm thêm. Pattern lỗi hàng đầu VẪN là "International Club Friendly <-> UEFA Champions League" (34 lần, không đổi). Verify tay lại 4 case cụ thể (Sven Ulreich, Sacha Boey, Treymaurice Nyoni, Giorgi Mamardashvili): cả 4 vẫn trả về response SAI Y HỆT trước và sau khi dev clear cache.' },
          { k: 'KẾT LUẬN QUAN TRỌNG — CLEAR CACHE KHÔNG GIẢI QUYẾT ĐƯỢC VẤN ĐỀ', v: 'Vì kết quả hoàn toàn không đổi sau khi dev clear cache, có thể LOẠI TRỪ giả thuyết "do cache". Đã kiểm tra thêm: competition_id của "International Club Friendly" GIỐNG HỆT NHAU (jqcfxzpoopuzp9p) ở cả case đã fix và chưa fix — loại trừ luôn giả thuyết "data bị duplicate/alias competition khác tên giống nhau".' },
          { k: 'Giả thuyết còn lại, khả năng cao nhất', v: 'Rollup/backfill job tính lại priority CHỈ CHẠY CÓ ĐIỀU KIỆN (theo cursor/batch/điều kiện hoạt động gần đây của player), KHÔNG PHẢI full re-run toàn bộ. Case đã fix (Gnabry, Bellingham) có thể nằm trong phạm vi job đã chạy qua (vd do được chọn làm case test mẫu, có thể đã bị trigger thủ công); các case khác (Ulreich, Boey, Nyoni, Mamardashvili...) nằm ngoài phạm vi batch đã chạy. Xem đầy đủ các giả thuyết kỹ thuật ở sheet "Giả thuyết kỹ thuật".' },
          { k: 'Khuyến nghị — câu hỏi cụ thể cần dev trả lời', v: '(1) Rollup/backfill job tính priority có chạy FULL toàn bộ player hay chỉ theo điều kiện/batch/cursor? Nếu có điều kiện, điều kiện cụ thể là gì? (2) Có tầng cache nào khác ngoài Redis (vd CDN/edge cache, in-memory cache theo từng pod/instance) mà lệnh clear cache vừa rồi có thể chưa xoá hết không? (3) Dữ liệu competition priority có được lưu sẵn (precomputed/denormalized) trong 1 bảng riêng không, hay tính on-the-fly mỗi lần gọi API?' },
        ],
        wrapText: true,
      },
      {
        name: 'Case mẫu đã fix đúng',
        columns: [
          { header: 'Cầu thủ', key: 'player', width: 24 },
          { header: 'Đội', key: 'team', width: 14 },
          { header: 'Trước fix', key: 'before', width: 50 },
          { header: 'Sau fix (tươi mới)', key: 'after', width: 50 },
        ],
        rows: [
          { player: 'Serge Gnabry', team: 'Bayern', before: 'Bundesliga→Nations League→Int\'l Club Friendly→Int\'l Friendly→DFB Pokal... (ICF sai vị trí 2)', after: 'Bundesliga→Nations League→UCL→Int\'l Friendly→DFB Pokal→WC qual→Supercup→Int\'l Club Friendly (ICF đúng vị trí cuối, 7)' },
          { player: 'Jude Bellingham', team: 'Real Madrid', before: '...International Friendly→Copa del Rey→Supercopa España (Copa del Rey sai, đứng trước Supercopa dù cũ hơn)', after: '...International Friendly→Supercopa España→Copa del Rey (đúng thứ tự thời gian)' },
        ],
        wrapText: true,
      },
      {
        name: 'Case VẪN CÒN SAI (cùng đội với mẫu đã fix)',
        columns: [
          { header: 'Cầu thủ', key: 'player', width: 24 },
          { header: 'Đội', key: 'team', width: 14 },
          { header: 'Player ID', key: 'id', width: 20 },
          { header: 'Thứ tự API hiện tại (sai)', key: 'apiOrder', width: 55 },
          { header: 'Thứ tự đúng (theo trận thật)', key: 'actualOrder', width: 55 },
        ],
        rows: [
          { player: 'Sven Ulreich', team: 'Bayern', id: 'b44vv3l0rkjntsd', apiOrder: 'Bundesliga → International Club Friendly → Telekom Cup → UEFA Champions League → ...', actualOrder: 'UEFA Champions League (10/09) → DFB Pokal (02/09) → International Club Friendly (07/08) → Bundesliga (16/05) → ...' },
          { player: 'Sacha Boey', team: 'Bayern', id: 'mx7a61le8l6wwi4', apiOrder: 'Bundesliga → International Club Friendly → Telekom Cup → Super League → Turkish Cup → UEFA Champions League → ...', actualOrder: 'UEFA Champions League (10/09) → International Club Friendly (18/08) → Telekom Cup (15/08) → Super League (17/05) → ...' },
          { player: 'Treymaurice Nyoni', team: 'Liverpool', id: 'q69zrnl5w2b0vee', apiOrder: 'UEFA European U21 → Elite League U20 → Premier League → Carabao Cup → International Club Friendly → ... → UEFA Champions League', actualOrder: 'UEFA European U21 (06/10) → Elite League U20 (29/09) → Premier League (20/09) → Carabao Cup (15/09) → UEFA Champions League (09/09) → International Club Friendly (16/08) → ...' },
          { player: 'Giorgi Mamardashvili', team: 'Liverpool', id: 'gk7aeqlqf518v0f', apiOrder: 'Premier League → UEFA Nations League → Carabao Cup → International Club Friendly → Premier League Summer Series → UEFA Champions League → ...', actualOrder: 'UEFA Nations League (05/10) → Premier League (20/09) → Carabao Cup (15/09) → UEFA Champions League (09/09) → International Club Friendly (16/08) → ...' },
        ],
        wrapText: true,
      },
      {
        name: 'Thống kê trước-sau (490 cầu thủ chung)',
        columns: [
          { header: 'Hạng mục', key: 'k', width: 35 },
          { header: 'Số lượng', key: 'v', width: 20 },
        ],
        rows: [
          { k: 'Đã fix đúng (sai → đúng)', v: 130 },
          { k: 'Vẫn còn sai (sai → sai)', v: 138 },
          { k: 'Mới phát sinh sai (đúng → sai) — cần xác minh thêm', v: 77 },
          { k: 'Tổng case test chung (490 mẫu cũ)', v: 490 },
          { k: 'Tỷ lệ bug — Vòng 1 (ngay sau fix, 765 mẫu)', v: '46.5% (354/765)' },
          { k: 'Tỷ lệ bug — Vòng 2 (SAU KHI DEV CLEAR CACHE, 765 mẫu)', v: '46.5% (354/765) — KHÔNG ĐỔI so với Vòng 1' },
          { k: 'Pattern lỗi hàng đầu — Vòng 1', v: '"International Club Friendly <-> UEFA Champions League": 34 lần' },
          { k: 'Pattern lỗi hàng đầu — Vòng 2 (sau clear cache)', v: '"International Club Friendly <-> UEFA Champions League": 34 lần — KHÔNG ĐỔI' },
        ],
        wrapText: true,
      },
      {
        name: 'Giả thuyết kỹ thuật',
        columns: [
          { header: '#', key: 'rank', width: 6 },
          { header: 'Giả thuyết', key: 'hypothesis', width: 55 },
          { header: 'Giải thích', key: 'explain', width: 90 },
        ],
        rows: [
          { rank: 1, hypothesis: 'Rollup/backfill job chạy theo điều kiện/cursor, không phải full re-run (khả năng cao nhất)', explain: 'Nhiều hệ thống stats chỉ re-aggregate cho player có trận mới, hoặc theo batch/cursor chưa xử lý hết. Nếu job tính priority chỉ trigger qua điều kiện cụ thể, các player không rơi vào điều kiện đó sẽ không được tính lại dù code đã fix. Khớp nhất với case: Gnabry/Bellingham (case test mẫu, có thể đã được trigger thủ công) đã đúng, các player khác chưa đúng.' },
          { rank: 2, hypothesis: 'Dữ liệu được lưu sẵn (precomputed/denormalized) trong bảng rollup riêng, chưa được backfill lại', explain: 'Nếu competition priority lưu sẵn trong bảng derived thay vì tính on-the-fly, sửa logic code chỉ ảnh hưởng lần tính MỚI — dữ liệu cũ trong bảng rollup vẫn giữ giá trị sai cho tới khi có job UPDATE/backfill chạy qua đúng player_id đó.' },
          { rank: 3, hypothesis: 'Nhiều tầng cache lồng nhau, lệnh clear chỉ xoá được 1-2 tầng', explain: 'Kiến trúc có thể gồm: Redis + application in-memory cache (riêng từng pod nếu chạy nhiều instance) + CDN/edge cache (Cloudflare, Nginx proxy_cache) với TTL riêng. Dev có thể chỉ clear Redis, các tầng khác vẫn giữ data cũ. (Giả thuyết này YẾU ĐI nhiều sau khi xác nhận kết quả Vòng 2 không đổi — nếu đúng do cache, thường sẽ thấy ít nhất 1 phần cải thiện sau clear.)' },
          { rank: 4, hypothesis: 'Cache clear chỉ xoá theo key pattern/prefix, bỏ sót 1 số key', explain: 'Lệnh xoá theo wildcard có thể miss các key có định dạng cũ hoặc player_id đặc biệt không khớp pattern.' },
          { rank: 5, hypothesis: 'Đã loại trừ: competition_id khác nhau giữa case đã fix và chưa fix', explain: 'Đã verify: "International Club Friendly" ở cả Gnabry (đã fix) và Sven Ulreich/Sacha Boey (chưa fix) đều CÙNG competition_id = jqcfxzpoopuzp9p. Không phải do data duplicate/alias competition trùng tên khác ID.' },
          { rank: 6, hypothesis: 'Các khả năng khác (ít có khả năng hơn)', explain: 'Sharding/partition theo player_id hoặc theo league (1 số league đã migrate trước); replication lag nếu API đọc từ read-replica chưa sync kịp; job xử lý bị lỗi âm thầm (silent failure) riêng cho 1 số player_id có dữ liệu không khớp điều kiện xử lý.' },
        ],
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US4939_RetestAfterFix.xlsx', sheets);
  });
});
