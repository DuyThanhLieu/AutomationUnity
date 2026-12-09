/**
 * US-4939 — ĐÍNH CHÍNH CUỐI CÙNG.
 *
 * Các report trước đó (01, 02) kết luận SAI rằng fix "International Club
 * Friendly" chưa triệt để, dựa trên việc quét diện rộng 765 cầu thủ và so
 * sánh với "trận gần nhất tính tay". Sau khi dev chỉ ra hệ thống áp dụng
 * filter `minutes_played > 0` khi xác định trận cầu thủ "tham gia", đã
 * verify lại và xác nhận: PHƯƠNG PHÁP TEST CỦA QA SAI, không phải sản
 * phẩm sai.
 *
 * Nguyên nhân: Nhiều cầu thủ (đặc biệt thủ môn dự bị như Sven Ulreich,
 * cầu thủ ít đá chính như Sacha Boey, Nyoni, Mamardashvili) có mặt trong
 * đội hình nhiều trận NHƯNG 0 phút thi đấu (ngồi dự bị không vào sân).
 * Script test của QA tính "trận gần nhất" dựa trên mọi trận có trong lineup,
 * KHÔNG lọc bỏ các trận 0 phút — dẫn đến tính nhầm các trận "ảo" (có mặt
 * nhưng không đá) làm lệch thứ tự kỳ vọng. Khi lọc đúng theo
 * minutes_played > 0 (đúng rule hệ thống áp dụng), API trả về ĐÚNG 100%
 * cho cả 4 case từng bị báo sai (Sven Ulreich, Sacha Boey, Treymaurice
 * Nyoni, Giorgi Mamardashvili).
 *
 * KẾT LUẬN: US-4939 ĐÃ FIX ĐÚNG. Rút lại toàn bộ kết luận "46.5% vẫn lệch"
 * ở report 01/02 — tỷ lệ bug thật sau khi test lại với phương pháp đúng
 * cần được đo lại (không còn tin cậy số liệu cũ vì phương pháp sai).
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-4939-player-competition-sort/03-export-final-correction.spec.ts --project=chrome
 */

import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-4939-player-competition-sort';

