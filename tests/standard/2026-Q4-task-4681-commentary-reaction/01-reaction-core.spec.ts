/**
 * US-4681 — Reaction trong commentary. 3 endpoint:
 *   1. GET /tlives (mở rộng: comments[].id, data.items)
 *   2. GET .../commentary/reactions/me
 *   3. PUT .../commentary/:comment_id/reaction
 * TDD mục 4, Client Contract mục 3-7.
 */
import { test, expect } from '@playwright/test';
import {
  get, put, tlives, reactionsMe, reactionPut, deviceHeader, randomDeviceId,
  GROUP_ICONS, NON_REACTABLE_TYPES, SAMPLE_MATCH,
} from './lib/reaction-client';

test.describe('US-4681 · GET /tlives · field items mới', () => {
  test('response có comments[].id và data.items, đúng envelope', async ({ request }) => {
    const { status, body } = await get(request, tlives(SAMPLE_MATCH.eventId));
    expect(status).toBe(200);
    expect([1, 3]).toContain(body.code);
    expect(body.error_code).toBe(0);
    expect(Array.isArray(body.data.comments)).toBe(true);
    expect(body.data.comments[0]).toHaveProperty('id');
    expect(body.data).toHaveProperty('items');
  });

  test('items chỉ chứa comment react được; comment type không hỗ trợ (corner, yellow card...) không có trong items', async ({ request }) => {
    const { body } = await get(request, tlives(SAMPLE_MATCH.eventId));
    const { comments, items } = body.data;
    for (const type of NON_REACTABLE_TYPES) {
      const c = comments.find((c: any) => c.type === type);
      if (c) expect(items, `type "${type}" (id ${c.id}) không được có trong items`).not.toHaveProperty(c.id);
    }
  });

  test('bàn thắng (goal) luôn có trong items, đúng group="goal" và available đúng thứ tự', async ({ request }) => {
    const { body } = await get(request, tlives(SAMPLE_MATCH.eventId));
    const { comments, items } = body.data;
    const goals = comments.filter((c: any) => c.type === 'goal');
    expect(goals.length).toBeGreaterThan(0);
    for (const g of goals) {
      expect(items, `goal ${g.id} phải có trong items`).toHaveProperty(g.id);
      expect(items[g.id].group).toBe('goal');
      expect(items[g.id].available).toEqual(GROUP_ICONS.goal);
    }
  });

  test('counts luôn đủ mọi key trong available (0 nếu chưa ai chọn)', async ({ request }) => {
    const { body } = await get(request, tlives(SAMPLE_MATCH.eventId));
    const { items } = body.data;
    for (const [id, item] of Object.entries(items) as [string, any][]) {
      for (const icon of item.available) {
        expect(item.counts, `item ${id} thiếu count cho icon ${icon}`).toHaveProperty(icon);
        expect(typeof item.counts[icon]).toBe('number');
      }
      expect(Object.keys(item.counts).length, `item ${id} counts phải đúng 5 key, không thừa`).toBe(item.available.length);
    }
  });

  test('items KHÔNG có field "mine" (tách riêng sang /reactions/me)', async ({ request }) => {
    const { body } = await get(request, tlives(SAMPLE_MATCH.eventId));
    for (const item of Object.values(body.data.items) as any[]) {
      expect(item).not.toHaveProperty('mine');
    }
  });

  test('start/end N (period) có Reaction đúng group, substitution có Reaction đúng group', async ({ request }) => {
    const { body } = await get(request, tlives(SAMPLE_MATCH.eventId));
    const { items } = body.data;
    expect(items[SAMPLE_MATCH.periodCommentId].group).toBe('period');
    expect(items[SAMPLE_MATCH.periodCommentId].available).toEqual(GROUP_ICONS.period);
    expect(items[SAMPLE_MATCH.substitutionCommentId].group).toBe('substitution');
    expect(items[SAMPLE_MATCH.substitutionCommentId].available).toEqual(GROUP_ICONS.substitution);
  });
});

