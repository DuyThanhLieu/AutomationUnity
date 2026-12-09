# US-6835 — [App][Football][Team details][Team comparison] Update general information theo bộ filter

## Kết quả: ✅ PASS — general information đã đổi đúng theo filter giải/mùa

| | |
|---|---|
| Ngày test | 03/12/2026 |
| Môi trường | Staging — app Android `com.unity.uniscore.stag`, build `versionCode 26120302` |
| Đội test | Liverpool (Team details → So sánh đội) |
| Spec | Comment Dong Le Van (27/11, DTO `general_information`) + Tony Stark Jr (27/11, rule ẩn market_value khi null) + Nguyên Phạm Hoàng Phúc (02/12, xác nhận lên staging) |

**Route:** `GET /api/v2/football/team/{team_id}/unique-tournament/{comp_id}/season/{season_id}/statistics/overall-v2` — bổ sung field `data.general_information` (`total_trophies`, `average_age`, `average_height`, `market_value`, `market_value_currency`).

---

## 1. ✅ General information refetch đúng khi đổi filter mùa — hết bug ban đầu

**Bug ban đầu:** phần "Thông tin chung" (General information) trong "So sánh đội" đứng yên 1 giá trị cố định, không đổi theo filter giải/mùa đang chọn.

**Kết quả test:** vào Liverpool → So sánh đội → đổi filter mùa Premier League từ **2026-2027** sang **2023-2024**:

| Mùa | Tổng số danh hiệu | Tuổi TB cầu thủ | Chiều cao TB |
|---|---|---|---|
| 2026-2027 | 20 | 25.3 | 183.3 cm |
| 2023-2024 | 19 | 23.1 | 183.1 cm |

→ Cả 3 chỉ số đều **thay đổi đúng** ngay khi đổi mùa, không còn đứng yên như bug ban đầu. Đã refetch lại data theo đúng `unique_tournament_id` + `season_id` đang chọn.

## 2. ✅ Market value ẩn đúng khi API trả `null`

Theo comment Tony Stark Jr (27/11): dữ liệu market value theo mùa hiện chưa có, quyết định là **ẩn dòng "Current market value"** khi không có data, thay vì hiện placeholder sai (0 hoặc trống).

Quan sát thực tế trên cả 2 mùa test (2026-2027 và 2023-2024): phần "Thông tin chung" chỉ hiện đúng 3 dòng (Tổng số danh hiệu, Tuổi TB, Chiều cao TB), **không có dòng market value nào hiện ra** — khớp đúng quyết định ẩn khi null.

*(Chưa test được case market_value có giá trị thật khác null — do giới hạn thời gian phiên test, cần vòng test riêng với đội có market value đã công bố nếu môi trường Staging hỗ trợ.)*

## 3. Kết luận

✅ **US-6835 PASS** — bug chính (general information không đổi theo filter) đã được fix đúng: 3 chỉ số refetch chính xác theo mùa, đã verify qua 2 mùa khác nhau với số liệu thực tế khác biệt rõ ràng. Rule ẩn market value khi null cũng đúng theo quyết định đã chốt.

Chưa đăng Jira — chờ anh duyệt.
