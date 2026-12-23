/**
 * US-3371 — Report cho vòng ĐÀO SÂU THỨ 2 (08-deep-dive-round2.spec.ts).
 * Tìm thêm 1 BUG MỚI + mở rộng phạm vi 2 bug đã biết từ vòng 1 (07-export-deep-dive-report).
 *
 *   BUG MỚI #3 — :teamId/injury (US-3403, trước đó báo "PASS — khớp 100%"):
 *   field "reason" (mô tả loại chấn thương) và "injury_id" SAI cho Barcelona
 *   (5/5 injury lệch) — ví dụ "Muscle bruise" (NestJS) vs "Muscle Injury" (Go),
 *   "Jumpers knee" vs "Knee injury". Số liệu chính (missed_matches, type,
 *   start_time, end_time) ĐỀU KHỚP — chỉ riêng tên/mã phân loại chấn thương bị
 *   map sai. 9/10 team khác (Real Madrid, Brighton, Dep. Riestra, Sport Recife,
 *   South Korea, JS Kabylie, Switzerland...) hoàn toàn khớp — case hẹp, chỉ lộ
 *   ra với 2 loại chấn thương cụ thể "Muscle bruise" và "Jumpers knee".
 *
 *   MỞ RỘNG BUG #1 (honors points/position) — JS Kabylie cũng bị ảnh hưởng
 *   (2/27 honor lệch) — nâng tổng số team xác nhận bug từ 2 lên 3
 *   (Real Madrid 12/106, Barcelona 11/106, JS Kabylie 2/27). Xác nhận thêm:
 *   3 option (player/team/coach) của route honors trả CÙNG MỘT bộ dữ liệu
 *   (không phải 3 nguồn độc lập) — bug ảnh hưởng đồng loạt cả 3 option.
 *
 * CHẠY:
 *   npx playwright test tests/standard/2026-Q3-task-3371-team-endpoints/09-export-round2-report.spec.ts --project=chrome
 */
import { test } from '@playwright/test';
import { saveExcelForSeason, type ExcelSheetSpec } from '../lib/helpers';
import { BASE, getJson } from './lib/team-client';

const SEASON_DIR = '2026-Q3';
const SLUG = 'task-3371-team-endpoints';

