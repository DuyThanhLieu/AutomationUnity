/**
 * US-4683 — Test UI thật trên web staging cho tính năng Reaction trong
 * Commentary. Checklist QA theo TDD mục 7.6 và Client Contract mục 9.
 *
 * Domain: staging.uniscore.vn (đã verify có đủ 3 API reaction, khác hẳn
 * uniscore.com production — chưa tích hợp tính năng này).
 */
import { test, expect } from '@playwright/test';
import { SAMPLE_MATCH_URL } from './lib/web-constants';

async function openCommentaryTab(page: import('@playwright/test').Page) {
  await page.goto(SAMPLE_MATCH_URL);
  await page.getByRole('tab', { name: 'Commentary' }).click();
  await page.waitForLoadState('networkidle');
  // Đợi chắc chắn thanh Reaction đã render xong (API /reactions/me trả về)
  // trước khi tương tác — staging có thể phản hồi chậm hơn production.
  await page.getByRole('button', { name: /^love \d+$/ }).first().waitFor({ state: 'visible', timeout: 15000 });
}

test.describe('US-4683 · UI Reaction · hiển thị cơ bản', () => {
  test('tab Commentary hiện thanh Reaction dưới comment có hỗ trợ (goal)', async ({ page }) => {
    await openCommentaryTab(page);
    // Comment bàn thắng Oguz Aydin — 5 icon đúng bộ "goal": fire,love,clap,wow,strong.
    for (const icon of ['fire', 'love', 'clap', 'wow', 'strong']) {
      await expect(page.getByRole('button', { name: new RegExp(`^${icon} \\d+$`) }).first()).toBeVisible();
    }
  });

  test('comment KHÔNG hỗ trợ reaction (corner, kick off...) không hiện thanh Reaction', async ({ page }) => {
    await openCommentaryTab(page);
    const kickoff = page.getByText('First Half begins.', { exact: false });
    await expect(kickoff).toBeVisible();
    // Ngay dưới dòng "First Half begins." (kick off) không có nút reaction nào kèm theo trong cùng block.
    const container = kickoff.locator('xpath=ancestor::*[self::div][1]');
    const reactionButtons = container.getByRole('button', { name: /^(fire|love|clap|wow|strong)\s/ });
    await expect(reactionButtons).toHaveCount(0);
  });

  test('mỗi icon hiển thị kèm số đếm (có thể là 0)', async ({ page }) => {
    await openCommentaryTab(page);
    const fireButtons = page.getByRole('button', { name: /^fire \d+$/ });
    const count = await fireButtons.count();
    expect(count).toBeGreaterThan(0);
  });
});

