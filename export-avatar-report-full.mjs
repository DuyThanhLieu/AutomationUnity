import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';

const ALL_RESULTS_PATH = '/Users/thanhlieu/Documents/AutomationUnity/all-team-results.json';
const TEAM_MAP_PATH = '/Users/thanhlieu/Documents/AutomationUnity/avatar_verify_work/team-players-map.json';

const results = JSON.parse(fs.readFileSync(ALL_RESULTS_PATH, 'utf8'));
const teamMap = JSON.parse(fs.readFileSync(TEAM_MAP_PATH, 'utf8'));

const allTeamNames = Object.keys(teamMap);
const resultByName = {};
for (const r of results) resultByName[r.teamName] = r;

// Sort: by league, then team name
const LEAGUE_ORDER = [
  'Germany_Bundesliga_missing',
  'Germany_2_Bundesliga_2025',
  'Belgian_Pro_League_2026',
  'Switzerland_Super_League',
  'Brazil_Serie_A_2025',
  'MLS_2026',
  'UEFA_Champions_League_2025',
];
const LEAGUE_LABEL = {
  Germany_Bundesliga_missing: 'Germany Bundesliga',
  Germany_2_Bundesliga_2025: 'Germany 2. Bundesliga 2025',
  Belgian_Pro_League_2026: 'Belgian Pro League 2026',
  Switzerland_Super_League: 'Switzerland Super League',
  Brazil_Serie_A_2025: 'Brazil Serie A 2025',
  MLS_2026: 'MLS 2026',
  UEFA_Champions_League_2025: 'UEFA Champions League 2025',
};

const orderedTeamNames = allTeamNames.slice().sort((a, b) => {
  const la = teamMap[a].league, lb = teamMap[b].league;
  const ia = LEAGUE_ORDER.indexOf(la), ib = LEAGUE_ORDER.indexOf(lb);
  if (ia !== ib) return ia - ib;
  return a.localeCompare(b);
});

const processedResults = [];
const skippedTeams = [];
const notProcessedTeams = [];

for (const name of orderedTeamNames) {
  const info = teamMap[name];
  const r = resultByName[name];
  if (!r) {
    notProcessedTeams.push({ teamName: name, teamId: info.teamId, league: info.league, total: info.thesportIds.length, reason: 'Chưa xử lý (không có kết quả)' });
    continue;
  }
  const isSkip = (r.note || '').startsWith('SKIP');
  const isError = (r.note || '').startsWith('ERROR');
  if (isSkip || isError) {
    skippedTeams.push({ teamName: name, teamId: info.teamId, league: info.league, total: r.total, reason: r.note || '(không rõ lý do)' });
  }
  processedResults.push({
    teamName: name,
    teamId: info.teamId,
    league: info.league,
    country: info.country,
    total: r.total || 0,
    real: r.real || 0,
    fallback: r.fallback || 0,
    error: r.error || 0,
    invalidIdCount: r.invalidIdCount || 0,
    fallbackUrls: r.fallbackUrls || [],
    note: r.note || '',
    isSkip,
    isError,
  });
}

const fullyVerified = processedResults.filter(r => !r.isSkip && !r.isError);

const totalTeams = allTeamNames.length;
const totalPlayersScoped = processedResults.reduce((s, r) => s + r.total, 0);
const totalReal = fullyVerified.reduce((s, r) => s + r.real, 0);
const totalFallback = fullyVerified.reduce((s, r) => s + r.fallback, 0);
const totalError = fullyVerified.reduce((s, r) => s + r.error, 0);
const totalInvalidId = fullyVerified.reduce((s, r) => s + r.invalidIdCount, 0);
const totalCheckedPlayers = totalReal + totalFallback + totalError;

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
ws1.columns = [{ width: 55 }, { width: 45 }];
addTitle(ws1, 'BÁO CÁO KIỂM TRA AVATAR CẦU THỦ - 7 GIẢI ĐẤU (OPTA/STATS)', 2);
ws1.getRow(2).values = ['Chỉ số', 'Giá trị'];
styleHeader(ws1.getRow(2));

