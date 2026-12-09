# US-6834 — [API][Football][Team details][Team comparison] Update general infomation theo bộ filter

## Kết quả: ✅ PASS — không phát hiện bug

| | |
|---|---|
| Ngày test | 03/12/2026 |
| Môi trường | Staging `opta-api.uniscore.vn` |
| Spec | Comment Dong Le Van (27/11, định nghĩa field) + Tony Stark Jr (27/11, chốt rule tính toán ban đầu) + xác nhận lại trực tiếp từ Justin Lieu (03/12): **chốt lấy `total_trophies` theo cuối mùa**, thay cho rule "đầu mùa" ghi trong comment cũ |

**Route:** `GET /api/v2/football/team/{team_id}/unique-tournament/{comp_id}/season/{season_id}/statistics/overall-v2` — field `data.general_information` (`total_trophies`, `average_age`, `average_height`, `market_value`, `market_value_currency`).

Đây là ticket API song song với **US-6835** (App) đã test PASS trước đó — US-6835 chỉ verify "có đổi theo filter hay không", còn US-6834 verify đúng **giá trị tính toán** theo rule nghiệp vụ.

⚠️ **Lưu ý quan trọng:** comment Jira cũ (27/11, Dong Le Van + Tony Stark Jr) có ghi rule "tính từ đầu mùa" cho `total_trophies`. Khi test thực tế phát hiện API đang tính theo **cuối mùa** (cộng cúp ngay tại mùa đội vô địch, không đợi mùa sau), ban đầu nghi là bug — nhưng đã được Justin Lieu xác nhận trực tiếp: **chốt lấy theo cuối mùa**, đây là quyết định cập nhật, không phải lỗi code. Comment cũ trên Jira chưa phản ánh quyết định mới này.

---

## 1. ✅ Average Age, Average Height — đổi đúng theo mùa

Test Liverpool (`team_id=jqcfxzpoe8jsdt6`) qua nhiều mùa Premier League (`comp_id=mfiws1aoh0uztg4`):

| Mùa | `average_age` | `average_height` |
|---|---|---|
| 2022-2023 | 24.7 | 182.8 |
| 2023-2024 | 23.1 | 183.1 |
| 2024-2025 | 24.4 | 183.3 |
| 2025-2026 | 23.6 | 182.9 |
| 2026-2027 | 25.3 | 183.3 |

Giá trị thay đổi theo từng mùa, hợp lý vì mỗi mùa đội có danh sách cầu thủ khác nhau — đúng theo rule "tính theo danh sách cầu thủ của mùa đó" (Tony Stark Jr, 27/11).

## 2. ✅ `total_trophies` — tính theo cuối mùa, đúng theo quyết định đã chốt lại

### Dữ liệu thật — verify qua 2 đội độc lập, nhiều mốc vô địch khác nhau

**Man City** (`team_id=s5ofw4kol50n5ek`) — vô địch Premier League các mùa 2017-18, 2018-19, 2020-21, 2021-22 (dữ kiện thật):

| Mùa | `total_trophies` | Có vô địch PL mùa này? |
|---|---|---|
| 2016-2017 | 4 | Không |
| 2017-2018 | 5 | Có — số đã tăng ngay trong mùa vô địch |
| 2018-2019 | 6 | Có — số đã tăng ngay |
| 2019-2020 | 6 | Không (Liverpool vô địch) — giữ nguyên |
| 2020-2021 | 7 | Có — số đã tăng ngay |
| 2021-2022 | 8 | Có — số đã tăng ngay |

**Liverpool** (`team_id=jqcfxzpoe8jsdt6`) — vô địch Premier League mùa 2024-25:

| Mùa | `total_trophies` | Có vô địch PL mùa này? |
|---|---|---|
| 2022-2023 | 19 | Không |
| 2023-2024 | 19 | Không |
| 2024-2025 | 20 | Có — số đã tăng ngay |
| 2025-2026 | 20 | Không |
| 2026-2027 | 20 | Không |

→ Cả 2 đội, 4 mốc vô địch độc lập khác nhau, đều cho kết quả nhất quán: `total_trophies` cộng thêm **ngay tại chính mùa đội vô địch** — đúng theo quyết định "tính theo cuối mùa" đã được Justin xác nhận lại (03/12), khác với rule "đầu mùa" ghi trong comment cũ (27/11) nhưng đã không còn áp dụng.

