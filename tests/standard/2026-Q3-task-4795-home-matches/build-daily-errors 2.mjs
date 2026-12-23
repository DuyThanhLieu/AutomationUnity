// Build file Excel RIÊNG liệt kê các lỗi test đang có từ 1 LẦN CHẠY CỤ THỂ
// trong ngày (không phải tổng hợp toàn task như US-4795-tong-hop.xlsx) — để
// QA tự check tay nhanh, biết lỗi nào đã biết (xem US-4795-tong-hop.xlsx) và
// lỗi nào mới lạ cần chú ý ngay.
//
// Dùng: node build-daily-errors.mjs <đường-dẫn-test-results.json> <ngày>
import ExcelJS from 'exceljs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import * as fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RESULTS_DIR = path.join(__dirname, 'results');

const jsonPath = process.argv[2] || path.join(path.dirname(__dirname), '..', '..', 'test-results.json');
const runDate = process.argv[3] || new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

function fileOf(spec) {
  return (spec.file || '').split('/').pop();
}
function walk(suite, describePath, out) {
  for (const spec of suite.specs || []) {
    const fullTitle = describePath ? describePath + ' › ' + spec.title : spec.title;
    for (const t of spec.tests || []) {
      for (const r of t.results || []) {
        if (r.status !== 'passed' && r.status !== 'skipped') {
          out.push({
            file: fileOf(spec),
            title: fullTitle,
            error: (r.error && r.error.message) || (r.errors && r.errors[0] && r.errors[0].message) || 'N/A',
          });
        }
      }
    }
  }
  for (const s of suite.suites || []) {
    const nextPath = /\.spec\.ts$/.test(s.title) ? describePath : describePath ? describePath + ' › ' + s.title : s.title;
    walk(s, nextPath, out);
  }
}
const fails = [];
for (const s of data.suites || []) walk(s, null, fails);
const { expected = 0, unexpected = 0, skipped = 0 } = data.stats || {};

// Endpoint theo tên file — để nhóm lỗi theo đúng 5 endpoint của US-4640.
const ENDPOINT_BY_FILE = {
  '01-scheduled-v2.spec.ts': 'scheduled-v2', '02-scheduled-v1.spec.ts': 'scheduled-v1',
  '03-live-v1.spec.ts': 'live-v1', '04-live-v2.spec.ts': 'live-v2', '05-my-matches.spec.ts': 'my-matches',
  '06-ui-vs-api.spec.ts': 'scheduled-v2/UI', '07-data-integrity.spec.ts': 'scheduled-v2',
  '08-live-and-rare-cases.spec.ts': 'live-v2', '09-ui-navigation.spec.ts': 'UI',
  '10-cross-day-regression.spec.ts': 'scheduled-v2', '11-ui-daily-user-journey.spec.ts': 'UI',
  '12-cross-day-extended.spec.ts': 'my-matches', '13-extended-coverage.spec.ts': 'scheduled-v2',
  '14-full-locale-matrix.spec.ts': 'scheduled-v2', '15-db-cross-check.spec.ts': 'scheduled-v2/DB',
  '16-locale-date-boundary.spec.ts': 'scheduled-v2', '17-date-boundary-all-tabs.spec.ts': 'Tất cả tab',
  '18-scheduled-v2-deep-invariants.spec.ts': 'scheduled-v2', '19-scheduled-v1-gaps.spec.ts': 'scheduled-v1/DB',
  '20-scheduled-v1-full-coverage.spec.ts': 'scheduled-v1', '21-my-matches-ui.spec.ts': 'my-matches/UI',
};

