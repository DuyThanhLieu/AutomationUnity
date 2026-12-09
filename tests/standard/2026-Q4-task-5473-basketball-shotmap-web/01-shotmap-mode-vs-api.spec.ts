/**
 * US-5473 — [Web][Basketball][Match detail][Stats] Shotmap.
 * Jira comment (21/10/2026): yêu cầu bổ sung vùng "không có cú ném nào"
 * (màu xám, dấu "-") và thêm chú thích (legend). Xác nhận thêm của QA/PM:
 * màu xám CHỈ áp dụng cho vùng không có cú ném nào trong vùng đó
 * (attempted=0) — không áp dụng cho "có ném nhưng trượt hết" hay "% thấp".
 *
 * Verify UI thật trên staging.uniscore.vn so với API
 * GET /api/v2/basketball/event/{id}/shotmap, đối chiếu cả 3 chế độ hiển thị
 * dưới shotmap: Percentage (pct), Made/attempted (ratio), Points (points).
 *
 * Trận mẫu: Detroit Pistons vs Toronto Raptors, cq0afmx3s4zpw78 (đã kết
 * thúc 17/10, 129-125) — cùng fixture với US-5001.
 *
 * Dùng đúng data-testid nội bộ của component (xác nhận qua DOM thật
 * 22/10/2026), đáng tin cậy hơn đọc innerText theo thứ tự dòng:
 *   - [data-testid="bkb-shotmap-zone"][data-area="N"]: path SVG của vùng N,
 *     có data-empty="true" khi attempted=0, fill=màu xám "#adadad" khi đó.
 *   - [data-testid="bkb-shotmap-label"][data-area="N"]: text hiển thị của
 *     vùng N (giá trị thay đổi theo mode đang chọn).
 *   - button[aria-label="<tên đội>"] trong [data-testid="bkb-shotmap-team-toggle"]
 *     để chọn/detect đội đang active (aria-pressed="true").
 *
 * LƯU Ý QUAN TRỌNG: đội mặc định hiển thị khi mở Shotmap KHÔNG cố định — có
 * lần tải trang mặc định hiện home (Pistons), có lần hiện away (Raptors).
 * Mọi test PHẢI tự detect đội đang active rồi so với đúng dữ liệu API của
 * đội đó, không được giả định cố định.
 *
 * PHÁT HIỆN BUG THẬT (22/10/2026), xác nhận bằng DOM attribute, tái hiện ở
 * CẢ 2 ĐỘI: vùng có attempted=0 có data-empty="true" + fill xám (ĐÚNG), và
 * ở chế độ pct/ratio label hiện đúng "-". Nhưng ở chế độ "points", label vẫn
 * hiện "0" thay vì "-" — mâu thuẫn ngay trong cùng 1 ô giữa data-empty="true"
 * (nói "không ném quả nào") và label "0" (nói "ghi 0 điểm", dễ hiểu nhầm
 * thành "có ném nhưng toàn trượt"). Đây là lỗ hổng còn sót của yêu cầu Jira
 * "bổ sung vùng không có cú ném nào": đã làm đúng cho pct/ratio, bỏ sót points.
 */
import { test, expect } from '@playwright/test';

const MATCH_URL = 'https://staging.uniscore.vn/en/basketball/match/detroit-pistons-toronto-raptors/cq0afmx3s4zpw78';
const SHOTMAP_API = 'https://opta-api.uniscore.vn/api/v2/basketball/event/cq0afmx3s4zpw78/shotmap';
const HOME_TEAM_NAME = 'Detroit Pistons';
const AWAY_TEAM_NAME = 'Toronto Raptors';

async function fetchShotmapApi(page: import('@playwright/test').Page) {
  return page.evaluate(async (url) => {
    const r = await fetch(url);
    return r.json();
  }, SHOTMAP_API);
}

