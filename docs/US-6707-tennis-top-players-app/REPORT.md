# US-6707 — [APP][Tennis][Tournament] Top Players tab

## Kết quả: 🔴 FAIL — bug load lâu đã biết trước vẫn còn trên build hiện tại, chặn toàn bộ phần test còn lại

| | |
|---|---|
| Ngày test | 03/12/2026 |
| Môi trường | Staging — app Android `com.unity.uniscore.stag`, build `versionName 26.12.03` / `versionCode 26120302` (máy Redmi Note 9S, `597626c9`) + API `opta-api.uniscore.vn` |
| Tournament test | Australian Open Men Singles, mùa 2025 (`unique_tournament_id=jqcfxznm77nndt6`, `season_id=54cvbxjk9nznl7t`) — cùng dữ liệu đã PASS ở US-6708 (Web) |
| Spec | Comment Dong Le Van (25/11, chốt route/DTO) + Nguyên Phạm Hoàng Phúc (01/12–02/12, các vòng fix) + Justin Lieu (02/12, báo 4 bug) |

**Route app dùng:** `GET /api/v1/tennis/unique-tournament/{ref_id}/season/{season_id}/top-players?stat=&limit=&page=` (khác route Web dùng `v2`, nhưng cùng dữ liệu gốc).

---

## 1. 🔴 Bug đã biết trước (Justin đã báo 02/12) — vẫn còn trên build `26120302`, mức độ nặng hơn ghi nhận ban đầu

**Các bước:**
1. Vào Australian Open Men Singles → đổi mùa sang 2025 (có data thật, đã verify đúng ở US-6708).
2. Tap tab "Cầu thủ hàng đầu".
3. Màn hình chỉ hiện spinner loading, không có nội dung nào khác.

**Kết quả quan sát:**
- Đã chờ và chụp lại liên tục: vẫn còn spinner ở **8 giây**, **28 giây**, **48 giây**, và vẫn còn loading ở lần chụp cuối cùng (~70+ giây) — không có dấu hiệu sẽ load xong.
- Lặp lại 2 lần độc lập (back ra, chọn lại tournament, đổi lại mùa 2025, vào lại tab) — **cả 2 lần đều bị treo loading giống hệt nhau**, không phải lỗi ngẫu nhiên 1 lần.
- Đối chứng: gọi trực tiếp route API mà app dùng —
  ```
  GET https://opta-api.uniscore.vn/api/v1/tennis/unique-tournament/jqcfxznm77nndt6/season/54cvbxjk9nznl7t/top-players?language=vi
  ```
  → trả về **HTTP 200 trong 0.2 giây**, dữ liệu đầy đủ đúng 9 bảng thống kê (`first_serve_rate`, `first_serve_points_rate`, `second_serve_rate`, `second_serve_points_rate`, `aces_per_match`, `break_points_rate`, `break_points_saved_rate`, `double_faults_per_match`, `tiebreaks_won_rate`), `total` mỗi bảng từ 153–239 — khớp hoàn toàn với số liệu đã verify đúng ở US-6708 (Web).

→ **API backend trả lời cực nhanh và đúng dữ liệu, nhưng app Android không hiển thị được** — vấn đề nằm ở phía app (xử lý response, parse DTO, hoặc logic gọi API), không phải do API chậm hay sai.

**Mức độ nghiêm trọng:** đây không phải bug "load chậm" như mô tả trong comment Justin (02/12): *"Android: vào tab Top Players loading khá lâu mới hiện data"* — mức độ thực tế quan sát được trong lần test này là **treo vô hạn, không bao giờ hiện data**, nặng hơn mô tả ban đầu trong ticket.

**Liên hệ bản fix đã có:** comment Nguyên Phạm Hoàng Phúc (02/12, 21:24) xác nhận rõ: *"Android load chậm: CHƯA xử lý trong bản fix này, anh sẽ xem tiếp bên Android"* — bug này đã được dev biết trước và xác nhận **chưa fix**, bản build hiện tại (`26120302`, cao hơn bản fix lần cuối `26120301`) **vẫn còn bug y hệt**, chưa thấy cải thiện.

