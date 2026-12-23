# US-6834 — [API][Football][Team details][Team comparison] Update general information ăn theo bộ filter

**Môi trường:** Production (`api.uni-score.com`)
**Ngày test:** 2026-12-08
**Phạm vi:** Chỉ test API, tiếp nối report Staging đã PASS (comment 21974, 03/12/2026). Comment cuối (21976) ghi chú "chờ phần này lên re-test lại -> api" cho mục `market_value` — report này re-test đúng phần đó trên Production.

## Kết luận: ✅ PASS — không phát hiện bug

**Route:** `GET /football/team/{team_id}/unique-tournament/{comp_id}/season/{season_id}/statistics/overall-v2` — field `data.general_information`
**Test case:** Liverpool (`jqcfxzpoe8jsdt6`), Premier League (`mfiws1aoh0uztg4`), qua 3 mùa giải quanh mốc vô địch 2024-2025

| # | Hạng mục | Kết quả Production | Trạng thái |
|---|---|---|---|
| 1 | `average_age` đổi theo mùa | 23.1 → 24.4 → 23.6 (2023-24 → 2024-25 → 2025-26) | ✅ PASS |
| 2 | `average_height` đổi theo mùa | 183.1 → 183.3 → 182.9 | ✅ PASS |
| 3 | `total_trophies` tính theo **cuối mùa** (chốt theo comment 21974) | 19 (2023-24, trước vô địch) → **20** (2024-25, mùa vô địch) → 20 (2025-26) — cộng cúp ngay tại mùa vô địch, đúng rule đã chốt | ✅ PASS |
| 4 | `market_value` / `market_value_currency` luôn `null` | `null` ở cả 3 mùa — đúng spec "Market Value: Không có thông tin theo mùa" | ✅ PASS |

---

## 1. Average Age / Average Height — đổi đúng theo mùa

```
2023-2024: average_age=23.1, average_height=183.1
2024-2025: average_age=24.4, average_height=183.3
2025-2026: average_age=23.6, average_height=182.9
```

Giá trị dao động hợp lý theo danh sách cầu thủ thực tế từng mùa (chuyển nhượng, cầu thủ trẻ lên đội 1...), không bị đứng yên/lặp giá trị cũ.

## 2. Total Trophies — xác nhận rule "cuối mùa" trên Production

```
GET .../season/s5ofw4ko0kyn5ek (2023-2024) → total_trophies: 19
GET .../season/bm0nxito7wys3t6 (2024-2025) → total_trophies: 20   ← Liverpool vô địch Premier League mùa này
GET .../season/o014smcorpas6pk (2025-2026) → total_trophies: 20
```

Số cúp tăng từ 19 lên 20 **ngay tại chính mùa 2024-2025** (mùa Liverpool vô địch), không đợi đến mùa sau mới cộng — khớp chính xác rule đã chốt trong comment 21974 ("số cúp cộng thêm ngay tại chính mùa đội vô địch, không đợi mùa sau"), và nhất quán với kết quả đã verify trên Staging (Man City/Liverpool).

## 3. Market Value — vẫn null đúng spec

```
market_value: null, market_value_currency: null
```

Ở cả 3 mùa, kể cả mùa hiện tại (2026-2027, không hiển thị ở bảng trên nhưng đã kiểm riêng) — đúng xác nhận "Market Value: Không có thông tin theo mùa" từ comment gốc (21121). Đây là re-test theo yêu cầu ghi trong comment 21976, xác nhận hành vi không đổi trên Production.

## Tổng kết

Toàn bộ 4 field trong `general_information` hoạt động đúng trên Production: `average_age`/`average_height` thay đổi theo từng mùa dựa trên danh sách cầu thủ thực, `total_trophies` cộng đúng tại mùa vô địch (rule "cuối mùa" đã chốt), `market_value`/`market_value_currency` giữ `null` đúng spec. Không phát hiện bug.

**Chưa đăng Jira — chờ anh duyệt.**
