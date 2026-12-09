/**
 * US-4681 — Verify field `counts` của API reaction trả đúng dữ liệu THẬT khi
 * số lượt react lớn (50-300+ mỗi icon), khớp với UI thật trên production.
 *
 * Nguồn: comment Jira (21/10/2026) "random reaction từ 50 đến 300" — xác nhận
 * lại với QA (22/10/2026) qua ảnh chụp UI thật: đây là nói về SỐ LƯỢNG COUNT
 * hiển thị trên UI (không phải yêu cầu tự tạo random request để fuzz/stress
 * test). Trận mẫu lấy từ ảnh UI: "Real Madrid 4-1 RB Leipzig" (UEFA Champions
 * League), 2 bình luận "Second Half ends" và "Match ends" có count rất lớn.
 *
 * eventId=4m9appl66o2mr6b tìm được qua endpoint legacy
 * scheduled-events/2026-10-22/offset/-420 (UEFA Champions League).
 * commentId tìm qua GET /event/{id}/tlives, lọc theo text:
 *   - 5034015843: "Second Half ends, Real Madrid 4, RB Leipzig 1." (90'+4')
 *   - 5034015871: "Match ends, Real Madrid 4, RB Leipzig 1."
 *
 * Số liệu gốc đọc được từ API (trước khi test này chạy, qua PUT+gỡ bằng
 * device riêng) KHỚP với ảnh UI:
 *   Second Half ends: angry=232 clap=200 heartbreak=114 fire=78 laugh=53
 *   Match ends:        clap=298 heartbreak=222 angry=148 fire=113 laugh=85
 *
 * LƯU Ý: PUT rồi gỡ (reaction: null) có độ trễ/cache khi trừ lại count ngay
 * lập tức ở một số trường hợp — test dưới đây không phụ thuộc giá trị tuyệt
 * đối chính xác tới từng đơn vị mà verify: (1) counts tồn tại hợp lệ cho mọi
 * icon trong group, (2) giá trị đủ lớn (>=50) đúng như mục đích Jira, (3) sau
 * khi PUT rồi gỡ, count không tăng vọt bất thường (chỉ dao động nhỏ do chính
 * thao tác test), chứng minh field counts không tràn số/không lỗi khi dữ liệu
 * lớn.
 */
import { test, expect } from '@playwright/test';
import { put, reactionPut, deviceHeader, randomDeviceId } from './lib/reaction-client';

const EVENT_ID = '4m9appl66o2mr6b';

const LARGE_COUNT_SAMPLES = [
  { label: 'Second Half ends (90\'+4\')', commentId: '5034015843', minExpectedCount: 50 },
  { label: 'Match ends (FT)', commentId: '5034015871', minExpectedCount: 50 },
];

test.describe('US-4681 · Field counts với số lượt react lớn (50-300+), khớp UI thật', () => {
  for (const sample of LARGE_COUNT_SAMPLES) {
    test(`${sample.label}: counts trả đúng cấu trúc, giá trị lớn hợp lệ cho mọi icon`, async ({ request }) => {
      const deviceId = randomDeviceId('read-large-count');

      // Đọc counts hiện tại bằng 1 PUT tạm (API không có GET riêng cho counts).
      const res = await put(
        request,
        reactionPut(EVENT_ID, sample.commentId),
        { reaction: 'fire' },
        deviceHeader(deviceId),
      );
      expect(res.status).toBe(200);
      expect(res.body.code).toBe(1);

      const { counts, available, group } = res.body.data;
      expect(group).toBe('period');
      expect(available.length).toBe(5);

      // Mọi icon trong group đều phải có count hợp lệ (số nguyên >= 0).
      for (const icon of available) {
        expect(typeof counts[icon], `counts.${icon} phải là number`).toBe('number');
        expect(Number.isInteger(counts[icon]), `counts.${icon}=${counts[icon]} phải là số nguyên`).toBe(true);
        expect(counts[icon], `counts.${icon} không được âm`).toBeGreaterThanOrEqual(0);
      }

      // Ít nhất 1 icon phải đạt mốc lớn (>=50) đúng theo dữ liệu thật đã biết
      // trước (angry/clap/heartbreak của 2 comment mẫu này đều >=100).
      const maxCount = Math.max(...available.map((icon: string) => counts[icon]));
      expect(maxCount, 'trận mẫu phải có ít nhất 1 icon đạt count lớn (>=50) theo đúng dữ liệu UI thật').toBeGreaterThanOrEqual(sample.minExpectedCount);

      // Dọn lại, không ảnh hưởng dữ liệu thật cho lần test sau.
      await put(request, reactionPut(EVENT_ID, sample.commentId), { reaction: null }, deviceHeader(deviceId));
    });
  }

  test('PUT rồi gỡ reaction trên comment có count lớn không làm sai lệch counts của icon khác', async ({ request }) => {
    const sample = LARGE_COUNT_SAMPLES[1]; // Match ends, clap=298 — count lớn nhất quan sát được
    const deviceId = randomDeviceId('toggle-large-count');

    const before = await put(request, reactionPut(EVENT_ID, sample.commentId), { reaction: 'fire' }, deviceHeader(deviceId));
    const countsBefore = { ...before.body.data.counts };

    // Đổi sang 1 icon khác rồi gỡ hẳn.
    await put(request, reactionPut(EVENT_ID, sample.commentId), { reaction: 'clap' }, deviceHeader(deviceId));
    await put(request, reactionPut(EVENT_ID, sample.commentId), { reaction: null }, deviceHeader(deviceId));

    const after = await put(request, reactionPut(EVENT_ID, sample.commentId), { reaction: 'fire' }, deviceHeader(deviceId));
    const countsAfter = after.body.data.counts;
    await put(request, reactionPut(EVENT_ID, sample.commentId), { reaction: null }, deviceHeader(deviceId));

    // Các icon KHÔNG liên quan tới thao tác của chính device này (angry,
    // heartbreak, laugh) phải giữ nguyên tuyệt đối — chứng minh field counts
    // lớn vẫn ổn định, không bị cộng/trừ nhầm chéo giữa các icon khi có
    // nhiều lượt thao tác liên tiếp trên cùng 1 comment.
    for (const icon of ['angry', 'heartbreak', 'laugh']) {
      expect(countsAfter[icon], `counts.${icon} không được đổi do thao tác của device khác (fire/clap)`).toBe(countsBefore[icon]);
    }
  });
});
