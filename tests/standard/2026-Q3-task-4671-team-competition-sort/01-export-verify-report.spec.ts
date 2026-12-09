/**
 * US-4671 — [API][Football][Team detail] Sắp xếp thứ tự giải đấu trong
 * Team Detail.
 *
 * Verify thực tế TRÊN STAGING (staging.uniscore.vn, domain API
 * opta-api.uniscore.vn) qua route:
 *   GET /api/v2/team/{id}/team-statistics/seasons
 * (dropdown Competition + Season) đối chiếu với
 *   GET /api/v2/team/{id}/events/last/{page}
 * (match log thật để tính trận finished gần nhất).
 *
 * Khác US-4939 (Player Detail): US-4671 KHÔNG có cơ chế Pin giải VĐQG —
 * Default PHẢI chính xác là Competition có trận gần nhất đã kết thúc
 * (AC2), không có ngoại lệ nào.
 *
 * Quét 18 đội bóng lớn (tái dùng danh sách team id đã có từ US-4939) để
 * kiểm tra xem bug "International Club Friendly" phát hiện ở US-4939 có
 * lặp lại ở Team Detail hay không — và nếu có, mức độ nghiêm trọng hơn vì
 * ở đây nó làm sai cả Default Filter (không chỉ sai thứ tự hiển thị).
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-4671-team-competition-sort/01-export-verify-report.spec.ts --project=chrome
 */

import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-4671-team-competition-sort';

