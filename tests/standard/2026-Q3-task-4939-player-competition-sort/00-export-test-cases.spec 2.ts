/**
 * Xuất file Excel test case cho US-4939 — [API][Football][Player detail]
 * Sắp xếp thứ tự giải đấu trong Player detail.
 *
 * Mục tiêu: bộ lọc Competition + Season trong tab Player Stats được sắp xếp
 * theo thời gian trận gần nhất đã kết thúc mà cầu thủ tham gia, đồng thời
 * Pin + Default luôn là giải Vô địch quốc gia (Domestic League) hiện tại
 * của cầu thủ (không phụ thuộc thời gian trận gần nhất).
 *
 * Áp dụng logic tương tự US-4671 (Team Detail) nhưng có quy tắc riêng cho
 * Default Filter — đây chính là điểm khác biệt cốt lõi cần test kỹ.
 *
 * KHÔNG phải test verify — chỉ generate tài liệu Excel từ danh sách case đã
 * soạn theo User Story + Business Logic (mục 4) + Acceptance Criteria (AC1-AC7)
 * trong mô tả Jira. Dùng để QA test tay khi feature lên staging.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-4939-player-competition-sort/00-export-test-cases.spec.ts --project=chrome
 */

import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-4939-player-competition-sort';

type TestCaseRow = {
  id: string;
  category: string;
  title: string;
  precondition: string;
  steps: string;
  expected: string;
  priority: 'High' | 'Medium' | 'Low';
};

