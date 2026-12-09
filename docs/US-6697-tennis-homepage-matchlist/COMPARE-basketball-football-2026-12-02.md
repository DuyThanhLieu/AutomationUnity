# So sánh 2 bug US-6697 (Tennis) với Basketball và Football

Theo yêu cầu: kiểm xem 2 bug đã xác nhận ở Tennis (`event-count` lệch số live,
`sortByMatchTime` lệch thứ tự) có xảy ra tương tự ở Basketball/Football hay là lỗi riêng Tennis.

## Kết quả: Cả 2 bug đều KHÔNG phải lỗi riêng Tennis — mỗi bug xuất hiện ở đúng 2/3 môn, nhưng khác tổ hợp

---

## Bug 1: `event-count.{sport}_live` lệch số so với tổng thực tế

Đối chiếu `event-count` với tổng `match_live_count` tính từ `scheduled-events-pagination-v2` tại
cùng 1 thời điểm (gọi song song, lặp lại 3 lần để xác nhận ổn định):

| Môn | `event-count` | Tổng thực tế (scheduled-events) | Khớp? |
|---|---|---|---|
| **Tennis** | 2 | 3 | ❌ lệch — thiếu 1 trận (`cq0af5jk7xnzr78`, A.Chacon vs L.Santos) |
| **Basketball** | 30 | 30 (groups: 3 + events: 27) | ✅ khớp hoàn hảo |
| **Football** | 7 | 5 (tổng 64 group otherCompetitions, đã duyệt hết `hasNextPage: false`) | ❌ lệch — thiếu 2 trận |

**Football lệch theo chiều khác Tennis:** Tennis thiếu ở `live-v2`/`event-count` (báo ít hơn thực
tế), Football cũng thiếu ở `scheduled-events-pagination-v2` so với `event-count` (tức
`event-count` báo NHIỀU hơn — ngược hướng với Tennis). Đã verify ổn định 3/3 lần gọi lặp lại cho cả
2 môn.

**Kết luận: Bug này KHÔNG phải lỗi riêng Tennis — Football cũng bị, chỉ riêng Basketball là đúng.**
Cơ chế lệch có thể khác nhau giữa 2 môn (cần dev kiểm log từng service), nhưng hiện tượng chung là
`event-count` không đồng bộ với dữ liệu live thật ở cả Tennis và Football.

## Bug 2: `sortByMatchTime=true` không sắp xếp đúng hoàn toàn theo thời gian

Quét nhiều ngày, so sánh từng cặp liền kề **trong cùng 1 nhóm trạng thái** (status.type), áp đúng
hướng sort (tăng dần cho hôm nay/tương lai, giảm dần cho quá khứ):

| Môn | Số cặp quét | Vi phạm | Vị trí vi phạm |
|---|---|---|---|
| **Tennis** | 2751 (loại canceled) + nhóm canceled riêng | 0 (finished/inprogress/notstarted) nhưng **56 vi phạm** trong/quanh nhóm `canceled` | Nhóm `canceled` — cả nội bộ lẫn ranh giới sang `finished` |
| **Basketball** | 975 | **3 vi phạm** | Nhóm `finished`, độ lệch 15-30 phút |
| **Football** | 986 | **0 vi phạm** | — |

**Football hoàn toàn sạch** (0/986), trong khi **Tennis và Basketball đều có vi phạm**, nhưng ở
2 vị trí khác nhau:
- Tennis: lỗi tập trung ở nhóm `canceled` (56 cặp, độ lệch đa dạng 5 phút → hơn 1000 phút).
- Basketball: lỗi ở nhóm `finished` thật (3 cặp, độ lệch nhỏ 15-30 phút) — **đáng chú ý hơn vì đây
  là trận đã diễn ra thật, không phải nhóm đặc biệt như canceled**.

**Kết luận: Bug này cũng KHÔNG phải lỗi riêng Tennis** — Basketball cũng có hiện tượng tương tự
(tuy tần suất thấp hơn: 3/975 so với 56/~2800+ của Tennis), chỉ riêng Football là sort đúng hoàn
toàn trong phạm vi đã quét.

## Bảng tổng hợp

| Bug | Tennis | Basketball | Football |
|---|---|---|---|
| `event-count` lệch số live | ❌ | ✅ | ❌ |
| `sortByMatchTime` lệch thứ tự | ❌ (nhóm canceled) | ❌ (nhóm finished, nhẹ hơn) | ✅ |

**Nhận xét:** không có môn nào "sạch hoàn toàn" cả 2 bug (Basketball dính bug 2, Football dính bug
1), và không có môn nào dính cả 2 bug. Điều này cho thấy **đây không phải lỗi logic chung dùng
chung code 100% giữa 3 môn** (nếu vậy cả 3 đã cùng dính hoặc cùng sạch), mà nhiều khả năng là **lỗi
ở từng service/consumer riêng của mỗi môn**, với nguyên nhân có thể khác nhau dù biểu hiện triệu
chứng tương tự nhau. Cần dev kiểm tra riêng từng service (`api-tennis-homepage`,
`api-basketball-homepage`, `api-football-homepage` hoặc tương đương) thay vì coi đây là 1 bug chung
có thể fix 1 chỗ.

Chưa đăng Jira — chờ anh duyệt.
