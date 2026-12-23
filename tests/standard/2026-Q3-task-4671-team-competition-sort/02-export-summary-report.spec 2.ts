/**
 * US-4671 — Report TỔNG HỢP GỌN (3 sheet) — Pass/Fail/Bug/Bằng chứng/Link.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-4671-team-competition-sort/02-export-summary-report.spec.ts --project=chrome
 */

import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-4671-team-competition-sort';

const BUGS = [
  {
    stt: 1,
    bug: 'Default Filter sai — "International Club Friendly" bị bỏ qua',
    moTa: 'Khi 1 đội vừa đá trận giao hữu quốc tế (International Club Friendly) MỚI HƠN giải VĐQG, hệ thống vẫn chọn giải VĐQG làm Default thay vì giải có trận gần nhất thật. Vi phạm trực tiếp AC2.',
    soCa: '48/56 case (85.7%)',
    vidu: 'Juventus: Default="Serie A" (trận 20/09) nhưng trận gần nhất thật là International Club Friendly vs Cremonese (02/10, mới hơn 12 ngày, status=finished)',
    link: 'https://staging.uniscore.vn/en/football/competitor/juventus/h5bhxp8ov4gr35v#stats',
  },
  {
    stt: 2,
    bug: 'Default Filter sai — "English Football League Trophy" bị bỏ qua',
    moTa: 'Tương tự bug 1 nhưng với giải phụ của bóng đá Anh hạng thấp (League One/Two).',
    soCa: '5/56 case',
    vidu: 'Salford City, Exeter City, Port Vale, Grimsby Town, Barnsley — đều bị chọn nhầm Default = giải League 1/2 chính, bỏ qua English Football League Trophy mới hơn',
    link: 'https://staging.uniscore.vn/en/football/competitor/salford-city/b44vv3l0ov9ntsd#stats',
  },
  {
    stt: 3,
    bug: 'Default Filter sai — "YBC Levain Cup" bị bỏ qua (Nhật Bản)',
    moTa: 'Cùng pattern, áp dụng cho giải Cup phụ của J.League.',
    soCa: '2/56 case',
    vidu: 'Tokyo, Cerezo Osaka — Default = J1 League nhưng YBC Levain Cup có trận mới hơn',
    link: 'https://staging.uniscore.vn/en/football/competitor/fc-tokyo/c467w80ol6mrt8p#stats',
  },
];

const DB_VERIFICATION = [
  { team: 'Juventus', apiDefault: 'Serie A', dbRecentMatch: 'International Club Friendly (02/10/2026)', dbSecondMatch: 'Serie A (20/09/2026)', match: 'SAI — khớp với kết luận API' },
  { team: 'Inter', apiDefault: 'Serie A', dbRecentMatch: 'International Club Friendly (03/10/2026)', dbSecondMatch: 'Serie A (19/09/2026)', match: 'SAI — khớp với kết luận API' },
  { team: 'Aston Villa', apiDefault: 'Premier League', dbRecentMatch: 'International Club Friendly (02/10/2026)', dbSecondMatch: 'Premier League (19/09/2026)', match: 'SAI — khớp với kết luận API' },
  { team: 'Sevilla', apiDefault: 'La Liga', dbRecentMatch: 'International Club Friendly (02/10/2026)', dbSecondMatch: 'La Liga (19/09/2026)', match: 'SAI — khớp với kết luận API' },
  { team: 'Lazio', apiDefault: 'Serie A', dbRecentMatch: 'International Club Friendly (03/10/2026)', dbSecondMatch: 'Serie A (19/09/2026)', match: 'SAI — khớp với kết luận API' },
  { team: 'Barnsley', apiDefault: 'Football League One', dbRecentMatch: 'English Football League Trophy (06/10/2026)', dbSecondMatch: 'Football League One (19/09/2026)', match: 'SAI — khớp với kết luận API' },
];