const leagueListStr = LEAGUE_ORDER.map(l => LEAGUE_LABEL[l]).join('; ');
const skipCount = skippedTeams.length;
const notProcCount = notProcessedTeams.length;

const overview = [
  ['Task gốc', 'Verify avatar cầu thủ mới mua từ Opta/STATS đã đẩy lên CDN img.uniscore.com cho toàn bộ player trong danh sách download-v2-mapped.json'],
  ['Môi trường test', 'PRODUCTION (uniscore.com / img.uniscore.com)'],
  ['Phạm vi', `7 giải đấu: ${leagueListStr}`],
  ['Tổng số đội trong phạm vi', totalTeams],
  ['Số đội đã verify đầy đủ', fullyVerified.length],
  ['Số đội bị SKIP / lỗi (không xử lý được)', skipCount],
  ['Số đội chưa xử lý', notProcCount],
  ['Tổng player trong phạm vi (có thesport_id hợp lệ)', totalPlayersScoped],
  ['Tổng player đã check HTTP thực tế', totalCheckedPlayers],
  ['Ảnh thật (PASS)', `${totalReal} (${totalCheckedPlayers ? (totalReal/totalCheckedPlayers*100).toFixed(1) : 0}%)`],
  ['Ảnh fallback / chưa có avatar thật (FAIL)', totalFallback],
  ['Lỗi HTTP khi check', totalError],
  ['thesport_id không tồn tại trên hệ thống (lỗi mapping riêng, không tính PASS/FAIL avatar)', totalInvalidId],
  ['Phương pháp', 'Lấy URL avatar thật (imageId) từ thuộc tính src trên DOM tab "Player" của từng trang Team trên uniscore.com (client-side rendering) → verify bằng HTTP HEAD, phân biệt ảnh thật (>5000 bytes) với ảnh fallback (Content-Length = 1270 hoặc 2269 bytes)'],
  ['Kết luận', totalFallback === 0 ? 'ĐẠT — toàn bộ avatar đã check đều là ảnh thật trên CDN' : `CÓ ${totalFallback} PLAYER CHƯA CÓ AVATAR THẬT (fallback) — cần dev bổ sung`],
  ['Ngày test', new Date().toISOString().slice(0, 10)],
];
overview.forEach(([k, v], i) => {
  const row = ws1.addRow([k, v]);
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.border = fullBorder;
    cell.alignment = { vertical: 'middle', wrapText: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: i % 2 === 1 ? 'FFF5F5F5' : 'FFFFFFFF' } };
  });
  row.height = 30;
});

// === Sheet 2: Kết quả theo đội ===
const ws2 = wb.addWorksheet('Kết quả theo đội');
ws2.columns = [
  { width: 26 }, { width: 26 }, { width: 12 }, { width: 12 },
  { width: 12 }, { width: 12 }, { width: 12 }, { width: 12 }, { width: 12 }, { width: 30 },
];
addTitle(ws2, 'KẾT QUẢ VERIFY AVATAR THEO TỪNG ĐỘI', 10);
ws2.getRow(2).values = ['Đội', 'Giải đấu', 'Team ID', 'Tổng scope', 'Đã check', 'PASS (thật)', 'FAIL (fallback)', 'Lỗi HTTP', 'ID không tồn tại', 'Tỷ lệ PASS'];
styleHeader(ws2.getRow(2));

processedResults.forEach((r, i) => {
  const checked = r.real + r.fallback + r.error;
  const rate = checked ? `${(r.real/checked*100).toFixed(1)}%` : (r.isSkip || r.isError ? 'N/A' : '0%');
  const row = ws2.addRow([
    r.teamName,
    LEAGUE_LABEL[r.league] || r.league,
    r.teamId,
    r.total,
    checked,
    r.real,
    r.fallback,
    r.error,
    r.invalidIdCount,
    rate,
  ]);
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.border = fullBorder;
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: i % 2 === 1 ? 'FFF5F5F5' : 'FFFFFFFF' } };
  });
  if (r.isSkip || r.isError) {
    row.getCell(1).font = { italic: true, color: { argb: 'FF808080' } };
    row.getCell(10).font = { italic: true, color: { argb: 'FF808080' } };
  } else if (r.fallback > 0) {
    row.getCell(7).font = { bold: true, color: { argb: 'FFC00000' } };
  }
  row.height = 20;
});

