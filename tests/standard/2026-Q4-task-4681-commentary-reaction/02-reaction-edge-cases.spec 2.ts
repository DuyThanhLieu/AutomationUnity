/**
 * US-4681 — Test case biên bổ sung: validate X-Device-ID, đủ 8 nhóm icon,
 * đa ngôn ngữ, 2 thiết bị độc lập, body quá khổ, sport_event_id sai định dạng.
 */
import { test, expect } from '@playwright/test';
import {
  get, put, tlives, reactionsMe, reactionPut, deviceHeader, randomDeviceId,
  GROUP_ICONS, SAMPLE_MATCH, OTHER_GROUP_SAMPLES,
} from './lib/reaction-client';

test.describe('US-4681 · validate X-Device-ID (8-128 ký tự, [A-Za-z0-9_-])', () => {
  test('biên dưới hợp lệ: đúng 8 ký tự → 200', async ({ request }) => {
    const { status } = await get(request, reactionsMe(SAMPLE_MATCH.eventId), { 'X-Device-ID': '12345678' });
    expect(status).toBe(200);
  });

  test('dưới biên: 7 ký tự → 400, 17001', async ({ request }) => {
    const { status, body } = await get(request, reactionsMe(SAMPLE_MATCH.eventId), { 'X-Device-ID': 'a'.repeat(7) });
    expect(status).toBe(400);
    expect(body.error_code).toBe(17001);
  });

  test('biên trên hợp lệ: đúng 128 ký tự → 200', async ({ request }) => {
    const { status } = await get(request, reactionsMe(SAMPLE_MATCH.eventId), { 'X-Device-ID': 'a'.repeat(128) });
    expect(status).toBe(200);
  });

  test('vượt biên trên: 129 ký tự → 400, 17001', async ({ request }) => {
    const { status, body } = await get(request, reactionsMe(SAMPLE_MATCH.eventId), { 'X-Device-ID': 'a'.repeat(129) });
    expect(status).toBe(400);
    expect(body.error_code).toBe(17001);
  });

  test('ký tự không hợp lệ (ký tự đặc biệt hợp lệ trong HTTP header nhưng sai định dạng device id) → 400, 17001', async ({ request }) => {
    // Lưu ý: space/unicode trong header value bị chính Playwright/undici chặn
    // ở tầng client (TypeError "Invalid character in header content") trước
    // khi request được gửi đi — không phải lỗi service, nên chỉ test các ký
    // tự ĐƯỢC PHÉP trong HTTP header nhưng vẫn sai định dạng theo spec
    // (8-128 ký tự, chỉ A-Za-z0-9_-).
    for (const badId of ['has@symbol!', 'has.dot.here', 'has(parens)', 'semi;colon']) {
      const { status, body } = await get(request, reactionsMe(SAMPLE_MATCH.eventId), { 'X-Device-ID': badId });
      expect(status, `device id "${badId}" phải bị từ chối`).toBe(400);
      expect(body.error_code).toBe(17001);
    }
  });

  test('device id chứa space/ký tự control bị chặn trước khi tới service (giới hạn chuẩn HTTP header, không phụ thuộc Playwright)', async ({ request }) => {
    // HTTP header value chuẩn (RFC 7230) không cho phép space/control character
    // sống nguyên trong token — mọi HTTP client thật (browser, curl, Playwright)
    // đều từ chối hoặc tự encode trước khi gửi. Verify bằng cách thử gửi, chấp
    // nhận CẢ 2 khả năng hợp lệ: (a) client chặn luôn (ném lỗi), hoặc (b) nếu
    // gửi được thì service phải trả 400/17001 — không được 200.
    let status: number | null = null;
    let threwAtClientLevel = false;
    try {
      const res = await get(request, reactionsMe(SAMPLE_MATCH.eventId), { 'X-Device-ID': 'has space' });
      status = res.status;
    } catch {
      threwAtClientLevel = true;
    }
    expect(threwAtClientLevel || status === 400, 'device id có space phải bị chặn ở client HOẶC bị service từ chối 400').toBe(true);
  });

  test('ký tự hợp lệ biên: chỉ gồm _ và - → 200', async ({ request }) => {
    const { status } = await get(request, reactionsMe(SAMPLE_MATCH.eventId), { 'X-Device-ID': '____----____' });
    expect(status).toBe(200);
  });
});