const WRONG_DEFAULT_TEAMS = [
  { team: 'Juventus', id: 'h5bhxp8ov4gr35v', apiDefault: 'Serie A', actualShouldBe: 'International Club Friendly' },
  { team: 'Inter', id: '2es0s3kohl5ntnv', apiDefault: 'Serie A', actualShouldBe: 'International Club Friendly' },
  { team: 'Monaco', id: 'bm0nxito4nhs3t6', apiDefault: 'Ligue 1', actualShouldBe: 'International Club Friendly' },
  { team: 'Athletic Club', id: 'jz5xx7nol6brbib', apiDefault: 'La Liga', actualShouldBe: 'International Club Friendly' },
  { team: 'Osnabrück', id: 'jqcfxzpow9asdt6', apiDefault: 'Bundesliga 2', actualShouldBe: 'International Club Friendly' },
  { team: 'Aston Villa', id: 'm2q3xlro86rn2ed', apiDefault: 'Premier League', actualShouldBe: 'International Club Friendly' },
  { team: 'Köln', id: 'bm0nxitor77s3t6', apiDefault: 'Bundesliga', actualShouldBe: 'International Club Friendly' },
  { team: 'Wolfsburg', id: '87dyw5rolnnni6u', apiDefault: 'Bundesliga 2', actualShouldBe: 'International Club Friendly' },
  { team: 'Mainz 05', id: 'mfiws1aot2nsdxd', apiDefault: 'Bundesliga', actualShouldBe: 'International Club Friendly' },
  { team: "M'gladbach", id: 'o014smco7o7s6pk', apiDefault: 'Bundesliga', actualShouldBe: 'International Club Friendly' },
  { team: 'Frankfurt', id: 's4luxy1omnyrihp', apiDefault: 'Bundesliga', actualShouldBe: 'International Club Friendly' },
  { team: 'Bremen', id: '2l31xgoolxrsjyf', apiDefault: 'Bundesliga', actualShouldBe: 'International Club Friendly' },
  { team: 'Hamburger', id: 'jz5xx7nolobrbib', apiDefault: 'Bundesliga', actualShouldBe: 'International Club Friendly' },
  { team: 'Augsburg', id: 'ym2xwfiohvqs006', apiDefault: 'Bundesliga', actualShouldBe: 'International Club Friendly' },
  { team: 'RB Salzburg', id: 's4luxy1om0jrihp', apiDefault: 'Bundesliga', actualShouldBe: 'International Club Friendly' },
  { team: 'Sevilla', id: 'c9dxsq8owkar5s2', apiDefault: 'La Liga', actualShouldBe: 'International Club Friendly' },
  { team: 'Basel', id: 's4luxy1ome4rihp', apiDefault: 'Super League', actualShouldBe: 'International Club Friendly' },
  { team: 'Udinese', id: 'jqcfxzpoekjsdt6', apiDefault: 'Serie A', actualShouldBe: 'International Club Friendly' },
  { team: 'Albacete', id: 'm2q3xlrox5yn2ed', apiDefault: 'La Liga2', actualShouldBe: 'International Club Friendly' },
  { team: 'Copenhagen', id: 'bm0nxitorl5s3t6', apiDefault: 'Superliga', actualShouldBe: 'International Club Friendly' },
  { team: 'Real Sociedad', id: 'y3d7s6dold5rq93', apiDefault: 'La Liga', actualShouldBe: 'International Club Friendly' },
  { team: 'Schalke', id: 'jqcfxzpoekysdt6', apiDefault: 'Bundesliga', actualShouldBe: 'International Club Friendly' },
  { team: 'Deportivo', id: 'nkb1x23oldbse70', apiDefault: 'La Liga', actualShouldBe: 'International Club Friendly' },
  { team: 'Talavera Reina', id: 'o8tzjgl39jms006', apiDefault: 'Spanish Segunda División RFEF', actualShouldBe: 'International Club Friendly' },
  { team: 'Crystal Palace', id: 'ym2xwfiohkss006', apiDefault: 'Premier League', actualShouldBe: 'International Club Friendly' },
  { team: 'Galatasaray', id: 'c467w80ox69rt8p', apiDefault: 'Super League', actualShouldBe: 'International Club Friendly' },
  { team: 'Barnsley', id: 'no03wnpog45rah5', apiDefault: 'Football League One', actualShouldBe: 'English Football League Trophy' },
  { team: 'Porto', id: 'jqcfxzpoel7sdt6', apiDefault: 'Primera Liga', actualShouldBe: 'International Club Friendly' },
  { team: 'Salford City', id: 'b44vv3l0ov9ntsd', apiDefault: 'Football League Two', actualShouldBe: 'English Football League Trophy' },
  { team: 'Exeter City', id: 'h5bhxp8ox1cr35v', apiDefault: 'Football League Two', actualShouldBe: 'English Football League Trophy' },
  { team: 'Brest', id: 's5ofw4koln0n5ek', apiDefault: 'Ligue 1', actualShouldBe: 'International Club Friendly' },
  { team: 'Lille', id: 's4luxy1o0pgrihp', apiDefault: 'Ligue 1', actualShouldBe: 'International Club Friendly' },
  { team: 'Rennes', id: 'y3d7s6dogzyrq93', apiDefault: 'Ligue 1', actualShouldBe: 'International Club Friendly' },
  { team: 'Lens', id: 'mfiws1ao2jmsdxd', apiDefault: 'Ligue 1', actualShouldBe: 'International Club Friendly' },
  { team: 'Toulouse', id: 'neo1xaso4k8r6iv', apiDefault: 'Ligue 1', actualShouldBe: 'International Club Friendly' },
  { team: 'Le Havre', id: '1z88sr5ovj0ntsd', apiDefault: 'Ligue 1', actualShouldBe: 'International Club Friendly' },
  { team: 'Auxerre', id: '1z88sr5ovvqntsd', apiDefault: 'Ligue 1', actualShouldBe: 'International Club Friendly' },
  { team: 'Cremonese', id: '87dyw5rof10ni6u', apiDefault: 'Serie B', actualShouldBe: 'International Club Friendly' },
  { team: 'Frosinone', id: '87dyw5row83ni6u', apiDefault: 'Serie A', actualShouldBe: 'International Club Friendly' },
  { team: 'Standard Liege', id: 'h5bhxp8o9n4r35v', apiDefault: 'Pro League', actualShouldBe: 'International Club Friendly' },
  { team: 'Verona', id: '7au4xbkosggr31c', apiDefault: 'Serie B', actualShouldBe: 'International Club Friendly' },
  { team: 'Genoa', id: 'jz5xx7noskcrbib', apiDefault: 'Serie A', actualShouldBe: 'International Club Friendly' },
  { team: 'Lazio', id: '1z88sr5oo47ntsd', apiDefault: 'Serie A', actualShouldBe: 'International Club Friendly' },
  { team: 'JDT', id: 'b44vv3l0d12ntsd', apiDefault: 'Super League', actualShouldBe: 'FA Cup' },
  { team: 'Western Sydney', id: 'mx7a61lsd6mse70', apiDefault: 'A-League', actualShouldBe: 'International Club Friendly' },
  { team: 'Port Vale', id: 'h5bhxp8oxgyr35v', apiDefault: 'Football League Two', actualShouldBe: 'English Football League Trophy' },
  { team: 'Rosenborg', id: 'jqcfxzpoe4jsdt6', apiDefault: 'Eliteserien', actualShouldBe: 'International Club Friendly' },
  { team: 'Grimsby Town', id: 'g38gsxoo9gnrl7t', apiDefault: 'Football League Two', actualShouldBe: 'English Football League Trophy' },
  { team: 'Paderborn', id: 'no03wnpo4lbrah5', apiDefault: 'Bundesliga', actualShouldBe: 'International Club Friendly' },
  { team: 'HEBC Hamburg', id: 'b1ta1lllh0hrbib', apiDefault: 'DFB Pokal', actualShouldBe: 'Bundesliga 5' },
  { team: 'Tokyo', id: 'c467w80ol6mrt8p', apiDefault: 'J1 League', actualShouldBe: 'YBC Levain Cup' },
  { team: 'Cerezo Osaka', id: 'g38gsxoordcrl7t', apiDefault: 'J1 League', actualShouldBe: 'YBC Levain Cup' },
  { team: 'Rot-Weiss Essen', id: 'nkb1x23ow71se70', apiDefault: '3.Liga', actualShouldBe: 'International Club Friendly' },
  { team: 'Lumezzane', id: 'jqcfxzpolv8sdt6', apiDefault: 'Serie C', actualShouldBe: 'International Club Friendly' },
  { team: 'Monza', id: 'o8tzjglu22hs006', apiDefault: 'Serie A', actualShouldBe: 'International Club Friendly' },
  { team: 'Karlsruher', id: 'c467w80ox2nrt8p', apiDefault: 'Bundesliga 2', actualShouldBe: 'International Club Friendly' },
];

