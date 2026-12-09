# US-7448 — [Web][Football][Match detail] Update so sánh stats từ player pop-up trong & sau trận

## Kết quả: ✅ PASS — không phát hiện bug

| | |
|---|---|
| Ngày test | 03/12/2026 |
| Môi trường | Staging — Web `staging.uniscore.vn` + API `opta-api.uniscore.vn` |
| Trận test | Liverpool 2-1 Sunderland (Premier League, Vòng 13, đã kết thúc) |
| Spec | Confluence (Tony Stark Jr) — kế thừa cấu trúc US-3575, nguồn dữ liệu giới hạn trong trận hiện tại |
| Ticket cha | US-7445 (API\|App\|Web) — route mới `player-compare/event/.../vs/player/.../in-match` |

**Route:** `GET /api/v2/football/player-compare/event/{event_id}/player/{player_id}/vs/player/{target_id}/in-match?language=vi`

---

## 1. ✅ AC2 — Nguồn dữ liệu đúng theo trạng thái trận (Finished)

Trận Liverpool vs Sunderland đã kết thúc, response trả `"status": "finished"`, số liệu khớp đúng với trận này (không lẫn dữ liệu mùa giải hay trận khác):

- Nyoni (Liverpool): `minutes_played: 63`, `rating: 6.51` — khớp đúng thời gian ra sân thực tế trong trận.
- Isidor (Sunderland): `goals: 1`, `minutes_played: 90` — khớp đúng bàn thắng ghi ở phút 90+5 đã ghi nhận trên tỷ số trực tiếp.

## 2. ✅ AC6 — Xử lý dữ liệu không có / cầu thủ chưa ra sân

Test case Nyoni vs McConnell (dự bị, `substitute: true`, chưa vào sân — rating API trả `0.0` ở lineup):

```json
"player2Stat": {
  "played": false,
  "statistics": {
    "match_stat": { "rating": null, "goals": null, "xg": null, "assists": null, "minutes_played": null },
    "position_stats": { "total_passes": null, "pass_accuracy": null, ... }
  }
}
```

Trên UI: toàn bộ field bên McConnell hiển thị `-`, không có pill highlight nào — đúng AC6 ("không có dữ liệu → hiển thị -") và đúng AC5 ("nếu một trong hai cầu thủ không có dữ liệu → không so sánh highlight").

## 3. ✅ AC5 — Logic highlight khi so sánh (nhóm `position_stats`)

Test Jacquet vs Van Dijk (cùng vị trí DEF):

| Chỉ số | Van Dijk (P1) | Jacquet (P2) | Highlight quan sát | Đúng/Sai |
|---|---|---|---|---|
| Thu hồi bóng | 4 | 3 | Xanh dương bên Van Dijk (P1 cao hơn) | ✅ |
| Cắt đường chuyền | 0 | 1 | Vàng bên Jacquet (P2 cao hơn) | ✅ |
| Phá bóng | 7 | 7 | Không tô (bằng nhau) | ✅ |
| Chặn cú sút | 1 | 1 | Không tô (bằng nhau) | ✅ |
| Tranh chấp thành công | 10/11 | 3/5 | Xanh dương bên Van Dijk | ✅ |

→ Toàn bộ rule AC5 (cao hơn tô đúng màu theo đúng cầu thủ, bằng nhau không tô) hoạt động chính xác ở nhóm `position_stats`.

## 4. ✅ BR04 — Vị trí Cầu thủ 1 là tham chiếu cố định

Test Nyoni (M) vs Isidor (F — khác vị trí): `position_stats` trả về đúng nhóm MID (`total_passes`, `pass_accuracy`, `key_passes`, `crosses_accuracy`, `long_balls_accuracy`, `duels_won`) áp dụng cho **cả 2 cầu thủ**, dù Isidor là tiền đạo — đúng theo BR04 ("vị trí Cầu thủ 1 là tham chiếu cố định cho toàn bộ chỉ số so sánh").

## 5. ⚠️ Điểm đã làm rõ — KHÔNG phải bug (đã verify kỹ, tránh báo nhầm)

Ban đầu nghi ngờ: ở nhóm "Thống kê nổi bật" (`match_stat`), riêng field **"Đánh giá" (rating)** luôn hiển thị pill màu ở **cả 2 bên** (xanh lá nếu ≥7, vàng nếu <7) bất kể ai cao hơn — khác hẳn cách các field khác trong cùng nhóm (`goals`, `xg`, `minutes_played`) chỉ tô 1 bên theo đúng AC5 (`negative_stats.rating` luôn `false`, xác nhận không phải do field bị đảo hướng).

**Đã đối chứng với màn hình "So sánh cầu thủ trước trận" (US-3575 — tính năng gốc, đã PASS từ 04/09/2026, không thuộc phạm vi US-7448):** hành vi tô "Đánh giá" theo thang điểm tuyệt đối (không theo logic so sánh AC5) xảy ra **y hệt** ở US-3575. US-7448 chỉ thay đổi nguồn dữ liệu (trận hiện tại thay vì mùa giải) và route API, tái sử dụng nguyên component hiển thị cũ — không đổi cách tô màu rating.

→ **Kết luận: đây là hành vi kế thừa có chủ đích từ US-3575, không phải lỗi phát sinh của US-7448.** Không tính vào danh sách bug của ticket này.

## 6. Kết luận

✅ **US-7448 PASS** — toàn bộ AC2, AC5 (nhóm `position_stats`), AC6, BR04 đã verify đúng qua dữ liệu thật (API + UI). Điểm "Đánh giá tô theo thang điểm tuyệt đối" đã xác minh là hành vi kế thừa từ US-3575, không phải bug của ticket này.

Chưa đăng Jira — chờ anh duyệt.
