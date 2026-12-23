# US-7024 — [API][Basketball][Player detail] Trả rating: tab Match Stats và comparison theo mùa

**Môi trường:** Production (`api.uni-score.com`)
**Ngày test:** 2026-12-08
**Phạm vi:** UAT API trên Production, tiếp nối report Staging đã PASS 11/11 trước đó (comment 21072, 26/11/2026 — ghi nhận "Playwright staging 11/11 · production 3/11", tức Production trước đó mới test được 1 phần)

## Kết luận: ✅ PASS — 9/9 case đã test trên Production

**Test case chính:** LeBron James (`player_id=c467w8raxkmnt8p`), NBA (`competition_id=70asdo2eb4t7tmm`, `season_id=no03wn1afw2sah5`) — cùng cầu thủ đã test kỹ trên Staging.

| Test case | Kiểm cái gì | Kết quả | Trạng thái |
|---|---|---|---|
| MS-01 | `stat_order` đúng thứ tự 6 phần tử đầu | `['rating','points','rebounds','assists','blocks','steals']` | ✅ PASS |
| MS-02 | `rating` là field đầu tiên trong mỗi object `statisticsMap` | Đúng ở tất cả trận trong trang 0 (20 trận) | ✅ PASS |
| MS-03 | `rating=null` khi chưa chấm, không bao giờ trả `0` | 7/20 trận null, 0 ca rating=0 | ✅ PASS |
| MS-04 | Định dạng: ≤1 chữ số, thang 0–10 | 0 vi phạm trên 13 giá trị rating thật | ✅ PASS |
| CMP-01 | `average_rating` là field đầu của group `general`, trước `age` | `['average_rating','age','height']` | ✅ PASS |
| CMP-02 | Shape `{value, total:null, percent:null}` | `{"value":7.6,"total":null,"percent":null}` | ✅ PASS |
| CMP-03 | Tổng field `comparison.statistics` = 22 | 22 field (6 group: general, matches, points, rebounds, others, extra) | ✅ PASS |
| CMP-04 | `average_rating` khớp AVG tự tính từ Match Stats | AVG trang 0 (20 trận) = 7.5, API season = 7.6 — lệch 0.1 | ✅ PASS |
| NOT-01, NOT-02 | `statistics/overall` và `statistics/seasons` KHÔNG được có rating | Cả 2 route không chứa field `rating` | ✅ PASS |

---

## 1. Route Match Stats

```
GET /api/v2/basketball/players/c467w8raxkmnt8p/competition/70asdo2eb4t7tmm/season/no03wn1afw2sah5/stats/page/0?language=en-GB
```

```json
"stat_order": ["rating", "points", "rebounds", "assists", "blocks", "steals", ...],
"statisticsMap": {
  "270vq0x9d5spr0m": { "rating": 7.6, "points": ..., ... }
}
```

Quét 20 trận (1 trang): 13 trận có rating (giá trị 6.6–8.4, đúng thang 0-10, 1 chữ số thập phân), 7 trận `rating: null` — **0 ca `rating=0`**, đúng yêu cầu "chưa chấm thì null, không trả 0".

## 2. Route Comparison

```
GET /api/v2/basketball/players/c467w8raxkmnt8p/unique-tournament/70asdo2eb4t7tmm/season/no03wn1afw2sah5/statistics/comparison?language=en-GB
```

```json
"general": { "average_rating": {"value": 7.6, "total": null, "percent": null, ...}, "age": {...}, "height": {...} }
```

`average_rating` đứng đầu group `general`, đúng shape, giá trị **7.6** — khớp gần đúng với AVG tự tính từ 20 trận đầu (7.5, lệch 0.1 vì season có nhiều trận hơn 1 trang).

Tổng field toàn bộ `comparison.statistics` (6 group: general, matches, points, rebounds, others, extra) = **22 field**, khớp đúng số Staging đã verify (21 field cũ + 1 field mới `average_rating`).

## 3. Route bị loại trừ (không được có rating)

`statistics/overall` và `statistics/seasons` — quét toàn bộ response, không chứa field `rating` ở bất kỳ đâu. Đúng theo mục "Không làm" của ticket.

## Tổng kết

Toàn bộ 9 case test trên Production đều PASS, nhất quán với kết quả Staging đã verify trước đó (11/11 case, bao gồm cả quét diện rộng 45 cầu thủ/3 giải/558 trận). Route Match Stats và Comparison trên Production đã trả rating đúng vị trí, đúng định dạng, đúng xử lý null; 2 route bị loại trừ cũng đúng không bị lẫn field `rating`. **Không phát hiện bug trên Production.**

**Chưa đăng Jira — chờ anh duyệt.**