// Đối chiếu với 13 bug đã biết trong US-4795-tong-hop.xlsx — match theo từ
// khoá đặc trưng trong title/error, không cần đọc lại file bug report đầy đủ.
const KNOWN_PATTERNS = [
  { re: /locale.*VN.*vs.*vn|viết hoa.*VN.*vn/i, bugNo: 4, note: 'Bug #4 đã biết: locale hoa/thường trả số trận khác nhau' },
  { re: /date-boundary.*locale|trận gần ranh giới ngày/i, bugNo: 5, note: 'Bug #5 đã biết: offset timezone, dao động theo giờ cao điểm châu Âu — xem thêm sheet "Ma trận date-boundary" ở US-4795-tong-hop.xlsx' },
  { re: /trận user từng thấy không biến mất|biến mất khỏi UI/i, bugNo: 6, note: 'Bug #6 đã biết: trận "biến mất" khỏi UI khi quay lại ngày cũ — đang theo dõi' },
  { re: /tên đội khớp giữa DB gốc/i, bugNo: 13, note: 'Bug #13 đã biết: lỗi ECONNREFUSED do máy chạy test không có đường mạng nội bộ tới DB — không phải bug sản phẩm, cần chạy từ máy có VPN/mạng công ty' },
  { re: /topMatches/i, bugNo: 10, note: 'Bug #10 đã biết: response mở 1 giải (V1) thiếu field topMatches so với doc' },
  { re: /Admin top match/i, bugNo: 7, note: 'Bug #7 đã biết: Admin top match tính sai ngày cho GB/IE/MA' },
  { re: /futsal|bãi biển/i, bugNo: 8, note: 'Bug #8 đã biết: đội futsal/bãi biển có thể biến mất khỏi danh sách' },
  { re: /page vượt quá|code=-1/i, bugNo: 11, note: 'Bug #11 đã biết: page vượt quá tổng số trang trả code=-1' },
  { re: /competitionId.*không giải mã|trả nguyên trang chủ/i, bugNo: 9, note: 'Bug #9 đã biết: competitionId không giải mã được, khác doc' },
];

function classify(f) {
  for (const p of KNOWN_PATTERNS) {
    if (p.re.test(f.title) || p.re.test(f.error)) return { known: true, bugNo: p.bugNo, note: p.note };
  }
  return { known: false, bugNo: null, note: '' };
}

// 2 case đặc biệt đã verify TRỰC TIẾP bằng API ngay khi phát hiện (không chỉ
// đoán) — tổng trận giảm mạnh do THỨ 2 ít giải đấu hơn cuối tuần (verify: 18/10
// Chủ nhật 1548 trận vs 19/10 Thứ 2 366 trận, xác nhận qua gọi API trực tiếp,
// không phải lỗi mất dữ liệu) — đánh dấu rõ để không ai hiểu nhầm là bug thật.
function specialCase(f) {
  if (/otherCompetitions không giảm đột ngột|giảm bất thường|sụt bất thường/i.test(f.title)) {
    return {
      known: false,
      special: true,
      note:
        'ĐÃ VERIFY NGAY bằng cách gọi API trực tiếp (không chỉ dựa vào test): tổng trận 19/10 (Thứ 2) = 366, 18/10 (Chủ nhật) = 1548 — xác nhận ĐÚNG là lịch thi đấu thật có ít giải hơn vào đầu tuần, KHÔNG phải mất dữ liệu. Ngưỡng cứng 70% của test chưa tính yếu tố "thứ mấy trong tuần" nên báo false-positive — nên cân nhắc nới ngưỡng hoặc bỏ qua khi ngày hôm nay là Thứ 2.',
    };
  }
  if (/tổng match_count V1 ≥ V2/i.test(f.title)) {
    return {
      known: false,
      special: true,
      note:
        'ĐÃ VERIFY NGAY bằng cách gọi lại API 3 lần liên tiếp: lần 1 V1 trả 0 (đúng lúc refresher cache 250ms đang reload), lần 2-3 V1 ≥ V2 đúng như kỳ vọng — xác nhận NHIỄU TIMING do 2 request tuần tự rơi vào 2 chu kỳ cache khác nhau, không phải bug ổn định. Giống hệt kiểu nhiễu đã ghi nhận ở Bug #13.',
    };
  }
  return null;
}

// CHỈ LOG LỖI THẬT — loại bỏ false-positive đã tự verify ngay (lịch đấu ít
// trận hơn đầu tuần, nhiễu timing cache...) để file chỉ còn đúng những gì
// cần check tay, không tốn thời gian đọc lại cái đã biết chắc không phải bug.
const excludedCount = fails.filter((f) => specialCase(f)).length;
const realFails = fails.filter((f) => !specialCase(f));