const totalCheckedAll = fullyVerified.reduce((s, r) => s + r.real + r.fallback + r.error, 0);
const totalRow = ws2.addRow([
  'TỔNG CỘNG', '', '', totalPlayersScoped, totalCheckedAll, totalReal, totalFallback, totalError, totalInvalidId,
  totalCheckedAll ? `${(totalReal/totalCheckedAll*100).toFixed(1)}%` : '0%',
]);
totalRow.eachCell({ includeEmpty: true }, (cell) => {
  cell.font = { bold: true };
  cell.border = fullBorder;
  cell.alignment = { vertical: 'middle', horizontal: 'center' };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDDEBF7' } };
});
totalRow.height = 24;

// === Sheet 3: Player chưa có avatar (fallback) ===
const ws3 = wb.addWorksheet('Player chưa có avatar');
ws3.columns = [{ width: 26 }, { width: 22 }, { width: 70 }];
addTitle(ws3, 'DANH SÁCH PLAYER CÒN DÙNG ẢNH FALLBACK (CHƯA CÓ AVATAR THẬT)', 3);
ws3.getRow(2).values = ['Đội', 'Giải đấu', 'URL avatar (đang trả về ảnh fallback)'];
styleHeader(ws3.getRow(2));

let failRowIdx = 0;
processedResults.forEach((r) => {
  (r.fallbackUrls || []).forEach((url) => {
    const row = ws3.addRow([r.teamName, LEAGUE_LABEL[r.league] || r.league, url]);
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.border = fullBorder;
      cell.alignment = { vertical: 'middle', wrapText: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: failRowIdx % 2 === 1 ? 'FFFCE4E4' : 'FFFFF0F0' } };
    });
    row.height = 20;
    failRowIdx++;
  });
});
if (failRowIdx === 0) {
  const row = ws3.addRow(['(Không có)', '', 'Toàn bộ player đã check đều có avatar thật']);
  row.eachCell({ includeEmpty: true }, (cell) => cell.border = fullBorder);
}

// === Sheet 4: Đội không xử lý được (SKIP / lỗi / chưa xử lý) ===
const ws4 = wb.addWorksheet('Đội không xử lý được');
ws4.columns = [{ width: 26 }, { width: 22 }, { width: 22 }, { width: 12 }, { width: 60 }];
addTitle(ws4, 'DANH SÁCH ĐỘI KHÔNG XỬ LÝ ĐƯỢC / CHƯA XỬ LÝ', 5);
ws4.getRow(2).values = ['Đội', 'Giải đấu', 'Team ID', 'Scope player', 'Lý do'];
styleHeader(ws4.getRow(2));

let skipRowIdx = 0;
[...skippedTeams, ...notProcessedTeams].forEach((s) => {
  const row = ws4.addRow([s.teamName, LEAGUE_LABEL[s.league] || s.league, s.teamId, s.total, s.reason]);
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.border = fullBorder;
    cell.alignment = { vertical: 'middle', wrapText: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: skipRowIdx % 2 === 1 ? 'FFFFF3CD' : 'FFFFFBEA' } };
  });
  row.height = 20;
  skipRowIdx++;
});
if (skipRowIdx === 0) {
  const row = ws4.addRow(['(Không có)', '', '', '', 'Toàn bộ 110 đội đều xử lý được']);
  row.eachCell({ includeEmpty: true }, (cell) => cell.border = fullBorder);
}

// === Sheet 5: Kết luận ===
const ws5 = wb.addWorksheet('Kết luận');
ws5.columns = [{ width: 110 }];
addTitle(ws5, 'KẾT LUẬN', 1);

