require('dotenv').config();
const { Bot } = require('node-telegram-bot-api');
const { run } = require('node-telegram-bot-api/node');
const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const ExcelJS = require('exceljs');

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  console.error('Thiếu TELEGRAM_BOT_TOKEN trong file .env');
  process.exit(1);
}

const REPO_ROOT = path.resolve(__dirname, '..');
const TONG_HOP_XLSX = path.join(REPO_ROOT, 'tests/standard/2026-Q3-task-4795-home-matches/results/US-4795-tong-hop.xlsx');
const WORKFLOW_FILE = 'us-4795-home-matches-daily.yml';

const bot = new Bot(token);

const REMIND_MESSAGE = 'Mọi người tập trung làm việc nha! 💪';

bot.command('remind', (ctx) => ctx.reply(REMIND_MESSAGE));

// ============================================================================
// /chaylai — trigger lại workflow US-4795 daily check từ xa qua gh CLI, không
// cần vào GitHub/terminal để bấm "Run workflow" thủ công.
// ============================================================================
bot.command('chaylai', async (ctx) => {
  await ctx.reply('⏳ Đang trigger chạy lại test US-4795 trên GitHub Actions...');
  execFile('gh', ['workflow', 'run', WORKFLOW_FILE], { cwd: REPO_ROOT }, (err, stdout, stderr) => {
    if (err) {
      ctx.reply(`❌ Không trigger được: ${stderr || err.message}`);
      return;
    }
    ctx.reply('✅ Đã trigger chạy lại. Xem tiến độ: gh run list, hoặc chờ bot tự báo khi xong (daily workflow tự gửi Telegram).');
  });
});

// ============================================================================
// /bug — đọc trực tiếp sheet "Bug" trong US-4795-tong-hop.xlsx, trả về danh
// sách bug CÒN HIỆU LỰC để xem nhanh mà không cần mở file Excel.
// ============================================================================
async function readOpenBugs() {
  if (!fs.existsSync(TONG_HOP_XLSX)) return null;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(TONG_HOP_XLSX);
  const sheet = wb.getWorksheet('Bug');
  if (!sheet) return null;
  const bugs = [];
  sheet.eachRow((row, idx) => {
    if (idx === 1) return;
    const status = String(row.getCell(2).value || '');
    if (!status.includes('Còn hiệu lực')) return;
    bugs.push({
      no: row.getCell(1).value,
      title: String(row.getCell(3).value || ''),
      severity: String(row.getCell(4).value || ''),
      endpoint: String(row.getCell(5).value || ''),
    });
  });
  return bugs;
}

bot.command('bug', async (ctx) => {
  try {
    const bugs = await readOpenBugs();
    if (!bugs) {
      await ctx.reply(`❌ Không tìm thấy file ${path.basename(TONG_HOP_XLSX)} — chạy build-summary.mjs trước.`);
      return;
    }
    if (bugs.length === 0) {
      await ctx.reply('✅ Hiện không có bug nào còn hiệu lực.');
      return;
    }
    const lines = [`🐞 <b>${bugs.length} bug còn hiệu lực (US-4795)</b>`, ''];
    for (const b of bugs) lines.push(`#${b.no} [${b.severity}] ${b.title} (${b.endpoint})`);
    await ctx.reply(lines.join('\n'), { parse_mode: 'HTML' });
  } catch (e) {
    await ctx.reply(`❌ Lỗi đọc file bug: ${e.message}`);
  }
});

// ============================================================================
// /report — xem nhanh kết quả lần chạy workflow GẦN NHẤT (pass/fail/conclusion)
// qua gh CLI, không cần đợi tin nhắn tự động buổi sáng.
// ============================================================================
bot.command('report', (ctx) => {
  execFile(
    'gh',
    ['run', 'list', '--workflow', WORKFLOW_FILE, '--limit', '1', '--json', 'status,conclusion,createdAt,event,databaseId,url'],
    { cwd: REPO_ROOT },
    (err, stdout, stderr) => {
      if (err) {
        ctx.reply(`❌ Không lấy được report: ${stderr || err.message}`);
        return;
      }
      const runs = JSON.parse(stdout);
      if (!runs.length) {
        ctx.reply('Chưa có lần chạy nào.');
        return;
      }
      const r = runs[0];
      const icon = r.conclusion === 'success' ? '✅' : r.status !== 'completed' ? '⏳' : '⚠️';
      ctx.reply(
        `${icon} <b>Lần chạy gần nhất</b> (${r.event})\n` +
          `Thời gian: ${new Date(r.createdAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}\n` +
          `Trạng thái: ${r.status} / ${r.conclusion || '(đang chạy)'}\n` +
          `Chi tiết: ${r.url}`,
        { parse_mode: 'HTML' }
      );
    }
  );
});

// ============================================================================
// /hoi <câu hỏi> — hỏi đáp AI (Google Gemini, free tier — không cần thẻ thanh
// toán, lấy key tại aistudio.google.com/apikey) dựa trên nội dung
// US-4795-tong-hop.xlsx (sheet Bug) làm ngữ cảnh, giống lệnh /hoi của @nysado_bot.
// ============================================================================
async function askGemini(question, context) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('Thiếu GEMINI_API_KEY trong .env (lấy free tại aistudio.google.com/apikey)');
  const model = 'gemini-3.8-flash';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [
          {
            text:
              'Bạn là trợ lý QA trả lời câu hỏi về các bug trong task US-4795 (trang Home UniScore). ' +
              'Chỉ dựa trên dữ liệu bug được cung cấp, trả lời ngắn gọn bằng tiếng Việt. ' +
              'Nếu câu hỏi không liên quan tới dữ liệu này, nói rõ là không có thông tin.',
          },
        ],
      },
      contents: [{ parts: [{ text: `Dữ liệu bug hiện có:\n${context}\n\nCâu hỏi: ${question}` }] }],
      generationConfig: { maxOutputTokens: 500 },
    }),
  });
  if (!res.ok) throw new Error(`Gemini trả lỗi HTTP ${res.status}: ${await res.text()}`);
  const json = await res.json();
  return json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '(không có phản hồi)';
}

bot.command('hoi', async (ctx) => {
  const question = (ctx.message?.text || '').replace(/^\/hoi(@\w+)?\s*/, '').trim();
  if (!question) {
    await ctx.reply('Dùng: /hoi <câu hỏi> — ví dụ: /hoi bug nào mức độ cao nhất?');
    return;
  }
  try {
    const bugs = await readOpenBugs();
    const context = bugs && bugs.length
      ? bugs.map((b) => `#${b.no} [${b.severity}] ${b.title} (${b.endpoint})`).join('\n')
      : '(không có bug nào còn hiệu lực)';
    await ctx.reply('🤔 Đang hỏi AI...');
    const answer = await askGemini(question, context);
    await ctx.reply(answer);
  } catch (e) {
    await ctx.reply(`❌ ${e.message}`);
  }
});

bot.catch((err) => console.error('Bot error:', err));

console.log('Bot đang chạy. Lệnh hỗ trợ: /remind, /chaylai, /bug, /report, /hoi <câu hỏi>');
run(bot);
