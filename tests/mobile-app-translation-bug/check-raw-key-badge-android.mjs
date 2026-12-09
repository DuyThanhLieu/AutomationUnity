/**
 * AUTO-CHECK trên APP ANDROID THẬT/EMULATOR (qua Appium + UiAutomator2
 * driver) — phát hiện badge hiển thị RAW TRANSLATION KEY (vd
 * "advancing_match", "division_1_final") thay vì text đã dịch, trên màn
 * Match Detail.
 *
 * BỐI CẢNH: đã xác nhận bug này KHÔNG xảy ra trên web (cả desktop và mobile
 * viewport đã test bằng Playwright, PASS 100%) — chỉ xảy ra trên app native
 * thật, theo 2 ảnh chụp màn hình user cung cấp. Dùng Appium (driver
 * UiAutomator2 cho Android) để tự động mở app thật, điều hướng tới Match
 * Detail, và đọc text hiển thị trên màn hình.
 *
 * YÊU CẦU TRƯỚC KHI CHẠY:
 *   1. Android Studio + SDK đã cài (xác nhận có sẵn).
 *   2. Emulator đang chạy (hoặc thiết bị thật qua `adb devices` thấy status
 *      "device", không phải "unauthorized").
 *   3. App Uniscore đã cài sẵn trên emulator/thiết bị (qua Play Store).
 *   4. Appium server đang chạy: `npx appium` (terminal riêng, để chạy nền).
 *   5. Điền đúng APP_PACKAGE (và APP_ACTIVITY nếu cần) — lấy qua:
 *      `adb shell pm list packages | grep -i uniscore` để tìm package name
 *      chính xác sau khi đã cài app.
 *
 * CHẠY:
 *   node tests/mobile-app-translation-bug/check-raw-key-badge-android.mjs
 */
import { remote } from 'webdriverio';

// ============================================================
// CẤU HÌNH — ĐIỀN TRƯỚC KHI CHẠY (sau khi cài app xong)
// ============================================================
const APP_PACKAGE = 'com.unity.uniscore';
const DEVICE_NAME = 'emulator-5554'; // lấy qua `adb devices`, hoặc tên thiết bị thật

function looksLikeRawKey(text) {
  if (!text) return false;
  const trimmed = text.trim();
  return /^[a-z0-9_]+$/.test(trimmed) && trimmed.includes('_');
}

async function main() {
  const driver = await remote({
    protocol: 'http',
    hostname: 'localhost',
    port: 4723,
    path: '/',
    capabilities: {
      platformName: 'Android',
      'appium:automationName': 'UiAutomator2',
      'appium:deviceName': DEVICE_NAME,
      'appium:appPackage': APP_PACKAGE,
      'appium:appActivity': '.MainActivity', // thử mặc định trước, có thể cần đổi — xem log lỗi nếu sai
      'appium:noReset': true, // giữ nguyên trạng thái app (đã login, cache...)
      'appium:newCommandTimeout': 180,
      'appium:autoGrantPermissions': true,
    },
  });

  try {
    console.log('✅ Đã kết nối app thật qua Appium.');
    await driver.pause(4000); // chờ app load xong

    // Bước 1 — chụp màn hình hiện tại + in page source để debug lần đầu.
    // Mỗi app có cấu trúc UI khác nhau, cần xem thực tế trước khi viết
    // selector điều hướng chính xác (tìm thanh search, tên giải, tên trận...).
    await driver.saveScreenshot('./tests/mobile-app-translation-bug/screenshot-01-home.png');
    console.log('📸 Đã lưu: screenshot-01-home.png');

    const pageSource = await driver.getPageSource();
    console.log('--- PAGE SOURCE (rút gọn 3000 ký tự đầu) ---');
    console.log(pageSource.slice(0, 3000));

    // Bước 2 — thu thập mọi text hiển thị trên màn hình hiện tại (cách
    // tổng quát, dùng được ngay cả khi chưa biết accessibility id cụ thể).
    const allTextViews = await driver.$$('//android.widget.TextView');
    const texts = [];
    for (const el of allTextViews) {
      const text = await el.getText().catch(() => '');
      if (text) texts.push(text);
    }

    console.log(`\n📋 Tìm thấy ${texts.length} text element trên màn hình hiện tại:`);
    texts.forEach((t) => console.log(`  - "${t}"`));

    const suspicious = texts.filter(looksLikeRawKey);
    console.log(`\n${suspicious.length > 0 ? '🔴 BUG PHÁT HIỆN NGAY MÀN HÌNH ĐẦU' : 'ℹ️ Chưa thấy raw key ở màn hình home — cần điều hướng tới Match Detail (xem bước 3, cần tự bổ sung selector sau khi xem page source ở trên)'}: ${suspicious.join(', ')}`);
  } finally {
    await driver.deleteSession();
  }
}

main().catch((err) => {
  console.error('❌ Lỗi:', err.message);
  process.exit(1);
});