test.describe('[US-3371] Report vòng 2 — bug injury + mở rộng honors (Excel)', () => {
  test('Xuất TESTREPORT_US3371_Round2NewBugs.xlsx', async ({ request }) => {
    const [nestInjury, goInjury] = await Promise.all([
      getJson(request, BASE.nestjs, `/team/h5bhxp8o920r35v/injury`),
      getJson(request, BASE.go, `/team/h5bhxp8o920r35v/injury`),
    ]);
    const nestList = nestInjury.body?.data?.[0]?.injury ?? [];
    const goList = goInjury.body?.data?.[0]?.injury ?? [];
    const goByKey = new Map(goList.map((i: any) => [`${i.player_id}|${i.start_time}`, i]));
    const injuryRows: any[] = [];
    for (const n of nestList) {
      const g: any = goByKey.get(`${n.player_id}|${n.start_time}`);
      injuryRows.push({
        player: n.player?.short_name,
        nestReason: n.reason,
        goReason: g?.reason ?? '(missing)',
        nestInjuryId: n.injury_id,
        goInjuryId: g?.injury_id ?? '(missing)',
        missedMatchesMatch: g ? n.missed_matches === g.missed_matches : false,
        typeMatch: g ? n.type === g.type : false,
      });
    }

    const sheets: ExcelSheetSpec[] = [
      {
        name: 'Tổng quan',
        columns: [
          { header: 'Mục', key: 'k', width: 32 },
          { header: 'Nội dung', key: 'v', width: 112 },
        ],
        rows: [
          { k: 'Task', v: 'US-3371 — vòng test ĐÀO SÂU THỨ 2, tiếp nối vòng 1 (honors points, team name). Mở rộng ra 3 option honors × 10 team, field lồng sâu injury/related-clubs, coach honors.' },
          { k: 'BUG MỚI #3 — :teamId/injury (US-3403) — field "reason"/"injury_id" SAI', v: 'Route này TRƯỚC ĐÓ báo "PASS — khớp 100%" ở file report gốc (chỉ test trên 4 team mẫu ban đầu, không có Barcelona bị lỗi). Test lại trên 10 team: Barcelona bị lệch 5/5 injury (100% trong phạm vi team này) — "reason" và "injury_id" sai, nhưng số liệu chính (missed_matches, type, start_time, end_time, player) ĐỀU KHỚP 100%.' },
          { k: 'Chi tiết lỗi reason/injury_id (Barcelona)', v: '"Muscle bruise" (NestJS) → Go trả "Muscle Injury" (tên tổng quát hơn). "Jumpers knee" (NestJS) → Go trả "Knee injury" (tên tổng quát hơn). injury_id cũng khác hoàn toàn (không phải cùng ID viết khác dạng — là 2 ID khác nhau trỏ tới 2 record khác nhau trong bảng danh mục chấn thương).' },
          { k: 'Phạm vi bug #3', v: 'CHỈ Barcelona bị ảnh hưởng trong 10 team đã test (Real Madrid, Brighton, Dep. Riestra, Sport Recife, South Korea, JS Kabylie, Switzerland: 0 lệch). Nghi vấn: bảng mapping injury_type/injury_id ở Go thiếu hoặc sai đúng 2 entry ("Muscle bruise", "Jumpers knee") — case hẹp nhưng RÕ RÀNG LÀ BUG (không phải do dữ liệu real-time, vì số liệu khác đều khớp).' },
          { k: 'MỞ RỘNG BUG #1 (honors points/position, đã báo ở vòng 1)', v: 'Test thêm trên JS Kabylie: 2/27 honor lệch — XÁC NHẬN team thứ 3 bị ảnh hưởng (trước đó mới biết Real Madrid 12/106, Barcelona 11/106). Phạm vi bug rộng hơn đã nghĩ ban đầu, không giới hạn ở 2 team.' },
          { k: 'Phát hiện phụ — 3 option honors/player, /team, /coach trả CÙNG 1 bộ dữ liệu', v: 'Xác nhận qua cả 10 team: honors/player, honors/team, honors/coach trả giá trị GIỐNG HỆT NHAU ở cả NestJS lẫn Go (không phải 3 nguồn dữ liệu độc lập theo đúng tên gọi option) — bug points/position ảnh hưởng đồng loạt cả 3 option vì chúng dùng chung data. Không cần log thêm riêng cho từng option — chỉ cần fix 1 chỗ.' },
          { k: 'Các khoảng test thêm, KHÔNG phát hiện bug', v: 'related-clubs (field country/category lồng sâu) trên 10 team: PASS 100%. coach/:coachId/honors/:option trên Barcelona, Real Madrid, South Korea: PASS (không lệch — khác với honors/:option ở route team, có thể do coachId khác season/competition phạm vi hẹp hơn).' },
          { k: 'Tổng kết bug còn lại sau 2 vòng đào sâu', v: '3 bug mới: (1) honors points/position sai — 3/10 team bị ảnh hưởng (Real Madrid, Barcelona, JS Kabylie), nghi cùng gốc US-4382. (2) top-players/position team.name sai — xác nhận 1 team (Dep. Riestra), cần test thêm các team khác chưa xác nhận rõ. (3) MỚI: injury reason/injury_id sai — 1/10 team (Barcelona), case hẹp 2 loại chấn thương cụ thể.' },
        ],
        wrapText: true,
      },
      {
        name: 'Chi tiết bug injury (Barcelona)',
        columns: [
          { header: 'Cầu thủ', key: 'player', width: 20 },
          { header: 'NestJS reason', key: 'nestReason', width: 20 },
          { header: 'Go reason', key: 'goReason', width: 20 },
          { header: 'NestJS injury_id', key: 'nestInjuryId', width: 20 },
          { header: 'Go injury_id', key: 'goInjuryId', width: 20 },
          { header: 'missed_matches khớp?', key: 'missedMatchesMatch', width: 18 },
          { header: 'type khớp?', key: 'typeMatch', width: 12 },
        ],
        rows: injuryRows,
        wrapText: true,
      },
    ];

    await saveExcelForSeason(SEASON_DIR, SLUG, 'TESTREPORT_US3371_Round2NewBugs.xlsx', sheets);
  });
});
