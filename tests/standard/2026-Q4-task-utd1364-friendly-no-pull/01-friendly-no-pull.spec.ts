/**
 * UTD-1364 — [API][Football][Home] "Không áp dụng kéo trận chung bảng cho giải giao hữu"
 *
 * Logic gốc (story cha UTD-533, mục "Ngoài ra"):
 *   - Đá vòng bảng  : các trận cùng bảng của đội quốc gia đưa lên vị trí 3
 *   - Đá loại trực tiếp: trận cùng giải trong ngày thì kéo lên
 *     => CHỈ áp dụng cho CÚP, KHÔNG áp dụng GIAO HỮU   ← phần UTD-1364 bổ sung
 *
 * Endpoint:
 *   GET /api/v2/sport/football/scheduled-events-pagination-v2/{date}/locale/VN/type/all
 *       ?sortByMatchTime=false&page=1&size=5000
 *
 *   data.events             = các trận ĐƯỢC KÉO LÊN homepage (đã sắp xếp theo logic UTD-533)
 *   data.otherCompetitions  = phần còn lại, nhóm theo quốc gia/khu vực
 *
 * Tiêu chí PASS:
 *   1. Giải giao hữu CÓ trận trong ngày nhưng KHÔNG xuất hiện trong data.events
 *   2. Cúp loại trực tiếp VẪN được kéo (đối chứng, tránh fix quá tay)
 *
 * Trạng thái 26/11/2026: ĐẠT. 25/11 (2 trận), 28/11 (5 trận), 29/11 (2 trận)
 * giao hữu đều không lọt vào events; trong khi UCL/UEL/AFC được kéo nguyên cụm.
 */
import { test, expect, APIRequestContext } from '@playwright/test';

const BASE = 'https://opta-api.uniscore.vn/api/v2/sport/football';
const PATH = (d: string) =>
  `${BASE}/scheduled-events-pagination-v2/${d}/locale/VN/type/all?sortByMatchTime=false&page=1&size=5000&language=en`;

/** Ngày có trận giao hữu (xác minh 26/11/2026). */
const DATES = ['2026-11-25', '2026-11-28', '2026-11-29'];
/** Ngày có cúp loại trực tiếp — dùng đối chứng. */
const CUP_DATES = ['2026-11-25', '2026-11-26', '2026-11-27'];

const FRIENDLY_RE = /friendly|friendlies|giao h[uư]/i;

async function getDay(request: APIRequestContext, date: string) {
  const res = await request.get(PATH(date));
  expect(res.status(), `GET ${date}`).toBe(200);
  const body = await res.json();
  return body.data ?? {};
}

/** Các giải giao hữu có trận trong ngày (lấy từ otherCompetitions). */
function friendlyComps(data: any): { id: string; name: string; count: number }[] {
  const out: { id: string; name: string; count: number }[] = [];
  for (const grp of data.otherCompetitions ?? []) {
    for (const c of grp.competitions ?? []) {
      const name = c.name ?? c.competition_name ?? '';
      if (FRIENDLY_RE.test(name)) {
        out.push({ id: c.id, name, count: c.match_count ?? 0 });
      }
    }
  }
  return out;
}

test.describe('UTD-1364 · Giao hữu KHÔNG được kéo lên home', () => {
  test.setTimeout(180_000);

  for (const date of DATES) {
    test(`FR-01 [${date}]: giải giao hữu có trận nhưng không lọt vào events`, async ({ request }) => {
      const data = await getDay(request, date);
      const friendlies = friendlyComps(data);

      // phải có giao hữu trong ngày, nếu không thì phép thử vô nghĩa
      expect(friendlies.length, `${date} không có giải giao hữu — chọn ngày khác để test`)
        .toBeGreaterThan(0);
      const totalMatches = friendlies.reduce((s, f) => s + f.count, 0);
      expect(totalMatches, `${date}: giải giao hữu có 0 trận — phép thử vô nghĩa`).toBeGreaterThan(0);

      console.log(`${date}: ${friendlies.length} giải giao hữu, ${totalMatches} trận`);
      friendlies.forEach((f) => console.log(`   "${f.name}" id=${f.id} — ${f.count} trận`));

      const friendlyIds = new Set(friendlies.map((f) => f.id));
      const pulled = (data.events ?? []).filter((e: any) => friendlyIds.has(e.tournament?.id));

      if (pulled.length) {
        pulled.forEach((e: any) =>
          console.log(`   [BUG] bị kéo lên: ${e.tournament?.name} — ${e.homeTeam?.name} vs ${e.awayTeam?.name}`));
      }
      expect(
        pulled.map((e: any) => `${e.tournament?.name}: ${e.homeTeam?.name} vs ${e.awayTeam?.name}`),
        'trận giao hữu bị kéo lên home — vi phạm UTD-1364',
      ).toEqual([]);
    });
  }

  test('FR-02: không giải nào trong events có tên chứa "friendly"', async ({ request }) => {
    for (const date of [...DATES, ...CUP_DATES]) {
      const data = await getDay(request, date);
      const bad = (data.events ?? [])
        .filter((e: any) => FRIENDLY_RE.test(e.tournament?.name ?? ''))
        .map((e: any) => `${date} — ${e.tournament?.name}`);
      expect(bad, 'có giải giao hữu lọt vào events').toEqual([]);
    }
  });
});