const TEST_CASES: TestCaseRow[] = [
  // ==== A. AC1 — Sắp xếp Competition + Season theo trận gần nhất ====
  {
    id: 'PCS-01',
    category: 'A. AC1 — Sắp xếp theo trận gần nhất',
    title: 'Competition + Season có trận gần nhất đã kết thúc mới nhất hiển thị trên cùng (sau Pin)',
    precondition: 'Cầu thủ có ≥ 3 Competition + Season khác nhau, mỗi cái có ít nhất 1 trận đã kết thúc',
    steps: '1. Xác định trận gần nhất đã kết thúc của cầu thủ tại từng Competition + Season\n2. Mở bộ lọc Competition + Season trong Player Stats\n3. Đối chiếu thứ tự hiển thị (bỏ qua vị trí Pinned) với thời gian các trận gần nhất đã xác định',
    expected: 'Competition + Season có trận gần nhất mới nhất xếp trên cùng (trong nhóm không pin), các mục còn lại xếp giảm dần theo thời gian (mới → cũ)',
    priority: 'High',
  },
  {
    id: 'PCS-02',
    category: 'A. AC1 — Sắp xếp theo trận gần nhất',
    title: 'Dùng đúng thời điểm KẾT THÚC trận đấu để xác định thứ tự, không dùng thời điểm kickoff',
    precondition: 'Có 2 Competition + Season: A có trận kickoff sớm hơn nhưng kết thúc muộn hơn (vd hiệp phụ/penalty kéo dài) so với B',
    steps: '1. Xác định trận gần nhất của A và B theo thời điểm KẾT THÚC\n2. Đối chiếu thứ tự hiển thị thực tế',
    expected: 'Thứ tự tính theo thời điểm kết thúc trận, không phải thời điểm bắt đầu — A xếp trước B nếu trận A kết thúc sau trận B dù kickoff sớm hơn',
    priority: 'Medium',
  },
  {
    id: 'PCS-03',
    category: 'A. AC1 — Sắp xếp theo trận gần nhất',
    title: 'Competition + Season không có trận đã kết thúc nào của cầu thủ — xếp sau cùng',
    precondition: 'Cầu thủ có 1 Competition + Season chỉ có trận Upcoming/Live, chưa có trận nào Finished',
    steps: '1. Mở bộ lọc Competition + Season\n2. Quan sát vị trí của Competition + Season này',
    expected: 'Xếp SAU TẤT CẢ Competition + Season có dữ liệu trận đã kết thúc hợp lệ, đúng theo mục 4.2 "Competition + Season không có trận đấu đã kết thúc được xếp sau các Competition + Season có dữ liệu trận đấu hợp lệ"',
    priority: 'High',
  },
  {
    id: 'PCS-04',
    category: 'A. AC1 — Sắp xếp theo trận gần nhất',
    title: 'Nhiều Competition + Season đều chưa có trận kết thúc — thứ tự tương đối giữa chúng',
    precondition: '≥ 2 Competition + Season đều chưa có trận Finished nào (chỉ có Upcoming)',
    steps: '1. Quan sát thứ tự tương đối giữa các Competition + Season này (đều nằm ở nhóm cuối)',
    expected: '[CẦN CONFIRM] Spec không nêu rõ cách sắp xếp giữa các Competition + Season cùng "không có trận kết thúc" — cần chốt tiêu chí phụ (vd theo thời gian trận Upcoming gần nhất, hoặc theo alphabet, hoặc theo priority giải đấu)',
    priority: 'Medium',
  },

  // ==== B. AC5 — Không sử dụng trận Live ====
  {
    id: 'PCS-05',
    category: 'B. AC5 — Loại trừ trận Live',
    title: 'Trận đang Live KHÔNG được dùng để xác định thứ tự Competition + Season',
    precondition: 'Cầu thủ đang thi đấu 1 trận Live ở Competition A; trận gần nhất ĐÃ KẾT THÚC của A diễn ra trước đó vài ngày',
    steps: '1. Trong lúc trận Live đang diễn ra, mở bộ lọc Competition + Season\n2. Đối chiếu thứ tự của Competition A — xem có bị tính theo thời điểm trận Live hiện tại không',
    expected: 'Thứ tự của Competition A vẫn tính theo trận ĐÃ KẾT THÚC gần nhất trước đó, KHÔNG dùng thời gian hiện tại của trận Live để nâng thứ tự lên đầu',
    priority: 'High',
  },
  {
    id: 'PCS-06',
    category: 'B. AC5 — Loại trừ trận Live',
    title: 'Trận Live vừa kết thúc (chuyển sang Finished) — thứ tự cập nhật lại ngay sau đó',
    precondition: 'Trận Live của cầu thủ vừa chuyển trạng thái sang Finished',
    steps: '1. Trước khi trận kết thúc: ghi nhận thứ tự Competition + Season\n2. Ngay sau khi trận chuyển Finished: mở lại bộ lọc, đối chiếu thứ tự mới',
    expected: 'Sau khi trận chuyển Finished, Competition + Season tương ứng được tính lại theo trận vừa kết thúc này (có thể nhảy lên vị trí cao hơn nếu đây là trận mới nhất) — không bị trễ cập nhật quá lâu',
    priority: 'High',
  },
  {
    id: 'PCS-07',
    category: 'B. AC5 — Loại trừ trận Live',
    title: 'Trận chưa diễn ra (Upcoming/Scheduled) không ảnh hưởng tới thứ tự',
    precondition: 'Competition A có trận Upcoming trong 2 ngày tới (gần hơn tất cả trận Finished khác của cầu thủ)',
    steps: '1. Mở bộ lọc Competition + Season\n2. Đối chiếu thứ tự của Competition A',
    expected: 'Trận Upcoming không được dùng để tính thứ tự; Competition A xếp theo trận ĐÃ KẾT THÚC gần nhất của nó (có thể xếp thấp hơn Competition khác có trận Finished gần đây hơn)',
    priority: 'High',
  },

  // ==== C. AC2/AC3 — Pin giải Vô địch quốc gia + Default Filter ====
  {
    id: 'PCS-08',
    category: 'C. AC2/AC3 — Pin + Default (case cơ bản)',
    title: 'Cầu thủ đang thi đấu 1 giải VĐQG duy nhất — giải đó luôn Pin đầu + là Default',
    precondition: 'Cầu thủ chỉ thi đấu Domestic League hiện tại (vd La Liga 2026/2027), không thi đấu Cup/Champions League nào khác trong mùa này',
    steps: '1. Mở Player Stats lần đầu\n2. Quan sát Competition + Season mặc định được chọn\n3. Mở bộ lọc, quan sát vị trí đầu danh sách',
    expected: 'Default Filter = Domestic League hiện tại; đồng thời nó cũng được Pin lên vị trí đầu tiên trong danh sách bộ lọc',
    priority: 'High',
  },
  {
    id: 'PCS-09',
    category: 'C. AC2/AC3 — Pin + Default (case theo ví dụ Jira)',
    title: 'Giải VĐQG được Pin + Default dù KHÔNG phải Competition có trận gần nhất (giống ví dụ Messi trong mô tả task)',
    precondition: 'Cầu thủ thi đấu nhiều giải: Domestic League (trận gần nhất cũ hơn), Cup/Continental khác (trận gần nhất MỚI hơn Domestic League)',
    steps: '1. Mở Player Stats\n2. Quan sát Default Filter được chọn\n3. Mở bộ lọc, quan sát thứ tự đầy đủ danh sách',
    expected: 'Default Filter VẪN là Domestic League (không bị thay bằng giải có trận gần nhất mới hơn); Domestic League được Pin ở vị trí đầu tiên; các Competition + Season còn lại (bao gồm cả giải có trận mới hơn) xếp PHÍA SAU theo đúng thứ tự thời gian của chúng, như ví dụ Messi: MLS (Pinned-Default) → Leagues Cup → World Cup → CONCACAF dù World Cup/Leagues Cup có trận gần hơn MLS',
    priority: 'High',
  },
  {
    id: 'PCS-10',
    category: 'C. AC2/AC3 — Pin + Default',
    title: 'Vị trí Pin không bị thay đổi bởi logic thời gian trận gần nhất (mục 4.3)',
    precondition: 'Giải VĐQG hiện tại của cầu thủ có trận gần nhất đã lâu (vd giữa kỳ nghỉ đông), trong khi giải khác vừa có trận cách đây 1 ngày',
    steps: '1. Mở bộ lọc Competition + Season\n2. Quan sát vị trí giải VĐQG',
    expected: 'Giải VĐQG vẫn đứng ĐẦU TIÊN (Pinned) bất kể khoảng cách thời gian trận gần nhất so với các giải khác lớn đến đâu',
    priority: 'High',
  },

  // ==== D. AC6 — Không có giải Vô địch quốc gia ====
  {
    id: 'PCS-11',
    category: 'D. AC6 — Không có giải VĐQG',
    title: 'Cầu thủ không thi đấu giải VĐQG nào — Default = Competition có trận gần nhất',
    precondition: 'Cầu thủ chỉ thi đấu Champions League + các giải Cup, không có Domestic League nào đang active (giống ví dụ "chỉ thi đấu Champions League và cúp" trong mô tả task)',
    steps: '1. Mở Player Stats lần đầu\n2. Quan sát Default Filter được chọn',
    expected: 'Default Filter = Competition + Season có trận gần nhất đã kết thúc mới nhất (vd Champions League theo đúng ví dụ trong task); KHÔNG có mục nào được Pin cố định do không có giải VĐQG hợp lệ',
    priority: 'High',
  },
  {
    id: 'PCS-12',
    category: 'D. AC6 — Không có giải VĐQG',
    title: 'Cầu thủ tự do (free agent)/chưa ký hợp đồng CLB nào — không có Competition + Season nào để hiển thị',
    precondition: 'Cầu thủ hiện không thuộc CLB nào, chưa thi đấu giải nào trong mùa hiện tại',
    steps: '1. Mở Player Stats của cầu thủ này',
    expected: '[CẦN CONFIRM] Hành vi khi hoàn toàn không có Competition + Season nào khả dụng — hiển thị empty state, hay fallback về season/giải gần nhất đã từng thi đấu (CLB cũ)?',
    priority: 'Medium',
  },

  // ==== E. AC4/4.5 — Nhiều giải Vô địch quốc gia cùng lúc ====
  {
    id: 'PCS-13',
    category: 'E. AC4/4.5 — Nhiều giải VĐQG',
    title: 'Cầu thủ thi đấu 2 giải VĐQG trong cùng mùa (vd chuyển nhượng giữa mùa sang giải VĐQG khác) — chọn giải có trận gần nhất làm Default',
    precondition: 'Cầu thủ chuyển từ CLB ở giải VĐQG A sang CLB ở giải VĐQG B cùng mùa giải hiện tại, cả 2 đều được hệ thống coi là "đang tham gia"',
    steps: '1. Mở Player Stats\n2. Quan sát Default Filter được chọn giữa giải A và giải B',
    expected: 'Theo mục 4.5: chọn Competition + Season có trận gần nhất vừa kết thúc của cầu thủ làm Default (nhiều khả năng là giải B — giải hiện tại đang thi đấu); giải còn lại (A) KHÔNG được pin, chỉ xếp theo thứ tự thời gian thông thường',
    priority: 'High',
  },
  {
    id: 'PCS-14',
    category: 'E. AC4/4.5 — Nhiều giải VĐQG',
    title: 'Xác định "đang tham gia" giải VĐQG — tiêu chí cụ thể là gì',
    precondition: 'Cầu thủ vừa rời CLB ở giải VĐQG A (hợp đồng chấm dứt) nhưng mùa giải A vẫn đang diễn ra, cầu thủ hiện chưa ký CLB mới',
    steps: '1. Xác định giải VĐQG A có còn được coi là "đang tham gia" không trong trường hợp này',
    expected: '[CẦN CONFIRM] Cần làm rõ tiêu chí "đang tham gia giải VĐQG" — dựa vào hợp đồng còn hiệu lực, hay dựa vào có nằm trong squad hiện tại của 1 CLB thuộc giải đó không, để tránh pin nhầm giải cầu thủ đã rời đi',
    priority: 'High',
  },

  // ==== F. AC7 — Đồng nhất logic xác định trận gần nhất ====
  {
    id: 'PCS-15',
    category: 'F. AC7 — Đồng nhất logic',
    title: 'Trận gần nhất tính theo đúng 1 nguồn dữ liệu thống nhất cho mọi Competition + Season',
    precondition: 'Có nhiều Competition + Season lấy dữ liệu trận đấu từ các nguồn/provider dữ liệu khác nhau',
    steps: '1. Đối chiếu cách xác định "trận gần nhất" của từng Competition + Season — có cùng 1 tiêu chí (trạng thái Finished + thời điểm kết thúc) hay mỗi nơi 1 kiểu',
    expected: 'Toàn bộ Competition + Season dùng chung 1 logic nhất quán để xác định trận gần nhất (theo đúng AC7: "tránh trường hợp mỗi Competition được xác định thời gian gần nhất theo các nguồn dữ liệu khác nhau")',
    priority: 'Medium',
  },

  // ==== G. Case tương tác với US-4671 (Team Detail) ====
  {
    id: 'PCS-16',
    category: 'G. Tương tác với US-4671 (Team Detail)',
    title: 'Logic sắp xếp (không tính phần Pin) nhất quán với Team Detail (US-4671)',
    precondition: 'Đã biết hành vi sắp xếp Competition + Season ở Team Detail (US-4671)',
    steps: '1. So sánh cách sắp xếp (ngoại trừ phần Pin + Default riêng của US-4939) giữa Player Stats và Team Detail cho cùng 1 Competition + Season',
    expected: 'Phần sắp xếp theo trận gần nhất áp dụng CÙNG LOGIC như Team Detail (US-4671) — chỉ khác nhau ở quy tắc Pin/Default dành riêng cho Player Stats',
    priority: 'Medium',
  },

  // ==== H. Edge case & dữ liệu đặc thù ====
  {
    id: 'PCS-17',
    category: 'H. Edge case',
    title: 'Cầu thủ mới ra mắt, chỉ có đúng 1 trận đã kết thúc',
    precondition: 'Cầu thủ trẻ mới đá chính thức 1 trận duy nhất trong sự nghiệp',
    steps: '1. Mở Player Stats\n2. Quan sát bộ lọc Competition + Season',
    expected: 'Hiển thị đúng 1 Competition + Season (của trận đó), tự động là Default — không lỗi/crash với tập dữ liệu tối thiểu',
    priority: 'Medium',
  },
  {
    id: 'PCS-18',
    category: 'H. Edge case',
    title: 'Trận đấu bị huỷ/hoãn (Postponed/Cancelled) không được tính là trận đã kết thúc',
    precondition: 'Cầu thủ có 1 trận trong lịch thi đấu ở trạng thái Postponed/Cancelled, không phải Finished thật',
    steps: '1. Đối chiếu thứ tự Competition + Season có loại trừ đúng trận Postponed/Cancelled này không',
    expected: 'Trận Postponed/Cancelled KHÔNG được coi là trận đã kết thúc hợp lệ, không dùng để tính thứ tự',
    priority: 'Medium',
  },
  {
    id: 'PCS-19',
    category: 'H. Edge case',
    title: 'Cầu thủ vào sân nhưng 0 phút thi đấu (ngồi dự bị không được tung vào sân) ở trận gần nhất',
    precondition: 'Cầu thủ có mặt trong đội hình dự bị trận gần nhất của Competition A nhưng không được tung vào sân (0 phút)',
    steps: '1. Xác định trận này có được coi là "trận cầu thủ tham gia" để tính thứ tự Competition A không',
    expected: '[CẦN CONFIRM] Spec dùng từ "trận gần nhất mà cầu thủ có tham gia" — cần chốt rõ "tham gia" có yêu cầu phút thi đấu > 0 hay chỉ cần có tên trong danh sách đăng ký/đội hình (kể cả không ra sân)',
    priority: 'Medium',
  },
  {
    id: 'PCS-20',
    category: 'H. Edge case',
    title: 'Giải đấu thể thức Cup/Playoff xen kẽ nhiều tháng — khoảng trống dài giữa các trận không ảnh hưởng thứ tự',
    precondition: 'Competition A (dạng Cup) có trận gần nhất cách đây 2 tháng do đặc thù lịch thi đấu thưa; Competition B có trận cách đây 1 tuần',
    steps: '1. Đối chiếu thứ tự giữa A và B',
    expected: 'B xếp trước A đơn thuần theo thời gian trận gần nhất, không có ngoại lệ cho thể thức Cup/Playoff (trừ khi A chính là giải VĐQG được Pin)',
    priority: 'Low',
  },
  {
    id: 'PCS-21',
    category: 'H. Edge case',
    title: 'Mùa giải mới bắt đầu, giải VĐQG hiện tại CHƯA có trận nào đã kết thúc',
    precondition: 'Đầu mùa giải mới, giải VĐQG của cầu thủ chưa đá trận chính thức nào (chỉ có Upcoming); mùa giải trước đã kết thúc hoàn toàn',
    steps: '1. Mở Player Stats ngay đầu mùa giải mới\n2. Quan sát Default Filter và vị trí Pin',
    expected: '[CẦN CONFIRM] Giải VĐQG mùa MỚI (season hiện tại, chưa có trận Finished) có vẫn được Pin + Default theo đúng mục 4.3 (vì cầu thủ "đang tham gia" giải này), hay hệ thống fallback về season trước đó/Competition có trận gần nhất (từ mùa trước) cho tới khi có trận đầu tiên của mùa mới?',
    priority: 'High',
  },
  {
    id: 'PCS-22',
    category: 'H. Edge case',
    title: 'Cầu thủ cho mượn (loan) — giải VĐQG của CLB đang cho mượn tới mới là giải "đang tham gia"',
    precondition: 'Cầu thủ thuộc biên chế CLB X (giải VĐQG P) nhưng đang cho mượn tại CLB Y (giải VĐQG Q) và thi đấu cho Y',
    steps: '1. Mở Player Stats\n2. Quan sát Competition + Season nào được Pin + Default — P hay Q',
    expected: 'Giải VĐQG được Pin + Default phải là Q (giải của CLB đang cho mượn tới, nơi cầu thủ thực sự thi đấu hiện tại), không phải P (giải của CLB chủ quản)',
    priority: 'High',
  },

  // ==== I. Hiệu năng & ổn định ====
  {
    id: 'PCS-23',
    category: 'I. Hiệu năng & ổn định',
    title: 'Cầu thủ kỳ cựu có rất nhiều Competition + Season qua nhiều năm — hiệu năng tải bộ lọc',
    precondition: 'Cầu thủ có sự nghiệp dài, từng thi đấu hàng chục Competition + Season khác nhau',
    steps: '1. Mở bộ lọc Competition + Season\n2. Quan sát thời gian tải và độ chính xác thứ tự với tập dữ liệu lớn',
    expected: 'Tải hợp lý (không timeout/lag đáng kể), thứ tự vẫn chính xác đúng logic dù số lượng Competition + Season lớn',
    priority: 'Low',
  },
  {
    id: 'PCS-24',
    category: 'I. Hiệu năng & ổn định',
    title: 'Dữ liệu trận đấu cập nhật realtime trong lúc user đang mở bộ lọc — không gây lỗi/giật UI',
    precondition: 'Đang mở bộ lọc Competition + Season, đúng lúc có 1 trận của cầu thủ chuyển từ Live sang Finished',
    steps: '1. Quan sát UI bộ lọc trong khoảnh khắc dữ liệu thay đổi',
    expected: 'Không crash, không giật/nhảy layout đột ngột; nếu thứ tự thay đổi thì cập nhật mượt (hoặc chỉ áp dụng khi user mở lại bộ lọc lần sau, tuỳ quyết định UX)',
    priority: 'Low',
  },
];

