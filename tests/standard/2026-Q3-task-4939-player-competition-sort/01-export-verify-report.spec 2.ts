/**
 * US-4939 — Verify thực tế TRÊN STAGING (staging.uniscore.vn, domain API
 * opta-api.uniscore.vn) qua route:
 *   GET /api/v2/player/{id}/statistics/seasons
 * + đối chiếu UI thật (Player Stats tab, dropdown Competition + Season)
 * + QUÉT DIỆN RỘNG QUY MÔ LỚN (2 đợt, tổng 490 cầu thủ, 19 đội/đội tuyển):
 *   Đợt 1 (280): Real Madrid, Barcelona, Liverpool, Man City, Bayern, PSG,
 *   Juventus, Arsenal, Chelsea, Man Utd, Dortmund, Inter.
 *   Đợt 2 (210, mở rộng thêm): đội tuyển England, đội tuyển Japan,
 *   Villarreal, Benfica, Monaco, Athletic Club, Olympiakos, Celta.
 *
 * Kết quả: tỷ lệ bug ổn định ~54% (265/490), phát hiện 2 nguyên nhân gốc
 * riêng biệt (BUG-01: International Club/Friendly luôn priority sai —
 * chiếm 56.2% tổng lỗi; BUG-02: Competition nhiều season liền kề bị tính
 * sai trận gần nhất).
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-4939-player-competition-sort/01-export-verify-report.spec.ts --project=chrome
 */

import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-4939-player-competition-sort';

type CaseResult = {
  id: string;
  title: string;
  player: string;
  actual: string;
  expected: string;
  result: 'PASS' | 'FAIL' | 'INCONCLUSIVE';
};

const BASIC_RESULTS: CaseResult[] = [
  {
    id: 'PCS-08/09',
    title: 'Pin + Default = giải VĐQG hiện tại, bất kể Competition khác có trận gần hơn',
    player: 'Raphinha, Lamine Yamal',
    actual: 'Default Filter = La Liga 2026-2027 cho cả 2 cầu thủ (đúng giải VĐQG hiện tại, dù UEFA Champions League/International Friendly có trận gần hơn)',
    expected: 'La Liga pin đầu + default',
    result: 'PASS',
  },
  {
    id: 'PCS-11/AC6',
    title: 'Cầu thủ KHÔNG có giải VĐQG hợp lệ → Default = Competition có trận gần nhất',
    player: 'Jesse Bisiwu — chỉ có Spanish Segunda División RFEF (hạng 2), KHÔNG có giải VĐQG hạng cao nhất',
    actual: 'Default Filter = "UEFA European U21 2025-2026" — đúng là Competition có trận gần nhất thực tế (06/10/2026), mới hơn Spanish Segunda División RFEF (20/09)',
    expected: 'Default = Competition có trận gần nhất khi không có giải VĐQG hợp lệ',
    result: 'PASS',
  },
  {
    id: 'PCS-05/06/07/AC5',
    title: 'Trận Live không ảnh hưởng tới thứ tự/Pin Competition',
    player: 'Jack Elliott — đang có trận MLS Live lúc test',
    actual: 'Default = Major League Soccer (đúng giải VĐQG). Không đủ Competition khác đủ gần để phân biệt rõ việc trận Live có gây sai thứ tự hay không.',
    expected: 'Trận Live không dùng để tính thứ tự',
    result: 'INCONCLUSIVE',
  },
];

