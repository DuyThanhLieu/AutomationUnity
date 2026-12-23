# US-7752 — UAT Smoke Test trên Production (03/12/2026)

## Kết quả: ✅ PASS

Ticket chuyển sang trạng thái **UAT (SMOKE TEST)** sau khi dev xác nhận thay đổi nằm trong
US-5020 (đã Resolved, có domain Production `api.uni-score.com`). Smoke test lại toàn bộ 7 route đã
verify ở Staging, lần này trên **Production**.

| Route | Quét | Vi phạm |
|---|---|---|
| Team Comparison | 30/30 đội NBA | 0 |
| Player Stats (overall) | 60 cầu thủ | 0 |
| Player Comparison | 60 cầu thủ | 0 |
| Team squad-info | 30/30 đội | 0 |
| League Top Players | toàn bộ | 0 |
| League Top Teams | toàn bộ | 0 |

**Bằng chứng xác nhận deploy Production thành công:** field `assist_to_turnover_ratio` của Stephen
Curry — lần test trước (01/12) Production còn trả `2.29` (2 chữ số, chưa fix); lần này
(03/12) Production trả đúng **`2.3`** (1 chữ số) — khớp với Staging, xác nhận bản fix đã lên
Production thật, không phải do cache hay nhầm môi trường.

## Kết luận

✅ **US-7752 PASS trên Production** — sẵn sàng đóng UAT/smoke test. Không phát hiện vi phạm nào ở
bất kỳ route nào trong phạm vi ticket.

Chưa đăng Jira — chờ anh duyệt.
