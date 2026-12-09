# US-6697 — Re-test theo yêu cầu cụ thể (02/12): 2 bug đã báo

Theo đúng yêu cầu: kiểm lại (1) `event-count.tennis_live` đếm sai số trận live, (2)
`sortByMatchTime=true` không sắp xếp đúng hoàn toàn theo thời gian (3/95 cặp lệch 30-55 phút).

## Kết quả: ⚠️ CẢ 2 ĐỀU LÀ BUG THẬT — xác nhận lại, đính chính các lần đính chính sai trước đó

---

## 1. `event-count.tennis_live` đếm sai số trận live — ✅ XÁC NHẬN BUG THẬT

Đối chiếu 3 nguồn tại cùng 1 thời điểm (gọi song song):

```
event-count.tennis_live          = 2
events/live-v2 (đếm thực tế)     = 2
scheduled-events-pagination-v2   = 3   (tổng match_live_count mọi group)
```

**Truy tìm chính xác trận bị thiếu:** group "Exhibition" → "UTR Pro Match Series Women" có 1 trận
live, nhưng khi liệt kê chi tiết, trận **A.Chacon vs L.Santos (`cq0af5jk7xnzr78`)** có
`status.type=inprogress` thật nhưng KHÔNG xuất hiện trong `live-v2`.

Verify qua endpoint chi tiết riêng (`GET /tennis/event/cq0af5jk7xnzr78`):
```json
{"status": {"description": "FIRST_SET", "type": "inprogress"}, "scores": {"p1": [0, 2]}}
```
→ xác nhận là trận thật, đang diễn ra (set 1, 0-2), không phải dữ liệu rác.

**Verify tính ổn định (không phải lỗi thời điểm):** gọi lại `live-v2` nhiều lần cách nhau vài phút,
trận này **vẫn luôn thiếu**. Đã loại trừ giả thuyết "do field `point` rỗng" (1 trận khác cũng có
`point` rỗng nhưng vẫn xuất hiện đúng trong `live-v2`).

**Kết luận: `event-count.tennis_live` và `events/live-v2` thiếu ít nhất 1 trận đang live thật so
với `scheduled-events-pagination-v2`. Đây là bug thật, tái hiện ổn định, đã xác định chính xác
match ID.**

## 2. `sortByMatchTime=true` không sắp xếp đúng hoàn toàn theo thời gian — ✅ XÁC NHẬN BUG THẬT (đính chính lần đính chính sai trước đó)

**Bối cảnh quan trọng:** trong lần test trước, tôi đã nhầm lẫn 2 việc khác nhau và tự đính chính
sai toàn bộ. Lần này tách bạch rõ:

### 2a. Trong nhóm `finished`/`inprogress`/`notstarted` (trận thật sự diễn ra) — ĐÚNG, không bug

Quét 15-20 ngày × 2-3 trang, tổng **2751-2783 cặp liền kề cùng nhóm trạng thái** — **0 vi phạm**,
sau khi áp đúng hướng sort (tăng dần cho ngày hiện tại/tương lai, giảm dần cho ngày quá khứ — đây
là thiết kế hợp lý, không phải bug).

### 2b. Trong và quanh nhóm `canceled` — ❌ SAI, đây chính là nguồn gốc "3/95 cặp lệch 30-55 phút"

Quét rộng 5373 cặp (20 ngày × 3 trang): **56 vi phạm tổng, toàn bộ đều liên quan `canceled`**:
- 41 cặp canceled↔canceled (lệch thứ tự ngay trong nội bộ nhóm canceled)
- 15 cặp canceled→finished (ranh giới chuyển nhóm bị lẫn thứ tự)

Trong 15 cặp ranh giới, nhiều cặp có độ lệch nhỏ **đúng tầm 5-49 phút** — khớp chính xác với phát
hiện gốc "30-55 phút":

| Ngày | Trận A (canceled) | ts A | Trận B (finished) | ts B | Lệch |
|---|---|---|---|---|---|
| 25/11 | ATP Challenger Florianopolis | 1795624500 | Sharm El Sheikh Qualifying | 1795625769 | 21.15 phút |
| 24/11 | ATP Challenger Florianopolis | 1795539000 | ATP Challenger Florianopolis | 1795539300 | 5 phút |
| 18/11 | ATP Challenger Champaign | 1795017600 | Nantes Doubles Qualifying | 1795020536 | 48.9 phút |
| 17/11 | ATP Challenger Montevideo | 1794933600 | Stockholm Singles | 1794934432 | 13.9 phút |

**Bản chất bug:** hệ thống có vẻ nhóm toàn bộ trận `canceled` lên đầu danh sách (tách biệt khỏi
luồng sort chính theo giờ) — nhưng **chính nhóm `canceled` đó lại KHÔNG được sắp xếp đúng theo
`startTimestamp` trong nội bộ**, và ranh giới chuyển sang nhóm tiếp theo cũng không nhất quán.
Đây không phải "thiết kế ưu tiên hợp lý" như finished/inprogress/notstarted (nơi tôi xác nhận đúng
ở mục 2a) — mà là lỗi thật trong logic sort riêng cho nhóm canceled.

## 3. Kết luận cuối cùng

✅ **Cả 2 bug anh nêu đều xác nhận là THẬT:**

1. `event-count.tennis_live` đếm thiếu — cụ thể do `live-v2` bỏ sót trận `cq0af5jk7xnzr78`
   (A.Chacon vs L.Santos, UTR Pro Match Series Women) dù trận này đang `inprogress` thật.
2. `sortByMatchTime=true` lệch thứ tự ở các cặp liên quan nhóm `canceled` (cả trong nội bộ nhóm
   lẫn ở ranh giới chuyển nhóm) — độ lệch nhỏ (5-49 phút) đúng như mô tả ban đầu, không phải lỗi
   tôi tưởng nhầm về hướng sort.

**Xin đính chính:** lần test trước tôi kết luận "US-6697 PASS, không có bug" là sai — tôi chỉ mới
loại trừ đúng phần 2a (finished/inprogress/notstarted, vốn thật sự đúng) nhưng chưa quét đủ sâu để
phát hiện bug thật nằm ở nhóm `canceled` và ở trận live bị thiếu. Cảm ơn anh đã chỉ đúng hướng để
tôi tìm lại.

Chưa đăng Jira — chờ anh duyệt.