const openQuestions = [
  { stt: 1, cauHoi: 'PCS-04: Nhiều Competition + Season đều chưa có trận kết thúc nào — tiêu chí sắp xếp phụ giữa chúng với nhau là gì (theo trận Upcoming gần nhất, priority giải, hay alphabet)?' },
  { stt: 2, cauHoi: 'PCS-12: Cầu thủ tự do/chưa ký CLB nào, không có Competition + Season nào trong mùa hiện tại — hiển thị empty state hay fallback về CLB/giải gần nhất đã từng thi đấu?' },
  { stt: 3, cauHoi: 'PCS-14: Tiêu chí cụ thể để xác định cầu thủ "đang tham gia" 1 giải VĐQG là gì — dựa theo hợp đồng còn hiệu lực hay theo có nằm trong squad hiện tại của 1 CLB thuộc giải đó?' },
  { stt: 4, cauHoi: 'PCS-19: "Trận gần nhất mà cầu thủ có tham gia" có yêu cầu phút thi đấu > 0, hay chỉ cần có mặt trong danh sách đăng ký/đội hình (kể cả ngồi dự bị không vào sân)?' },
  { stt: 5, cauHoi: 'PCS-21: Đầu mùa giải mới, giải VĐQG hiện tại của cầu thủ CHƯA có trận Finished nào — vẫn Pin + Default giải mùa mới này ngay, hay fallback tạm thời về dữ liệu mùa trước/Competition có trận gần nhất cho tới khi có trận đầu tiên?' },
  { stt: 6, cauHoi: 'PCS-16: Cần tài liệu/spec cụ thể của US-4671 (Team Detail) để đối chiếu đúng phần logic sắp xếp dùng chung, tránh hiểu sai khi 2 task có thể đã được implement lệch nhau.' },
];

