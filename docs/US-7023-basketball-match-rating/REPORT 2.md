# US-7023 — [API][Basketball][Match] Trả rating cầu thủ: lineups, best players, thống kê và so sánh cầu thủ trong trận

**Môi trường:** Production (`api.uni-score.com`)
**Ngày test:** 2026-12-08
**Phạm vi:** UAT API trên Production, tiếp nối report Staging đã PASS (comment 21070, 26/11/2026 — Playwright 8/8 PASS + quét diện rộng ~12.341 điểm kiểm trên Staging, 0 vấn đề)

## Kết luận: ✅ PASS — 5/5 route đã test trên Production

**Test case chính:** Houston Rockets 121-110 Phoenix Suns (`event_id=ykcv4zx2vkhfv5u`, NBA) — Alperen Sengun `rating=8.6` dùng làm giá trị đối chiếu xuyên route.

| # | Route | Yêu cầu TDD | Kết quả Production | Trạng thái |
|---|---|---|---|---|
| 1 | `GET /event/:id/lineups` | `rating` sau `substitute`, trước `statistics`; không trả `rating_status` | Field order đúng, không có `rating_status` | ✅ PASS |
| 2 | `GET /event/:id/home/:h/away/:a/best-players` | `value` = rating, kiểu float (không cắt int) | `value: 8.6` (float), `label: "rating"` | ✅ PASS |
| 3 | `GET /event/:id/players/:p/statistics` | `player.rating` ở cấp `player`, không phải item trong `statistics` | `data.player.rating = 8.6`, không lẫn vào mảng `statistics` | ✅ PASS |
| 4 | `GET /event/:id/players/:p/compare` | `rating` là item đầu tiên trong `statistics`, trước `minutes_played` | `statistics[0] = {"name":"rating","value":8.6}`, trước `minutes_played` | ✅ PASS |
| 5 | `GET /event/:id/players/compare/list` | `rating` field đầu tiên mỗi cầu thủ, trước `minutes`/`points`; sort vẫn theo `points` | Field order đúng; mảng vẫn sort giảm dần theo `points` | ✅ PASS |

---

## 1. Route lineups

```
GET /api/v2/basketball/event/ykcv4zx2vkhfv5u/lineups?language=en-GB
```

```json
{
  "player": {"id": "a8qv35xdd71s7fj", "name": "Alperen Sengun"},
  "position": "C", "shirtNumber": "28",
  "substitute": false,
  "rating": 8.6,
  "statistics": { "score": 35, "totalRebound": 12, ... }
}
```

Thứ tự field `['player','position','shirtNumber','substitute','rating','statistics']` — đúng "sau `substitute`, trước `statistics`". Không có field `rating_status` ở bất kỳ cầu thủ nào.

## 2. Route best-players

```
GET /api/v2/basketball/event/ykcv4zx2vkhfv5u/home/no03wn1ag48sah5/away/m2q3xldaxncn2ed/best-players?language=en-GB
```

```json
{
  "bestHomeTeamPlayer": {"label": "rating", "player": {"name": "Alperen Sengun"}, "value": 8.6, ...},
  "bestAwayTeamPlayer": {"label": "rating", "player": {"name": "Devin Booker"}, "value": 7.7, ...}
}
```

`value` là kiểu `number` (float, giữ 1 chữ số thập phân) — đúng quyết định "đổi sang float" đã chốt trong ticket. `value: 8.6` khớp đúng `rating` của Sengun ở route lineups.

## 3. Route statistics (player header)

```
GET /api/v2/basketball/event/ykcv4zx2vkhfv5u/players/a8qv35xdd71s7fj/statistics?language=en-GB
```

```json
"player": {
  "id": "a8qv35xdd71s7fj", "name": "Alperen Sengun", "shirt": "28",
  "starter": true, "played": true, "on_court": false,
  "rating": 8.6
}
```

`rating` nằm ở cấp `player` (cạnh `on_court`), không xuất hiện như item trong mảng `statistics` (period ALL/Q1-Q4) — đúng yêu cầu. Giá trị `8.6` khớp tuyệt đối với lineups.

## 4. Route compare

```
GET /api/v2/basketball/event/ykcv4zx2vkhfv5u/players/a8qv35xdd71s7fj/compare?language=en-GB
```

```json
"player": {"rating": 8.6, ...},
"statistics": [
  {"name": "rating", "display": "8.6", "value": 8.6},
  {"name": "minutes_played", "display": "37", "value": 37},
  {"name": "points", "display": "35", "value": 35},
  ...
]
```

`rating` là item đầu tiên trong `statistics`, trước `minutes_played` — đúng ticket. `player.rating` cũng khớp.

## 5. Route compare/list

```
GET /api/v2/basketball/event/ykcv4zx2vkhfv5u/players/compare/list?language=en-GB
```

Mỗi cầu thủ: `{"player": {...}, "shirtNumber": "28", "starter": true, "played": true, "on_court": false, "rating": 8.6, "minutes": 37, "points": 35}` — thứ tự field `rating → minutes → points` đúng ticket.

Kiểm tra sort toàn bộ danh sách home + away (27 cầu thủ):
```
HOME points: [35, 20, 18, 15, 11, 9, 8, 3, 2, 0, 0, 0, 0, 0]
AWAY points: [32, 31, 13, 12, 10, 4, 2, 2, 2, 2, 0, 0, 0]
```
Giảm dần tuyệt đối ở cả 2 đội — **sort vẫn theo `points`, không đổi sang `rating`**, đúng ghi chú trong ticket.

`rating` của các cầu thủ không có dữ liệu (0 phút, 0 điểm, chưa ra sân) đều trả **`null`**, không có trường hợp nào trả `0` — đúng quy tắc "chưa chấm thì null, không trả 0".

## 6. Quét mở rộng — field order & định dạng rating trên nhiều trận

Lấy 230 trận NBA/NBA_G_League/EuroLeague/LBA/BSL/khác đã kết thúc ngày 07/12/2026 (`scheduled-events` API), lấy mẫu đều 46 trận, gọi route `lineups` cho từng trận, kiểm tra mọi cầu thủ cả 2 đội:

- Thứ tự field `substitute → rating → statistics`: đúng 100%
- Định dạng `rating`: trong khoảng 0–10, tối đa 1 chữ số thập phân: đúng 100%

**Kết quả: 46/46 trận OK, 0 vi phạm.**

## Tổng kết

Toàn bộ 5 route đã verify trên Production đều đúng theo đặc tả TDD US-6879/US-4991/US-4989, nhất quán với kết quả PASS trên Staging (12.341 điểm kiểm, 0 vấn đề). `rating` xuất hiện đúng vị trí, đúng định dạng, đúng xử lý null ở cả 5 route; quét mở rộng 46 trận không phát hiện vi phạm nào. **Không phát hiện bug trên Production.**

**Chưa đăng Jira — chờ anh duyệt.**
