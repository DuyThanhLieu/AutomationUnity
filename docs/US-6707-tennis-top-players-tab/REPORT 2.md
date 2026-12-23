# US-6707 — [APP][Tennis][Tournament] Top Players tab

**Môi trường:** Production (`api.uni-score.com`)
**Ngày test:** 2026-12-08
**Phạm vi:** Ticket gốc là APP (iOS/Android), đã PASS re-test trên Staging (comment 22215, re-test pass 4/4 mục), build Release `v2.0.5-prod+3` vừa lên sáng nay (comment 22415). Theo yêu cầu, **chỉ test route API** `top-players` trên Production — không test UI app (không có thiết bị).

## Kết luận: ✅ PASS — route API hoạt động đúng trên Production

**Route:** `GET /api/v1/tennis/unique-tournament/:ref_id/season/:season_id/top-players?stat=&limit=&page=`
**Test case:** `unique_tournament_id=g38gsxzml9gnl7t`, `season_id=a8qv3pj7d9ar7fj` (cùng ID dùng trong ticket gốc, verify chung ID giữa Staging/Production)

| # | Hạng mục | Kết quả Production | Trạng thái |
|---|---|---|---|
| 1 | 9 key chỉ số đúng theo Figma | Đủ cả 9 key, đúng thứ tự xuất hiện | ✅ PASS |
| 2 | DTO shape đúng hợp đồng (comment 20881) | `unique_tournament_id`, `season_id`, `page`, `limit`, `statistics[].{key,name,unit,sort,total,players[]}` đúng đủ | ✅ PASS |
| 3 | Overview (không `stat`): mặc định `limit=3` | `limit:3`, mỗi chỉ số trả đúng 3 player | ✅ PASS |
| 4 | Filter 1 chỉ số + `limit=20&page=1` | Trả đúng 1 `statistics[]`, đúng 20 player, `sort:"desc"` | ✅ PASS |
| 5 | Cuộn thêm `page=2` | Tiếp nối đúng rank 21–40, không trùng/lệch | ✅ PASS |
| 6 | Format số nguyên không có `.0` (fix từ comment 21849) | `value: 0, 100, 80, 69` — không có số thập phân dư | ✅ PASS |
| 7 | `player.logo` / `country.country.logo` | Vẫn chưa có trong response (0/27 player mẫu) | ⚠️ Đã biết trước — không phải bug mới |

---

## 1. DTO và 9 key chỉ số

```
GET /api/v1/tennis/unique-tournament/g38gsxzml9gnl7t/season/a8qv3pj7d9ar7fj/top-players?language=en-GB
```

```json
{
  "data": {
    "unique_tournament_id": "g38gsxzml9gnl7t",
    "season_id": "a8qv3pj7d9ar7fj",
    "page": 1, "limit": 3,
    "statistics": [
      {"key": "first_serve_rate", "name": "1st Serve", "unit": "percent", "sort": "desc", "total": 234, "players": [...]},
      ...
    ]
  }
}
```

9 key trả đúng thứ tự: `first_serve_rate, first_serve_points_rate, second_serve_rate, second_serve_points_rate, aces_per_match, break_points_rate, break_points_saved_rate, double_faults_per_match, tiebreaks_won_rate` — khớp 100% danh sách Figma đã chốt (comment 20819/20882).

## 2. Format số nguyên (fix đã verify trên Staging, kiểm lại trên Production)

```
"value": 0      (không phải 0.0)
"value": 100    (không phải 100.0)
"value": 80     (không phải 80.0)
"value": 69     (không phải 69.0)
"value": 80.3   (giá trị lẻ vẫn giữ 1 chữ số thập phân)
```

Đúng yêu cầu re-test đã PASS trên Staging: "giá trị nguyên hiện không có số lẻ... giá trị lẻ vẫn giữ 1 chữ số".

## 3. Filter + phân trang

```
?stat=aces_per_match&limit=20&page=1  → 20 player, rank 1-20, sort desc
?stat=aces_per_match&limit=20&page=2  → 20 player, rank 21-40, tiếp nối liền mạch
```

Đúng hành vi "cuộn thêm tải trang tiếp theo" mô tả trong ticket.

## 4. player.logo / country.logo — vẫn chưa có (đã biết trước)

Quét toàn bộ 27 player mẫu (9 chỉ số × 3 player overview): **0/27** có field `player.logo`, **0/27** có field `country.logo`.

Theo lịch sử ticket: `player.logo` đã được app giải quyết phía client (comment 21603: "app lấy ảnh theo id ở đường team của tennis" — không cần field này trong response top-players). `country.logo` vẫn đang chờ BE bổ sung (comment 21676: "logo country sẽ lên sau nha anh, lên là nó tự hiện"; comment 22177 xác nhận đây vẫn là việc còn lại duy nhất bên cạnh Android load chậm). Đây là **gap đã biết, đã được PO/dev xác nhận sẽ bổ sung sau**, không phải bug phát sinh mới trên Production.

## Tổng kết

Route API `top-players` hoạt động đúng trên Production: đủ 9 key, DTO đúng shape, format số đã fix đúng (không còn `.0` dư cho giá trị nguyên), phân trang/filter hoạt động chính xác. Phần UI app (cờ quốc gia bo tròn, Android load chậm, bản dịch key) đã PASS re-test trên Staging trước khi release — **không nằm trong phạm vi lần test này** (chỉ test API, không có thiết bị để test UI app Production). `country.logo` còn thiếu trong API là gap đã biết trước, chờ BE bổ sung riêng, không tính là bug mới của ticket này.

**Chưa đăng Jira — chờ anh duyệt.**