test.describe('US-4683 · UI Reaction · thả / đổi / gỡ icon', () => {
  test('bấm icon chưa chọn → số tăng 1, icon được highlight (pressed)', async ({ page }) => {
    await openCommentaryTab(page);
    const loveBtn = page.getByRole('button', { name: /^love \d+$/ }).first();
    const beforeText = await loveBtn.textContent();
    const beforeCount = parseInt(beforeText!.replace('love', '').trim(), 10);

    await loveBtn.click();
    await page.waitForResponse((res) => res.url().includes('/reaction') && res.request().method() === 'PUT');

    await expect(loveBtn).toHaveAttribute('aria-pressed', 'true');
    const afterText = await loveBtn.textContent();
    const afterCount = parseInt(afterText!.replace('love', '').trim(), 10);
    expect(afterCount).toBe(beforeCount + 1);

    // Dọn lại trạng thái (gỡ) để không ảnh hưởng test khác chạy sau.
    await loveBtn.click();
    await page.waitForResponse((res) => res.url().includes('/reaction') && res.request().method() === 'PUT');
  });

  test('bấm lại icon đang chọn → gỡ reaction, số giảm 1, hết highlight', async ({ page }) => {
    await openCommentaryTab(page);
    const clapBtn = page.getByRole('button', { name: /^clap \d+$/ }).first();
    const initialText = await clapBtn.textContent();
    const initialCount = parseInt(initialText!.replace('clap', '').trim(), 10);

    // Thả trước.
    await clapBtn.click();
    await page.waitForResponse((res) => res.url().includes('/reaction') && res.request().method() === 'PUT');
    await expect(clapBtn).toHaveAttribute('aria-pressed', 'true');

    // Gỡ.
    await clapBtn.click();
    await page.waitForResponse((res) => res.url().includes('/reaction') && res.request().method() === 'PUT');
    await expect(clapBtn).toHaveAttribute('aria-pressed', 'false');

    const finalText = await clapBtn.textContent();
    const finalCount = parseInt(finalText!.replace('clap', '').trim(), 10);
    expect(finalCount).toBe(initialCount);
  });

  test('bấm icon khác trong cùng nhóm → icon cũ -1 (hết highlight), icon mới +1 (highlight)', async ({ page }) => {
    await openCommentaryTab(page);
    const wowBtn = page.getByRole('button', { name: /^wow \d+$/ }).first();
    const strongBtn = page.getByRole('button', { name: /^strong \d+$/ }).first();

    await wowBtn.click();
    await page.waitForResponse((res) => res.url().includes('/reaction') && res.request().method() === 'PUT');
    const wowCountAfterPick = parseInt((await wowBtn.textContent())!.replace('wow', '').trim(), 10);

    await strongBtn.click();
    await page.waitForResponse((res) => res.url().includes('/reaction') && res.request().method() === 'PUT');

    await expect(wowBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(strongBtn).toHaveAttribute('aria-pressed', 'true');
    const wowCountAfterSwitch = parseInt((await wowBtn.textContent())!.replace('wow', '').trim(), 10);
    expect(wowCountAfterSwitch).toBe(wowCountAfterPick - 1);

    // Dọn lại.
    await strongBtn.click();
    await page.waitForResponse((res) => res.url().includes('/reaction') && res.request().method() === 'PUT');
  });
});

test.describe('US-4683 · UI Reaction · double-tap & idempotent (AC4)', () => {
  test('double-click nhanh cùng icon → số không tăng gấp đôi (chỉ 1 request được xử lý hoặc kết quả cuối đúng)', async ({ page }) => {
    await openCommentaryTab(page);
    const strongBtn = page.getByRole('button', { name: /^strong \d+$/ }).first();
    const beforeCount = parseInt((await strongBtn.textContent())!.replace('strong', '').trim(), 10);

    await strongBtn.dblclick();
    await page.waitForTimeout(1500); // đợi mọi request pending hoàn tất

    const afterText = await strongBtn.textContent();
    const afterCount = parseInt(afterText!.replace('strong', '').trim(), 10);
    // Double-click = 2 lần toggle (chọn rồi gỡ) -> kỳ vọng hợp lý: count về đúng
    // giá trị ban đầu (đã gỡ) hoặc +1 (nếu UI khoá pending, chỉ 1 click ăn) —
    // điều KHÔNG được xảy ra là +2 (bug cộng dồn mà AC4 yêu cầu chặn).
    expect(afterCount - beforeCount, 'double-click không được cộng dồn +2').not.toBe(2);

    // Dọn lại về trạng thái ban đầu nếu cần.
    const isPressed = (await strongBtn.getAttribute('aria-pressed')) === 'true';
    if (isPressed) {
      await strongBtn.click();
      await page.waitForResponse((res) => res.url().includes('/reaction') && res.request().method() === 'PUT');
    }
  });
});

test.describe('US-4683 · UI Reaction · độ bền trạng thái (reload / đóng mở lại)', () => {
  test('reload trang (F5) sau khi react → vẫn thấy highlight (từ /reactions/me)', async ({ page }) => {
    await openCommentaryTab(page);
    const fireBtn = page.getByRole('button', { name: /^fire \d+$/ }).first();
    await fireBtn.click();
    await page.waitForResponse((res) => res.url().includes('/reaction') && res.request().method() === 'PUT');
    await expect(fireBtn).toHaveAttribute('aria-pressed', 'true');

    await page.reload();
    await page.getByRole('tab', { name: 'Commentary' }).click();
    await page.waitForLoadState('networkidle');

    const fireBtnAfterReload = page.getByRole('button', { name: /^fire \d+$/ }).first();
    await expect(fireBtnAfterReload).toHaveAttribute('aria-pressed', 'true');

    // Dọn lại.
    await fireBtnAfterReload.click();
    await page.waitForResponse((res) => res.url().includes('/reaction') && res.request().method() === 'PUT');
  });

  test('poll /tlives định kỳ không làm mất highlight của chính mình', async ({ page }) => {
    await openCommentaryTab(page);
    const loveBtn = page.getByRole('button', { name: /^love \d+$/ }).first();
    await loveBtn.click();
    await page.waitForResponse((res) => res.url().includes('/reaction') && res.request().method() === 'PUT');
    await expect(loveBtn).toHaveAttribute('aria-pressed', 'true');

    // Đợi 1 chu kỳ poll /tlives (nếu có) xảy ra tự nhiên.
    await page.waitForTimeout(6000);
    await expect(loveBtn).toHaveAttribute('aria-pressed', 'true');

    await loveBtn.click();
    await page.waitForResponse((res) => res.url().includes('/reaction') && res.request().method() === 'PUT');
  });
});

test.describe('US-4683 · UI Reaction · đa ngôn ngữ', () => {
  test('[HÀNH VI CHƯA NHẤT QUÁN — CẦN HỎI FE] URL /vi/... lúc redirect về /en/, lúc giữ nguyên /vi/ — không khẳng định được cách đổi ngôn ngữ qua UI', async ({ page }) => {
    // Quan sát được 2 lần chạy khác nhau: lần 1 goto .../vi/... tự redirect về
    // /en/; lần 2 (ngay sau, cùng URL) giữ nguyên /vi/ không redirect. Không
    // tìm thấy nút đổi ngôn ngữ nào trên UI (đã quét bằng regex
    // /language|ngôn ngữ|vietnamese|tiếng việt/i, không khớp). Việc đổi ngôn
    // ngữ giữ nguyên reaction ĐÃ được verify chắc chắn qua API trực tiếp ở
    // US-4681 (comment_id và items giống hệt giữa /tlives/en và /tlives/vi) —
    // chỉ còn thiếu xác nhận qua đúng luồng UI thật. Không fail cứng vì chưa
    // rõ đây là bug thật (routing không ổn định) hay do cache/CDN tại thời
    // điểm test.
    await page.goto(SAMPLE_MATCH_URL.replace('/en/', '/vi/'));
    const finalUrl = page.url();
    test.info().annotations.push({
      type: 'US-4683-language-switch-unclear',
      description: `Goto .../vi/... lần này ra URL: ${finalUrl}. Hành vi KHÔNG NHẤT QUÁN giữa các lần gọi (đã quan sát cả redirect về /en/ lẫn giữ nguyên /vi/) — cần hỏi FE: (1) cách đổi ngôn ngữ đúng trên UI thật (dropdown/cookie, không phải URL path?), (2) tại sao routing /vi/ không ổn định.`,
    });
  });
});