async function openShotmap(page: import('@playwright/test').Page) {
  await page.goto(MATCH_URL);
  await page.getByRole('tab', { name: 'Stats' }).click();
  await page.locator('[data-testid="bkb-shotmap"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
}

function shotmap(page: import('@playwright/test').Page) {
  return page.locator('[data-testid="bkb-shotmap"]');
}

/** Đội mặc định hiển thị khi mở Shotmap KHÔNG cố định — luôn detect thật qua aria-pressed. */
async function getActiveTeamAreas(page: import('@playwright/test').Page, api: any): Promise<any[]> {
  const homeButton = shotmap(page).locator(`button[aria-label="${HOME_TEAM_NAME}"]`);
  const isHomeActive = (await homeButton.getAttribute('aria-pressed')) === 'true';
  return api.data[isHomeActive ? 'home' : 'away'].by_period.ALL.areas;
}

/** Đọc toàn bộ 9 vùng từ DOM thật (data-testid chuẩn của component), kèm cờ data-empty. */
async function readZones(page: import('@playwright/test').Page) {
  return shotmap(page).evaluate((el) => {
    const zones = Array.from(el.querySelectorAll('[data-testid="bkb-shotmap-zone"]'));
    const labels = Array.from(el.querySelectorAll('[data-testid="bkb-shotmap-label"]'));
    return zones.map((z) => {
      const area = Number(z.getAttribute('data-area'));
      const label = labels.find((l) => l.getAttribute('data-area') === String(area));
      return {
        area,
        empty: z.getAttribute('data-empty') === 'true',
        fill: z.getAttribute('fill'),
        labelText: label ? label.textContent : null,
      };
    });
  });
}

test.describe('US-5473 · Shotmap · đối chiếu UI với API', () => {
  test('chế độ Percentage khớp chính xác pct của API cho đội đang hiển thị (tự detect, không giả định home/away)', async ({ page }) => {
    await openShotmap(page);
    const api = await fetchShotmapApi(page);
    const areas = await getActiveTeamAreas(page, api);
    const zones = await readZones(page);

    expect(zones.length).toBe(9);
    for (const zone of zones) {
      const area = areas.find((a: any) => a.area === zone.area);
      const expected = area.pct === null ? '-' : `${area.pct}%`;
      expect(zone.labelText, `area ${zone.area}`).toBe(expected);
    }
  });

  test('chế độ Made/attempted khớp chính xác made/attempted của API', async ({ page }) => {
    await openShotmap(page);
    const api = await fetchShotmapApi(page);
    const areas = await getActiveTeamAreas(page, api);

    await page.locator('button[data-testid="bkb-shotmap-mode"][data-mode="ratio"]').click();
    const zones = await readZones(page);
    for (const zone of zones) {
      const area = areas.find((a: any) => a.area === zone.area);
      const expected = area.attempted === 0 ? '-' : `${area.made}/${area.attempted}`;
      expect(zone.labelText, `area ${zone.area}`).toBe(expected);
    }
  });

  test('vùng data-empty="true" luôn có màu xám #adadad, đúng theo yêu cầu "màu xám chỉ áp dụng cho vùng không có cú ném"', async ({ page }) => {
    await openShotmap(page);
    const api = await fetchShotmapApi(page);
    const areas = await getActiveTeamAreas(page, api);
    const zones = await readZones(page);

    for (const zone of zones) {
      const area = areas.find((a: any) => a.area === zone.area);
      expect(zone.empty, `area ${zone.area}: data-empty phải khớp attempted===0`).toBe(area.attempted === 0);
      if (zone.empty) {
        expect(zone.fill, `area ${zone.area} (no shots) phải có màu xám`).toBe('#adadad');
      } else {
        expect(zone.fill, `area ${zone.area} (có cú ném) KHÔNG được dùng màu xám no-shots`).not.toBe('#adadad');
      }
    }
  });

  test('[BUG XÁC NHẬN] chế độ Points: vùng data-empty="true" (màu xám đúng) nhưng label SAI hiện "0" thay vì "-"', async ({ page }) => {
    await openShotmap(page);
    const api = await fetchShotmapApi(page);
    const areas = await getActiveTeamAreas(page, api);

    const noShotArea = areas.find((a: any) => a.attempted === 0);
    test.skip(!noShotArea, 'Đội đang hiển thị không có vùng "no shots" nào để test case này có ý nghĩa');

    await page.locator('button[data-testid="bkb-shotmap-mode"][data-mode="points"]').click();
    const zones = await readZones(page);
    const zone = zones.find((z) => z.area === noShotArea.area)!;

    // Xác nhận chắc chắn đang đúng vùng no-shots (data-empty + màu xám), để
    // chứng minh rõ: nền/flag đúng, chỉ label sai — không phải do nhầm vùng.
    expect(zone.empty, `area ${zone.area} phải có data-empty=true`).toBe(true);
    expect(zone.fill, `area ${zone.area} phải có màu xám`).toBe('#adadad');

    test.info().annotations.push({
      type: 'US-5473-points-mode-no-shots-bug',
      description:
        `Area ${zone.area} có data-empty="true" và fill="#adadad" (ĐÚNG, màu xám no-shots), ` +
        `nhưng label hiển thị "${zone.labelText}" ở chế độ Points — ĐÚNG phải là "-" giống chế ` +
        `độ pct/ratio, không phải "${zone.labelText}". Component đã tính đúng cờ data-empty nhưng ` +
        `không dùng lại cờ đó khi render label ở chế độ points, gây mâu thuẫn ngay trong cùng 1 ô.`,
    });

    // Fail có chủ đích để không bị quên — đây là bug thật, không phải giả định sai.
    expect(zone.labelText, 'Xem annotation ở trên: bug đã xác nhận ở chế độ Points').toBe('-');
  });

  test('mọi vùng có attempted > 0 ở chế độ Points khớp đúng points của API (không bị lỗi ở các ô khác)', async ({ page }) => {
    await openShotmap(page);
    const api = await fetchShotmapApi(page);
    const areas = await getActiveTeamAreas(page, api);

    await page.locator('button[data-testid="bkb-shotmap-mode"][data-mode="points"]').click();
    const zones = await readZones(page);
    for (const zone of zones) {
      const area = areas.find((a: any) => a.area === zone.area);
      if (area.attempted > 0) {
        expect(zone.labelText, `area ${zone.area} (attempted=${area.attempted})`).toBe(String(area.points));
      }
    }
  });

  test('legend hiển thị đủ 3 dòng chú thích theo yêu cầu Jira', async ({ page }) => {
    await openShotmap(page);
    const text = await shotmap(page).innerText();
    expect(text).toContain('The colors represent the teams shooting percentage compared to the league average by each area.');
    expect(text).toContain('No shots taken');
    expect(text).toContain('Tap image or side icon to swap values');
  });

  test('toggle đổi đội (home/away) đổi đúng dữ liệu hiển thị, bất kể đội nào mặc định active trước', async ({ page }) => {
    await openShotmap(page);
    const api = await fetchShotmapApi(page);
    const beforeAreas = await getActiveTeamAreas(page, api);

    const homeButton = shotmap(page).locator(`button[aria-label="${HOME_TEAM_NAME}"]`);
    const awayButton = shotmap(page).locator(`button[aria-label="${AWAY_TEAM_NAME}"]`);
    const isHomeActive = (await homeButton.getAttribute('aria-pressed')) === 'true';
    await (isHomeActive ? awayButton : homeButton).click();
    await page.waitForTimeout(300);

    const afterAreas = await getActiveTeamAreas(page, api);
    expect(afterAreas, 'sau khi bấm toggle phải đổi sang đội khác (areas khác hẳn)').not.toEqual(beforeAreas);

    const zones = await readZones(page);
    for (const zone of zones) {
      const area = afterAreas.find((a: any) => a.area === zone.area);
      const expected = area.pct === null ? '-' : `${area.pct}%`;
      expect(zone.labelText, `area ${zone.area} sau khi đổi đội`).toBe(expected);
    }
  });
});