test.describe('UTD-1364 · Đối chứng — cúp VẪN được kéo', () => {
  test.setTimeout(180_000);

  /**
   * Tránh trường hợp fix quá tay: chặn giao hữu nhưng chặn luôn cả cúp.
   * Cúp loại trực tiếp phải được kéo lên nguyên cụm như trước.
   */
  for (const date of CUP_DATES) {
    test(`CUP-01 [${date}]: cúp loại trực tiếp vẫn được kéo lên`, async ({ request }) => {
      const data = await getDay(request, date);
      const CUP_RE = /Champions League|Europa|Conference|Cup|AFC/i;

      const byComp = new Map<string, number>();
      for (const e of data.events ?? []) {
        const n = e.tournament?.name ?? '';
        if (CUP_RE.test(n)) byComp.set(n, (byComp.get(n) ?? 0) + 1);
      }

      console.log(`${date}: ${data.events?.length ?? 0} trận trong events`);
      [...byComp.entries()].sort((a, b) => b[1] - a[1])
        .forEach(([n, c]) => console.log(`   ${n}: ${c} trận`));

      expect(byComp.size, `${date}: không cúp nào được kéo — nghi fix quá tay`).toBeGreaterThan(0);

      // ít nhất 1 giải cúp phải được kéo nhiều trận (kéo theo cụm, không phải lẻ tẻ)
      const maxPulled = Math.max(...byComp.values());
      expect(maxPulled, `${date}: cúp chỉ kéo được ${maxPulled} trận — nghi logic kéo cụm hỏng`)
        .toBeGreaterThanOrEqual(2);
    });
  }
});

test.describe('UTD-1364 · Tính toàn vẹn dữ liệu', () => {
  test.setTimeout(180_000);

  test('INT-01: trận giao hữu vẫn tồn tại trong hệ thống (chỉ không kéo lên)', async ({ request }) => {
    // Chặn kéo lên KHÁC với xoá trận. Trận giao hữu vẫn phải xem được ở phần khác.
    for (const date of DATES) {
      const data = await getDay(request, date);
      const friendlies = friendlyComps(data);
      const total = friendlies.reduce((s, f) => s + f.count, 0);
      expect(total, `${date}: trận giao hữu biến mất khỏi hệ thống — fix sai hướng`).toBeGreaterThan(0);
    }
  });

  test('INT-02: events không rỗng và không trùng trận', async ({ request }) => {
    for (const date of [...DATES, ...CUP_DATES]) {
      const data = await getDay(request, date);
      const ids = (data.events ?? []).map((e: any) => e.id);
      expect(ids.length, `${date}: events rỗng`).toBeGreaterThan(0);
      expect(new Set(ids).size, `${date}: events có trận trùng`).toBe(ids.length);
    }
  });
});

