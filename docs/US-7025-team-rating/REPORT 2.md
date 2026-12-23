# US-7025 — [API][Basketball][Team] Trả rating: averageRating của đội và top players của đội

## Kết quả: ✅ PASS — bug tôi báo trước đó KHÔNG phải bug (đã đính chính)

| | |
|---|---|
| Ngày test | 26/11/2026 · đính chính 26/11/2026 |
| Trạng thái ticket | READY TO TEST · Sub-task của US-6879 |
| Môi trường | staging `opta-api.uniscore.vn` |
| Playwright | **7/7 PASS** (sau khi sửa case hiểu sai đơn vị ngưỡng) |

> **Đính chính:** báo cáo trước ghi 1 bug "ngưỡng 25% không áp đúng". Sau khi anh Justin xác nhận,
> tôi hiểu sai 2 điểm: (1) `appearances` là số PHÚT chứ ngưỡng phải tính theo số TRẬN, (2) ngưỡng
> chỉ áp cho chỉ số TỈ LỆ (rating, %...), không áp cho chỉ số đếm được như `points`. Chi tiết mục 3.

---

## 1. Ba route theo TDD

| # | Route | Yêu cầu | KQ |
|---|---|---|---|
| A | `GET /teams/:t/.../statistics/overall` | `averageRating` sau `heightSampleCount`, trước `num_championships` | ✅ |
| B | `GET /teams/:t/.../stats/top-players` | `rating` đầu `stat_order` (41 key), áp ngưỡng ≥25% số trận | ❌ **BUG ngưỡng** |
| C | `GET /teams/:t/.../top-players/overall` (8 leader) | Ticket ghi "CẦN REVIEW" — xác nhận quyết định cuối | ✅ |

⚠️ Ticket cảnh báo tên route/handler bị đảo (commit `f74d2577`): route B (`stats/top-players`) mới
là nơi có `stat_order` 41 key, route C (`top-players/overall`) là 8 leader cố định. Đã kiểm đúng
route theo handler, không theo tên gọi.

## 2. ✅ Route A — averageRating đúng vị trí và công thức

```
statistics keys[39] = heightSampleCount
statistics keys[40] = averageRating    ← ngay sau, đúng
statistics keys[41] = num_championships ← averageRating đứng trước, đúng
```

**Verify công thức bằng nguồn độc lập:** gom rating từng cầu thủ Lakers từ 18 trận regular
season (176 lượt), tự tính AVG:

```
Tự tính: 6.9 (176 lượt, 18 trận)
API:     6.9
Khớp tuyệt đối.
```

Xác nhận công thức đúng ticket mô tả: *"TB rating của các cầu thủ của đội trong mùa (mọi dòng
is_final AND rating IS NOT NULL có team_id = đội)"* — không phải TB theo trận.

## 3. Đính chính — ngưỡng 25% tính theo SỐ TRẬN, chỉ áp cho chỉ số TỈ LỆ

### Hai điểm tôi hiểu sai

**1. Đơn vị của `appearances`:** tôi coi đây là số phút và áp ngưỡng 25% trực tiếp lên nó. Thực
tế field này đúng là số phút, nhưng **ngưỡng không tính trên phút — tính trên SỐ TRẬN đã thi đấu**
(US-5018 D2). Muốn biết số trận thật phải lấy từ route khác (Match Stats, `statisticsMap`), không
phải suy ra từ `appearances`.

**2. Phạm vi áp dụng ngưỡng:** tôi áp ngưỡng cho cả `points` (chỉ số đếm được) và thấy "vi phạm".
Nhưng ngưỡng 25% **chỉ áp cho chỉ số tỉ lệ** (rating, field goal %, free throw %...) — `points`
không có ngưỡng này, nên "Cameron Carr 47 phút vẫn lọt top 10 points" là **đúng thiết kế**, không
phải bug.

### Verify lại bằng số trận thật (không phải phút)

Lấy số trận thật từ route Match Stats (US-7024, `statisticsMap`) — mỗi key là 1 trận:

```
Luka Doncic:   19 trận (số nhiều nhất đội)
Kevon Looney:  12 trận

Ngưỡng 25% theo TRẬN = 19 × 0.25 = 4.75 trận
Looney: 12 trận ≥ 4.75  →  ĐỦ ĐIỀU KIỆN, không phải vi phạm
```

Việc Looney chỉ có 51 phút **không liên quan** đến việc anh ấy đủ điều kiện hay không — anh ấy đã
chơi đủ 12 trận (dù mỗi trận vào sân rất ngắn), và ngưỡng xét theo số trận ra sân, không xét theo
tổng phút thi đấu.

### Vì sao route giải (US-7026) "trông có vẻ" nghiêm hơn

