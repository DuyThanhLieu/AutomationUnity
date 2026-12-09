# US-7023 — [API][Basketball][Match] Trả rating cầu thủ: lineups, best players, thống kê và so sánh cầu thủ trong trận

## Kết quả: ✅ PASS — 2 điểm tôi báo trước đó KHÔNG phải bug (đã đính chính)

| | |
|---|---|
| Ngày test | 26/11/2026 · đính chính 26/11/2026 |
| Trạng thái ticket | READY TO TEST · Sub-task của US-6879 |
| Môi trường | staging `opta-api.uniscore.vn` |
| Playwright | **8/8 PASS** (sau khi sửa case hiểu sai phạm vi) |

> **Đính chính:** báo cáo trước ghi 2 bug ở route `/statistics`. Sau khi anh Justin gửi ảnh network
> thật, xác nhận cả 2 đều do tôi hiểu sai, không phải lỗi API. Chi tiết ở mục 2 và 3.

## 1. Bảng đối chiếu 5 route theo TDD

| # | Route | Yêu cầu TDD | KQ |
|---|---|---|---|
| 1 | `GET /event/:id/lineups` | `rating` **sau** `substitute`, **trước** `statistics` | ✅ |
| 2 | `GET /event/:id/home/:h/away/:a/best-players` | `value` = rating (float, không cắt về int) | ✅ |
| 3 | `GET /event/:id/players/:p/statistics` | `player.rating` tồn tại ở cấp `player` | ✅ |
| 4 | `GET /event/:id/players/:p/compare` | `player.rating` tồn tại, cùng shape | ✅ |
| 5 | `GET /event/:id/players/compare/list` | `rating` đầu tiên, trước `minutes` và `points`; sort vẫn theo `points` | ✅ |

**Field `rating_status` không nằm trong phạm vi hiện tại** — dev đã chủ động bỏ vì client chỉ
cần biết giá trị `rating` (null hay có số), không cần phân biệt lý do null. Mô tả trong ticket
chưa cập nhật theo quyết định này — lệch tài liệu, không phải lỗi code.

## 2. Đính chính BUG-01 — `player.rating` thực ra CÓ, tôi kiểm nhầm chỗ

Báo cáo trước ghi route `/event/:id/players/:p/statistics` "thiếu hẳn rating" vì tôi tìm field
`rating` **trong mảng `statistics` (danh sách item thống kê như points, assists...)**. Nhưng
ticket không yêu cầu thêm item đó vào mảng — ticket yêu cầu field `rating` tồn tại ở cấp
**`player`**, ngang hàng `id`, `name`, `shirt`:

```json
GET /event/{id}/players/{pid}/statistics
{
  "player": {
    "id": "mfiws1oa168sdxd", "name": "Luka Doncic", "shirt": "77",
    "starter": true, "played": true, "on_court": true,
    "rating": 7.3          ← ĐÃ CÓ, đúng chỗ ticket yêu cầu
  },
  "statistics": [ ... ]      ← mảng item thống kê, KHÔNG cần thêm "rating" vào đây
}
```

Đối chiếu với `/compare` (route anh em, đã verify đúng ở báo cáo trước) — **hai route trả về
`player.rating` giống hệt nhau**, cùng giá trị 7.3. Không có khoảng cách nào giữa 2 route.

**Kết luận: route 3 PASS, không phải bug.** Lỗi là ở cách tôi đọc ticket — hiểu nhầm "item đầu
tiên, trước points" áp dụng cho mảng `statistics` thay vì hiểu đúng là field `player.rating`.

## 3. Đính chính BUG-02 — thiếu `rating_status` là chủ ý của dev, ticket chưa cập nhật

Ticket mô tả: *"thêm `rating`, `rating_status` mỗi cầu thủ"*. Thực tế API chỉ trả `rating`, không
có `rating_status` — đúng như tôi thấy ban đầu. Khác biệt là ở **cách hiểu ý nghĩa**: tôi coi đây
là thiếu sót cần sửa code; theo anh Justin xác nhận, đây là **quyết định có chủ ý của dev** —
client không cần phân biệt lý do `null` (PENDING hay SUPPRESSED), chỉ cần biết rating có giá trị
hay không. Ticket mô tả đơn giản là **chưa cập nhật** theo quyết định bỏ field này.

→ Không phải bug code, mà là tài liệu (ticket) đi sau thực tế triển khai.