test.describe('UTD-1364 · Đa locale & phân biệt "kéo cụm" với "lọt lẻ"', () => {
  test.setTimeout(300_000);

  const LOCALES = ['VN', 'US', 'GB', 'DE', 'TH', 'ID', 'BR'];
  /** id 2 giải giao hữu (xác minh 26/11/2026). Dùng id thay tên vì cùng id có nhiều tên. */
  const FRIENDLY_IDS = new Set(['mfiws1aos0uztg4', 'jqcfxzpoopuzp9p']);

  function friendlyCountInDay(data: any): number {
    let n = 0;
    for (const g of data.otherCompetitions ?? [])
      for (const c of g.competitions ?? [])
        if (FRIENDLY_IDS.has(c.id)) n += c.match_count ?? 0;
    return n;
  }

  /**
   * UTD-1364 cấm "kéo trận cùng giải" cho giao hữu — tức cấm kéo NGUYÊN CỤM.
   * Một trận giao hữu vẫn có thể lọt vào events theo quy tắc KHÁC của UTD-533
   * (mục 3/7: trận ĐTQG của chính locale đó).
   *
   * 26/11/2026: "Spain U16 vs USA U16" lọt vào events ở locale US và ES
   * (2 nước có đội trong trận) nhưng KHÔNG lọt ở GB — đúng quy tắc ĐTQG,
   * và chỉ 1/5 trận giao hữu lọt, không phải cả cụm. Đây KHÔNG phải vi phạm.
   *
   * Ngưỡng phân biệt: nếu >= 2 trận cùng 1 giải giao hữu lọt vào events
   * => đang kéo theo cụm => vi phạm UTD-1364.
   */
  /**
   * Ngưỡng phân biệt (đo trên 60 tổ hợp ngày × locale, 979 trận giao hữu):
   *   CÚP      : trung bình 11.3 trận/giải trong events (max 18)  -> KÉO CỤM
   *   GIAO HỮU : 42/979 = 4.3% lọt, trung bình 0.70 trận/lượt     -> LỌT LẺ
   *
   * Giao hữu lọt lẻ là do quy tắc KHÁC của UTD-533 (ĐTQG của locale, hoặc top ĐTQG):
   *   - "Croatia U21 vs Germany U21" lọt ở DE  (có đội Đức)
   *   - "Singapore vs Brazil" lọt ở CẢ 10 locale (Brazil = top ĐTQG, mục 4+/8)
   *
   * Vi phạm UTD-1364 = kéo theo CỤM. Đặt ngưỡng 5 trận/giải/lượt:
   * cao hơn mức lọt lẻ quan sát được (max 4), thấp hơn nhiều mức kéo cụm của cúp (11-18).
   */
  const CLUSTER_THRESHOLD = 5;

  for (const locale of LOCALES) {
    test(`ML-01 [${locale}]: giao hữu không bị kéo theo CỤM`, async ({ request }) => {
      const res = await request.get(
        `${BASE}/scheduled-events-pagination-v2/2026-11-26/locale/${locale}/type/all?sortByMatchTime=false&page=1&size=5000&language=en`);
      expect(res.status()).toBe(200);
      const data = (await res.json()).data ?? {};

      const inDay = friendlyCountInDay(data);
      const pulled = (data.events ?? []).filter((e: any) => FRIENDLY_IDS.has(e.tournament?.id));

      const byComp = new Map<string, any[]>();
      for (const e of pulled) {
        const k = e.tournament.id;
        byComp.set(k, [...(byComp.get(k) ?? []), e]);
      }
      const clustered = [...byComp.entries()]
        .filter(([, arr]) => arr.length >= CLUSTER_THRESHOLD)
        .map(([id, arr]) => `${arr[0].tournament?.name} (${id}): ${arr.length} trận`);

      const pct = inDay ? ((pulled.length / inDay) * 100).toFixed(1) : '0';
      console.log(`${locale}: events=${data.events?.length} | giao hữu ${pulled.length}/${inDay} lọt (${pct}%)`);
      pulled.forEach((e: any) => {
        const idx = (data.events ?? []).indexOf(e) + 1;
        console.log(`   vị trí ${idx}/${data.events.length}: ${e.homeTeam?.name} vs ${e.awayTeam?.name}`);
      });

      expect(clustered, `giao hữu bị kéo >= ${CLUSTER_THRESHOLD} trận cùng giải — vi phạm UTD-1364`).toEqual([]);

      // tỷ lệ lọt phải thấp; kéo cụm sẽ đẩy tỷ lệ này lên gần 100%
      if (inDay >= 5) {
        expect(pulled.length / inDay,
          `${locale}: ${pct}% giao hữu lọt vào events — quá cao, nghi kéo cụm`).toBeLessThan(0.5);
      }
    });
  }

  test('ML-02: giao hữu lọt lẻ phải do quy tắc ĐTQG (phụ thuộc locale)', async ({ request }) => {
    // Cùng một trận, lọt ở locale của 2 nước thi đấu nhưng không lọt ở nước thứ ba.
    const seen: Record<string, number> = {};
    for (const locale of ['US', 'ES', 'GB']) {
      const res = await request.get(
        `${BASE}/scheduled-events-pagination-v2/2026-11-26/locale/${locale}/type/all?sortByMatchTime=false&page=1&size=5000&language=en`);
      const data = (await res.json()).data ?? {};
      seen[locale] = (data.events ?? []).filter((e: any) => FRIENDLY_IDS.has(e.tournament?.id)).length;
    }
    console.log('Trận Spain U16 vs USA U16 lọt vào events theo locale:', JSON.stringify(seen));

    // Nếu là lỗi kéo cụm thì mọi locale đều bị như nhau. Khác nhau => theo ĐTQG.
    const distinct = new Set(Object.values(seen));
    expect(distinct.size, 'mọi locale cho kết quả giống nhau — nghi không phải quy tắc ĐTQG').toBeGreaterThan(1);
  });
});