const invalidIdNote = totalInvalidId > 0
  ? `Ngoài ra phát hiện ${totalInvalidId} thesport_id trong dữ liệu mapping ban đầu (download-v2-mapped.json / bảng mp_player) không tồn tại trên hệ thống uniscore.com (404 khi mở trực tiếp trang player) — đây là vấn đề CHẤT LƯỢNG MAPPING DỮ LIỆU ở bước trước, KHÔNG PHẢI lỗi avatar/CDN, và KHÔNG được tính vào số liệu PASS/FAIL ở trên. Cần báo lại đội phụ trách mapping opta_id <-> thesport_id để rà soát riêng.`
  : 'Không phát hiện thesport_id nào bị lỗi mapping (không tồn tại trên hệ thống).';

const conclusionLines = [
  '',
  `1. PHẠM VI: Test toàn bộ avatar cầu thủ mới mua từ Opta/STATS cho 7 giải đấu (${leagueListStr}), tổng ${totalTeams} đội, ${totalPlayersScoped} player có thesport_id hợp lệ cần kiểm tra.`,
  '',
  '2. PHƯƠNG PHÁP: Lấy URL avatar thật (imageId) trực tiếp từ thuộc tính src trên DOM tại tab "Player" của từng trang đội trên uniscore.com (production, client-side rendering). Verify từng URL bằng HTTP HEAD, phân biệt ảnh thật (>5000 bytes) với 2 loại ảnh fallback đã xác định (Content-Length = 1270 bytes và 2269 bytes).',
  '',
  `3. KẾT QUẢ: ${fullyVerified.length}/${totalTeams} đội đã được verify đầy đủ. Trong số ${totalCheckedAll} player đã check thực tế qua HTTP: ${totalReal} player (${totalCheckedAll ? (totalReal/totalCheckedAll*100).toFixed(1) : 0}%) đã có avatar thật trên CDN img.uniscore.com. Còn ${totalFallback} player vẫn đang trả về ảnh fallback mặc định — chi tiết xem sheet "Player chưa có avatar". ${totalError} player gặp lỗi HTTP khi check.`,
  '',
  `4. ĐỘI KHÔNG XỬ LÝ ĐƯỢC: ${skipCount + notProcCount} đội (xem chi tiết sheet "Đội không xử lý được") — chủ yếu do trang team không có tab "Player" đầy đủ (có thể là đội trẻ/dự bị hoặc teamId resolve chưa chính xác) hoặc lỗi tải trang.`,
  '',
  `5. VẤN ĐỀ PHÁT SINH NGOÀI PHẠM VI AVATAR: ${invalidIdNote}`,
  '',
  `6. KẾT LUẬN: ${totalFallback === 0 && skipCount + notProcCount === 0 ? 'Việc đẩy avatar Opta mới lên CDN đã hoàn tất 100% cho toàn bộ phạm vi test.' : `Việc đẩy avatar Opta mới lên CDN đạt tỷ lệ thành công ${totalCheckedAll ? (totalReal/totalCheckedAll*100).toFixed(1) : 0}% trên số player đã check được. Đề nghị dev bổ sung avatar cho ${totalFallback} player còn fallback, kiểm tra lại ${skipCount + notProcCount} đội chưa xử lý được, và rà soát ${totalInvalidId} thesport_id bị lỗi mapping trước khi đóng task.`}`,
];
conclusionLines.forEach((line) => {
  const row = ws5.addRow([line]);
  row.getCell(1).alignment = { wrapText: true, vertical: 'top' };
  row.getCell(1).font = { size: 11 };
  if (line.match(/^\d\./)) row.getCell(1).font = { size: 11, bold: true };
  row.height = line ? 45 : 10;
});

const OUT = '/Users/thanhlieu/Documents/AutomationUnity/REPORT_Avatar_FullScope_7Leagues.xlsx';
await wb.xlsx.writeFile(OUT);
console.log('Exported:', OUT);
console.log('Summary:', JSON.stringify({
  totalTeams, fullyVerified: fullyVerified.length, skipCount, notProcCount,
  totalPlayersScoped, totalCheckedAll, totalReal, totalFallback, totalError, totalInvalidId,
}, null, 2));