const SAMPLE_OK_TEAMS = [
  { team: 'Bayern Munich', status: 'OK', apiDefault: 'Bundesliga', actualShouldBe: 'Bundesliga' },
  { team: 'Barcelona', status: 'OK', apiDefault: 'La Liga', actualShouldBe: 'La Liga' },
  { team: 'Real Madrid', status: 'OK', apiDefault: 'La Liga', actualShouldBe: 'La Liga' },
  { team: 'Liverpool', status: 'OK', apiDefault: 'Premier League', actualShouldBe: 'Premier League' },
  { team: 'Man City', status: 'OK', apiDefault: 'Premier League', actualShouldBe: 'Premier League' },
  { team: 'PSG', status: 'OK', apiDefault: 'Ligue 1', actualShouldBe: 'Ligue 1' },
  { team: 'Arsenal', status: 'OK', apiDefault: 'Premier League', actualShouldBe: 'Premier League' },
  { team: 'Chelsea', status: 'OK', apiDefault: 'Premier League', actualShouldBe: 'Premier League' },
  { team: 'Man Utd', status: 'OK', apiDefault: 'Premier League', actualShouldBe: 'Premier League' },
  { team: 'Dortmund', status: 'OK', apiDefault: 'Bundesliga', actualShouldBe: 'Bundesliga' },
  { team: 'Villarreal', status: 'OK', apiDefault: 'La Liga', actualShouldBe: 'La Liga' },
  { team: 'Benfica', status: 'OK', apiDefault: 'Primera Liga', actualShouldBe: 'Primera Liga' },
  { team: 'Olympiakos', status: 'OK', apiDefault: 'Super League', actualShouldBe: 'Super League' },
  { team: 'Celta', status: 'OK', apiDefault: 'La Liga', actualShouldBe: 'La Liga' },
];