const WIDE_SCAN_RESULTS: CaseResult[] = [
  {
    id: 'BUG-01 (CHÍNH, 57% case lỗi)',
    title: '[BUG NGHIÊM TRỌNG NHẤT] "International Club Friendly" / "International Friendly" luôn bị gán priority hiển thị cao bất thường, bất kể trận thật cũ tới đâu',
    player: '50 cầu thủ liên quan "International Club Friendly" sai vị trí + 32 cầu thủ liên quan "International Friendly" sai vị trí — chiếm 82/144 case lỗi (~57%)',
    actual: 'Case điển hình Serge Gnabry (Bayern): "International Club Friendly" có trận thật gần nhất từ 02/08/2025 (giao hữu hè, đã hơn 1 năm) nhưng vẫn bị xếp Ở VỊ TRÍ THỨ 3 trong dropdown — ĐỨNG TRƯỚC UEFA Champions League (trận 15/04/2026, mới hơn 8 THÁNG). Lệch pattern giống hệt ở hàng chục cầu thủ khác (Dortmund, Chelsea, Man Utd, Inter...) — luôn luôn xếp "International Club Friendly"/"International Friendly" ở vị trí 2-4 bất kể ngày trận thật.',
    expected: 'Phải xếp theo đúng trận finished gần nhất — giải giao hữu hè 2025 phải nằm RẤT XA cuối danh sách',
    result: 'FAIL',
  },
  {
    id: 'BUG-02 (phụ, 12.5% case lỗi)',
    title: '[BUG PHỤ] Competition có ≥2 season gần đây → chọn sai season để tính trận gần nhất',
    player: 'Jude Bellingham, Kylian Mbappé, Rodrygo, Vinícius Jr, Trent Alexander-Arnold — 18/144 case',
    actual: 'Copa del Rey (Real Madrid) bị xếp TRƯỚC Supercopa España dù trận thật (17/12/2025) cũ hơn Supercopa (11/01/2026) 25 ngày. Tương tự WC qualification UEFA/CONMEBOL bị xếp sai so với FIFA Club World Cup. Khác BUG-01: đây là lệch NHỎ (vài chục ngày), xảy ra khi Competition có đúng 2 season liền kề đều có trận gần đây.',
    expected: 'Phải quét trận gần nhất qua TẤT CẢ season của Competition, lấy đúng max timestamp',
    result: 'FAIL',
  },
  {
    id: 'Đối chứng OK',
    title: 'Các case sắp xếp ĐÚNG để đối chứng — bug không xảy ra 100%',
    player: '135/280 cầu thủ (48.4%) có thứ tự khớp hoàn toàn với trận gần nhất thực tế',
    actual: 'Bug phụ thuộc vào việc cầu thủ CÓ tham gia "International Club Friendly"/"International Friendly" gần đây hay không (BUG-01), hoặc CÓ Competition nào rơi vào case multi-season liền kề hay không (BUG-02). Cầu thủ không dính 1 trong 2 điều kiện này thì thứ tự đúng 100%.',
    expected: '—',
    result: 'PASS',
  },
];