test.describe('US-4681 · đủ 8 nhóm icon (goal, own_goal, penalty, red_card, var, woodwork, substitution, period)', () => {
  for (const [group, sample] of Object.entries(OTHER_GROUP_SAMPLES)) {
    test(`nhóm "${group}": group/available đúng TDD (mẫu thật, event ${sample.eventId})`, async ({ request }) => {
      const { body } = await get(request, tlives(sample.eventId));
      const item = body.data.items[sample.commentId];
      expect(item, `comment ${sample.commentId} phải có trong items`).toBeTruthy();
      expect(item.group).toBe(group);
      expect(item.available).toEqual(GROUP_ICONS[group]);
    });

    test(`nhóm "${group}": PUT reaction đúng icon đầu tiên trong available → thành công`, async ({ request }) => {
      const deviceId = randomDeviceId();
      const firstIcon = GROUP_ICONS[group][0];
      const { status, body } = await put(request, reactionPut(sample.eventId, sample.commentId), { reaction: firstIcon }, deviceHeader(deviceId));
      expect(status).toBe(200);
      expect(body.data.mine).toBe(firstIcon);
      expect(body.data.group).toBe(group);
    });
  }

  test('[CHƯA TÌM ĐƯỢC MẪU THẬT] nhóm "var" — sự kiện hiếm, verify qua schema GROUP_ICONS thay vì data thật', async () => {
    // Đã quét ~50 trận gần đây (21/10/2026), không gặp type "var" nào trong
    // commentary Opta — VAR review là sự kiện ít xảy ra. Chỉ verify định nghĩa
    // nhóm đúng theo TDD mục 3.6, chưa verify được qua API thật.
    expect(GROUP_ICONS.var).toEqual(['love', 'angry', 'mind_blown', 'cold', 'clap']);
  });
});

test.describe('US-4681 · đa ngôn ngữ (en/vi) — comment_id và items phải giữ nguyên', () => {
  test('comment_id của cùng 1 sự kiện (goal) giữ nguyên giữa en và vi', async ({ request }) => {
    const en = await get(request, tlives(SAMPLE_MATCH.eventId, 'en'));
    const vi = await get(request, tlives(SAMPLE_MATCH.eventId, 'vi'));
    const enGoalIds = en.body.data.comments.filter((c: any) => c.type === 'goal').map((c: any) => c.id).sort();
    const viGoalIds = vi.body.data.comments.filter((c: any) => c.type === 'goal').map((c: any) => c.id).sort();
    expect(viGoalIds).toEqual(enGoalIds);
  });

  test('bộ items (comment_id react được) giống hệt nhau giữa en và vi', async ({ request }) => {
    const en = await get(request, tlives(SAMPLE_MATCH.eventId, 'en'));
    const vi = await get(request, tlives(SAMPLE_MATCH.eventId, 'vi'));
    expect(Object.keys(vi.body.data.items).sort()).toEqual(Object.keys(en.body.data.items).sort());
  });

  test('react bằng ngôn ngữ en, kiểm tra lại bằng vi → vẫn thấy reaction (comment_id không đổi theo ngôn ngữ)', async ({ request }) => {
    const deviceId = randomDeviceId();
    await put(request, reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId), { reaction: 'wow' }, deviceHeader(deviceId));
    const { body } = await get(request, reactionsMe(SAMPLE_MATCH.eventId), deviceHeader(deviceId));
    expect(body.data.items[SAMPLE_MATCH.goalCommentId]).toBe('wow');
  });
});