## 3. ✅ Market value trong `general_information` — đúng theo spec (luôn `null`)

Xác nhận field `general_information.market_value` luôn trả `null` ở mọi mùa test (kể cả mùa hiện tại 2026-2027), kể cả khi field `competitor.market_value` ở ngoài (field khác, không thuộc general_information) có giá trị thật (vd Liverpool: `"1089300000"`). Đúng theo xác nhận "Market Value: Không có thông tin theo mùa" (Dong Le Van, 27/11) — route cố ý không gán giá trị theo mùa vào field này, khớp với hành vi "ẩn dòng market value" đã verify ở US-6835 (App).

## 4. ⚠️ Rà soát thêm field `statistics` (ngoài `general_information`) — phát hiện 2 cặp field duplicate

Khi rà lại toàn bộ response route `overall-v2` để tìm thêm bug tiềm ẩn, phát hiện field `data.statistics` có **2 cặp field trùng giá trị 100%** ở mọi đội test (Liverpool, Man City, Arsenal):

| Field A | Field B | Giá trị (ví dụ Liverpool) |
|---|---|---|
| `goals` | `goals_scored` | 21 = 21 |
| `goals_against` | `goal_conceded` | 12 = 12 |

Verify thêm Man City (`goals`/`goals_scored` = 26/26, `goals_against`/`goal_conceded` = 16/16) và Arsenal (20/20, 10/10) — luôn trùng khớp tuyệt đối, không lệch bất kỳ lần nào. Đây **không phải lỗi tính toán sai** (nếu sai logic sẽ có lúc lệch), mà nhiều khả năng là 2 field alias trùng ý nghĩa được giữ lại cùng lúc trong response (có thể do đổi tên field nhưng chưa dọn field cũ, hoặc cố ý giữ cả 2 tên để tương thích ngược).

→ Không ảnh hưởng đến kết quả hiển thị (giá trị đúng ở cả 2 field), nhưng nên hỏi lại dev xem có chủ đích hay chỉ là dư thừa cần dọn dẹp, tránh gây nhầm lẫn khi FE chọn nhầm field để bind.

Đồng thời đã rà soát toàn bộ 39 field trong `negative_stats` (liên quan trực tiếp đến US-7588 — highlight màu Team Comparison): 8 field `true` (`fouls`, `goal_conceded`, `goals_against`, `offsides`, `poss_losts`, `red_cards`, `yellow2red_cards`, `yellow_cards`) đều đúng là chỉ số tiêu cực thật; 31 field `false` còn lại đều hợp lý (tích cực hoặc trung tính) — không phát hiện field nào gán sai hướng.

## 5. Bảng tổng hợp

| Hạng mục | Kết quả |
|---|---|
| `average_age` đổi đúng theo mùa | ✅ |
| `average_height` đổi đúng theo mùa | ✅ |
| `total_trophies` tính theo cuối mùa (đã chốt lại 03/12) | ✅ |
| `market_value` giữ `null` đúng theo spec | ✅ |
| 39 field `negative_stats` đúng hướng tích cực/tiêu cực | ✅ |
| 2 cặp field duplicate (`goals`/`goals_scored`, `goals_against`/`goal_conceded`) | ⚠️ Không phải bug tính toán, nhưng đáng hỏi lại dev |

## 6. Kết luận

✅ **US-6834 PASS** — không phát hiện bug tính toán sai. Toàn bộ field trong `general_information` (`average_age`, `average_height`, `total_trophies`, `market_value`) đều hoạt động đúng theo quyết định nghiệp vụ hiện tại, và toàn bộ 39 field `negative_stats` đều gán đúng hướng.

**2 điểm cần lưu ý, không phải bug nhưng nên hỏi lại dev:**
1. Comment Jira cũ (27/11) ghi rule "tính từ đầu mùa" cho `total_trophies` không còn đúng với quyết định hiện tại (tính theo cuối mùa, Justin xác nhận 03/12) — nên cập nhật lại comment trên ticket để tránh nhầm lẫn cho người test sau.
2. Response có 2 cặp field trùng giá trị 100% (`goals`=`goals_scored`, `goals_against`=`goal_conceded`) — nên xác nhận có chủ đích (tương thích ngược) hay chỉ là dư thừa cần dọn dẹp.

Chưa đăng Jira — chờ anh duyệt.