## 4. ✅ Những gì đã đúng

### Thứ tự field trong lineups

```
['player', 'position', 'shirtNumber', 'substitute', 'rating', 'statistics']
                                         ↑ ngay trước rating    ↑ ngay sau rating
```

Đúng 100% yêu cầu "sau substitute, trước statistics".

### Q1–Q4 không có rating trong mảng statistics, period ALL có qua field player.rating

```
ALL: player.rating = 7.3           ✅ có, đúng vị trí (field player, không phải item trong mảng)
Q1-Q4: không có item "rating" trong mảng statistics   ✅ đúng — chỉ ALL mới gắn rating cả trận
```

### compare: đúng thứ tự, đúng giá trị

```json
[{"name": "rating", "value": 7.3}, {"name": "minutes_played", "value": 36}, {"name": "points", "value": 25}]
```

`rating` đầu tiên, trước `minutes_played` — đúng ticket.

### compare list: đúng thứ tự field VÀ vẫn sort theo points

```json
{"rating": 7.3, "minutes": 36, "points": 25}     ← thứ tự field đúng
{"rating": 7.1, "minutes": 30, "points": 15}
{"rating": 7.1, "minutes": 27, "points": 14}
```

Mảng `points` giảm dần `[25,15,14,13,10,9,6,5,5,4,0,0,0,0]` — **sort vẫn theo points, không đổi
sang sort theo rating** — đúng ghi chú "Lineups: giữ sort theo PTS" áp dụng tương tự ở đây.

### best-players: điểm "cần quyết định" đã được giải quyết đúng

Ticket nêu: *"value hiện là int, nên 7.5 không vừa — cần đổi sang float hay string"*. Kiểm thực
tế:

```json
{"bestHomeTeamPlayer": {"value": 7.3}, "bestAwayTeamPlayer": {"value": 8.3}}
```

`value` đã là `number` (float), giữ nguyên 1 chữ số thập phân — đã chọn phương án float, không bị
cắt về int.

## 5. Case đã chạy — 8/8 PASS (sau khi sửa)

| ID | Case | KQ |
|---|---|---|
| SPEC-01 | lineups: thứ tự field đúng | ✅ |
| SPEC-01b | `/statistics`: `player.rating` tồn tại, đúng giá trị | ✅ |
| SPEC-02 | Q1-Q4 không có item rating trong mảng statistics | ✅ |
| SPEC-03 | compare: `player.rating` tồn tại, khớp `/statistics` | ✅ |
| SPEC-04 | compare list: thứ tự field + sort theo points | ✅ |
| SPEC-05 | best-players: value là float, không bị cắt | ✅ |
| SPEC-06 | Quét nhiều cầu thủ — mọi `player.rating` đúng định dạng | ✅ |
| SPEC-07 | `rating_status` không có ở bất kỳ đâu — ghi nhận là chủ ý, không fail | ✅ (chỉ ghi nhận) |

Spec: `tests/standard/2026-Q4-task-us6879-basketball-rating/01-rating-all-routes.spec.ts`
(nhóm `US-7023 · Đối chiếu chi tiết đặc tả TDD`)

```bash
npx playwright test tests/standard/2026-Q4-task-us6879-basketball-rating/01-rating-all-routes.spec.ts -g "Đối chiếu chi tiết"
```

## 6. Kết luận

✅ **US-7023 PASS** — không có bug nào trong cả 5 route.

Cả 2 điểm tôi báo ở lần test đầu đều **không phải lỗi API**:
1. `player.rating` **đã tồn tại** ở cả `/statistics` và `/compare` — tôi kiểm nhầm vị trí (tìm
   trong mảng `statistics` thay vì field `player.rating`).
2. Thiếu `rating_status` là **quyết định chủ ý của dev** (client không cần phân biệt lý do null)
   — chỉ là ticket chưa cập nhật mô tả theo quyết định đó, không phải lỗi code.

Đề xuất: báo lại PO/dev cập nhật mô tả ticket US-7023 bỏ phần `rating_status` để tránh hiểu nhầm
ở lần review sau. Có thể chuyển UAT.

---

## 7. Mở rộng độ bao phủ (26/11/2026, bổ sung)

Lần test trước chỉ verify trên **1 trận mẫu + quét nhanh 10 cầu thủ**. Bổ sung quét diện rộng
trên cả 5 route, nhiều giải, nhiều trận hơn hẳn.

