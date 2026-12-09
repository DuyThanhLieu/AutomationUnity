/**
 * AUTO-CHECK trên APP IOS THẬT (qua Appium + XCUITest driver) — phát hiện
 * badge hiển thị RAW TRANSLATION KEY (vd "advancing_match", "division_1_final")
 * thay vì text đã dịch, trên màn Match Detail.
 *
 * BỐI CẢNH: đã xác nhận bug này KHÔNG xảy ra trên web (cả desktop và mobile
 * viewport đã test bằng Playwright, PASS 100%) — chỉ xảy ra trên app native
 * thật, theo 2 ảnh chụp màn hình user cung cấp. Vì Playwright không điều
 * khiển được app native, dùng Appium (driver XCUITest cho iOS) để tự động
 * hoá việc mở app thật, điều hướng tới Match Detail, và đọc text hiển thị.
 *
 * YÊU CẦU TRƯỚC KHI CHẠY:
 *   1. Xcode đầy đủ đã cài (không chỉ Command Line Tools).
 *   2. iPhone đã cắm qua USB, đã Trust máy tính, đã bật Developer Mode
 *      (Settings > Privacy & Security > Developer Mode, cần restart máy).
 *   3. Appium server đang chạy: `npx appium` (terminal riêng, để chạy nền).
 *   4. App Uniscore đã cài sẵn trên iPhone (qua TestFlight/App Store).
 *   5. Điền đúng UDID thiết bị vào biến DEVICE_UDID bên dưới — lấy UDID
 *      bằng lệnh: `xcrun xctrace list devices` (tìm dòng có tên máy thật,
 *      không phải Simulator).
 *
 * CHẠY:
 *   node tests/mobile-app-translation-bug/check-raw-key-badge.mjs
 */
import { remote } from 'webdriverio';

// ============================================================
// CẤU HÌNH — ĐIỀN TRƯỚC KHI CHẠY
// ============================================================
const DEVICE_UDID = 'ĐIỀN_UDID_IPHONE_VÀO_ĐÂY'; // lấy qua: xcrun xctrace list devices
const APP_BUNDLE_ID = 'ĐIỀN_BUNDLE_ID_APP_UNISCORE'; // lấy qua: ideviceinstaller -l (sau khi cài libimobiledevice) hoặc xem trong Xcode > Devices and Simulators > Installed Apps
const IOS_VERSION = '17.0'; // đổi theo đúng version iOS của máy, xem Settings > General > About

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
      platformName: 'iOS',
      'appium:automationName': 'XCUITest',
      'appium:udid': DEVICE_UDID,
      'appium:platformVersion': IOS_VERSION,
      'appium:bundleId': APP_BUNDLE_ID, // mở app đã cài sẵn, không cài lại
      'appium:noReset': true, // giữ nguyên trạng thái app (đã login, cache...)
      'appium:newCommandTimeout': 120,
    },
  });

  try {
    console.log('✅ Đã kết nối app thật qua Appium.');
    await driver.pause(3000); // chờ app load xong

    // In toàn bộ text hiển thị trên màn hình hiện tại để debug lần đầu —
    // giúp xác định chính xác accessibility id/class name của badge, vì
    // mỗi app có cấu trúc XCUIElement khác nhau, cần xem thực tế trước khi
    // viết selector chính xác.
    const pageSource = await driver.getPageSource();
    console.log('--- PAGE SOURCE (rút gọn 3000 ký tự đầu) ---');
    console.log(pageSource.slice(0, 3000));

    // Tìm mọi text element trên màn hình hiện tại (cách tổng quát, không
    // cần biết trước accessibility id cụ thể).
    const allTextElements = await driver.$$('//XCUIElementTypeStaticText');
    const texts = [];
    for (const el of allTextElements) {
      const text = await el.getText().catch(() => '');
      if (text) texts.push(text);
    }

    console.log(`\n📋 Tìm thấy ${texts.length} text element trên màn hình:`);
    texts.forEach((t) => console.log(`  - "${t}"`));

    const suspicious = texts.filter(looksLikeRawKey);
    console.log(`\n${suspicious.length > 0 ? '🔴 BUG PHÁT HIỆN' : '✅ Không phát hiện raw key'}: ${suspicious.join(', ')}`);

    // Chụp screenshot để lưu bằng chứng.
    await driver.saveScreenshot('./tests/mobile-app-translation-bug/screenshot-current-screen.png');
    console.log('📸 Đã lưu screenshot: screenshot-current-screen.png');
  } finally {
    await driver.deleteSession();
  }
}

main().catch((err) => {
  console.error('❌ Lỗi:', err.message);
  process.exit(1);
});