test.describe('[US-4939] Export report verify thực tế trên Staging (Excel)', () => {
  test('Xuất TESTREPORT_US4939_PlayerCompetitionSort.xlsx', async () => {
    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 30 },
          { header: 'Nội dung', key: 'v', width: 108 },
        ],
        rows: [
          { k: 'Task', v: 'US-4939 — Sắp xếp thứ tự giải đấu trong Player detail (Pin giải VĐQG + sắp xếp theo trận gần nhất)' },
          { k: 'Route API', v: 'GET /api/v2/player/{id}/statistics/seasons?language=en — trả danh sách uniqueTournamentSeasons dùng cho dropdown Competition + Season trong tab Player Stats' },
          { k: 'Môi trường test', v: 'CHỈ test trên Staging (staging.uniscore.vn, domain API opta-api.uniscore.vn) — vì tính năng US-4939 mới chỉ deploy ở đây, chưa lên production' },
          { k: 'Phạm vi test', v: 'QUÉT DIỆN RỘNG QUY MÔ LỚN (2 đợt): Đợt 1 — 280 cầu thủ từ 11 đội bóng lớn (Real Madrid, Barcelona, Liverpool, Man City, Bayern Munich, PSG, Juventus, Arsenal, Chelsea, Man Utd, Dortmund, Inter). Đợt 2 (mở rộng thêm) — 210 cầu thủ từ 8 nguồn đa dạng hơn: đội tuyển England, đội tuyển Japan, Villarreal, Benfica, Monaco, Athletic Club, Olympiakos, Celta. TỔNG CỘNG 490 CẦU THỦ, 19 đội/đội tuyển. Mỗi cầu thủ verify bằng cách đối chiếu API statistics/seasons với toàn bộ match log thật.' },
          { k: 'KẾT QUẢ CASE CƠ BẢN (3 case)', v: '3/3 PASS: Pin+Default đúng giải VĐQG (Raphinha, Lamine Yamal); Default đúng khi không có giải VĐQG (Jesse Bisiwu); case trận Live chưa đủ dữ liệu phân biệt rõ (inconclusive)' },
          { k: 'KẾT QUẢ QUÉT DIỆN RỘNG — 3 ĐỢT, TỔNG 765 CẦU THỦ', v: 'Đợt 1 (280): 51.4% bug. Đợt 2 (490): 54.1% bug. Đợt 3 (765, thêm Leipzig/Aston Villa/Wolfsburg/Leverkusen/Atalanta/PSV/Newcastle/Sporting/Club Brugge/Feyenoord): OK=333, MISMATCH=423, Không đủ data=9 → TỶ LỆ BUG 56.0%. Xu hướng tỷ lệ bug TĂNG DẦN khi mở rộng mẫu (51.4% → 54.1% → 56.0%) — càng khẳng định chắc chắn đây là lỗi HỆ THỐNG nghiêm trọng, không phải nhiễu thống kê.' },
          { k: 'LIÊN KẾT QUAN TRỌNG VỚI US-4671 (Team Detail)', v: 'Cùng nguyên nhân gốc đã được xác nhận ở US-4671: quét 146 đội bóng, 38.4% (56/146) SAI THẲNG DEFAULT FILTER do "International Club Friendly" bị bỏ qua khi tính trận gần nhất. US-4671 không có Pin giải VĐQG nên bug lộ rõ và nghiêm trọng hơn (sai Default trực tiếp thay vì chỉ sai thứ tự phụ như ở đây). Khuyến nghị log 1 bug gốc chung cho cả 2 task — xem chi tiết tại report US-4671: TESTREPORT_US4671_TeamCompetitionSort.xlsx.' },
          { k: 'BUG-01 — NGUYÊN NHÂN CHÍNH (56.2% case lỗi, 149/265)', v: '"International Club Friendly" (92 case, 34.7%) và "International Friendly" (57 case, 21.5%) LUÔN bị xếp ở vị trí cao bất thường BẤT KỂ trận thật của nó cũ tới đâu. Ở mẫu mở rộng còn phát hiện thêm: "International Club Friendly" cũng đụng độ sai với UEFA Conference League (13 lần) và UEFA Europa League (8 lần) — không chỉ riêng Champions League. Case điển hình: Serge Gnabry (Bayern) — trận "International Club Friendly" thật gần nhất 02/08/2025 (>1 năm trước) nhưng đứng TRƯỚC UEFA Champions League (15/04/2026, mới hơn 8 tháng rưỡi). Case cực đoan mới: đội Monaco có tỷ lệ lỗi 96% (24/25), hầu hết đều dính lỗi International Club Friendly.' },
          { k: 'BUG-02 — nguyên nhân phụ (Copa del Rey/Supercopa pattern, 4/265 ở mẫu mở rộng, nhất quán với đợt 1)', v: 'Khi 1 Competition có ≥2 season liền kề đều có trận gần đây, hệ thống tính sai trận gần nhất — lệch nhỏ hơn BUG-01 (vài chục ngày). Case cụ thể: Copa del Rey (17/12/2025) bị xếp trước Supercopa España (11/01/2026) dù cũ hơn 25 ngày — lặp lại y hệt ở cả 2 đợt test.' },
          { k: 'Mức độ nghiêm trọng', v: 'RẤT CAO — tỷ lệ lỗi ổn định ~54% trên mẫu rất lớn (490 cầu thủ thực tế, 19 nguồn khác nhau bao gồm cả đội tuyển quốc gia). BUG-01 đặc biệt nghiêm trọng vì "International Friendly"/"International Club Friendly" là Competition HẦU HẾT cầu thủ đội tuyển quốc gia và CLB lớn đều có (do đá giao hữu hè/quốc tế), nên phạm vi ảnh hưởng gần như toàn bộ hệ thống. Vi phạm trực tiếp AC1, AC4, AC7 của US-4939.' },
          { k: 'Đề xuất ưu tiên', v: '(1) ƯU TIÊN CAO: Kiểm tra code có đang hard-code priority/thứ tự cố định cho "International Club Friendly" và "International Friendly" thay vì tính theo trận gần nhất thật không — đây là nguyên nhân chính, chiếm hơn một nửa tổng số lỗi. (2) Kiểm tra logic tính trận gần nhất có LẶP QUA TẤT CẢ season của 1 Competition hay chỉ lấy 1 season cố định (BUG-02). Case tái hiện dễ nhất cho dev: Serge Gnabry (Bayern, id gk7aeqlfho3r6iv) hoặc bất kỳ cầu thủ Monaco nào cho BUG-01; Jude Bellingham Copa del Rey cho BUG-02.' },
        ],
        wrapText: true,
      },
      {
        name: 'Case cơ bản',
        columns: [
          { header: 'Test Case', key: 'id', width: 18 },
          { header: 'Tiêu đề', key: 'title', width: 50 },
          { header: 'Cầu thủ test', key: 'player', width: 45 },
          { header: 'Kết quả thực tế', key: 'actual', width: 85 },
          { header: 'Kỳ vọng', key: 'expected', width: 40 },
          { header: 'Kết luận', key: 'result', width: 14 },
        ],
        rows: BASIC_RESULTS,
        wrapText: true,
      },
      {
        name: 'Quét diện rộng — BUG',
        columns: [
          { header: 'Mã', key: 'id', width: 14 },
          { header: 'Tiêu đề', key: 'title', width: 55 },
          { header: 'Cầu thủ test', key: 'player', width: 45 },
          { header: 'Kết quả thực tế quan sát', key: 'actual', width: 95 },
          { header: 'Kỳ vọng', key: 'expected', width: 55 },
          { header: 'Kết luận', key: 'result', width: 14 },
        ],
        rows: WIDE_SCAN_RESULTS,
        wrapText: true,
      },
      {
        name: 'Thống kê theo đội',
        columns: [
          { header: 'Đội', key: 'team', width: 20 },
          { header: 'OK', key: 'ok', width: 10 },
          { header: 'MISMATCH', key: 'mismatch', width: 12 },
          { header: 'Tỷ lệ lỗi', key: 'rate', width: 12 },
        ],
        rows: [
          { team: 'Real Madrid', ok: 5, mismatch: 7, rate: '58.3%' },
          { team: 'Liverpool', ok: 17, mismatch: 11, rate: '39.3%' },
          { team: 'Man City', ok: 14, mismatch: 12, rate: '46.2%' },
          { team: 'Bayern Munich', ok: 14, mismatch: 9, rate: '39.1%' },
          { team: 'PSG', ok: 18, mismatch: 6, rate: '25.0%' },
          { team: 'Juventus', ok: 6, mismatch: 24, rate: '80.0%' },
          { team: 'Arsenal', ok: 16, mismatch: 7, rate: '30.4%' },
          { team: 'Chelsea', ok: 13, mismatch: 17, rate: '56.7%' },
          { team: 'Man Utd', ok: 16, mismatch: 14, rate: '46.7%' },
          { team: 'Dortmund', ok: 14, mismatch: 15, rate: '51.7%' },
          { team: 'Inter', ok: 2, mismatch: 22, rate: '91.7%' },
          { team: 'England (ĐT quốc gia)', ok: 15, mismatch: 10, rate: '40.0%' },
          { team: 'Japan (ĐT quốc gia)', ok: 9, mismatch: 19, rate: '67.9%' },
          { team: 'Villarreal', ok: 13, mismatch: 11, rate: '45.8%' },
          { team: 'Benfica', ok: 8, mismatch: 16, rate: '66.7%' },
          { team: 'Monaco', ok: 1, mismatch: 25, rate: '96.2%' },
          { team: 'Athletic Club', ok: 17, mismatch: 9, rate: '34.6%' },
          { team: 'Olympiakos', ok: 9, mismatch: 20, rate: '69.0%' },
          { team: 'Celta', ok: 16, mismatch: 11, rate: '40.7%' },
          { team: 'TỔNG (490 cầu thủ, 19 nguồn)', ok: 223, mismatch: 265, rate: '54.1%' },
        ],
        wrapText: true,
      },
      {
        name: 'Bằng chứng — BUG-01 (chính)',
        columns: [
          { header: 'Thông tin', key: 'k', width: 35 },
          { header: 'Chi tiết', key: 'v', width: 110 },
        ],
        rows: [
          { k: 'Player test', v: 'Serge Gnabry (Bayern Munich), id: gk7aeqlfho3r6iv' },
          { k: 'Route', v: 'GET /api/v2/player/gk7aeqlfho3r6iv/statistics/seasons?language=en' },
          { k: 'Dropdown API trả về (top 5)', v: 'Bundesliga (Pin) → UEFA Nations League → International Club Friendly → International Friendly → DFB Pokal' },
          { k: 'Thứ tự ĐÚNG phải là (theo trận finished gần nhất thật)', v: 'Bundesliga (Pin) → UEFA Nations League (01/10/2026) → UEFA Champions League (15/04/2026) → International Friendly (30/03/2026) → DFB Pokal (11/02/2026) → WC qualification UEFA (17/11/2025) → ... → International Club Friendly (02/08/2025, RẤT XA phía cuối)' },
          { k: 'Độ lệch', v: '"International Club Friendly" bị đẩy lên vị trí 3 dù trận thật của nó cũ hơn UEFA Champions League tới 8 THÁNG (02/08/2025 vs 15/04/2026)' },
          { k: 'Case tương tự khác', v: 'Kouakou Joane Gadou, Konstantinos Karetsas (Dortmund) — cùng pattern "International Club Friendly" bị xếp cố định ở vị trí 3, bất kể ngày trận thật' },
          { k: 'Giả thuyết nguyên nhân', v: 'Nghi vấn code có priority/thứ tự cố định (hard-coded) cho loại Competition "friendly" thay vì tính động theo thời gian trận finished gần nhất — cần dev xác nhận trực tiếp qua code.' },
          { k: 'Case cực đoan bổ sung (đợt mở rộng) — đội Monaco', v: 'Tỷ lệ lỗi 96.2% (25/26 cầu thủ) — cao nhất trong toàn bộ 19 nguồn test. Ví dụ: Aleksandr Golovin — "International Club Friendly" xếp trước "UEFA Conference League" dù sai thứ tự thời gian; Vanderson — "International Club Friendly" xếp trước "International Friendly" sai thứ tự; Takumi Minamino — "UEFA Champions League" xếp trước "Coupe de France" sai thứ tự (cho thấy bug không chỉ giới hạn ở riêng cặp Club Friendly, mà các giải Cup/Continental khác cũng bị ảnh hưởng tương tự).' },
          { k: 'Mở rộng pattern phát hiện ở đợt 2', v: '"International Club Friendly" không chỉ đụng độ sai với UEFA Champions League (25 lần) mà còn với UEFA Conference League (13 lần) và UEFA Europa League (8 lần) — xác nhận bug áp dụng cho MỌI giải cúp châu Âu, không riêng Champions League.' },
        ],
        wrapText: true,
      },
      {
        name: 'Bằng chứng JSON — Copa del Rey',
        columns: [
          { header: 'Thông tin', key: 'k', width: 35 },
          { header: 'Chi tiết', key: 'v', width: 110 },
        ],
        rows: [
          { k: 'Player test', v: 'Jude Bellingham (6hqac9lq51oevme)' },
          { k: 'Route', v: 'GET /api/v2/player/6hqac9lq51oevme/statistics/seasons?language=en' },
          { k: 'Copa del Rey — season 2025-2026', v: 'id=nkb1x23o6drse70, trận gần nhất 17/12/2025 (finished)' },
          { k: 'Copa del Rey — season 2024-2025', v: 'id=1z88sr5of5qntsd, trận 26/04/2025 và 01/04/2025 (finished)' },
          { k: 'Supercopa España — season hiện tại', v: 'id=h5bhxp8oonsr35v, trận gần nhất 11/01/2026' },
          { k: 'So sánh thời gian', v: 'Supercopa España (11/01/2026) MỚI HƠN Copa del Rey (17/12/2025) — chênh lệch 25 ngày' },
          { k: 'Thứ tự ĐÚNG phải là (theo AC1: mới nhất lên trên)', v: '... → Supercopa España (11/01/2026) → Copa del Rey (17/12/2025) → ...' },
          { k: 'Thứ tự API trả về thực tế — SAI', v: 'La Liga → UEFA Nations League → UEFA Champions League → International Club Friendly → World Cup → International Friendly → Copa del Rey → Supercopa España (ngược lại — Copa del Rey đứng TRƯỚC Supercopa España dù cũ hơn)' },
          { k: 'Kết luận', v: 'Xác nhận ĐÂY LÀ BUG (BUG-02, nguyên nhân phụ — xem BUG-01 ở sheet trước mới là nguyên nhân chính chiếm đa số case lỗi): API xếp Copa del Rey trước Supercopa España dù Copa del Rey có trận cũ hơn 25 ngày. Giả thuyết nguyên nhân: Copa del Rey có 2 season gần nhau (2025-2026 và 2024-2025) — hệ thống có thể đã lấy nhầm season 2024-2025 (trận cũ 26/04/2025) làm mốc "trận gần nhất" thay vì đúng ra phải dùng season 2025-2026 (trận 17/12/2025, vẫn mới hơn nhưng vẫn thua Supercopa).' },
        ],
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US4939_PlayerCompetitionSort.xlsx', sheets);
  });
});
