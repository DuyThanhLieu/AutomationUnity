# US-7886 — [API][Tennis][Search] Enhance search tennis theo luồng mới của football/basketball

**Môi trường:** Production (`api.uni-score.com`)
**Route:** `GET /api/v2/search/all?q=<keyword>&page=1&sport=tennis&lang=VN&language=en`
**Ngày test:** 2026-12-08
**Phạm vi:** UAT API trên Production, chạy theo bộ golden case TEN-01..TEN-18 trong plan (comment 22277). Report Staging trước đó (comment 22281) chỉ test 5 case rất cơ bản (API trả JSON, có player/competition, có field `type`) — **chưa chạy bất kỳ golden keyword nào trong plan** (alcaraz, sinner, wimbledon, sinner alcaraz...), nên chưa đủ cơ sở kết luận PASS cho mục tiêu chính của ticket (ranking độ phổ biến, loại bỏ VĐV ảo/alias, tìm trận).

## Kết luận: ⚠️ PASS phần ranking chính, còn 1 bug phụ (entity "(Srl)" chưa lọc hết)

> **Đính chính:** bản nháp đầu ghi "Carlos Alcaraz không xuất hiện" là **hiểu nhầm của tôi** — `short_name` trả về là `"C.Alcaraz Garfia"` (Garfia là họ thật thứ hai của Carlos Alcaraz, đã xác minh qua `GET /tennis/player/b1ta1qjnex1nbib` → `name: "Carlos Alcaraz Garfia"`, cùng id dùng trong kết quả trận `sinner alcaraz`). Đây chính là Carlos Alcaraz thật (`ranking:2, points:8600, user_count:240125`), đứng **#1 kết quả** — TEN-07 và TEN-13 thực ra PASS. Đã sửa lại bảng dưới đây cho đúng.

| # | Case | Expected | Thực tế Production | Trạng thái |
|---|---|---|---|---|
| TEN-07 | Search `alcaraz` | Carlos Alcaraz xếp trước A.Alcaraz Ivorra | `C.Alcaraz Garfia` (= Carlos Alcaraz thật, ranking 2, 240k user) xếp **#1/12**, trước `A.Alcaraz Ivorra` (#8, ranking 0) | ✅ PASS |
| TEN-08 | Search `sinner` | Jannik Sinner xếp cao, không bị đẩy bởi VĐV ảo | `J.Sinner` (ranking 1, 225k user) xếp **#1/3** đúng | ✅ PASS |
| Djokovic (bổ sung) | Search `djokovic` | VĐV nổi tiếng xếp đầu | `N.Djokovic` (ranking 6, 265k user) xếp **#1/7** đúng | ✅ PASS |
| TEN-05 | Loại VĐV ảo/placeholder | Không trả về VĐV ảo | `C.Alcaraz (Srl)`, `J.Sinner (Srl)`, `N.Djokovic (Srl)` — entity riêng biệt (id khác), toàn bộ `ranking=0, points=0, user_count=0` — vẫn lọt vào cuối danh sách cả 3 keyword | ❌ FAIL |
| TEN-09 | Search `wimbledon` | Không trùng lặp giải đấu | 18 kết quả, đều là sub-event khác nhau thật (Singles/Doubles/Juniors/Wheelchairs/Legends), không phát hiện trùng lặp giả | ✅ PASS |
| TEN-13 | Search `sinner alcaraz` | Trả về trận có đúng 2 VĐV | 20 trận thật (Monte Carlo, ATP World Tour Finals, US Open...), `away_team.id` khớp đúng id Carlos Alcaraz đã xác minh | ✅ PASS |

---

## 1. TEN-07 — Carlos Alcaraz xếp #1 đúng yêu cầu

```
GET /api/v2/search/all?q=alcaraz&sport=tennis&language=en
```

```
1. C.Alcaraz Garfia  ← Carlos Alcaraz thật (ranking:2, points:8600, user_count:240125)
2. S.Alcaraz (ranking 0)
3. M.Alcaraz (ranking 0)
...
8. A.Alcaraz Ivorra (ranking 0)  ← ví dụ bug cũ ticket nêu, giờ đã xếp sau Carlos Alcaraz đúng yêu cầu
...
12. C.Alcaraz (Srl) (ranking 0) ← entity riêng, xem mục 2
```

Xác minh `C.Alcaraz Garfia` chính là Carlos Alcaraz qua route player detail:
```
GET /tennis/player/b1ta1qjnex1nbib → {"name": "Carlos Alcaraz Garfia", "country": "Spain", ...}
```
"Garfia" là họ thật thứ hai của Carlos Alcaraz — `short_name` trong search chỉ hiển thị dạng rút gọn khác với kỳ vọng ban đầu của tôi, không phải thiếu dữ liệu. **TEN-07 PASS.**

## 2. Bug phụ — entity "(Srl)" vẫn lọt vào kết quả (nghi là VĐV ảo/trùng)

```json
{
  "name": "N.Djokovic (Srl)",
  "ranking": 0, "points": 0, "market_value": 0, "user_count": 0,
  "id": "1ztvulj60l2r5s2"
}
```

Entity dạng `<Tên> (Srl)` xuất hiện ở cả 3 keyword test (`alcaraz`, `sinner`, `djokovic`), luôn có `ranking/points/market_value/user_count = 0` — đặc điểm rõ ràng của entity rác/placeholder mà TEN-05 yêu cầu loại bỏ. Response **không có field `virtual`** để FE tự lọc — nếu BE định lọc ở tầng search thì rõ ràng chưa lọc hết.

## 3. TEN-13 — tìm trận theo 2 tên, đúng đối tượng thật

```
GET /api/v2/search/all?q=sinner%20alcaraz&sport=tennis&language=en
→ 20 trận thật: ATP Monte Carlo, ATP World Tour Finals, US Open Men Singles...
away_team.id = b1ta1qjnex1nbib (khớp đúng id Carlos Alcaraz đã xác minh ở mục 1)
```

Cơ chế tìm trận theo tên 2 VĐV hoạt động đúng, trả về đúng các trận thật giữa Sinner và Carlos Alcaraz. **TEN-13 PASS.**

## 4. TEN-09 — Wimbledon không trùng lặp

18 kết quả competition, mỗi kết quả là 1 sub-event thật khác nhau (Men/Women Singles, Doubles, Mixed, Qualification, Legends, Juniors, Wheelchairs) — không phát hiện bản ghi trùng lặp giả (không phải lỗi mô tả trong ticket "wimbledon trùng nhiều dòng" của luồng cũ). **PASS.**

## Tổng kết

Route search tennis v2 đã chạy trên Production và hoạt động đúng với các case trọng tâm ticket mô tả: Carlos Alcaraz, Sinner, Djokovic đều xếp #1 đúng độ phổ biến/ranking thật; Wimbledon không còn trùng lặp như luồng cũ; tìm trận theo 2 tên VĐV trả đúng đối tượng thật. Vấn đề còn lại duy nhất là entity dạng `(Srl)` — nghi là VĐV ảo/trùng, luôn có `ranking/points/user_count = 0` — vẫn chưa được lọc khỏi kết quả ở cả 3 keyword test (TEN-05).

**Đề xuất:** báo dev làm rõ ý nghĩa/nguồn gốc entity hậu tố "(Srl)" (có thể là bản ghi "sức khỏe"/injury placeholder hoặc tương tự từ TheSports) để xác nhận có đúng là loại VĐV ảo cần lọc theo TEN-05 hay không, và nếu đúng thì bổ sung filter ở tầng search.

**Chưa đăng Jira — chờ anh duyệt.**