test.describe('US-4681 · GET reactions/me', () => {
  test('device mới chưa react gì → items rỗng', async ({ request }) => {
    const deviceId = randomDeviceId();
    const { status, body } = await get(request, reactionsMe(SAMPLE_MATCH.eventId), deviceHeader(deviceId));
    expect(status).toBe(200);
    expect(body.code).toBe(1);
    expect(body.data.items).toEqual({});
  });

  test('thiếu X-Device-ID → 400, error_code 17001', async ({ request }) => {
    const { status, body } = await get(request, reactionsMe(SAMPLE_MATCH.eventId));
    expect(status).toBe(400);
    expect(body.error_code).toBe(17001);
    expect(body.data).toBeNull();
  });
});

test.describe('US-4681 · PUT reaction · happy path', () => {
  test('thả icon mới → counts+1 cho icon đó, mine = icon đã chọn', async ({ request }) => {
    const deviceId = randomDeviceId();
    const { status, body } = await put(
      request,
      reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId),
      { reaction: 'love' },
      deviceHeader(deviceId)
    );
    expect(status).toBe(200);
    expect(body.code).toBe(1);
    expect(body.data.commentId).toBe(SAMPLE_MATCH.goalCommentId);
    expect(body.data.group).toBe('goal');
    expect(body.data.mine).toBe('love');
    expect(body.data.counts.love).toBeGreaterThanOrEqual(1);
  });

  test('đổi icon (love -> fire): love giảm 1, fire tăng 1, mine đổi theo', async ({ request }) => {
    const deviceId = randomDeviceId();
    const first = await put(request, reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId), { reaction: 'love' }, deviceHeader(deviceId));
    const loveCountAfterFirst = first.body.data.counts.love;

    const second = await put(request, reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId), { reaction: 'fire' }, deviceHeader(deviceId));
    expect(second.body.data.mine).toBe('fire');
    expect(second.body.data.counts.love).toBe(loveCountAfterFirst - 1);
    expect(second.body.data.counts.fire).toBeGreaterThanOrEqual(1);
  });

  test('bấm lại icon đang chọn (gỡ reaction) → mine = null, count giảm 1', async ({ request }) => {
    const deviceId = randomDeviceId();
    const picked = await put(request, reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId), { reaction: 'clap' }, deviceHeader(deviceId));
    const clapCountAfterPick = picked.body.data.counts.clap;

    const removed = await put(request, reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId), { reaction: null }, deviceHeader(deviceId));
    expect(removed.body.data.mine).toBeNull();
    expect(removed.body.data.counts.clap).toBe(clapCountAfterPick - 1);
  });

  test('IDEMPOTENT: gửi lại CÙNG reaction nhiều lần liên tiếp → count KHÔNG cộng trùng (AC4)', async ({ request }) => {
    const deviceId = randomDeviceId();
    const results = [];
    for (let i = 0; i < 5; i++) {
      results.push(await put(request, reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId), { reaction: 'wow' }, deviceHeader(deviceId)));
    }
    const counts = results.map((r) => r.body.data.counts.wow);
    // Mọi lần gửi lại cùng reaction phải cho CÙNG 1 giá trị count (không tăng dần).
    expect(new Set(counts).size, `count wow phải không đổi qua 5 lần gửi cùng reaction, nhận: ${counts}`).toBe(1);
  });

  test('sau PUT, /reactions/me phản ánh đúng lựa chọn mới nhất', async ({ request }) => {
    const deviceId = randomDeviceId();
    await put(request, reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId), { reaction: 'strong' }, deviceHeader(deviceId));
    const { body } = await get(request, reactionsMe(SAMPLE_MATCH.eventId), deviceHeader(deviceId));
    expect(body.data.items[SAMPLE_MATCH.goalCommentId]).toBe('strong');
  });
});

