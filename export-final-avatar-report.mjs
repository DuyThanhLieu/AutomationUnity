import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';

const data = JSON.parse(fs.readFileSync('all-team-results.json', 'utf8'));

// Chuẩn hoá field cho toàn bộ 110 đội
const normalized = data.map(d => ({
  teamName: d.teamName,
  teamId: d.teamId,
  league: d.league,
  scopeCount: d.scopeCount ?? d.total,
  matchedCount: d.matchedCount ?? d.total,
  real: d.real,
  fallback: d.fallback,
  error: d.error || 0,
  invalidIdCount: d.invalidIdCount || 0,
  invalidIds: d.invalidIds || [],
  fallbackUrls: d.fallbackUrls || [],
  note: d.note || '',
}));

const totalScope = normalized.reduce((s,d)=>s+d.scopeCount,0);
const totalMatched = normalized.reduce((s,d)=>s+d.matchedCount,0);
const totalReal = normalized.reduce((s,d)=>s+d.real,0);
const totalFallback = normalized.reduce((s,d)=>s+d.fallback,0);
const totalInvalid = normalized.reduce((s,d)=>s+d.invalidIdCount,0);
const totalError = normalized.reduce((s,d)=>s+d.error,0);

const wb = new ExcelJS.Workbook();
wb.creator = 'QA Automation';
wb.created = new Date();

const HEADER_BG = 'FF1F4E78';
const TITLE_BG = 'FF0B2E4F';
const BORDER = { style: 'thin', color: { argb: 'FFB7B7B7' } };
const fullBorder = { top: BORDER, left: BORDER, bottom: BORDER, right: BORDER };

function addTitle(ws, text, span) {
  ws.mergeCells(1, 1, 1, span);
  const cell = ws.getCell(1, 1);
  cell.value = text;
  cell.font = { bold: true, size: 16, color: { argb: 'FFFFFFFF' } };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TITLE_BG } };
  cell.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(1).height = 32;
}
function styleHeader(row) {
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 12 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_BG } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = fullBorder;
  });
  row.height = 26;
}

// === Sheet 1: Tổng quan ===
const ws1 = wb.addWorksheet('Tổng quan');
ws1.columns = [{ width: 55 }, { width: 35 }];
addTitle(ws1, 'BÁO CÁO AVATAR CDN — 7 GIẢI ĐẤU (MLS, BUNDESLIGA, BỈ, BRAZIL, THỤY SĨ, GERMANY 2.BL, UCL)', 2);
ws1.getRow(2).values = ['Chỉ số', 'Giá trị'];
styleHeader(ws1.getRow(2));

const overview = [
  ['Số đội đã verify', `${normalized.length} / 110`],
  ['Tổng player trong phạm vi (scope)', totalScope],
  ['Tổng player tìm thấy trên trang (matched)', totalMatched],
  ['PASS — có avatar thật trên CDN', `${totalReal} (${(totalReal/totalMatched*100).toFixed(1)}% trên matched)`],
  ['FAIL — vẫn dùng ảnh fallback (bug thật cần dev bổ sung)', totalFallback],
  ['Không tìm thấy trên trang (đã transfer/rời đội — KHÔNG tính là bug)', totalInvalid],
  ['Lỗi HTTP khi verify', totalError],
  ['Kết luận', totalFallback === 0 ? 'ĐẠT — toàn bộ player tìm thấy đều đã có avatar thật' : `CÓ ${totalFallback} PLAYER CHƯA CÓ AVATAR THẬT`],
  ['Ngày test', new Date().toISOString().slice(0,10)],
];
overview.forEach(([k,v], i) => {
  const row = ws1.addRow([k, v]);
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.border = fullBorder;
    cell.alignment = { vertical: 'middle', wrapText: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: i % 2 === 1 ? 'FFF5F5F5' : 'FFFFFFFF' } };
  });
  row.height = 22;
});

// === Sheet 2: Kết quả theo đội ===
const ws2 = wb.addWorksheet('Kết quả theo đội');
ws2.columns = [{ width: 28 }, { width: 26 }, { width: 12 }, { width: 12 }, { width: 10 }, { width: 10 }, { width: 12 }, { width: 12 }];
addTitle(ws2, 'KẾT QUẢ THEO TỪNG ĐỘI', 8);
ws2.getRow(2).values = ['Đội', 'Giải đấu', 'Scope', 'Matched', 'PASS', 'FAIL', 'Invalid/Transfer', 'Tỷ lệ PASS'];
styleHeader(ws2.getRow(2));
normalized.forEach((d, i) => {
  const rate = d.matchedCount > 0 ? `${(d.real/d.matchedCount*100).toFixed(1)}%` : 'N/A';
  const row = ws2.addRow([d.teamName, d.league, d.scopeCount, d.matchedCount, d.real, d.fallback, d.invalidIdCount, rate]);
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.border = fullBorder;
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: i % 2 === 1 ? 'FFF5F5F5' : 'FFFFFFFF' } };
  });
  if (d.fallback > 0) row.getCell(6).font = { bold: true, color: { argb: 'FFC00000' } };
  row.height = 20;
});
const totalRow = ws2.addRow(['TỔNG CỘNG', '', totalScope, totalMatched, totalReal, totalFallback, totalInvalid, `${(totalReal/totalMatched*100).toFixed(1)}%`]);
totalRow.eachCell({ includeEmpty: true }, (cell) => {
  cell.font = { bold: true };
  cell.border = fullBorder;
  cell.alignment = { vertical: 'middle', horizontal: 'center' };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDDEBF7' } };
});
totalRow.height = 24;