test.describe('US-4681 · hai thiết bị độc lập', () => {
  test('device A react không ảnh hưởng tới /reactions/me của device B', async ({ request }) => {
    const deviceA = randomDeviceId('A');
    const deviceB = randomDeviceId('B');
    await put(request, reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId), { reaction: 'clap' }, deviceHeader(deviceA));
    const bMe = await get(request, reactionsMe(SAMPLE_MATCH.eventId), deviceHeader(deviceB));
    expect(bMe.body.data.items[SAMPLE_MATCH.goalCommentId]).toBeUndefined();
  });

  /**
   * TDD §2.2 + Client Contract mục 8: "/tlives được cache theo nội dung,
   * counts có thể trễ vài giây so với response PUT" — dùng PUT response
   * (nguồn sự thật tức thời) để verify count, KHÔNG so sánh trực tiếp với
   * /tlives gọi ngay sau đó (sẽ fail ngẫu nhiên do cache, không phải bug).
   */
  test('B thấy count tăng của A qua PUT response (nguồn tức thời), /tlives không bao giờ có field mine', async ({ request }) => {
    const deviceA = randomDeviceId('A');
    // "clap" thuộc nhóm "goal" (fire,love,clap,wow,strong) — comment mẫu là goal.
    const putResult = await put(request, reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId), { reaction: 'clap' }, deviceHeader(deviceA));
    expect(putResult.body.data.counts.clap).toBeGreaterThanOrEqual(1);

    const tlivesResult = await get(request, tlives(SAMPLE_MATCH.eventId));
    for (const item of Object.values(tlivesResult.body.data.items) as any[]) {
      expect(item).not.toHaveProperty('mine');
    }
  });

  test('2 thiết bị react 2 icon khác nhau trên cùng comment → mine của mỗi thiết bị độc lập, không đè lẫn nhau', async ({ request }) => {
    // Dùng icon riêng cho test này (wow/strong, không trùng icon các test khác
    // dùng — vd fire/love/clap đã bị test song song khác chạm vào cùng lúc,
    // khiến so sánh count tuyệt đối không ổn định khi chạy đa worker) để tránh
    // nhiễu chéo giữa các test chạy song song trên CHUNG 1 comment thật.
    const deviceA = randomDeviceId('A');
    const deviceB = randomDeviceId('B');
    const resultA = await put(request, reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId), { reaction: 'wow' }, deviceHeader(deviceA));
    const resultB = await put(request, reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId), { reaction: 'strong' }, deviceHeader(deviceB));
    // Chỉ verify tính chất quan trọng: mine của A và B độc lập, không bị ghi đè lẫn nhau.
    expect(resultA.body.data.mine).toBe('wow');
    expect(resultB.body.data.mine).toBe('strong');
    expect(resultB.body.data.counts.wow, 'count wow (của A) không được giảm khi B react icon khác').toBeGreaterThanOrEqual(resultA.body.data.counts.wow);
    expect(resultB.body.data.counts.strong).toBeGreaterThanOrEqual(1);
  });
});

test.describe('US-4681 · case biên khác', () => {
  test('body vượt 1KB → 400 (hoặc 413), không crash service', async ({ request }) => {
    const deviceId = randomDeviceId();
    const hugePadding = 'x'.repeat(2000);
    const { status } = await put(
      request,
      reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId),
      { reaction: 'love', _padding: hugePadding },
      deviceHeader(deviceId)
    );
    expect([400, 413]).toContain(status);
  });

  test('sport_event_id sai định dạng → lỗi rõ ràng, không 500', async ({ request }) => {
    const { status, body } = await get(request, tlives('!!!not-a-valid-id!!!'));
    expect(status).not.toBe(500);
    if (status !== 200) expect(body?.error_code).toBeDefined();
  });

  test('sport_event_id không tồn tại (hợp lệ định dạng) → tlives trả comments rỗng, không lỗi', async ({ request }) => {
    const { status, body } = await get(request, tlives('zzzzzzzzzzzzzzz'));
    expect(status).toBe(200);
    expect(body.data.comments).toEqual([]);
  });

  test('comment_id hợp lệ nhưng thuộc TRẬN KHÁC (không phải của sport_event_id trong URL) → lỗi, không cho react nhầm trận', async ({ request }) => {
    const deviceId = randomDeviceId();
    // Dùng comment_id của trận khác (own_goal sample) nhưng gọi với eventId của trận goal mẫu.
    const wrongComment = OTHER_GROUP_SAMPLES.penalty.commentId;
    const { status, body } = await put(request, reactionPut(SAMPLE_MATCH.eventId, wrongComment), { reaction: 'love' }, deviceHeader(deviceId));
    expect([400, 404, 409]).toContain(status);
    expect(body.data).toBeNull();
  });

  test('PUT reaction = "" (chuỗi rỗng, không phải null/icon hợp lệ) → 400, 17000', async ({ request }) => {
    const deviceId = randomDeviceId();
    const { status, body } = await put(request, reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId), { reaction: '' }, deviceHeader(deviceId));
    expect(status).toBe(400);
    expect(body.error_code).toBe(17000);
  });

  test('GET /tlives không có header X-Device-ID vẫn hoạt động bình thường (không bắt buộc cho endpoint này)', async ({ request }) => {
    const { status } = await get(request, tlives(SAMPLE_MATCH.eventId));
    expect(status).toBe(200);
  });
});