## 2. Các hạng mục khác — chưa verify được do bug #1 chặn hoàn toàn luồng test

Vì tab không bao giờ hiện UI, các điểm sau trong spec **không thể test trên app** ở lần này (đã verify tương đương qua API/Web, nhưng không verify được qua UI app thật):

| Hạng mục cần test theo spec | Trạng thái |
|---|---|
| Format số nguyên không dư `.0`, giữ số thập phân thật | ⬜ Không thể verify qua UI app (API trả đúng, xem mục 3) |
| Cờ quốc gia hiển thị tròn đều 12pt, không bị cắt | ⬜ Không thể verify — tab không hiện nội dung |
| Logo giải "WTA 125k Quito" ở dark mode (dev chủ động nhờ check lại) | ⬜ Không thể verify — tab không hiện nội dung |
| Avatar cầu thủ hiện đúng ảnh thật (route team, không phải player) | ⬜ Không thể verify — tab không hiện nội dung |
| Đối chiếu 9 bảng thống kê, sort/rank với Web (US-6708 đã PASS) | ⬜ Không thể verify qua UI app (dữ liệu API đối chiếu khớp, xem mục 3) |

## 3. Đối chứng dữ liệu API (route `v1`, app dùng) — ✅ đúng, khớp với Web (`v2`, US-6708)

| Bảng (`key`) | `total` (route v1, app) | Ghi chú |
|---|---|---|
| `first_serve_rate` | 239 | Khớp US-6708 |
| `first_serve_points_rate` | 239 | Khớp US-6708 |
| `second_serve_rate` | 239 | Khớp US-6708 |
| `second_serve_points_rate` | 239 | Khớp US-6708 |
| `aces_per_match` | 239 | Khớp US-6708 |
| `break_points_rate` | 233 | Khớp US-6708 |
| `break_points_saved_rate` | 239 | Khớp US-6708 |
| `double_faults_per_match` | 239 | Khớp US-6708 |
| `tiebreaks_won_rate` | 153 | Khớp US-6708 |

Format số: raw JSON không có giá trị dạng `X.0` dư (`100`, `78`, không phải `100.0`), số thập phân thật vẫn giữ 1 chữ số (`80.1`) — đúng pattern đã fix, giống US-6708. → Nếu app hiển thị được, nhiều khả năng phần số liệu sẽ đúng vì dùng chung data gốc đã verify đúng; nhưng **không có cách khẳng định chắc chắn phần UI (cờ, avatar, logo giải) cho tới khi bug treo loading được fix**.

## 4. Kết luận

🔴 **US-6707 FAIL** — bug load lâu ở tab "Cầu thủ hàng đầu" trên app Android (đã được Justin báo trước 02/12, dev xác nhận "chưa xử lý trong bản fix này") **vẫn còn nguyên trên build hiện tại** (`26120302`, cao hơn bản fix lần cuối `26120301`). Qua lần test này, mức độ thực tế quan sát được (treo liên tục nhiều chục giây, không tự hết loading trong thời gian theo dõi, lặp lại ổn định ở 2 lần thử) có vẻ nặng hơn cách diễn đạt "loading khá lâu" ban đầu — đáng để dev cân nhắc mức ưu tiên, nhưng về bản chất đây là cùng 1 bug đã biết, không phải phát hiện mới.

Toàn bộ các điểm còn lại của spec (format số, cờ quốc gia, logo giải dark mode, avatar cầu thủ) **không thể test được qua UI app** cho tới khi bug này được xử lý — cần dev fix xong phần Android trước, sau đó mới test lại được đầy đủ phần còn lại.

**Gợi ý hướng điều tra cho dev:** vì API trả lời rất nhanh và đúng dữ liệu, nghi vấn nằm ở tầng app — có thể lỗi parse response (field nào đó không khớp DTO mong đợi gây exception âm thầm), hoặc lỗi logic gọi API bị treo ở tầng network layer riêng của Android (đã từng có ghi chú "MR Android khác MR RN, port sau" — khả năng cao bản port Kotlin còn thiếu xử lý đúng).

Chưa đăng Jira — chờ anh duyệt.
