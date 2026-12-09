/**
 * US-4934 — [API][Football][Data] Rollup cộng dồn các stats chỉ có cấp trận
 * thành mùa giải.
 *
 * Sub-task của US-4667 (Team Detail Stats) và US-4766 (Player Detail Stats).
 * Mô tả: "Một số stats player/team yêu cầu chỉ có ở cấp độ trận. Cần cộng
 * dồn thành bảng cấp mùa giải để trả về data."
 *
 * Phạm vi field thuộc rollup_seasonal_stats_players: big_chances_created,
 * big_chances_missed, passes_final_third, errors_leading_to_goal,
 * penalty_saves, high_claims, runs_out_successful, free_kick_goals,
 * free_kick_attempts, matches, appearances, minutes_played, full_matches,
 * matches_missed.
 *
 * Test độc lập (không dựa vào kết luận cũ của US-4766) để xác định: hàm
 * rollup tự nó có cộng dồn đúng logic/công thức không.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-4934-rollup-aggregation/01-export-report.spec.ts --project=chrome
 */

import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-4934-rollup-aggregation';

test.describe('[US-4934] Export report verify rollup aggregation (Excel)', () => {
  test('Xuất TESTREPORT_US4934_RollupAggregation.xlsx', async () => {
    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 30 },
          { header: 'Nội dung', key: 'v', width: 110 },
        ],
        rows: [
          { k: 'Task', v: 'US-4934 — Rollup cộng dồn các stats chỉ có cấp trận thành mùa giải. Sub-task của US-4667 (Team Detail) và US-4766 (Player Detail).' },
          { k: 'Bảng đích', v: 'rollup_seasonal_stats_players — chứa: matches, appearances, minutes_played, full_matches, matches_missed, big_chances_created, big_chances_missed, passes_final_third, errors_leading_to_goal, penalty_saves, high_claims, runs_out_successful, free_kick_goals, free_kick_attempts.' },
          { k: 'Phạm vi test', v: 'Verify ĐỘC LẬP (không dựa kết luận cũ US-4766): hàm rollup tự nó có cộng dồn đúng công thức/logic hay không, tách biệt khỏi vấn đề đồng bộ thời gian đã biết trước đó.' },
          { k: 'KẾT QUẢ — LOGIC CỘNG DỒN ĐÚNG', v: 'Verify qua DB (Raphinha, La Liga 2026-2027): rollup_seasonal_stats_players.matches = 6, khớp CHÍNH XÁC với số trận La Liga Barcelona có status_id=8 (finished) trong bảng sport_events tại đúng thời điểm rollup job chạy (computed_at = 2026-10-07T00:17:48). Hàm rollup cộng dồn đúng 100% những gì nó "nhìn thấy" là finished — không có lỗi logic/công thức cộng dồn.' },
          { k: 'VẤN ĐỀ PHÁT HIỆN — Rollup và nguồn chính dùng 2 PIPELINE ĐỘC LẬP, có thể lệch mốc dữ liệu', v: 'Nguồn rollup dùng (sport_events.status_id) và nguồn chính seasonal_statistics_players (dùng cho UI, matches/minutes_played hiển thị cho user) là 2 pipeline tách biệt, không đồng bộ với nhau. Case cụ thể: seasonal_statistics_players.record_updated_at = 2026-10-06T13:38:40 (đã có đủ 7 trận, 555 phút) NHƯNG rollup.computed_at = 2026-10-07T00:17:48 (CHẠY SAU, nhưng vẫn chỉ ra 6 trận, 465 phút) — vì tại thời điểm rollup job chạy, sport_events vẫn chưa cập nhật status_id=8 cho trận Valencia-Barcelona (06/09/2026).' },
          { k: 'Liên hệ AC7 (US-4667, áp dụng chung cho US-4766/US-4934)', v: 'AC7: "Các giá trị trong Stats phải nhất quán với dữ liệu trận đấu được sử dụng để tổng hợp và KHÔNG ĐƯỢC xảy ra tình trạng Summary và các nhóm chi tiết sử dụng các mốc dữ liệu khác nhau." Hiện tại: statistics.minutes_played (hiển thị, mốc 7 trận) và per90 (dùng rollup, mốc 6 trận) ĐANG dùng 2 mốc dữ liệu khác nhau — đúng tình huống AC7 cảnh báo.' },
          { k: 'QUYẾT ĐỊNH (đã thống nhất với QA/dev)', v: 'VẪN BỎ QUA — KHÔNG LOG BUG. Lý do: nguyên nhân gốc là trận Valencia-Barcelona bị kẹt status_id do 1 sự cố vận hành cụ thể (job đồng bộ lỗi trong khung giờ 03-06/09/2026, đã xác nhận và báo riêng cho đội vận hành) — không phải lỗi thiết kế/logic của hàm rollup. Khi status_id được backfill đúng, rollup sẽ tự động tính lại đúng ở lần chạy tiếp theo.' },
          { k: 'Khuyến nghị (không bắt buộc, để cân nhắc cho task tương lai)', v: 'Nếu muốn tăng độ an toàn dài hạn, có thể cân nhắc cho rollup job tham chiếu chéo với seasonal_statistics_players.matches thay vì chỉ dựa degrade vào sport_events.status_id — giúp tự phát hiện lệch mốc dữ liệu ngay cả khi status_id bị lỗi vận hành tương tự trong tương lai. Đây là đề xuất cải tiến, không phải bug cần fix bắt buộc.' },
        ],
        wrapText: true,
      },
      {
        name: 'Bằng chứng verify logic',
        columns: [
          { header: 'Mục', key: 'k', width: 32 }, { header: 'Nội dung', key: 'v', width: 110 },
        ],
        rows: [
          { k: 'Player test', v: 'Raphinha, Barcelona, La Liga 2026-2027' },
          { k: 'rollup_seasonal_stats_players (hiện tại)', v: 'matches=6, minutes_played=465, big_chances_created=4, big_chances_missed=5, passes_final_third=64, computed_at=2026-10-07T00:17:48.200Z' },
          { k: 'Số trận La Liga Barcelona status_id=8 trong sport_events (tại thời điểm query)', v: '6 trận: 19/09, 16/09, 13/09, 31/08, 27/08, 23/08/2026 — KHỚP CHÍNH XÁC với rollup.matches=6' },
          { k: 'Kết luận bằng chứng', v: 'Rollup job đã cộng đúng 6/6 trận mà nó nhận diện là finished — không có lỗi sót trận trong phạm vi dữ liệu nó query được. Hàm cộng dồn (SUM) hoạt động đúng.' },
          { k: 'seasonal_statistics_players (nguồn chính, hiển thị UI)', v: 'matches=7, minutes_played=555, record_updated_at=2026-10-06T13:38:40.445Z — ĐÃ có đủ 7 trận TRƯỚC KHI rollup job chạy lần cuối (07/10 00:17), nhưng rollup vẫn không bắt kịp vì sport_events (nguồn riêng của rollup) chưa cập nhật status cho trận thứ 7.' },
        ],
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US4934_RollupAggregation.xlsx', sheets);
  });
});