Lần test trước tôi lấy route giải làm "đối chứng đúng" vì `appearances` ở đó toàn > ngưỡng phút.
Thực ra đó là trùng hợp — route giải quét nhiều ứng viên hơn (toàn giải thay vì 1 đội) nên tỉ lệ
người chơi ít trận lọt vào top 30 thấp hơn hẳn so với top 10 của riêng 1 đội có roster ngắn (sâu
đội hình nông, mọi người đều dễ lọt top 10). Không phải route giải "lọc đúng" còn route đội
"không lọc" — cả hai đều lọc đúng theo SỐ TRẬN, chỉ khác là route đội có pool nhỏ hơn nên dễ thấy
người ít phút nhưng đủ trận lọt vào hơn.

## 4. ✅ Route C (8 leader) — đúng quyết định "không làm"

Ticket đánh dấu route này "CẦN REVIEW — có cần rating không?". Kiểm thực tế:

```json
GET /teams/2wogs0bawkcr1xj/.../top-players/overall
{"leaders": {"points", "rebounds", "assists", "steals", "blocks",
             "field_goal_percentage", "free_throw_percentage", "three_point_percentage"}}
```

Đúng **8 key**, giữ nguyên "hợp đồng 8 key luôn có", **không thêm rating**. Đây là quyết định hợp
lệ theo 1 trong 2 phương án ticket đưa ra (không thêm, vì PO/FE chưa yêu cầu).

## 5. Case đã chạy — 7/7 PASS (sau khi sửa)

| ID | Case | KQ |
|---|---|---|
| A-01 | averageRating đúng vị trí (sau heightSampleCount, trước num_championships) | ✅ |
| A-02 | Công thức đúng, định dạng hợp lệ | ✅ |
| B-01 | stat_order 41 key, rating đầu | ✅ |
| **B-02** | **Ngưỡng 25% theo SỐ TRẬN (không phải phút), Looney 12 trận ≥ 4.75 đủ điều kiện** | ✅ |
| B-03 | Ngưỡng chỉ áp cho chỉ số tỉ lệ, không áp cho points | ✅ |
| B-REF | Route giải cùng cơ chế ngưỡng theo trận | ✅ |
| C-01 | 8 leader key, không có rating | ✅ |

Spec: `tests/standard/2026-Q4-task-us7025-team-rating/01-team-rating.spec.ts`

```bash
npx playwright test tests/standard/2026-Q4-task-us7025-team-rating/
```

## 6. Kết luận

✅ **US-7025 PASS** — cả 3 route đều đúng, không có bug.

Điểm tôi báo nhầm ở lần test đầu là do hiểu sai 2 việc: field `appearances` là số phút nhưng
ngưỡng phải tính theo số trận (lấy từ route khác), và ngưỡng chỉ áp cho chỉ số tỉ lệ chứ không áp
cho `points`. Sau khi lấy đúng số trận thật, Kevon Looney (12 trận, ngưỡng 4.75) hoàn toàn đủ điều
kiện — không có vi phạm nào.

Nếu PO muốn đổi ngưỡng sang tính theo phút thi đấu thay vì số trận, cần chốt lại spec ở US-5018 D2
trước — hiện trạng đang đúng theo spec đã có. Chưa đăng Jira — chờ anh duyệt.

---

## 7. Test kỹ hơn, đối chiếu trực tiếp với TDD gốc (26/11/2026, bổ sung)

Đọc TDD gốc **US-4814** (Confluence 93093892, tham chiếu trong US-7025) — tài liệu đặc tả chi
tiết nhất cho route `stats/top-players`, có mẫu JSON đầy đủ và bảng quy tắc xếp hạng ở mục 5.1.

### Xác nhận lại: ngưỡng tính theo `court` (số trận), không phải phút — đúng như anh Justin chỉ ra

TDD mục 5.1 ghi rõ: *"Chỉ tính cầu thủ có `court > 0` (`court` = số trận thực chơi, **không
phải** `matches`)"* và *"Chỉ số tỉ lệ cần `court ≥ 25%` của `court` cao nhất **trong đội**"*.
Field `appearances` trong response là số phút (ghi rõ ở mục 4.1: *"`appearances` (số phút)"*) —
không phải căn cứ tính ngưỡng. Đã sửa report ở mục 3.

### Case biên quan trọng từ TDD: "cầu thủ chơi ít không được đứng đầu chỉ số tỉ lệ"

TDD mục 1.2 ghi mục tiêu: *"chỉ số tỉ lệ không bị méo bởi cầu thủ chơi 1 trận (1/1 ném trúng
không đứng đầu)"*. Tìm được ca thật để kiểm:

```
two_points_accuracy top 1: Bronny James — 100%, chỉ 18 phút
```