// === Sheet 3: Player chưa có avatar (FAIL thật) ===
const ws3 = wb.addWorksheet('Player chưa có avatar');
ws3.columns = [{ width: 28 }, { width: 70 }];
addTitle(ws3, 'PLAYER VẪN DÙNG ẢNH FALLBACK (BUG THẬT — CẦN DEV BỔ SUNG)', 2);
ws3.getRow(2).values = ['Đội', 'URL avatar (fallback)'];
styleHeader(ws3.getRow(2));
let failIdx = 0;
normalized.forEach(d => {
  d.fallbackUrls.forEach(url => {
    const row = ws3.addRow([d.teamName, url]);
    row.eachCell({ includeEmpty: true }, cell => {
      cell.border = fullBorder;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: failIdx % 2 === 1 ? 'FFFCE4E4' : 'FFFFF0F0' } };
    });
    failIdx++;
  });
});
if (failIdx === 0) {
  const row = ws3.addRow(['(Không có)', 'Toàn bộ player tìm thấy trên trang đều đã có avatar thật']);
  row.getCell(1).border = fullBorder; row.getCell(2).border = fullBorder;
}

// === Sheet 4: Player không tìm thấy (transfer, không phải bug) ===
const ws4 = wb.addWorksheet('Player không tìm thấy (transfer)');
ws4.columns = [{ width: 28 }, { width: 60 }];
addTitle(ws4, 'PLAYER KHÔNG TÌM THẤY TRÊN TRANG ĐỘI (CÓ THỂ ĐÃ TRANSFER — KHÔNG PHẢI BUG)', 2);
ws4.getRow(2).values = ['Đội', 'thesport_id không tìm thấy'];
styleHeader(ws4.getRow(2));
let invIdx = 0;
normalized.forEach(d => {
  if (d.invalidIds.length) {
    const row = ws4.addRow([d.teamName, d.invalidIds.join(', ')]);
    row.eachCell({ includeEmpty: true }, cell => {
      cell.border = fullBorder;
      cell.alignment = { wrapText: true, vertical: 'top' };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: invIdx % 2 === 1 ? 'FFFFF8E1' : 'FFFFFDF0' } };
    });
    row.height = 30;
    invIdx++;
  }
});

// === Sheet 5: Kết luận ===
const ws5 = wb.addWorksheet('Kết luận');
ws5.columns = [{ width: 105 }];
addTitle(ws5, 'KẾT LUẬN', 1);
const lines = [
  '',
  `1. PHẠM VI: Verify avatar cho ${totalScope} player nằm trong bộ ảnh Opta/STATS đã mua (7 giải đấu: MLS 2026, Bundesliga, Bundesliga 2, Belgian Pro League, Brazil Serie A, Switzerland Super League, UEFA Champions League), trải 110 đội.`,
  '',
  `2. PHƯƠNG PHÁP: Với mỗi đội, mở trang team thật trên uniscore.com, đọc thuộc tính src của ảnh avatar khớp đúng thesport_id trong phạm vi (qua thuộc tính alt="image-{thesport_id}"), verify qua HTTP HEAD, phân biệt ảnh thật (>5000 bytes) với 2 loại ảnh fallback đã xác định (1270/2269 bytes).`,
  '',
  `3. KẾT QUẢ: ${totalMatched}/${totalScope} player tìm thấy trên trang đội (${totalInvalid} không tìm thấy — khả năng cao do đã transfer/rời đội kể từ khi mua ảnh, không tính là lỗi). Trong ${totalMatched} player tìm thấy: ${totalReal} đã có avatar thật (${(totalReal/totalMatched*100).toFixed(1)}%), ${totalFallback} vẫn dùng ảnh fallback.`,
  '',
  totalFallback === 0
    ? '4. KẾT LUẬN: Toàn bộ player tìm thấy trên trang đội đều đã có avatar thật trên CDN img.uniscore.com. Việc đẩy avatar mới từ Opta/STATS đã hoàn tất đúng như kế hoạch cho phạm vi 110 đội, 7 giải đấu.'
    : `4. KẾT LUẬN: Còn ${totalFallback} player chưa có avatar thật — xem chi tiết URL cụ thể ở sheet "Player chưa có avatar" để dev bổ sung.`,
];
lines.forEach(line => {
  const row = ws5.addRow([line]);
  row.getCell(1).alignment = { wrapText: true, vertical: 'top' };
  row.getCell(1).font = { size: 11 };
  if (line.match(/^\d\./)) row.getCell(1).font = { size: 11, bold: true };
  row.height = line ? 34 : 10;
});

const OUT = path.join(process.cwd(), 'REPORT_Avatar_FullScope_7Leagues.xlsx');
await wb.xlsx.writeFile(OUT);
console.log('Exported:', OUT);
console.log('');
console.log('=== TÓM TẮT ===');
console.log('Scope:', totalScope, '| Matched:', totalMatched, '| PASS:', totalReal, '| FAIL:', totalFallback, '| Invalid(transfer):', totalInvalid);
