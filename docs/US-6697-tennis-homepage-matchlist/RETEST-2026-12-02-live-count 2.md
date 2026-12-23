# US-6697 — Re-test 02/12: Live count và hiển thị trận live

## Kết quả: ⚠️ BUG MỚI — `live-v2` / `event-count` thiếu 1 trận đang live thật

| | |
|---|---|
| Ngày test | 02/12/2026 |
| Môi trường | Staging `opta-api.uniscore.vn` |
| Phạm vi | Đối chiếu live count giữa 3 nguồn: `event-count`, `events/live-v2`, `scheduled-events-pagination-v2` (match_live_count theo group) |

Trước đó (01/12) đã báo 2 vấn đề (`event-count` lệch số, `sortByMatchTime` lệch thứ tự) — re-test
lại cho thấy cả 2 không còn tái hiện, và vấn đề sort thực ra là tôi hiểu sai logic (đã đính chính
riêng). Lần kiểm hôm nay tập trung đối chiếu **live count ở mọi cấp** theo yêu cầu, và phát hiện
**1 bug mới, thật, khác hẳn 2 vấn đề trước**.

---

## 1. Đối chiếu 3 nguồn live count tại cùng 1 thời điểm (gọi song song)

```
event-count.tennis_live         = 2
events/live-v2 (đếm thực tế)    = 2
scheduled-events-pagination-v2  = 3  (tổng match_live_count của mọi group otherCompetitions)
```

`event-count` và `live-v2` khớp nhau (2=2), nhưng **lệch với tổng `match_live_count` của
`scheduled-events-pagination-v2` (3)**.

## 2. Truy tìm chi tiết — xác định đúng 3 trận live thật theo scheduled-events-pagination-v2

Nhóm "Exhibition" báo `match_live_count: 3`, chia theo 2 giải con:
- UTR Pro Match Series Men Singles: 2 live
- UTR Pro Match Series Women: 1 live

Query trực tiếp 2 giải này (`competitionIds=o014sm8mrj5s6pk,1z88srcmfxcntsd`) để liệt kê toàn bộ 32
trận, lọc ra đúng 3 trận có `status.type = inprogress`:

| Match ID | Trận | Status |
|---|---|---|
| `q69zr6jd4k52wee` | W.van der Merwe vs F.McRae | FIRST_SET inprogress |
| `b1ta1qjds07krff` | N.Brownrigg vs E.Valsamis | FIRST_SET inprogress |
| **`cq0af5jk7xnzr78`** | **A.Chacon vs L.Santos** | **FIRST_SET inprogress** |

## 3. Verify trận thứ 3 có thật sự đang live — xác nhận qua `event detail` riêng

```
GET /tennis/event/cq0af5jk7xnzr78?language=en
```

```json
{
  "status": {"code": 51, "description": "FIRST_SET", "type": "inprogress"},
  "homeTeam": {"name": "A.Chacon"},
  "awayTeam": {"name": "L.Santos"},
  "scores": {"ft": [0,0], "p1": [0,2], "pt": ["",""]},
  "tournament": {"name": "UTR Pro Match Series Women"}
}
```

**Xác nhận chắc chắn: đây là trận thật, đang diễn ra (set 1, tỷ số game 0-2), không phải dữ liệu
rác hay trận đã kết thúc bị treo trạng thái.**

## 4. Verify trận này có bị thiếu khỏi `live-v2` một cách ổn định (không phải do thời điểm gọi)

Gọi `events/live-v2` **2 lần cách nhau vài giây**:

```
Lần 1: events=[q69zr6jd4k52wee, b1ta1qjds07krff]  → cq0af5jk7xnzr78 KHÔNG có
Lần 2: events=[q69zr6jd4k52wee, b1ta1qjds07krff]  → cq0af5jk7xnzr78 KHÔNG có
```

Ổn định qua nhiều lần gọi — **không phải race condition/cache tạm thời**, mà là bug thật: trận này
bị thiếu hoàn toàn khỏi index/nguồn dữ liệu mà `live-v2` và `event-count` sử dụng.

## 5. Đã loại trừ giả thuyết "do field `point` rỗng"

Ban đầu nghi ngờ trận bị thiếu có liên quan tới field `point` rỗng (đã ghi nhận trước đây ở giải
UTR Pro Match Series). Kiểm tra lại: **1 trong 2 trận ĐANG CÓ trong `live-v2`
(`q69zr6jd4k52wee`) cũng có `point` rỗng** y hệt — vậy `point` rỗng không phải nguyên nhân khiến
trận bị loại khỏi `live-v2`. Nguyên nhân thực sự nằm ở phía index/consumer, không rõ cụ thể (cần
dev kiểm tra log), nhưng hiện tượng là rõ ràng và tái hiện được.

## 6. Bảng tổng hợp

| Nguồn dữ liệu | Số live báo | Trận `cq0af5jk7xnzr78` có xuất hiện? |
|---|---|---|
| `scheduled-events-pagination-v2` (qua match_live_count) | 3 | ✅ có (tính trong group Exhibition) |
| Query trực tiếp theo `competitionIds` | 3 trận inprogress thật | ✅ có (verify qua status) |
| `event/{id}` (chi tiết từng trận) | — | ✅ có, xác nhận đang inprogress thật |
| **`events/live-v2`** | **2** | **❌ KHÔNG có — bug** |
| **`event-count.tennis_live`** | **2** | **❌ không đếm — bug** |

## 7. Kết luận

⚠️ **Bug thật, xác nhận chắc chắn qua nhiều lớp kiểm tra độc lập:** endpoint `events/live-v2` (và
theo đó `event-count.tennis_live`, vì 2 endpoint này đồng bộ với nhau) **bị thiếu ít nhất 1 trận
đang live thật** — cụ thể trận A.Chacon vs L.Santos (`cq0af5jk7xnzr78`, giải UTR Pro Match Series
Women). Trận này vẫn được `scheduled-events-pagination-v2` đếm đúng (qua `match_live_count`), cho
thấy đây không phải lỗi dữ liệu nguồn mà là lỗi riêng ở tầng index/consumer phục vụ `live-v2`.

**Ảnh hưởng:** người dùng vào tab "Live" trên Homepage Tennis sẽ thiếu 1 trận đang diễn ra thật so
với số liệu badge hiển thị ở "Other matches" — gây chênh lệch giữa 2 khu vực UI cùng 1 trang.

**Khác biệt với 2 vấn đề đã báo trước đó (01/12):** lần trước là lệch *số đếm* (không rõ nguyên
nhân, không tái hiện lại được); lần này là **thiếu hẳn 1 trận cụ thể, xác định được chính xác ID,
tái hiện ổn định qua nhiều lần gọi** — mức độ tin cậy của phát hiện cao hơn nhiều.

Chưa đăng Jira — chờ anh duyệt.