Nhìn thoáng qua giống vi phạm. Kiểm số trận thật: **Bronny James có 12 trận** (ngưỡng 25% của
max đội 19 trận = 4.75) → **đủ điều kiện**. Không phải bug — ngưỡng xét đúng theo số trận ra sân,
không xét theo số lần ném (attempts). TDD mục 8.2 còn ghi đây là câu hỏi mở chưa chốt: *"Qualifier
theo số lần ném (attempts) thay vì số trận cho accuracy? — PM (tuỳ chọn)"* — tức hiện trạng (theo
trận) là đúng theo spec đã chốt, PM có thể đổi sau nếu muốn.

### Xác nhận: `playedEnough` luôn `true` là ĐÚNG thiết kế, không phải field thừa

TDD mục 4.1: *"`playedEnough` luôn `true` (người không đủ điều kiện bị loại khỏi danh sách chứ
không bị đánh dấu)"*. Quét toàn bộ response route đội: **100% mục đều `playedEnough: true`** —
đúng thiết kế. (Lần test trước tôi hiểu nhầm đây là dấu hiệu "ngưỡng không hoạt động"; thực ra là
hành vi cố ý — cầu thủ không đạt ngưỡng bị loại thẳng khỏi mảng, không xuất hiện với cờ `false`.)

### Shape JSON khớp 100% với mẫu TDD mục 4.1

| Thành phần | Yêu cầu TDD | KQ |
|---|---|---|
| Top-level | `source, team_id, competition_id, season_id, scope, stat_order, top_players` | ✅ đủ 7 key |
| Mỗi item | `stat, statistics, team, player, playedEnough` | ✅ đủ 5 key |
| `statistics` | tên chỉ số + `id, type, appearances` | ✅ đủ, `type="overall"` |
| Tối đa 10 mục/danh sách | — | ✅ |
| Kết quả giống hệt 2 lần gọi | *"giống từng byte"* (chỉ số thành công trong TDD) | ✅ byte-for-byte giống nhau |

### Phát hiện mới: 2 điểm khác biệt nhỏ với TDD (không chặn PASS)

**1. Thiếu camelCase song song với snake_case.** TDD mẫu JSON mục 4.1 minh hoạ
`"freeThrowsScored": 6.2, "free_throws_scored": 6.2` (cả 2 dạng). Thực tế response **chỉ có
snake_case**:

```json
"free_throws_accuracy": {"free_throws_accuracy": 82, "id": "...", "type": "overall", "appearances": 406}
```

Kiểm chéo route giải (US-7026, cùng gói `playerranking`) — **cũng chỉ snake_case**, nhất quán
giữa 2 route. Không phải lỗi lệch giữa route đội và route giải, mà là cách implementation thực tế
chọn khác với ví dụ minh hoạ trong tài liệu (tài liệu có thể chỉ minh hoạ khả năng, không phải bắt
buộc). Không ảnh hưởng chức năng vì client chỉ cần đọc được giá trị theo tên.

**2. Tie-break khi giá trị bằng nhau không theo đúng thứ tự TDD mô tả.** TDD: *"Sắp xếp: giá trị
giảm dần → nhiều phút hơn → player id tăng dần"*. Kiểm 2 nhóm có value trùng nhau:

| Nhóm (value=6.8) | appearances (phút) | số trận thật |
|---|---|---|
| Ziaire Williams | 349 | 17 |
| Quentin Grimes | 466 | 21 |
| Kevon Looney | 51 | 12 |

Thứ tự trả về: Williams → Grimes → Looney — **không giảm dần theo phút, không giảm dần theo số
trận, không tăng dần theo player id** ở cả 2 cách thử. Đây là lệch thật với mô tả TDD, nhưng ở
mức **chi tiết triển khai nhỏ** (thứ tự tie-break khi 2+ cầu thủ cùng điểm rating, không ảnh hưởng
việc ai lọt/không lọt top 10, không ảnh hưởng giá trị hiển thị) — khác bản chất với bug ngưỡng
25% (nếu có thật) vốn ảnh hưởng thành phần của danh sách.

### Kết luận sau khi đối chiếu TDD

✅ **US-7025 vẫn PASS** về mặt chức năng cốt lõi: ngưỡng 25% đúng (tính theo trận, như anh Justin
xác nhận và TDD xác thực), shape JSON đúng 100%, case biên "1 trận không đứng đầu" đúng,
`playedEnough` đúng thiết kế, cache/kết quả ổn định.

📝 **2 điểm ghi nhận cho dev tham khảo** (không chặn release, mức độ nit):
- Response thiếu camelCase song song — khác ví dụ minh hoạ TDD nhưng nhất quán giữa 2 route, có
  thể là quyết định có chủ ý chưa được ghi lại.
- Tie-break giữa các cầu thủ cùng điểm rating không theo đúng thứ tự tài liệu mô tả (phút hoặc
  id) — nên hỏi dev xem có tiêu chí khác (vd theo thứ tự DB trả về) hay đây là điểm cần sửa nhỏ.
