# US-6694 — [API][Tennis][Player details] Player comparison

**Môi trường:** Production (`api.uni-score.com`)
**Ngày test:** 2026-12-08
**Phạm vi:** UAT API trên Production, tái kiểm nghi vấn bug đã báo trên Staging (comment 21854, 03/12/2026).

**Route:** `GET /api/v2/tennis/player/{ref_id}/compare-statistics` (không filter `unique_tournament_id`/`season_id`/`ground`)

> **Đính chính:** bản nháp đầu kết luận route vẫn còn bug cũ (Cyrus Mahjoob `matches_played: 26` dù `statistics/seasons` trả `has_stats: false`). Đọc lại comment 21886, dev Dong Le Van đã xác nhận trực tiếp case này: **"có trận từ ITF/Juniors nha"** — tức Mahjoob thực ra có trận ở giải ITF/Juniors, nằm trong whitelist 16 giải chính thức (comment 21010/21042). Vậy `matches_played: 26` của `compare-statistics` là **đúng** (tính đúng trận ITF/Juniors), không phải bug còn sót như tôi hiểu nhầm ban đầu. `has_stats: false` ở `statistics/seasons` không mâu thuẫn — route đó phục vụ mục đích khác (danh sách season/giải theo mặt sân để hiển thị filter), không phải nguồn đối chiếu duy nhất cho tổng số trận.

## Kết luận: ✅ PASS — route tính đúng, bug đã báo trên Staging (comment 21854) đã được dev làm rõ là hiểu nhầm của tester, không phải lỗi hệ thống

| Player | `statistics/seasons` | `compare-statistics` không filter | Giải thích | Trạng thái |
|---|---|---|---|---|
| Cyrus Mahjoob (`o6jam3j6xy2s3t6`) | `has_stats: false` | `matches_played: 26, matches_won: 15` | Có trận ITF/Juniors (giải chính thức) — dev xác nhận comment 21886 | ✅ PASS |
| Sean Grosman (`54cvbxj0l27prp4`) | `has_stats: false` | `matches_played: 0` | Không có trận giải chính thức nào | ✅ PASS |
| Salvador Price (`9zuz9rj5834si6u`) | `has_stats: true`, 5 giải | `matches_played: 59, matches_won: 24` | Khớp 5 giải chính thức | ✅ PASS |

## Chi tiết

```
GET /api/v2/tennis/player/o6jam3j6xy2s3t6/statistics/seasons?language=en
→ {"has_stats": false, "years": [], "uniqueTournamentSeasons": []}

GET /api/v2/tennis/player/o6jam3j6xy2s3t6/compare-statistics?language=en
→ {"matches_played": 26, "matches_won": 15, ...}
```

Ban đầu tôi hiểu `has_stats: false` ở `statistics/seasons` nghĩa là "0 trận giải chính thức", nên coi `matches_played: 26` là dữ liệu rò rỉ từ giải Exhibition. Nhưng theo dev xác nhận, Mahjoob thực tế có trận ITF/Juniors — các giải này nằm trong whitelist chính thức nên được `compare-statistics` tính đúng. Hai route phục vụ mục đích khác nhau (`statistics/seasons` cho mục đích hiển thị filter theo mùa/mặt sân, `compare-statistics` tính tổng toàn sự nghiệp theo whitelist giải) nên không nhất thiết phải khớp `has_stats`.

Hai case đối chứng Grosman (0 trận, đúng) và Price (59 trận khớp 5 giải chính thức, đúng) đều nhất quán với route hoạt động đúng.

## Tổng kết

Route `compare-statistics` tính đúng toàn bộ trận ở các giải thuộc whitelist 16 giải chính thức, bao gồm cả ITF/Juniors — đúng như spec đã chốt qua thảo luận nghiệp vụ (comment 20973, 21010, 21042). Không phát hiện bug trên Production.

**Chưa đăng Jira — chờ anh duyệt.**