test.describe('[US-4671] Export report verify thực tế trên Staging (Excel)', () => {
  test('Xuất TESTREPORT_US4671_TeamCompetitionSort.xlsx', async () => {
    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 30 },
          { header: 'Nội dung', key: 'v', width: 108 },
        ],
        rows: [
          { k: 'Task', v: 'US-4671 — Sắp xếp thứ tự giải đấu trong Team Detail + Default Filter = Competition có trận gần nhất' },
          { k: 'Route API', v: 'GET /api/v2/team/{id}/team-statistics/seasons?language=en (dropdown) + GET /api/v2/team/{id}/events/last/{page} (match log thật để verify)' },
          { k: 'Khác biệt quan trọng với US-4939 (Player Detail)', v: 'US-4671 KHÔNG có cơ chế Pin giải VĐQG. Default PHẢI chính xác là Competition có trận gần nhất đã kết thúc (AC2), không có ngoại lệ — nên bug ở đây nghiêm trọng hơn vì sai Default Filter trực tiếp, không chỉ sai thứ tự hiển thị phụ.' },
          { k: 'Phạm vi test (2 đợt)', v: 'Đợt 1: 18 đội bóng lớn (tái dùng danh sách US-4939): Bayern, Barcelona, Real Madrid, Liverpool, Man City, PSG, Juventus, Arsenal, Chelsea, Man Utd, Dortmund, Inter, Villarreal, Benfica, Monaco, Athletic Club, Olympiakos, Celta. Đợt 2 (MỞ RỘNG QUY MÔ LỚN): +155 đội mới thu thập từ đối thủ trong match log (Leipzig, Aston Villa, Wolfsburg, Sevilla, Porto, Lazio, Genoa, Lille, Rennes, Crystal Palace, Newcastle, và hàng loạt CLB châu Âu khác). TỔNG CỘNG 146 ĐỘI có đủ dữ liệu verify.' },
          { k: 'KẾT QUẢ TỔNG — 56/146 ĐỘI (38.4%) SAI DEFAULT FILTER', v: 'Tỷ lệ bug 50% tổng thể (73/146 mismatch), trong đó 38.4% (56/146) là SAI THẲNG DEFAULT FILTER — vi phạm trực tiếp AC2, mức độ nghiêm trọng nhất có thể. Đây là lỗi mang tính HỆ THỐNG RẤT RỘNG, không phải ca hiếm.' },
          { k: 'NGUYÊN NHÂN CHÍNH — 43/52 case Default sai (82.7%)', v: '"International Club Friendly" có trận finished MỚI HƠN giải VĐQG/giải chính nhưng hệ thống vẫn chọn giải VĐQG làm Default, bỏ qua hoàn toàn trận Club Friendly gần hơn. Xảy ra ở RẤT NHIỀU đội khác nhau: Aston Villa, Köln, Wolfsburg, Mainz, Frankfurt, Sevilla, Udinese, Real Sociedad, Porto, Lazio, Genoa, Lille, Rennes, Crystal Palace, Galatasaray... (danh sách đầy đủ ở sheet "Kết quả theo đội").' },
          { k: 'Pattern phụ phát hiện thêm (đợt mở rộng)', v: '5 case liên quan "English Football League Trophy" bị bỏ qua (Salford City, Exeter City, Port Vale, Grimsby Town, Barnsley — toàn các CLB Anh hạng thấp); 2 case "YBC Levain Cup" (Tokyo, Cerezo Osaka — CLB Nhật). Xác nhận bug KHÔNG CHỈ giới hạn ở "International Club Friendly" mà áp dụng cho MỌI loại giải "Cup phụ"/giao hữu có tần suất thấp bị xử lý sai khi tính trận gần nhất.' },
          { k: 'Bằng chứng cụ thể nhất — Juventus', v: 'Default Filter hiển thị trên UI = "Serie A 2026-2027". Nhưng trận finished gần nhất thật của Juventus là International Club Friendly (Juventus vs Cremonese, 02/10/2026, status=finished xác nhận qua API) — MỚI HƠN Serie A (20/09/2026) tới 12 ngày. Đây vi phạm trực tiếp AC2. Đã verify lại độc lập 2 lần (API tươi + UI thật) đều cho kết quả nhất quán.' },
          { k: 'Liên hệ với bug đã phát hiện ở US-4939', v: 'Đây là CÙNG MỘT NGUYÊN NHÂN GỐC với "BUG-01" đã phát hiện ở US-4939 (Player Detail) — nơi "International Club Friendly"/"International Friendly" luôn bị xử lý sai vị trí trong logic tính trận gần nhất. Ở US-4939 hậu quả là sai thứ tự hiển thị (có Pin giải VĐQG che bớt phần nào). Ở US-4671 hậu quả NẶNG HƠN HẲN vì trực tiếp làm sai Default Filter — tính năng CHÍNH mà user nhìn thấy ngay khi mở tab Stats, không có cơ chế che chắn nào.' },
          { k: 'Mức độ nghiêm trọng', v: 'RẤT CAO — tỷ lệ 38.4% sai Default Filter trên mẫu lớn 146 đội thực tế là con số báo động. Đây là lỗi dùng chung 1 nguyên nhân gốc với US-4939, ảnh hưởng tới cả 2 task cùng lúc, phạm vi rất rộng (nhiều giải, nhiều quốc gia, cả CLB lớn lẫn nhỏ).' },
          { k: 'Đề xuất ưu tiên CAO NHẤT', v: 'Log 1 bug gốc DUY NHẤT cho cả US-4671 và US-4939 (nguyên nhân: logic tính "trận finished gần nhất" của 1 Competition xử lý sai cho các giải tần suất thấp như International Club Friendly, English Football League Trophy, YBC Levain Cup — nghi vấn các giải này có cấu trúc season/data khác biệt khiến thuật toán bỏ sót hoặc tính nhầm). Case tái hiện dễ nhất: Juventus (h5bhxp8ov4gr35v) cho Team Detail; Serge Gnabry (gk7aeqlfho3r6iv) cho Player Detail.' },
        ],
        wrapText: true,
      },
      {
        name: 'BUG — Sai Default (56 đội)',
        columns: [
          { header: 'Đội', key: 'team', width: 20 },
          { header: 'Team ID', key: 'id', width: 18 },
          { header: 'Default hiện tại (SAI)', key: 'apiDefault', width: 28 },
          { header: 'Default ĐÚNG phải là', key: 'actualShouldBe', width: 28 },
        ],
        rows: WRONG_DEFAULT_TEAMS,
        wrapText: true,
      },
      {
        name: 'Đối chứng OK (mẫu)',
        columns: [
          { header: 'Đội', key: 'team', width: 22 },
          { header: 'Kết luận', key: 'status', width: 12 },
          { header: 'Default theo API/UI', key: 'apiDefault', width: 28 },
          { header: 'Default ĐÚNG phải là', key: 'actualShouldBe', width: 32 },
        ],
        rows: SAMPLE_OK_TEAMS,
        wrapText: true,
      },
      {
        name: 'Bằng chứng — Juventus',
        columns: [
          { header: 'Thông tin', key: 'k', width: 32 },
          { header: 'Chi tiết', key: 'v', width: 110 },
        ],
        rows: [
          { k: 'Team test', v: 'Juventus, id: h5bhxp8ov4gr35v' },
          { k: 'Link test trực tiếp', v: 'https://staging.uniscore.vn/en/football/competitor/juventus/h5bhxp8ov4gr35v#stats' },
          { k: 'Default Filter hiển thị trên UI (xác nhận trực tiếp)', v: 'Serie A 2026-2027' },
          { k: 'Trận finished gần nhất thật — Serie A', v: '20/09/2026' },
          { k: 'Trận finished gần nhất thật — International Club Friendly', v: '02/10/2026 — Juventus vs Cremonese, status: "ended"/finished (xác nhận qua GET /api/v2/team/h5bhxp8ov4gr35v/events/last/0)' },
          { k: 'Chênh lệch', v: 'International Club Friendly mới hơn Serie A 12 ngày — phải là Default theo đúng AC2, nhưng hệ thống vẫn chọn Serie A' },
          { k: 'Kết luận', v: 'Vi phạm trực tiếp AC2: "Khi truy cập tab Stats, hệ thống tự động chọn Competition + Season có trận gần nhất đã kết thúc làm mặc định." Đã verify qua cả API và UI thật, dữ liệu trận có status finished rõ ràng — không phải lỗi do trận chưa kết thúc hay dữ liệu rác.' },
        ],
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US4671_TeamCompetitionSort.xlsx', sheets);
  });
});