test.describe('[US-4671] Export report tổng hợp gọn (Excel)', () => {
  test('Xuất TESTREPORT_US4671_Summary.xlsx', async () => {
    const sheets: ExcelSheetSpec[] = [
      {
        name: '1. Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 26 },
          { header: 'Nội dung', key: 'v', width: 100 },
        ],
        rows: [
          { k: 'Task', v: 'US-4671 — Sắp xếp thứ tự giải đấu + Default Filter trong Team Detail' },
          { k: 'Jira', v: 'https://unitysportcorp79.atlassian.net/browse/US-4671' },
          { k: 'Môi trường', v: 'Staging — https://staging.uniscore.vn (API: opta-api.uniscore.vn)' },
          { k: 'Đã test gì', v: 'AC1 (sắp xếp theo trận gần nhất) + AC2 (Default Filter = Competition có trận gần nhất, không có Pin như US-4939)' },
          { k: 'Độ bao phủ data', v: '146 đội bóng từ nhiều giải/quốc gia: Bayern, Barcelona, Real Madrid, Liverpool, Man City, PSG, Juventus, Arsenal, Chelsea, Man Utd, Dortmund, Inter, Villarreal, Benfica, Monaco, Athletic Club, Olympiakos, Celta + 128 đội khác (Đức, Anh, Pháp, Ý, Tây Ban Nha, Bồ Đào Nha, Nhật, Úc, Na Uy...). Verify bằng cách đối chiếu API dropdown với toàn bộ match log thật của từng đội.' },
          { k: 'PASS', v: '90/146 đội (61.6%) — Default Filter và thứ tự đúng hoàn toàn' },
          { k: 'FAIL', v: '56/146 đội (38.4%) — SAI DEFAULT FILTER, vi phạm trực tiếp AC2' },
          { k: 'Số bug tìm được', v: '3 bug (cùng 1 nguyên nhân gốc, khác giải bị ảnh hưởng — xem sheet "2. Bug & Bằng chứng")' },
          { k: 'Đã verify qua DB trực tiếp (port 5432)', v: 'CÓ — query trực tiếp bảng sport_events JOIN competitions trên DB staging, hoàn toàn độc lập với API, cho 6 case (Juventus, Inter, Aston Villa, Sevilla, Lazio, Barnsley). Cả 6/6 case đều khớp 100% với kết luận từ API — xác nhận bug là thật ở tầng dữ liệu gốc, không phải lỗi transform của API. Chi tiết ở sheet "3. Verify qua DB".' },
          { k: 'Mức độ nghiêm trọng', v: 'RẤT CAO — tỷ lệ lỗi 38.4% trên mẫu lớn, sai ngay tính năng chính (Default Filter) mà user thấy đầu tiên khi mở tab Stats' },
          { k: 'Liên quan', v: 'CÙNG NGUYÊN NHÂN GỐC với bug đã phát hiện ở US-4939 (Player Detail) — đề xuất log 1 bug chung cho cả 2 task' },
        ],
        wrapText: true,
      },
      {
        name: '2. Bug & Bằng chứng',
        columns: [
          { header: '#', key: 'stt', width: 6 },
          { header: 'Bug', key: 'bug', width: 42 },
          { header: 'Mô tả', key: 'moTa', width: 60 },
          { header: 'Số case', key: 'soCa', width: 16 },
          { header: 'Ví dụ cụ thể', key: 'vidu', width: 70 },
          { header: 'Link kiểm tra UI', key: 'link', width: 65 },
        ],
        rows: BUGS,
        wrapText: true,
      },
      {
        name: '3. Danh sách 56 đội lỗi',
        columns: [
          { header: 'Đội', key: 'team', width: 20 },
          { header: 'Team ID', key: 'id', width: 18 },
          { header: 'Default hiện tại (SAI)', key: 'apiDefault', width: 26 },
          { header: 'Default đúng phải là', key: 'actualShouldBe', width: 26 },
          { header: 'Link kiểm tra', key: 'link', width: 60 },
        ],
        rows: [
          { team: "Juventus", id: "h5bhxp8ov4gr35v", apiDefault: "Serie A", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/juventus/h5bhxp8ov4gr35v#stats" },
          { team: "Inter", id: "2es0s3kohl5ntnv", apiDefault: "Serie A", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/inter/2es0s3kohl5ntnv#stats" },
          { team: "Monaco", id: "bm0nxito4nhs3t6", apiDefault: "Ligue 1", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/monaco/bm0nxito4nhs3t6#stats" },
          { team: "Athletic Club", id: "jz5xx7nol6brbib", apiDefault: "La Liga", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/ath-bilbao/jz5xx7nol6brbib#stats" },
          { team: "Aston Villa", id: "m2q3xlro86rn2ed", apiDefault: "Premier League", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/aston-villa/m2q3xlro86rn2ed#stats" },
          { team: "Sevilla", id: "c9dxsq8owkar5s2", apiDefault: "La Liga", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/sevilla/c9dxsq8owkar5s2#stats" },
          { team: "Real Sociedad", id: "y3d7s6dold5rq93", apiDefault: "La Liga", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/real-sociedad/y3d7s6dold5rq93#stats" },
          { team: "Crystal Palace", id: "ym2xwfiohkss006", apiDefault: "Premier League", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/crystal-palace/ym2xwfiohkss006#stats" },
          { team: "Porto", id: "jqcfxzpoel7sdt6", apiDefault: "Primera Liga", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/fc-porto/jqcfxzpoel7sdt6#stats" },
          { team: "Galatasaray", id: "c467w80ox69rt8p", apiDefault: "Super League", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/galatasaray/c467w80ox69rt8p#stats" },
          { team: "Lazio", id: "1z88sr5oo47ntsd", apiDefault: "Serie A", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/lazio/1z88sr5oo47ntsd#stats" },
          { team: "Genoa", id: "jz5xx7noskcrbib", apiDefault: "Serie A", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/genoa/jz5xx7noskcrbib#stats" },
          { team: "Lille", id: "s4luxy1o0pgrihp", apiDefault: "Ligue 1", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/lille/s4luxy1o0pgrihp#stats" },
          { team: "Rennes", id: "y3d7s6dogzyrq93", apiDefault: "Ligue 1", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/rennes/y3d7s6dogzyrq93#stats" },
          { team: "Köln", id: "bm0nxitor77s3t6", apiDefault: "Bundesliga", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/fc-kln/bm0nxitor77s3t6#stats" },
          { team: "Wolfsburg", id: "87dyw5rolnnni6u", apiDefault: "Bundesliga 2", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/wolfsburg/87dyw5rolnnni6u#stats" },
          { team: "Mainz 05", id: "mfiws1aot2nsdxd", apiDefault: "Bundesliga", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/mainz/mfiws1aot2nsdxd#stats" },
          { team: "Mgladbach", id: "o014smco7o7s6pk", apiDefault: "Bundesliga", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/mgladbach/o014smco7o7s6pk#stats" },
          { team: "Frankfurt", id: "s4luxy1omnyrihp", apiDefault: "Bundesliga", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/frankfurt/s4luxy1omnyrihp#stats" },
          { team: "Bremen", id: "2l31xgoolxrsjyf", apiDefault: "Bundesliga", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/werder-bremen/2l31xgoolxrsjyf#stats" },
          { team: "Hamburger", id: "jz5xx7nolobrbib", apiDefault: "Bundesliga", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/hamburger-sv/jz5xx7nolobrbib#stats" },
          { team: "Augsburg", id: "ym2xwfiohvqs006", apiDefault: "Bundesliga", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/augsburg/ym2xwfiohvqs006#stats" },
          { team: "RB Salzburg", id: "s4luxy1om0jrihp", apiDefault: "Bundesliga", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/rb-salzburg/s4luxy1om0jrihp#stats" },
          { team: "Schalke", id: "jqcfxzpoekysdt6", apiDefault: "Bundesliga", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/schalke-04/jqcfxzpoekysdt6#stats" },
          { team: "Osnabrück", id: "jqcfxzpow9asdt6", apiDefault: "Bundesliga 2", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/vfl-osnabrck/jqcfxzpow9asdt6#stats" },
          { team: "Udinese", id: "jqcfxzpoekjsdt6", apiDefault: "Serie A", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/udinese/jqcfxzpoekjsdt6#stats" },
          { team: "Basel", id: "s4luxy1ome4rihp", apiDefault: "Super League", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/basel/s4luxy1ome4rihp#stats" },
          { team: "Albacete", id: "m2q3xlrox5yn2ed", apiDefault: "La Liga2", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/albacete/m2q3xlrox5yn2ed#stats" },
          { team: "Copenhagen", id: "bm0nxitorl5s3t6", apiDefault: "Superliga", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/copenhagen/bm0nxitorl5s3t6#stats" },
          { team: "Deportivo", id: "nkb1x23oldbse70", apiDefault: "La Liga", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/dep-la-coruna/nkb1x23oldbse70#stats" },
          { team: "Talavera Reina", id: "o8tzjgl39jms006", apiDefault: "Spanish Segunda División RFEF", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/talavera-reina/o8tzjgl39jms006#stats" },
          { team: "Brest", id: "s5ofw4koln0n5ek", apiDefault: "Ligue 1", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/brest/s5ofw4koln0n5ek#stats" },
          { team: "Lens", id: "mfiws1ao2jmsdxd", apiDefault: "Ligue 1", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/lens/mfiws1ao2jmsdxd#stats" },
          { team: "Toulouse", id: "neo1xaso4k8r6iv", apiDefault: "Ligue 1", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/toulouse/neo1xaso4k8r6iv#stats" },
          { team: "Le Havre", id: "1z88sr5ovj0ntsd", apiDefault: "Ligue 1", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/havre-ac/1z88sr5ovj0ntsd#stats" },
          { team: "Auxerre", id: "1z88sr5ovvqntsd", apiDefault: "Ligue 1", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/auxerre/1z88sr5ovvqntsd#stats" },
          { team: "Cremonese", id: "87dyw5rof10ni6u", apiDefault: "Serie B", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/cremonese/87dyw5rof10ni6u#stats" },
          { team: "Frosinone", id: "87dyw5row83ni6u", apiDefault: "Serie A", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/frosinone/87dyw5row83ni6u#stats" },
          { team: "Standard Liege", id: "h5bhxp8o9n4r35v", apiDefault: "Pro League", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/standard-liege/h5bhxp8o9n4r35v#stats" },
          { team: "Verona", id: "7au4xbkosggr31c", apiDefault: "Serie B", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/verona/7au4xbkosggr31c#stats" },
          { team: "Western Sydney", id: "mx7a61lsd6mse70", apiDefault: "A-League", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/western-sydney/mx7a61lsd6mse70#stats" },
          { team: "Rosenborg", id: "jqcfxzpoe4jsdt6", apiDefault: "Eliteserien", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/rosenborg/jqcfxzpoe4jsdt6#stats" },
          { team: "Paderborn", id: "no03wnpo4lbrah5", apiDefault: "Bundesliga", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/paderborn/no03wnpo4lbrah5#stats" },
          { team: "Rot-Weiss Essen", id: "nkb1x23ow71se70", apiDefault: "3.Liga", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/essen/nkb1x23ow71se70#stats" },
          { team: "Lumezzane", id: "jqcfxzpolv8sdt6", apiDefault: "Serie C", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/lumezzane/jqcfxzpolv8sdt6#stats" },
          { team: "Monza", id: "o8tzjglu22hs006", apiDefault: "Serie A", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/monza/o8tzjglu22hs006#stats" },
          { team: "Karlsruher", id: "c467w80ox2nrt8p", apiDefault: "Bundesliga 2", actualShouldBe: "International Club Friendly", link: "https://staging.uniscore.vn/en/football/competitor/karlsruher-sc/c467w80ox2nrt8p#stats" },
          { team: "JDT", id: "b44vv3l0d12ntsd", apiDefault: "Super League", actualShouldBe: "FA Cup", link: "https://staging.uniscore.vn/en/football/competitor/jdt/b44vv3l0d12ntsd#stats" },
          { team: "HEBC Hamburg", id: "b1ta1lllh0hrbib", apiDefault: "DFB Pokal", actualShouldBe: "Bundesliga 5", link: "https://staging.uniscore.vn/en/football/competitor/hebc-hamburg/b1ta1lllh0hrbib#stats" },
          { team: "Barnsley", id: "no03wnpog45rah5", apiDefault: "Football League One", actualShouldBe: "English Football League Trophy", link: "https://staging.uniscore.vn/en/football/competitor/barnsley/no03wnpog45rah5#stats" },
          { team: "Salford City", id: "b44vv3l0ov9ntsd", apiDefault: "Football League Two", actualShouldBe: "English Football League Trophy", link: "https://staging.uniscore.vn/en/football/competitor/salford-city/b44vv3l0ov9ntsd#stats" },
          { team: "Exeter City", id: "h5bhxp8ox1cr35v", apiDefault: "Football League Two", actualShouldBe: "English Football League Trophy", link: "https://staging.uniscore.vn/en/football/competitor/exeter-city/h5bhxp8ox1cr35v#stats" },
          { team: "Port Vale", id: "h5bhxp8oxgyr35v", apiDefault: "Football League Two", actualShouldBe: "English Football League Trophy", link: "https://staging.uniscore.vn/en/football/competitor/port-vale/h5bhxp8oxgyr35v#stats" },
          { team: "Grimsby Town", id: "g38gsxoo9gnrl7t", apiDefault: "Football League Two", actualShouldBe: "English Football League Trophy", link: "https://staging.uniscore.vn/en/football/competitor/grimsby-town/g38gsxoo9gnrl7t#stats" },
          { team: "Tokyo", id: "c467w80ol6mrt8p", apiDefault: "J1 League", actualShouldBe: "YBC Levain Cup", link: "https://staging.uniscore.vn/en/football/competitor/fc-tokyo/c467w80ol6mrt8p#stats" },
          { team: "Cerezo Osaka", id: "g38gsxoordcrl7t", apiDefault: "J1 League", actualShouldBe: "YBC Levain Cup", link: "https://staging.uniscore.vn/en/football/competitor/cerezo-osaka/g38gsxoordcrl7t#stats" },
        ],
        wrapText: true,
      },
      {
        name: '4. Verify qua DB (port 5432)',
        columns: [
          { header: 'Đội', key: 'team', width: 18 },
          { header: 'Default hiện tại (API)', key: 'apiDefault', width: 24 },
          { header: 'Trận finished gần nhất (DB)', key: 'dbRecentMatch', width: 40 },
          { header: 'Trận thuộc Default (DB)', key: 'dbSecondMatch', width: 32 },
          { header: 'Kết luận', key: 'match', width: 32 },
        ],
        rows: DB_VERIFICATION,
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US4671_Summary.xlsx', sheets);
  });
});
