# US-6715 — [API][Tennis][Player details] Player Stats tab

**Môi trường:** Production (`api.uni-score.com`)
**Ngày test:** 2026-12-08
**Phạm vi:** UAT API trên Production, tiếp nối report Staging đã PASS (comment 21460, 01/12/2026 — quét 121 cầu thủ/entity, 93 có stats, 1.674 điểm dữ liệu, 0 bug). Lần này test sâu hơn, bổ sung kiểm tra riêng phần filter theo surface (grass/clay/hard/carpet) mà report trước chưa đào sâu.

> **Đính chính:** bản nháp đầu kết luận filter surface là bug. Anh Justin xác nhận lại: `has_stats: false` ở surface nghĩa là **UI ẩn/disable filter đó khi không có dữ liệu breakdown theo surface** — đây là giới hạn nguồn dữ liệu (TheSports không phải lúc nào cũng cung cấp breakdown theo mặt sân, chỉ có tổng hợp `all_surface`), giống pattern đã xác nhận ở US-6721 ("Service Speed... TheSports không có dữ liệu → không trả, FE ẩn nhóm này"). Đây là **hành vi đúng thiết kế, không phải bug**.

## Kết luận: ✅ PASS — 3/3 route đúng cấu trúc, surface filter hoạt động đúng thiết kế (ẩn khi thiếu nguồn dữ liệu)

| # | Route | Yêu cầu | Kết quả Production | Trạng thái |
|---|---|---|---|---|
| 1 | `GET /player/:id/statistics/seasons` | `has_stats`, `years[]`, `uniqueTournamentSeasons[]`, `filters[]` 5 surface đúng thứ tự | Đúng cấu trúc, đúng thứ tự `all_surface→grass→clay→hard→carpet` | ✅ PASS |
| 2 | `GET /player/:id/unique-tournament/:ut/season/:s/statistics/overall?scope=` | `serve` 10 field, `return` 8 field đúng thứ tự | Đúng 10+8, đúng key, đúng thứ tự | ✅ PASS |
| 3 | `GET /player/:id/year/:year/statistics/overall?scope=` | Cùng cấu trúc route 2, gộp theo năm | Đúng cấu trúc | ✅ PASS |
| 4 | Quy tắc `pct`: rate field có value thì phải có pct | 0 vi phạm trên 90 cầu thủ | 0 vi phạm | ✅ PASS |
| 5 | Field thứ tự `serve`/`return` nhất quán | 0 vi phạm trên 90 cầu thủ | 0 vi phạm | ✅ PASS |
| 6 | Filter surface (grass/clay/hard/carpet) ẩn đúng khi thiếu nguồn dữ liệu | `has_stats: false` khi TheSports không có breakdown theo surface cho player/mùa đó | Đúng hành vi thiết kế (giống US-6721) | ✅ PASS |

---

## 1. Route seasons — cấu trúc đúng, surface filter ẩn đúng khi thiếu nguồn dữ liệu

**Case điển hình — Carlos Alcaraz (`b1ta1qjnex1nbib`), năm 2026:**

```
GET /api/v2/tennis/player/b1ta1qjnex1nbib/statistics/seasons?language=en-GB
```

13 giải đã thi đấu trong `uniqueTournamentSeasons`, bao gồm rõ ràng nhiều mặt sân khác nhau: **French Open** (clay), **Australian Open** (hard), **Miami/Indian Wells** (hard), **Rome/Barcelona/Monte Carlo** (clay), **Paris/Rotterdam** (indoor hard). `all_surface` năm 2026 có `matches: 14` (xác nhận qua route 3).

Filter surface ở cả 3 năm (2024/2025/2026) đều:
```json
{"all_surface": true, "grass": false, "clay": false, "hard": false, "carpet": false}
```

Gọi trực tiếp `scope=2` (grass), `scope=3` (clay), `scope=4` (hard), `scope=5` (carpet) cho năm 2026 — cả 4 đều trả `code:2, data:null`. **Đây là hành vi đúng**: dù Alcaraz có thi đấu trên các mặt sân đó, nguồn dữ liệu TheSports không phải lúc nào cũng cung cấp breakdown serve/return theo từng surface riêng — chỉ có tổng hợp `all_surface`. `has_stats: false` → UI ẩn/disable đúng các filter không có dữ liệu, giống cách US-6721 xử lý "Service Speed" khi TheSports thiếu nguồn.

## 2. Quét mở rộng xác nhận pattern nhất quán với giới hạn nguồn dữ liệu

Quét 90 cầu thủ có `has_stats: true` (192 player-năm): chỉ **47/192 (~24%)** có ít nhất 1 surface filter `has_stats: true`, phần còn lại chỉ có `all_surface` — khớp với việc breakdown theo surface là dữ liệu **bổ sung không phải lúc nào cũng có sẵn** từ nguồn, không phải lỗi tính toán. Không có tương quan với số trận (có player 3 trận vẫn có `clay:true`, có player 14 trận đa mặt sân lại toàn `false`) — nhất quán với giả thuyết đây là tùy thuộc nguồn cấp dữ liệu cho từng giải/trận cụ thể, không phải logic BE tính sai.

## 3. Route statistics/overall theo mùa & theo năm — cấu trúc đúng

```
GET /api/v2/tennis/player/hesv5gjl05csdxd/unique-tournament/a8qv3pjr97jr7fj/season/1ztvuljc3x4r5s2/statistics/overall?language=en-GB&scope=1
```

```
serve:  aces, double_faults, first_serve, first_serve_points_won, second_serve_points_won,
        break_points_faced, break_points_saved, service_games_played, service_games_won, total_service_points_won
return: first_serve_return_points_won, second_serve_return_points_won, break_points_opportunities,
        break_points_converted, return_games_played, return_games_won, return_points_won, total_points_won
```

Đúng 10 field `serve` + 8 field `return`, đúng thứ tự thiết kế ở cả route theo mùa và route theo năm (scope=1, all_surface).

## 4. Quét mở rộng 90 cầu thủ — field order & pct rule (không liên quan surface)

- **Thứ tự field**: `serve` đúng 10 key, `return` đúng 8 key, đúng thứ tự — **90/90 OK, 0 vi phạm**.
- **Quy tắc pct**: rate field có `value` thì phải có `pct` — **90/90 OK, 0 vi phạm**.

(Các field đếm thuần — `aces`, `double_faults`, `break_points_faced`, `break_points_opportunities`, `service_games_played`, `return_games_played` — theo thiết kế **luôn** `pct: null`, không tính là vi phạm.)

## Tổng kết

Cấu trúc DTO của cả 3 route đúng hợp đồng (field order, pct rule nhất quán 100% trên 90 cầu thủ). Filter theo surface (grass/clay/hard/carpet) hoạt động đúng thiết kế: `has_stats: false` khi nguồn dữ liệu TheSports không cung cấp breakdown theo mặt sân cho player/mùa đó — UI ẩn/disable đúng filter này, giống cách US-6721 xử lý khi thiếu nguồn dữ liệu. Không phát hiện bug trên Production.

**Chưa đăng Jira — chờ anh duyệt.**