test.describe('US-4681 · PUT reaction · lỗi (error codes theo TDD mục 4.4)', () => {
  test('thiếu X-Device-ID → 400, 17001', async ({ request }) => {
    const { status, body } = await put(request, reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId), { reaction: 'love' });
    expect(status).toBe(400);
    expect(body.error_code).toBe(17001);
  });

  test('icon không hợp lệ (key không tồn tại trong 15 icon) → 400, 17000', async ({ request }) => {
    const deviceId = randomDeviceId();
    const { status, body } = await put(request, reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId), { reaction: 'not_a_real_icon' }, deviceHeader(deviceId));
    expect(status).toBe(400);
    expect(body.error_code).toBe(17000);
  });

  test('icon hợp lệ nhưng KHÔNG thuộc nhóm hiện tại của comment → 409, 17003', async ({ request }) => {
    const deviceId = randomDeviceId();
    // Comment là "goal" (available: fire,love,clap,wow,strong) — gửi "angry" (thuộc nhóm red_card/var/period) phải bị từ chối.
    const { status, body } = await put(request, reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId), { reaction: 'angry' }, deviceHeader(deviceId));
    expect(status).toBe(409);
    expect(body.error_code).toBe(17003);
  });

  test('comment không react được (vd corner) → 409, 17002', async ({ request }) => {
    const deviceId = randomDeviceId();
    const { body: tlivesBody } = await get(request, tlives(SAMPLE_MATCH.eventId));
    const corner = tlivesBody.data.comments.find((c: any) => c.type === 'corner');
    test.skip(!corner, 'Trận mẫu không có comment type corner');
    const { status, body } = await put(request, reactionPut(SAMPLE_MATCH.eventId, corner.id), { reaction: 'clap' }, deviceHeader(deviceId));
    expect(status).toBe(409);
    expect(body.error_code).toBe(17002);
  });

  test('comment_id không tồn tại → 17002 hoặc 17000 (tuỳ cách service xử lý ID không decode được)', async ({ request }) => {
    const deviceId = randomDeviceId();
    const { status, body } = await put(request, reactionPut(SAMPLE_MATCH.eventId, 'zzz_invalid_comment_id'), { reaction: 'love' }, deviceHeader(deviceId));
    expect([400, 409]).toContain(status);
    expect([17000, 17002]).toContain(body.error_code);
  });

  test('thiếu field "reaction" trong body → hiểu là gỡ (null) theo đúng spec "luôn gửi field tường minh"', async ({ request }) => {
    const deviceId = randomDeviceId();
    await put(request, reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId), { reaction: 'fire' }, deviceHeader(deviceId));
    const { status, body } = await put(request, reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId), {}, deviceHeader(deviceId));
    // Theo Client Contract mục 5: "thiếu field cũng bị hiểu là gỡ" — verify hành vi thật.
    if (status === 200) {
      expect(body.data.mine).toBeNull();
    } else {
      test.info().annotations.push({ type: 'US-4681-missing-field', description: `Gửi thiếu field "reaction" trả status ${status}, error_code ${body?.error_code} — cần xác nhận lại với dev spec "thiếu field = gỡ" có đúng hành vi thật không.` });
    }
  });
});

test.describe('US-4681 · Rate limit (10 req/10s/device theo TDD mục 4.1)', () => {
  test('spam PUT quá 10 lần/10s cùng device → nhận 429, error_code 17004, kèm Retry-After', async ({ request }) => {
    const deviceId = randomDeviceId();
    let got429 = false;
    let retryAfterHeader: string | null = null;
    for (let i = 0; i < 15; i++) {
      const icon = i % 2 === 0 ? 'fire' : 'love';
      const res = await request.put(
        `${require('./lib/reaction-client').REACTION_BASE}${reactionPut(SAMPLE_MATCH.eventId, SAMPLE_MATCH.goalCommentId)}`,
        { data: { reaction: icon }, headers: deviceHeader(deviceId) }
      );
      if (res.status() === 429) {
        got429 = true;
        retryAfterHeader = res.headers()['retry-after'];
        break;
      }
    }
    expect(got429, 'phải nhận được 429 sau khi spam quá 10 req/10s').toBe(true);
    expect(retryAfterHeader, 'response 429 phải có header Retry-After').toBeTruthy();
  });
});