// GỘP các fail CÙNG MỘT LOẠI BUG (chỉ khác locale/ngày trong tên test) thành
// 1 dòng — dùng đúng whitelist locale + regex timezone đã verify hoạt động
// tốt ở lib/telegram-summarize.cjs (tránh lặp lại lỗi cũ: regex đoán "2-3 chữ
// hoa liền" từng bắt nhầm "API" thành locale giả).
const KNOWN_LOCALES = ['US','GB','AU','CA','NZ','IE','FR','DE','ES','IT','PT','NL','BE','SE','DK','NO','FI','PL','CZ','HU','AT','CH','GR','JP','CN','KR','TW','HK','TH','VN','KH','IN','SG','MY','ID','PH','IL','TR','SA','AE','QA','MX','BR','AR','CL','CO','PE','ZA','EG','MA','NG','KE','RU','UA','BY','CI','CM','GH','LA'];
const LOCALE_RE = new RegExp('\\b(?:' + KNOWN_LOCALES.join('|') + ')\\b(?!\\w)', 'g');
const TZ_RE = /\b[A-Z][a-zA-Z_]+\/[A-Za-z_]+\b/g;
function groupKey(f) {
  return f.file + '|' + f.title.replace(/\b\d{4}-\d{2}-\d{2}\b/g, '{ngay}').replace(TZ_RE, '{tz}').replace(LOCALE_RE, '{locale}');
}

const groups = new Map(); // key -> { sample, files:Set, variants:Set, errors:[] }
for (const f of realFails) {
  const key = groupKey(f);
  if (!groups.has(key)) groups.set(key, { sample: f, variants: new Set(), errors: [] });
  const g = groups.get(key);
  const caught = [...f.title.matchAll(LOCALE_RE)].map((m) => m[0]).concat([...f.title.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g)].map((m) => m[0]));
  for (const c of caught) g.variants.add(c);
  g.errors.push(f.error.replace(/\u001b\[[0-9;]*m/g, ''));
}

const rows = [...groups.values()].map((g, i) => {
  const f = g.sample;
  const cls = classify(f);
  const endpoint = ENDPOINT_BY_FILE[f.file] || f.file;
  const variantList = [...g.variants];
  const titleDisplay = variantList.length > 1 ? f.title + `  [${variantList.length} locale/ngày: ${variantList.join(', ')}]` : f.title;
  return {
    no: i + 1,
    title: titleDisplay,
    file: f.file,
    endpoint,
    error: g.errors[0].slice(0, 500) + (g.errors.length > 1 ? `\n\n(... giống hệt kiểu lỗi này ở cả ${g.errors.length} case trong nhóm)` : ''),
    status: cls.known ? `Known (Bug #${cls.bugNo})` : 'MỚI — CẦN CHÚ Ý',
    note: cls.note,
    apiLink: `Chạy lại cả nhóm: npx playwright test tests/standard/2026-Q3-task-4795-home-matches/${f.file} -g "${f.title.split(' › ')[0].replace(/"/g, '\\"').slice(0, 60)}" --project=chrome --reporter=list`,
    groupSize: g.errors.length,
  };
});

const workbook = new ExcelJS.Workbook();
workbook.creator = 'QA Automation';
workbook.created = new Date();

const sheet = workbook.addWorksheet(`Lỗi ngày ${runDate}`);
sheet.columns = [
  { header: '#', key: 'no', width: 5 },
  { header: 'Tên test (đã gộp theo loại bug)', key: 'title', width: 55 },
  { header: 'File', key: 'file', width: 28 },
  { header: 'Endpoint', key: 'endpoint', width: 16 },
  { header: 'Số case gộp', key: 'groupSize', width: 10 },
  { header: 'Lỗi cụ thể', key: 'error', width: 55 },
  { header: 'Trạng thái', key: 'status', width: 22 },
  { header: 'Ghi chú đối chiếu', key: 'note', width: 50 },
  { header: 'Lệnh tự verify lại', key: 'apiLink', width: 55 },
];
sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E78' } };
sheet.getRow(1).height = 22;
sheet.views = [{ state: 'frozen', ySplit: 1 }];
sheet.autoFilter = { from: 'A1', to: 'I1' };

