/**
 * US-6377 — Case 403: PUT preference khi Admin đã TẮT multi-sport cho locale.
 *
 * Spec: 403 {"statusCode":403,"message":"Multi-sport is disabled for this locale","error":"Forbidden"}
 *
 * Flow: đăng nhập admin → tắt toggle cho locale US → gọi PUT → kỳ vọng 403 → BẬT LẠI nguyên trạng.
 * CẢNH BÁO: spec này thay đổi cấu hình admin thật trên staging. Luôn bật lại ở cuối,
 * kể cả khi test fail (dùng try/finally).
 *
 * Yêu cầu env:
 *   ADMIN_EMAIL, ADMIN_PASS      — tài khoản admin dashboard
 *   US6377_TOKEN, US6377_USER_ID — token user thường để gọi PUT
 */
import { test, expect, Page } from '@playwright/test';

const ADMIN_URL = 'https://staging-dashboard.uniscore.tv';
const API = 'https://opta-api.uniscore.vn';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || '';
const ADMIN_PASS = process.env.ADMIN_PASS || '';
const TOKEN = process.env.US6377_TOKEN || '';
const USER_ID = process.env.US6377_USER_ID || '';

async function loginAdmin(page: Page) {
  await page.goto(`${ADMIN_URL}/highlight`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  if (page.url().includes('/signin')) {
    await page.locator('input[type="email"], input[name="email"]').first().fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').first().fill(ADMIN_PASS);
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForTimeout(5000);
  }
}

/** Bật/tắt toggle multi-sport, trả về trạng thái trước khi đổi. */
async function setMultiSportEnabled(page: Page, enabled: boolean): Promise<boolean> {
  await page.goto(`${ADMIN_URL}/admin/multi-sport`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);

  const toggle = page.locator('input[type="checkbox"]').first();
  const before = await toggle.isChecked();
  if (before !== enabled) {
    await toggle.click({ force: true });
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: /^Save$/ }).click();
    await page.waitForTimeout(4000);
    // refresh cache để API nhận thay đổi ngay
    const refresh = page.getByRole('button', { name: /refresh cache/i });
    if (await refresh.count()) {
      await refresh.click();
      await page.waitForTimeout(3000);
    }
  }
  return before;
}

test.describe('US-6377 · 403 khi admin tắt multi-sport', () => {
  test.skip(!ADMIN_EMAIL || !ADMIN_PASS || !TOKEN || !USER_ID,
    'Cần ADMIN_EMAIL, ADMIN_PASS, US6377_TOKEN, US6377_USER_ID');

  // flow admin (login + save + refresh cache) chậm, cần timeout rộng
  test.setTimeout(180_000);

  test('403-01: admin tắt locale => GET admin_enabled=false, PUT trả 403', async ({ page, request }) => {
    await loginAdmin(page);
    let wasEnabled = true;

    try {
      wasEnabled = await setMultiSportEnabled(page, false);

      // GET phải phản ánh admin_enabled=false
      const get = await request.get(`${API}/api/v2/multi-sport?locale=US`);
      const getBody = await get.json();
      expect(get.status()).toBe(200);
      expect(getBody.data.admin_enabled, 'GET phải trả admin_enabled=false sau khi admin tắt').toBe(false);

      // PUT phải bị chặn 403
      const put = await request.put(`${API}/api/v2/multi-sport/preference?locale=US`, {
        headers: { 'Content-Type': 'application/json', 'access-token': TOKEN, 'user-id': USER_ID },
        data: { enabled: true, home_sports: ['football'], other_sports: [] },
      });
      const putBody = await put.json();
      expect(put.status(), `PUT phải trả 403, nhận ${put.status()}: ${JSON.stringify(putBody)}`).toBe(403);
      expect(putBody.statusCode).toBe(403);
      expect(putBody.message).toContain('Multi-sport is disabled for this locale');
      expect(putBody.error).toBe('Forbidden');
    } finally {
      // LUÔN khôi phục trạng thái ban đầu
      await setMultiSportEnabled(page, wasEnabled);
      const check = await request.get(`${API}/api/v2/multi-sport?locale=US`);
      const body = await check.json();
      console.log('Khôi phục admin_enabled =', body.data?.admin_enabled, '(ban đầu:', wasEnabled, ')');
    }
  });
});
