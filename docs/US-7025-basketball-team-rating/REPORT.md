# US-7025 — [API][Basketball][Team] Trả rating: averageRating của đội và top players của đội

**Môi trường:** Production (`api.uni-score.com`)
**Ngày test:** 2026-12-08
**Phạm vi:** test API trên Production, đối chiếu với report Staging đã PASS trước đó (comment 21086, 26/11/2026, 7/7 case PASS)

## Kết luận: ✅ PASS trên Production

| # | Route | Yêu cầu | Kết quả | Trạng thái |
|---|---|---|---|---|
| A | `teams/:t/unique-tournament/:c/season/:s/statistics/overall` | `averageRating` điền đúng giá trị, đúng vị trí (sau `heightSampleCount`, trước `num_championships`) | Đúng | ✅ PASS |
| B | `teams/:t/unique-tournament/:c/season/:s/stats/top-players` | 41 key, `rating` đứng đầu `stat_order` | Đúng | ✅ PASS |
| C | `teams/:t/unique-tournament/:c/season/:s/top-players/overall` (8-leader) | Giữ nguyên 8 key, KHÔNG thêm `rating` | Đúng | ✅ PASS |

**Test case:** Los Angeles Lakers (`team_id=2wogs0bawkcr1xj`), NBA 2026-2027 (`competition_id=70asdo2eb4t7tmm`, `season_id=no03wn1afw2sah5`), scope=5 — cùng đội đã test kỹ trên Staging, để so sánh trực tiếp.

---

## A. `statistics/overall` — vị trí và giá trị `averageRating`

```
GET /api/v2/basketball/teams/2wogs0bawkcr1xj/unique-tournament/70asdo2eb4t7tmm/season/no03wn1afw2sah5/statistics/overall?scope=5&language=en-GB
```

Kiểm tra vị trí field trong object `statistics` (62 key tổng):

```
index 39: heightSampleCount
index 40: averageRating  = 6.9
index 41: num_championships
```

→ Đúng vị trí yêu cầu ("giữ chỗ cũ trong block General: sau `heightSampleCount`, trước `num_championships`"). Giá trị **6.9** khớp tuyệt đối với giá trị đã verify độc lập trên Staging (report Staging: "6.9 = 6.9 khớp tuyệt đối", tự tính từ 176 lượt rating/18 trận).

## B. `stats/top-players` — 41 key, rating đứng đầu

```
GET /api/v2/basketball/teams/2wogs0bawkcr1xj/unique-tournament/70asdo2eb4t7tmm/season/no03wn1afw2sah5/stats/top-players?scope=5&language=en-GB
```

`stat_order` có đúng **41 key**, bắt đầu bằng `rating, points, free_throws_scored, ...`.

Top 1 Lakers theo rating: **Luka Doncic (7.8)**, tiếp theo Austin Reaves (7.4), Walker Kessler (7.2) — cùng xu hướng dẫn đầu như report Staging ghi nhận (Doncic cũng là player tham chiếu chính trong các case B-02/B-03 trên Staging).

## C. `top-players/overall` (8-leader) — không được thêm rating

```
GET /api/v2/basketball/teams/2wogs0bawkcr1xj/unique-tournament/70asdo2eb4t7tmm/season/no03wn1afw2sah5/top-players/overall?scope=5&language=en-GB
```

`leaders` trả đúng **8 key**: `points, rebounds, assists, steals, blocks, field_goal_percentage, free_throw_percentage, three_point_percentage` — không có `rating`.

→ Đúng theo quyết định của ticket (phần "CẦN REVIEW" đã quyết không thêm rating vào route 8-leader này, giữ nguyên hợp đồng cũ).

## Tổng kết

Cả 3 route đã test trên Production đều khớp đúng yêu cầu: `averageRating` đúng vị trí và giá trị hợp lý, route `stats/top-players` có rating đứng đầu trong 41 key, route 8-leader giữ nguyên không bị thêm field. Kết quả nhất quán với report Staging đã PASS trước đó (26/11). **Không phát hiện bug trên Production.**

**Chưa đăng Jira — chờ anh duyệt.**