test.describe('UTD-1364 · Quy mô lớn — 60 tổ hợp ngày × locale', () => {
  test.setTimeout(900_000);

  const FRIENDLY_IDS = new Set(['mfiws1aos0uztg4', 'jqcfxzpoopuzp9p']);
  const CUP_RE = /Champions League|Europa League|Conference League/i;
  const DATES_BIG = ['2026-11-13', '2026-11-17', '2026-11-21', '2026-11-25', '2026-11-26', '2026-11-27'];
  const LOCALES_BIG = ['VN', 'US', 'GB', 'DE', 'BR', 'JP', 'ES', 'FR', 'TH', 'ID'];

  test('BIG-01: tỷ lệ giao hữu lọt vào events phải thấp hơn hẳn cúp', async ({ request }) => {
    let checks = 0, frInDay = 0, frPulled = 0;
    const cupPerComp: number[] = [];
    const violations: string[] = [];

    for (const locale of LOCALES_BIG) {
      for (const date of DATES_BIG) {
        const res = await request.get(
          `${BASE}/scheduled-events-pagination-v2/${date}/locale/${locale}/type/all?sortByMatchTime=false&page=1&size=5000&language=en`);
        if (!res.ok()) continue;
        const data = (await res.json()).data ?? {};
        checks++;
        const events: any[] = data.events ?? [];

        let inDayThis = 0;
        for (const g of data.otherCompetitions ?? [])
          for (const c of g.competitions ?? [])
            if (FRIENDLY_IDS.has(c.id)) inDayThis += c.match_count ?? 0;
        frInDay += inDayThis;

        const pulled = events.filter((e) => FRIENDLY_IDS.has(e.tournament?.id));
        frPulled += pulled.length;

        // Vi phạm = kéo CỤM: lọt gần hết số trận giao hữu trong ngày.
        // Lọt lẻ do ĐTQG (mục 3/7) hoặc top ĐTQG (mục 4+/8) là hợp lệ.
        // US 17/11: lọt 6/29 = 20.7% — 4 trận có đội USA, 2 trận top ĐTQG (Brazil, Argentina).
        if (inDayThis >= 5 && pulled.length / inDayThis >= 0.6) {
          violations.push(`${locale} ${date}: lọt ${pulled.length}/${inDayThis} = ${((pulled.length / inDayThis) * 100).toFixed(0)}%`);
        }

        // cúp kéo bao nhiêu trận/giải
        const cup = new Map<string, number>();
        for (const e of events) {
          const n = e.tournament?.name ?? '';
          if (CUP_RE.test(n)) cup.set(n, (cup.get(n) ?? 0) + 1);
        }
        cupPerComp.push(...cup.values());
      }
    }

    const frPct = (frPulled / frInDay) * 100;
    const cupAvg = cupPerComp.reduce((a, b) => a + b, 0) / cupPerComp.length;

    console.log(`Đã kiểm ${checks} tổ hợp ngày × locale`);
    console.log(`  GIAO HỮU: ${frInDay} trận có -> ${frPulled} lọt = ${frPct.toFixed(1)}% (${(frPulled / checks).toFixed(2)} trận/lượt)`);
    console.log(`  CÚP     : ${cupPerComp.length} lượt giải, trung bình ${cupAvg.toFixed(1)} trận/giải (max ${Math.max(...cupPerComp)})`);

    expect(checks, 'không gọi được dữ liệu').toBeGreaterThan(40);
    expect(violations, 'giao hữu lọt >=60% số trận trong ngày — kéo theo cụm, vi phạm UTD-1364').toEqual([]);
    expect(frPct, `giao hữu lọt ${frPct.toFixed(1)}% — quá cao, nghi kéo cụm`).toBeLessThan(15);
    expect(cupAvg, 'cúp không còn kéo cụm — nghi fix quá tay').toBeGreaterThan(3);
  });
});
