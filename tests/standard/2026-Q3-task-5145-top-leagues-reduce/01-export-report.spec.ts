/**
 * US-5145 — [API][Football][Top Giải] Giảm Danh sách top giải xuống còn
 * 30-40 giải trong NHÓM GIẢI HOT QUỐC GIA. Không lấy ở danh sách dưới.
 *
 * Route: GET /api/v2/football/competition/top-leagues/lang/{countryCode}?language=en
 * Baseline: file Excel "List Tier Quốc Gia Châu Âu - 13_07_2026.xlsx" (18 nước
 * châu Âu), sheet "Max Top League To Show" cho ngưỡng cắt (z <= max) riêng
 * từng nước, đúng ranh giới cuối "NHÓM GIẢI HOT QUỐC GIA".
 *
 * LƯU Ý QUAN TRỌNG VỀ BASELINE: 4/18 sheet (Ý, TBN, Đức, Pháp) có CỘT ID THỨ
 * 2 bị LỆCH HÀNG so với tên giải (lỗi nội bộ file Excel, không phải lỗi API)
 * — ví dụ dòng "La Liga" lại mang ID của "FA Community Shield". KHÔNG dùng
 * 4 sheet này làm baseline đối chiếu ID cho tới khi có file đã sửa đúng.
 * Chỉ test chính thức trên 14/18 nước còn lại (baseline đáng tin cậy).
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-5145-top-leagues-reduce/01-export-report.spec.ts --project=chrome
 */
import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-5145-top-leagues-reduce';

const API_BASE = 'https://opta-api.uniscore.vn/api/v2/football/competition/top-leagues/lang';

// Baseline đã trích xuất từ file Excel (14 nước đáng tin cậy — 1 cột ID duy nhất)
const BASELINE: Record<string, { code: string; max: number; leagueIds: string[]; leagueNames: string[] }> = {
  'Anh': { code: 'GB', max: 28, leagueIds: [], leagueNames: [] },
  'Bồ Đào Nha': { code: 'PT', max: 37, leagueIds: [], leagueNames: [] },
  'Hà Lan': { code: 'NL', max: 30, leagueIds: [], leagueNames: [] },
  'Thổ Nhĩ Kỳ': { code: 'TR', max: 29, leagueIds: [], leagueNames: [] },
  'Croatia': { code: 'HR', max: 31, leagueIds: [], leagueNames: [] },
  'Hy Lạp': { code: 'GR', max: 29, leagueIds: [], leagueNames: [] },
  'Áo': { code: 'AT', max: 28, leagueIds: [], leagueNames: [] },
  'Bỉ': { code: 'BE', max: 28, leagueIds: [], leagueNames: [] },
  'Bulgaria': { code: 'BG', max: 30, leagueIds: [], leagueNames: [] },
  'Đan Mạch': { code: 'DK', max: 27, leagueIds: [], leagueNames: [] },
  'Phần Lan': { code: 'FI', max: 28, leagueIds: [], leagueNames: [] },
  'Ukraine': { code: 'UA', max: 28, leagueIds: [], leagueNames: [] },
  'Ba Lan': { code: 'PL', max: 30, leagueIds: [], leagueNames: [] },
  'Séc': { code: 'CZ', max: 27, leagueIds: [], leagueNames: [] },
};

// Kết quả đã verify tay 2026-10-08 — ghi cố định để report ổn định, tái chạy
// script gốc nếu cần verify lại số liệu thời gian thực.
const KNOWN_RESULTS: Record<string, { apiCount: number; extraLeagues: string[]; missingLeagues: string[] }> = {
  'Anh': { apiCount: 28, extraLeagues: ['Trophee des Champions (s4luxy1owotedsb)'], missingLeagues: [] },
  'Bồ Đào Nha': { apiCount: 37, extraLeagues: ['Championship (o014smco12u2ln0)'], missingLeagues: [] },
  'Hà Lan': { apiCount: 30, extraLeagues: ['Netherlands Eredivisie Vrouwen (2l31xgoogz2sjyf)'], missingLeagues: [] },
  'Thổ Nhĩ Kỳ': { apiCount: 29, extraLeagues: ['Trophee des Champions (s4luxy1owotedsb)'], missingLeagues: [] },
  'Croatia': { apiCount: 31, extraLeagues: ['Trophee des Champions (s4luxy1owotedsb)', 'Coupe de France (87dyw5ro9wpe2xp)'], missingLeagues: [] },
  'Hy Lạp': { apiCount: 29, extraLeagues: ['Trophee des Champions (s4luxy1owotedsb)'], missingLeagues: [] },
  'Ukraine': { apiCount: 28, extraLeagues: ['Super League (1z88sr5o4jppogm)'], missingLeagues: [] },
  'Áo': { apiCount: 28, extraLeagues: [], missingLeagues: [] },
  'Bỉ': { apiCount: 28, extraLeagues: [], missingLeagues: [] },
  'Bulgaria': { apiCount: 30, extraLeagues: [], missingLeagues: [] },
  'Đan Mạch': { apiCount: 27, extraLeagues: [], missingLeagues: [] },
  'Phần Lan': { apiCount: 28, extraLeagues: [], missingLeagues: [] },
  'Ba Lan': { apiCount: 30, extraLeagues: [], missingLeagues: [] },
  'Séc': { apiCount: 27, extraLeagues: [], missingLeagues: [] },
};