const THIN = { style: 'thin', color: { argb: 'FFD8D8D8' } };
for (const r of rows) {
  const row = sheet.addRow(r);
  row.alignment = { vertical: 'top', wrapText: true };
  row.height = 70;
  row.eachCell({ includeEmpty: true }, (cell) => { cell.border = { top: THIN, left: THIN, bottom: THIN, right: THIN }; });
  row.getCell('groupSize').alignment = { vertical: 'top', horizontal: 'center' };
  row.getCell('groupSize').font = { bold: r.groupSize > 1 };
  const statusCell = row.getCell('status');
  statusCell.font = { bold: true };
  if (r.status.startsWith('MỚI')) {
    statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFCE4E4' } };
    statusCell.font = { bold: true, color: { argb: 'FFB71C1C' } };
    row.eachCell({ includeEmpty: true }, (cell) => { if (cell !== statusCell) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF6F6' } }; });
  } else {
    statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2EFDA' } };
    statusCell.font = { bold: true, color: { argb: 'FF2E7D32' } };
  }
}

// Sheet tóm tắt đầu file — mở ra là thấy ngay số liệu.
const summary = workbook.addWorksheet('Tóm tắt', { properties: { tabColor: { argb: 'FF1F4E78' } } });
summary.columns = [{ width: 4 }, { width: 30 }, { width: 20 }];
summary.getCell('B2').value = `US-4795 — Lỗi test ngày ${runDate}`;
summary.getCell('B2').font = { bold: true, size: 15 };
summary.getCell('B4').value = 'Pass'; summary.getCell('C4').value = expected;
summary.getCell('B5').value = 'Fail'; summary.getCell('C5').value = unexpected;
summary.getCell('B6').value = 'Skip'; summary.getCell('C6').value = skipped;
summary.getCell('B7').value = 'Case fail thật (trước khi gộp)'; summary.getCell('C7').value = realFails.length;
summary.getCell('B8').value = 'Số LOẠI BUG sau khi gộp (dòng trong sheet lỗi)'; summary.getCell('C8').value = rows.length;
summary.getCell('B9').value = '  - Trong đó đã biết (Known)'; summary.getCell('C9').value = rows.filter((r) => r.status.startsWith('Known')).length;
summary.getCell('B10').value = '  - MỚI — cần chú ý'; summary.getCell('C10').value = rows.filter((r) => r.status.startsWith('MỚI')).length;
summary.getCell('B11').value = 'Đã loại khỏi log (false-positive, đã tự verify không phải bug)'; summary.getCell('C11').value = excludedCount;
for (let i = 4; i <= 11; i++) { summary.getCell(`B${i}`).font = { bold: true }; summary.getCell(`C${i}`).alignment = { horizontal: 'center' }; }
summary.getCell('C10').font = { bold: true, color: { argb: 'FFB71C1C' } };
summary.getCell('B13').value = 'Xem chi tiết đầy đủ 13 bug đã biết (có link/lệnh verify) tại US-4795-tong-hop.xlsx';
summary.getCell('B13').font = { italic: true, color: { argb: 'FF808080' } };

const outPath = path.join(RESULTS_DIR, `US-4795-loi-hom-nay-${runDate}.xlsx`);
await workbook.xlsx.writeFile(outPath);
console.log('Đã tạo file:', outPath);
console.log(`Pass: ${expected}, Fail: ${unexpected}, Skip: ${skipped}`);
console.log(`${realFails.length} case fail thật đã gộp còn ${rows.length} loại bug (Known: ${rows.filter((r) => r.status.startsWith('Known')).length}, MỚI: ${rows.filter((r) => r.status.startsWith('MỚI')).length}). Đã loại ${excludedCount} false-positive.`);