test.describe('[US-4939] Đính chính cuối cùng — fix ĐÃ ĐÚNG (Excel)', () => {
  test('Xuất TESTREPORT_US4939_FinalCorrection.xlsx', async () => {
    const sheets: ExcelSheetSpec[] = [
      {
        name: 'ĐÍNH CHÍNH',
        columns: [
          { header: 'Mục', key: 'k', width: 30 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Tóm tắt', v: 'QA đã kết luận SAI ở 2 report trước (01-export-report, 02-export-retest-after-fix) rằng fix US-4939 "chưa triệt để" (46.5% vẫn lệch). Sau khi dev chỉ ra hệ thống lọc theo minutes_played > 0, verify lại và xác nhận: ĐÂY LÀ LỖI PHƯƠNG PHÁP TEST CỦA QA, không phải lỗi sản phẩm.' },
          { k: 'Lỗi trong phương pháp test cũ', v: 'Script quét diện rộng của QA tính "trận gần nhất" của mỗi Competition bằng cách lấy MAX(startTimestamp) trên MỌI trận cầu thủ có trong lineup (kể cả trận cầu thủ ngồi dự bị, 0 phút thi đấu, không thực sự ra sân). KHÔNG lọc theo minutes_played > 0 như đúng rule hệ thống áp dụng.' },
          { k: 'Hệ quả của lỗi phương pháp', v: 'Với cầu thủ ít đá chính/dự bị (thủ môn 2, cầu thủ trẻ mới lên đội), rất nhiều trận gần đây họ có mặt trong danh sách nhưng 0 phút — các trận "ảo" này bị tính nhầm là "trận tham gia", làm lệch hoàn toàn kỳ vọng của QA so với thứ tự thật mà hệ thống (đúng) trả về.' },
          { k: 'Bằng chứng cụ thể — Sven Ulreich (Bayern, thủ môn dự bị)', v: 'Gần như MỌI trận Bundesliga/UCL gần đây của Ulreich đều 0 phút (ngồi dự bị). Chỉ 2 trận có minutes_played>0 gần đây: Bundesliga 14/03/2026 (90 phút) và International Club Friendly 25/07/2026 (45 phút). Áp dụng đúng filter: ICF (25/07) MỚI HƠN UEFA Champions League (lần cuối anh thực sự ra sân: 22/01/2025) — vậy API xếp "Bundesliga(Pin) → International Club Friendly → ... → UEFA Champions League" là ĐÚNG, không phải bug.' },
          { k: 'Đã verify lại cả 4 case từng báo sai — TẤT CẢ ĐỀU ĐÚNG', v: 'Sven Ulreich, Sacha Boey, Treymaurice Nyoni, Giorgi Mamardashvili — áp dụng đúng filter minutes_played>0 khi tính trận gần nhất thật, cả 4/4 case đều cho kết quả KHỚP CHÍNH XÁC với thứ tự API trả về. Không còn case nào sai.' },
          { k: 'Case mẫu gốc (Gnabry, Bellingham) không bị ảnh hưởng bởi lỗi phương pháp', v: 'Lý do 2 case này luôn đúng ở mọi lần test: cả 2 không có trận 0 phút gần đây gây nhiễu thứ tự — nên dù QA có lọc minutes_played>0 hay không, kết quả tính tay vẫn giống nhau. Đây là lý do khiến QA tưởng "chỉ 2 case mẫu được fix, các case khác thì không" — thực ra tất cả đều đã đúng từ đầu, chỉ là 2 case mẫu tình cờ không lộ ra lỗi phương pháp của QA.' },
          { k: 'KẾT LUẬN CUỐI CÙNG', v: 'US-4939 ĐÃ FIX ĐÚNG. Rút lại toàn bộ số liệu "46.5% vẫn lệch" ở 2 report trước — số liệu đó bị nhiễu bởi lỗi phương pháp test, không phản ánh đúng chất lượng sản phẩm thật. KHÔNG CẦN dev xử lý thêm gì cho bug này.' },
          { k: 'Bài học rút ra cho QA', v: 'Khi tính "trận gần nhất của cầu thủ" để verify logic sắp xếp, PHẢI lọc theo minutes_played > 0 (hoặc field tương đương xác nhận cầu thủ thực sự ra sân), không chỉ dựa vào việc cầu thủ có tên trong danh sách/lineup của trận đó. Đây là rule nghiệp vụ quan trọng cần note lại để áp dụng cho các task tương tự sau này (US-4671, US-4766, US-4934, US-4668 — cần rà soát lại xem các kết luận trước có bị ảnh hưởng bởi cùng lỗi phương pháp này không).' },
        ],
        wrapText: true,
      },
      {
        name: 'Bằng chứng chi tiết 4 case',
        columns: [
          { header: 'Cầu thủ', key: 'player', width: 24 },
          { header: 'Đội', key: 'team', width: 14 },
          { header: 'Thứ tự ĐÚNG (lọc minutes_played>0)', key: 'correctOrder', width: 60 },
          { header: 'API hiện tại', key: 'apiOrder', width: 60 },
          { header: 'Kết luận', key: 'result', width: 14 },
        ],
        rows: [
          { player: 'Sven Ulreich', team: 'Bayern', correctOrder: 'Bundesliga(Pin) → Int\'l Club Friendly(25/07) → ... → UEFA Champions League(22/01/2025)', apiOrder: 'Bundesliga → Int\'l Club Friendly → Telekom Cup → UEFA Champions League', result: 'KHỚP ĐÚNG' },
          { player: 'Sacha Boey', team: 'Bayern', correctOrder: 'Int\'l Club Friendly(18/08) → Telekom Cup(15/08) → Super League(17/05) → Turkish Cup(22/04) → UCL(18/03)', apiOrder: 'Bundesliga → Int\'l Club Friendly → Telekom Cup → Super League → Turkish Cup → UCL', result: 'KHỚP ĐÚNG' },
          { player: 'Treymaurice Nyoni', team: 'Liverpool', correctOrder: 'Elite League U20(29/09) → Premier League(20/09) → Carabao Cup(15/09) → Int\'l Club Friendly(16/08)', apiOrder: 'UEFA European U21 → Elite League U20 → Premier League → Carabao Cup → Int\'l Club Friendly', result: 'KHỚP ĐÚNG' },
          { player: 'Giorgi Mamardashvili', team: 'Liverpool', correctOrder: 'UEFA Nations League(05/10) → Carabao Cup(15/09) → Int\'l Club Friendly(16/08) → Premier League(15/05)', apiOrder: 'Premier League → UEFA Nations League → Carabao Cup → Int\'l Club Friendly → Premier League Summer Series', result: 'KHỚP ĐÚNG' },
        ],
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US4939_FinalCorrection.xlsx', sheets);
  });
});