test.describe('[US-4939] Export bộ test case (Excel) — chưa tiến hành test', () => {
  test('Xuất TESTCASE_US4939_PlayerCompetitionSort.xlsx', async () => {
    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Thông tin', key: 'k', width: 28 },
          { header: 'Nội dung', key: 'v', width: 100 },
        ],
        rows: [
          { k: 'Task', v: 'US-4939 — [API][Football][Player detail] Sắp xếp thứ tự giải đấu trong Player detail' },
          { k: 'Phạm vi', v: 'Bộ lọc Competition + Season trong tab Player Stats: logic sắp xếp theo trận gần nhất đã kết thúc + logic Pin/Default riêng cho giải Vô địch quốc gia' },
          { k: 'Tham chiếu liên quan', v: 'US-4671 (Team Detail) — áp dụng logic sắp xếp tương tự, nhưng US-4939 có quy tắc Default Filter riêng (không dùng Competition của trận gần nhất làm mặc định, mà pin giải VĐQG hiện tại)' },
          { k: 'Trạng thái Jira tại thời điểm viết', v: 'READY TO TEST — CHƯA tiến hành test, file này chỉ là bộ test case chuẩn bị trước' },
          { k: 'Tổng số test case', v: String(TEST_CASES.length) },
          { k: 'Số câu hỏi mở cần confirm', v: String(openQuestions.length) },
        ],
        wrapText: true,
      },
      {
        name: 'Test Cases',
        columns: [
          { header: 'ID', key: 'id', width: 10 },
          { header: 'Category', key: 'category', width: 34 },
          { header: 'Tiêu đề', key: 'title', width: 48 },
          { header: 'Precondition', key: 'precondition', width: 48 },
          { header: 'Steps', key: 'steps', width: 55 },
          { header: 'Expected Result', key: 'expected', width: 65 },
          { header: 'Priority', key: 'priority', width: 12 },
          { header: 'Status', key: 'status', width: 14 },
        ],
        rows: TEST_CASES.map((r) => ({ ...r, status: 'Not run' })),
        wrapText: true,
      },
      {
        name: 'Câu hỏi mở',
        columns: [
          { header: 'STT', key: 'stt', width: 8 },
          { header: 'Câu hỏi cần confirm dev/PO', key: 'cauHoi', width: 110 },
          { header: 'Câu trả lời', key: 'answer', width: 50 },
        ],
        rows: openQuestions.map((q) => ({ ...q, answer: '' })),
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTCASE_US4939_PlayerCompetitionSort.xlsx', sheets);
  });
});