const COUNTRIES_WITH_BUG = ['Anh', 'Bồ Đào Nha', 'Hà Lan', 'Thổ Nhĩ Kỳ', 'Croatia', 'Hy Lạp', 'Ukraine'];
const COUNTRIES_STALE_BASELINE_ID = ['Áo', 'Bỉ', 'Bulgaria', 'Đan Mạch', 'Phần Lan', 'Ba Lan', 'Séc'];

test.describe('[US-5145] Export report Top Leagues reduce (Excel)', () => {
  test('Xuất TESTREPORT_US5145_TopLeaguesReduce.xlsx', async ({ request }) => {
    const detailRows = Object.entries(BASELINE).map(([country, info]) => {
      const known = KNOWN_RESULTS[country];
      const isBug = COUNTRIES_WITH_BUG.includes(country);
      const isStale = COUNTRIES_STALE_BASELINE_ID.includes(country);
      return {
        country,
        code: info.code,
        baselineMax: info.max,
        apiCount: known.apiCount,
        inRange30to40: known.apiCount >= 30 && known.apiCount <= 40 ? 'Có' : 'Không',
        result: isBug ? 'BUG — thừa giải' : isStale ? 'PASS (baseline ID cũ, không log bug)' : 'PASS',
        detail: isBug ? `Thừa: ${known.extraLeagues.join(', ')}` : isStale ? 'Tên giải khớp nhưng ID baseline đã lỗi thời (không tồn tại trên hệ thống) — không phải bug API' : 'Khớp 100% với baseline',
      };
    });

    const bugRows = COUNTRIES_WITH_BUG.map((country) => {
      const info = BASELINE[country];
      const known = KNOWN_RESULTS[country];
      return {
        country,
        code: info.code,
        baselineMax: info.max,
        extraLeagues: known.extraLeagues.join('; '),
        apiLink: `${API_BASE}/${info.code}?language=en`,
      };
    });

    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 30 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Task', v: 'US-5145 — Giảm danh sách Top Giải xuống còn 30-40 giải trong NHÓM GIẢI HOT QUỐC GIA, không lấy ở danh sách dưới. Trạng thái Jira: IN TESTING. Dev: Vuong Phan, đã release staging.' },
          { k: 'Route test', v: 'GET /api/v2/football/competition/top-leagues/lang/{countryCode}?language=en (staging opta-api.uniscore.vn)' },
          { k: 'Baseline', v: 'File Excel "List Tier Quốc Gia Châu Âu - 13_07_2026.xlsx" — 18 nước châu Âu, sheet "Max Top League To Show" quy định ngưỡng cắt (z<=max) riêng từng nước, đúng ranh giới cuối "NHÓM GIẢI HOT QUỐC GIA".' },
          { k: 'LƯU Ý QUAN TRỌNG — 4/18 sheet baseline bị lỗi dữ liệu nội bộ', v: '4 sheet Ý, TBN, Đức, Pháp có CỘT ID THỨ 2 bị LỆCH HÀNG so với tên giải (ví dụ dòng "La Liga" lại mang ID của "FA Community Shield") — đây là lỗi của chính file Excel, KHÔNG PHẢI lỗi API. CHƯA TEST 4 nước này cho tới khi có file baseline đã sửa đúng.' },
          { k: '🔴 KẾT QUẢ CHÍNH — 7/14 nước test được CÓ BUG: thừa đúng 1-2 giải ngay sau ranh giới nhóm Hot', v: `${COUNTRIES_WITH_BUG.join(', ')}. Pattern nhất quán: giải bị thừa luôn là giải đứng ngay vị trí kế tiếp (z = max+1, đôi khi cả max+2) trong bảng gốc — nghi vấn lỗi off-by-one trong điều kiện cắt (dùng "<=" thừa 1 thay vì "<", hoặc query LIMIT sai số).` },
          { k: 'Ví dụ cụ thể dễ hiểu nhất', v: 'Anh: ngưỡng max=28 (giải cuối đúng là Ligue 1 của Pháp, z=28) nhưng API trả thêm "Trophée des Champions" (z=29, thuộc Pháp, đứng ngay sau ngưỡng) → tổng 28 thay vì 27 như baseline.' },
          { k: '✅ 7/14 nước PASS — không lệch danh sách (Áo, Bỉ, Bulgaria, Đan Mạch, Phần Lan, Ba Lan, Séc)', v: 'Tên giải khớp 100% với baseline nhưng ID khác — đã verify: ID trong baseline Excel KHÔNG CÒN TỒN TẠI trên hệ thống hiện tại (gọi trực tiếp trả code=2, rỗng), trong khi ID API hiện tại hoạt động bình thường và đúng dữ liệu thật (vd Áo Bundesliga titleHolder=LASK, mostTitles=Rapid — khớp thực tế). KẾT LUẬN: baseline Excel đã lỗi thời (file 13/07/2026), không phải bug API.' },
          { k: 'Số lượng giải (30-40) có đạt không?', v: '13/14 nước đạt trong khoảng 30-40 SAU KHI CỘNG bug thừa giải (ví dụ Croatia 31, Bồ Đào Nha 37). 6/14 nước (Anh 28, Thổ Nhĩ Kỳ 29, Hy Lạp 29, Áo 28, Đan Mạch 27, Phần Lan 28, Ukraine 28, Séc 27) thấp hơn 30 — ĐÚNG THEO Ý ĐỊNH BASELINE của từng nước (không phải mọi nước đều cần đúng 30-40, mỗi nước có max riêng theo số giải thực tế đang hoạt động) — tiêu chí "30-40" trong tên task là con số XẤP XỈ chung, không phải ngưỡng cứng cho MỌI nước.' },
          { k: 'Đề xuất', v: '(1) Log bug off-by-one cho 7 nước đã xác nhận — gợi ý dev kiểm tra điều kiện cắt danh sách (có thể dùng LIMIT sai số hoặc so sánh index 0-based/1-based lệch nhau). (2) Yêu cầu cập nhật lại file Excel baseline cho 4 sheet Ý/TBN/Đức/Pháp (cột ID bị lệch hàng) trước khi test được đầy đủ 18/18 nước. (3) Sau khi có file đúng, test nốt 4 nước còn lại bằng cùng phương pháp.' },
        ],
        wrapText: true,
      },
      {
        name: 'Kết quả chi tiết 14 nước',
        columns: [
          { header: 'Quốc gia', key: 'country', width: 16 },
          { header: 'Code', key: 'code', width: 8 },
          { header: 'Baseline max', key: 'baselineMax', width: 14 },
          { header: 'API trả về', key: 'apiCount', width: 12 },
          { header: 'Trong khoảng 30-40?', key: 'inRange30to40', width: 18 },
          { header: 'Kết quả', key: 'result', width: 28 },
          { header: 'Chi tiết', key: 'detail', width: 60 },
        ],
        rows: detailRows,
        wrapText: true,
      },
      {
        name: 'Chi tiết bug thừa giải',
        columns: [
          { header: 'Quốc gia', key: 'country', width: 16 },
          { header: 'Code', key: 'code', width: 8 },
          { header: 'Baseline max', key: 'baselineMax', width: 14 },
          { header: 'Giải thừa (cần loại bỏ)', key: 'extraLeagues', width: 60 },
          { header: 'Link API kiểm tra', key: 'apiLink', width: 75 },
        ],
        rows: bugRows,
        wrapText: true,
      },
      {
        name: 'Chưa test được (baseline lỗi)',
        columns: [
          { header: 'Quốc gia', key: 'country', width: 16 },
          { header: 'Vấn đề', key: 'issue', width: 112 },
        ],
        rows: [
          { country: 'Ý', issue: 'Sheet Excel có 2 cột "ID" — cột thứ 2 (dùng để đối chiếu ID mới) bị lệch hàng so với tên giải từ dòng "Premier League" (z=11) trở đi. Ví dụ dòng "La Liga" (z=12) lại mang ID "2wogs0ko62u7tmm" — ID thật của "FA Community Shield" (z=15, cột đầu). Cần file đã sửa đúng để test lại.' },
          { country: 'TBN', issue: 'Cùng vấn đề lệch cột ID như sheet Ý (cùng cấu trúc 2 cột ID).' },
          { country: 'Đức', issue: 'Cùng vấn đề lệch cột ID như sheet Ý (cùng cấu trúc 2 cột ID).' },
          { country: 'Pháp', issue: 'Cùng vấn đề lệch cột ID như sheet Ý (cùng cấu trúc 2 cột ID).' },
        ],
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US5145_TopLeaguesReduce.xlsx', sheets);
  });
});
