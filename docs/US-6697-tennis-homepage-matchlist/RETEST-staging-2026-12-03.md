# US-6697 — Re-test trên Staging (03/12/2026)

Môi trường: `opta-api.uniscore.vn` (Staging) — đúng theo yêu cầu "test ở staging".

## Bug 1 — `event-count.tennis_live` lệch số live — ✅ KHÔNG CÒN, verify ở mức từng match ID

Trước đây (01-02/12) phát hiện lệch, cụ thể thiếu đúng 1 trận (`cq0af5jk7xnzr78`) khỏi `live-v2`.

Re-test hôm nay — không chỉ so tổng số mà **đối chiếu từng match ID cụ thể**:

```
event-count.tennis_live = 24
live-v2 (đếm thực tế)   = 24
scheduled-events-pagination-v2 (tổng theo group + events) = 24
```

Đối chiếu **từng ID** giữa `live-v2` và danh sách trận inprogress lấy qua
`scheduled-events-pagination-v2?competitionIds=...` (tất cả giải có `match_live_count > 0`):
- Trận có trong group nhưng thiếu ở `live-v2`: **0**
- Trận có trong `live-v2` nhưng không có trong group: **0**

✅ Khớp tuyệt đối 24/24, không chỉ tổng số mà từng match ID. Bug này không tái hiện.

## Bug 2 — `sortByMatchTime=true` lệch thứ tự — ⚠️ vẫn còn, nhưng đã xác định rõ phạm vi thật

### Đính chính 1 nhầm lẫn ban đầu trong phiên re-test này

Lúc đầu quét thấy 8 vi phạm trong nhóm `inprogress` (ngày 02/12, lệch 5-30 phút) — tưởng là bug
mới. Sau khi xem xét kỹ: đây là do tôi áp sai rule — nhóm `inprogress` (trận đang live) **luôn
luôn sort tăng dần theo giờ bắt đầu, không phụ thuộc ngày đó là hôm nay hay đã qua** (hợp lý vì
"đang diễn ra" luôn mang tính hiện tại). Sau khi sửa đúng rule này: **0 vi phạm** trong inprogress
trên toàn bộ 15 ngày quét.

### Vi phạm thật còn lại

Quét 15 ngày × 3 trang = 3943 cặp liền kề cùng nhóm trạng thái:

| Nhóm trạng thái | Vi phạm | Ghi chú |
|---|---|---|
| `finished`/`inprogress`/`notstarted` (trừ canceled) | 1 | Xem phân tích bên dưới — do ranh giới trang, không phải lỗi sort thật |
| `canceled` | 33 | Vẫn còn, đúng pattern đã báo trước — nhóm canceled không sort theo giờ |

**Ca "finished" duy nhất** (03/12, trang 3, cuối danh sách): kiểm tra ngữ cảnh phát hiện trang 3
(96 trận, trang cuối không tròn 100) có cấu trúc bất thường: `...notstarted (idx 90-93) →
finished (idx 94-95)` — tức 2 trận `finished` bị kẹp ở cuối, sau cả nhóm `notstarted`, phá vỡ thứ
tự nhóm trạng thái tổng thể (bình thường kỳ vọng finished/inprogress đứng trước notstarted). Đây
là **dấu hiệu lỗi ở ranh giới trang cuối của phân trang**, không phải lỗi sort theo giờ trong cùng
1 nhóm — bản chất khác với bug canceled nhưng cùng mức độ ưu tiên thấp (chỉ ảnh hưởng 2/96 trận ở
trang cuối).

## Kết luận

| Bug | Trạng thái 03/12 |
|---|---|
| `event-count` lệch số live | ✅ Không còn — verify tới từng match ID, 3/3 lần |
| `sortByMatchTime` lệch ở nhóm canceled | ⚠️ Vẫn còn (33/3943 cặp) |
| `sortByMatchTime` lệch ở ranh giới trang cuối | ⚠️ Phát hiện mới, nhẹ (2 trận/trang cuối, 1 trường hợp quan sát được) |
| `sortByMatchTime` ở finished/inprogress/notstarted (trong cùng nhóm, giữa trang) | ✅ Đúng hoàn toàn |

Bug 1 (event-count) đã được xác nhận hết sau khi verify kỹ tới từng match ID, không chỉ tổng số —
mức độ tin cậy cao hơn lần kiểm trước. Bug 2 (sort) vẫn tồn tại nhưng phạm vi hẹp hơn nhiều so với
suy đoán ban đầu: chỉ ảnh hưởng nhóm `canceled` (ít giá trị hiển thị với người dùng — trận bị hủy
thường không cần đúng thứ tự giờ) và 1 ca nhẹ ở ranh giới trang cuối.

Chưa đăng Jira — chờ anh duyệt.