### Quy mô

```
271 trận đã kết thúc (10/11 – 26/11/2026)
5 giải: NBA 116 · NBA_G_League 83 · EuroLeague 40 · LBA 16 · BSL 16
(WNBA không có trận trong khung này — ngoài mùa giải)
```

### Route 1 — `lineups`: field order + định dạng rating

Quét **toàn bộ 271 trận**, mọi cầu thủ cả 2 đội:

| Giải | Lượt cầu thủ | Có rating | Tỷ lệ |
|---|---|---|---|
| NBA | 3032 | 2314 | 76,3% |
| NBA_G_League | 2219 | 1438 | 64,8% |
| EuroLeague | 958 | 647 | 67,5% |
| LBA | 366 | 302 | 82,5% |
| BSL | 384 | 308 | 80,2% |
| **Tổng** | **6959** | **5009** | **72,0%** |

**Vấn đề phát hiện: 0.** Không một cầu thủ nào sai thứ tự field hay sai định dạng rating (quá 1
chữ số, ngoài thang 0–10) trên toàn bộ 6959 lượt.

### Route 2 — `best-players`

Quét 271 trận → **542 mục** (2 mục/trận: home + away):

```
NBA 232 · NBA_G_League 166 · EuroLeague 80 · LBA 32 · BSL 32
VẤN ĐỀ: 0
```

Mọi mục đều có `label: "rating"` đúng và `value` là kiểu số hợp lệ.

### Route 3 + 4 — `statistics` và `compare`: đối chiếu chéo với lineups

Lấy mẫu ngẫu nhiên **100 trận** (seed cố định để tái lập), mỗi trận 5 cầu thủ có rating → **485
lượt cầu thủ**, đối chiếu `player.rating` ở cả 2 route với giá trị gốc từ `lineups`:

| Giải | `/statistics` khớp | `/compare` khớp |
|---|---|---|
| NBA | 205/205 | 205/205 |
| NBA_G_League | 190/190 | 190/190 |
| EuroLeague | 50/50 | 50/50 |
| LBA | 25/25 | 25/25 |
| BSL | 15/15 | 15/15 |
| **Tổng** | **485/485** | **485/485** |

**100% khớp tuyệt đối** — `player.rating` nhất quán giữa 3 route (`lineups`, `/statistics`,
`/compare`) trên toàn bộ mẫu. Đồng thời xác nhận `compare.statistics[0].name === "rating"` ở mọi
lượt kiểm (0 vi phạm thứ tự item).

### Route 5 — `compare/list`: thứ tự field + tính toàn vẹn sort

Mẫu ngẫu nhiên **150 trận** → **300 danh sách** (home + away mỗi trận):

| Giải | Danh sách | Cầu thủ | Có rating |
|---|---|---|---|
| NBA | 136 | 1772 | 1348 |
| NBA_G_League | 96 | 1284 | 826 |
| EuroLeague | 38 | 455 | 333 |
| LBA | 14 | 166 | 140 |
| BSL | 16 | 193 | 155 |
| **Tổng** | **300** | **3870** | **2802** |

**0 vi phạm** — thứ tự field `rating → minutes → points` đúng trên mọi danh sách, và mảng
`points` **vẫn sắp giảm dần** trên toàn bộ 300 danh sách (không có danh sách nào bị sort lại theo
rating thay vì points).

### Tổng hợp độ bao phủ lần này

| Route | Số điểm kiểm | Vấn đề |
|---|---|---|
| 1. lineups | 6959 lượt cầu thủ | 0 |
| 2. best-players | 542 mục | 0 |
| 3. statistics | 485 lượt (đối chiếu lineups) | 0 |
| 4. compare | 485 lượt (đối chiếu lineups) | 0 |
| 5. compare/list | 3870 lượt cầu thủ, 300 danh sách | 0 |
| **Tổng** | **~12.341 điểm kiểm** | **0** |

### Kết luận sau khi mở rộng coverage

✅ **Không phát hiện lỗi mới** ở quy mô lớn hơn hẳn (271 trận, 5 giải, ~12.341 điểm kiểm so với
1 trận mẫu trước đó). Củng cố thêm độ tin cậy cho kết luận PASS của US-7023 — cả 5 route đều
nhất quán và đúng định dạng trên diện rộng, không chỉ đúng ở 1 trận mẫu.
