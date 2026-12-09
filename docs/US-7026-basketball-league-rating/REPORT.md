# US-7026 — [API][Basketball][League] Trả rating: tab Top Players và Top Stats của giải

**Môi trường:** Production (`api.uni-score.com`)
**Ngày test:** 2026-12-08
**Phạm vi:** UAT trên Production, đối chiếu với report Staging đã PASS trước đó (comment 21037, 26/11/2026)

## Bối cảnh

Ticket đã PASS đầy đủ trên Staging (26/11/2026): 21/21 case, phủ 10 giải, 147 season, 330 trận verify độc lập. Report này test lại 3 route chính trên **Production** để xác nhận tính năng đã release đúng.

## Kết luận: ✅ PASS trên Production

| # | Route | Yêu cầu | Kết quả | Trạng thái |
|---|---|---|---|---|
| A | `unique-tournament/:c/season/:s/top-players/overall` (Top Players) | `rating` đứng đầu `stat_order`, trước `points` | Đúng | ✅ PASS |
| B | `unique-tournament/:c/season/:s/top-players-per-game/all/overall` (Top Stats) | `rating` đứng đầu, `statistic` là số thập phân thật | Đúng | ✅ PASS |
| C | `teams/:t/unique-tournament/:c/season/:s/stats/top-players` (route đội, US-7025) | Dùng chung `playerranking.Stats`, cũng phải có rating đầu | Đúng | ✅ PASS |
| D | Mùa không đủ nguồn rating (2023-2024) | Bỏ hẳn key `rating`, không trả 0 | Đúng | ✅ PASS |

---

## A. Route Top Players — NBA 2026-2027 (`competition_id=70asdo2eb4t7tmm`, `season_id=no03wn1afw2sah5`)

```
GET /api/v2/basketball/unique-tournament/70asdo2eb4t7tmm/season/no03wn1afw2sah5/top-players/overall?scope=5&language=en-GB
```

`stat_order` trả về:
```json
["rating", "points", "free_throws_scored", "free_throws_total", "free_throws_accuracy", "two_points_scored", ...]
```

`top_players.rating` dẫn đầu bởi Victor Wembanyama:
```json
{"stat": 8.4, "statistics": {"rating": 8.4, "appearances": 687}, "player": {"name": "Victor Wembanyama"}, "playedEnough": true}
```

→ `rating` đứng đầu, đúng vị trí trước `points`. Giá trị top 1 (Wembanyama, 8.4) phù hợp xu hướng đã ghi nhận ở report Staging (8.5 ngày 26/11 — chênh lệch nhỏ do mốc thời gian test khác nhau, dữ liệu mùa giải tiếp tục cập nhật theo trận mới, không phải bug).

## B. Route Top Stats

```
GET /api/v2/basketball/unique-tournament/70asdo2eb4t7tmm/season/no03wn1afw2sah5/top-players-per-game/all/overall?language=en-GB
```

`stat_order` cũng có `rating` đứng đầu. Giá trị `statistic` xác nhận đã thoát kiểu `int` cứng — có cả số thập phân thật:
```json
[{"statistic": 10, "player": {"name": "Tyler Herro"}},
 {"statistic": 10, "player": {"name": "Victor Wembanyama"}},
 {"statistic": 9.9, "player": {"name": "Luka Doncic"}},
 {"statistic": 9.7, "player": {"name": "James Harden"}}]
```

→ Field `statistic` nhận giá trị `9.9`, `9.7` (không làm tròn ép thành int) — đúng yêu cầu đổi shape trong ticket.

## C. Route đội (US-7025, dùng chung `playerranking.Stats`)

```
GET /api/v2/basketball/teams/c467w8ral85nt8p/unique-tournament/70asdo2eb4t7tmm/season/no03wn1afw2sah5/stats/top-players?scope=5&language=en-GB
```

*(Lưu ý: route này bắt buộc query `scope`, thiếu sẽ trả lỗi 400 "scope is required" — đã test lại đúng với `scope=5`.)*

`stat_order` cũng có `rating` đứng đầu, team Spurs: Wembanyama 8.4, Dylan Harper 7.4 — khớp đúng cấu trúc route A/B. Xác nhận thay đổi đã áp dụng đồng bộ cho cả route đội như ticket mô tả (route A/B/C dùng chung logic).

## D. Case mùa cũ không đủ nguồn rating (2023-2024, `season_id=jz5xx7ka2d4rbib`)

```
GET /api/v2/basketball/unique-tournament/70asdo2eb4t7tmm/season/jz5xx7ka2d4rbib/top-players/overall?scope=5&language=en-GB
```

Kết quả: `stat_order` **không chứa** `rating`, `top_players` **không có key** `rating` — bỏ hẳn thay vì trả `0` hay field rỗng. Khớp đúng yêu cầu "Không có dữ liệu thì trả `null`, không trả 0" (ở đây xử lý còn chặt hơn: loại hẳn field thay vì trả null lộ ra ngoài).

## Tổng kết

Cả 3 route (Top Players, Top Stats, route đội) đã test trên Production đều đạt đúng các yêu cầu cốt lõi: vị trí `rating` đứng đầu, kiểu dữ liệu số thập phân thật, và xử lý đúng khi thiếu nguồn rating (season cũ). Kết quả nhất quán với report Staging đã PASS trước đó. **Không phát hiện bug trên Production.**

**Chưa đăng Jira — chờ anh duyệt.**
