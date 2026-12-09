# US-7024 — [API][Basketball][Player detail] Trả rating: tab Match Stats và comparison theo mùa

## Kết quả: ✅ PASS

| | |
|---|---|
| Ngày test | 26/11/2026 |
| Trạng thái ticket | READY TO TEST · Sub-task của US-6879 |
| Môi trường | staging `opta-api.uniscore.vn` (+ đối chứng production) |
| Playwright | **staging 11/11 PASS** · production 3/11 |

Rút kinh nghiệm từ US-7023 (báo nhầm 2 bug do chỉ đọc comment tổng hợp): lần này đọc kỹ **TDD
riêng của US-7024** trước khi test — đặc tả có nhiều điểm chính xác hơn comment chung.

---

## 1. Hai route theo TDD — đều đạt

| # | Route | Yêu cầu | KQ |
|---|---|---|---|
| A | `GET /players/:id/competition/:c/season/:s/stats/page/:page` | `rating` đứng đầu `stat_order` đúng thứ tự `["rating","points","rebounds","assists","blocks","steals"]`; là field đầu tiên trong `statisticsMap[<event>]`, `null` khi không có | ✅ |
| B | `GET /players/:id/unique-tournament/:c/season/:s/statistics/comparison` | thêm `average_rating`, **item đầu tiên** của group `general`, trước `age`, shape `{value, total: null, percent: null}` | ✅ |

## 2. Route A — Match Stats

**stat_order khớp CHÍNH XÁC** (không chỉ "rating đầu tiên" mà đúng toàn bộ 6 phần tử ticket nêu):

```
['rating', 'points', 'rebounds', 'assists', 'blocks', 'steals']
```

**statisticsMap** — rating là field đầu tiên của mỗi trận:
```json
{"rating": 7.2, "points": 15, "rebounds": 7, "assists": 9, "blocks": 0, "steals": 1}
```

### Rule null — tìm được ca thật để verify

Ticket: *"rating chỉ khác NULL khi status = 2,3,4; status 1,5 trả null, không trả 0"*.

Tìm được **Stephen Curry, trận `o6jamaxs9yamw7q`**: có thi đấu (3 điểm) nhưng `rating: null`:

```json
{"rating": null, "points": 3, "rebounds": 0, "assists": 0, "blocks": 0, "steals": 0}
```

Đúng rule — không phải mọi trận có thi đấu đều có rating (status có thể là 1/PENDING dù đã ra
sân ít phút), và quan trọng nhất: **không trả 0** như một giá trị giả.

### Quét diện rộng — 45 cầu thủ, 3 giải, 558 lượt trận

```
NBA, EuroLeague, LBA — 15 cầu thủ/giải
Tổng: 558 lượt trận | có rating: 544 | null: 14 | rating=0 (sai): 0
VẤN ĐỀ: 0
```

Không một cầu thủ nào sai thứ tự `stat_order`, không một trận nào trả `rating: 0`.

## 3. Route B — Season comparison

**average_rating đứng đầu, trước age:**

```json
general: {
  "average_rating": {"value": 7.3, "total": null, "percent": null, "statistics_type": "positive"},
  "age": {...},
  "height": {...}
}
```

Đúng shape `{value, total: null, percent: null}` — cả `total` và `percent` đều `null`.

### Đếm field — khớp đúng con số ticket nêu

Ticket: *"QA US-5435 đang đếm 21 field cố định ở comparison. Thêm average_rating thành 22, báo QA."*

Đếm toàn bộ field qua 6 group (`general`, `matches`, `points`, `rebounds`, `others`, `extra`):

| Group | Số field |
|---|---|
| general | 3 (average_rating, age, height) |
| matches | 2 |
| points | 5 |
| rebounds | 3 |
| others | 7 |
| extra | 2 |
| **Tổng** | **22** |

**22 = 21 (cũ) + 1 (average_rating)** — khớp chính xác số ticket nêu. Không có field nào bị thêm
thừa hay thiếu ngoài dự kiến.

### Đối chiếu chéo 2 route

`average_rating` (route B) so với AVG tự tính từ `statisticsMap` (route A, LeBron): lệch trong
ngưỡng chấp nhận (route A chỉ trả 1 trang nên có thể thiếu vài trận so với cả mùa).

## 4. "Không làm" — xác nhận đúng 2 route KHÔNG có rating

Ticket ghi rõ 2 route **không** nằm trong phạm vi:

| Route | Có rating? |
|---|---|
| `GET /players/:id/unique-tournament/:c/season/:s/statistics/overall` | Không — đúng ticket |
| `GET /players/:id/statistics/seasons` | Không — đúng ticket |

Cả hai đều **không** chứa field `rating` — đúng theo "design không có rating (xác nhận 19/11)".

## 5. Đối chứng production

Production fail **7/11** case — chưa có rating ở route A/B. Hai case "không làm" (NOT-01, NOT-02)
pass trên cả 2 môi trường vì bản chất các route đó vốn không nên có rating ở đâu cả — đúng như kỳ
vọng, không phải trùng hợp.

## 6. Case đã chạy

| ID | Case | Staging | Prod |
|---|---|---|---|
| MS-01 | stat_order đúng 6 phần tử | ✅ | ❌ |
| MS-02 | rating là field đầu statisticsMap | ✅ | ❌ |
| MS-03 | null thật, không trả 0 | ✅ | ❌ |
| MS-04 | Định dạng 1 chữ số, thang 0-10 | ✅ | ✅ |
| MS-05 | Quét 45 cầu thủ, 3 giải, 558 trận | ✅ | ❌ |
| CMP-01 | average_rating đầu tiên, trước age | ✅ | ❌ |
| CMP-02 | Shape {value, total:null, percent:null} | ✅ | ❌ |
| CMP-03 | Tổng field = 22 | ✅ | ❌ |
| CMP-04 | Khớp AVG Match Stats | ✅ | skip |
| NOT-01 | statistics/overall không có rating | ✅ | ✅ |
| NOT-02 | statistics/seasons không có rating | ✅ | ✅ |

Spec: `tests/standard/2026-Q4-task-us7024-player-detail-rating/01-player-detail-rating.spec.ts`

```bash
npx playwright test tests/standard/2026-Q4-task-us7024-player-detail-rating/
# production: US7024_HOST=https://api.uni-score.com npx playwright test ...
```

## 7. Kết luận

✅ **US-7024 PASS** — cả 2 route đạt đúng từng chi tiết TDD: thứ tự `stat_order` chính xác, vị
trí `average_rating`, shape đúng, và tổng số field khớp đúng con số ticket đã dự tính (22). Đồng
thời xác nhận đúng 2 route "không làm" không bị lẫn rating vào.

Đối chứng production xác nhận đúng phạm vi thay đổi của ticket. Chưa đăng Jira — chờ anh duyệt.

---

## 8. Bảng độ bao phủ chi tiết (bổ sung)

### Test case → đối tượng test → data cụ thể → kết quả

| Test case | Kiểm cái gì | Data test | Kết quả |
|---|---|---|---|
| MS-01 | `stat_order` đúng thứ tự 6 phần tử đầu | 1 cầu thủ mẫu: LeBron James (`c467w8raxkmnt8p`), NBA, season `no03wn1afw2sah5` | ✅ `['rating','points','rebounds','assists','blocks','steals']` |
| MS-02 | `rating` là field đầu tiên trong mỗi object của `statisticsMap` | LeBron James, 17 trận trong `statisticsMap` | ✅ 17/17 trận đúng |
| MS-03 | `rating=null` khi chưa chấm, không bao giờ trả `0` | Stephen Curry (`s5ofw49ag04r5ek`), 15 trận | ✅ tìm thấy 1 trận null thật (`o6jamaxs9yamw7q`, có thi đấu 3 điểm nhưng rating null); 0 ca rating=0 |
| MS-04 | Định dạng rating: ≤1 chữ số thập phân, trong thang 0–10 | LeBron James, toàn bộ trận có rating trong `statisticsMap` | ✅ 0 vi phạm |
| MS-05 | Quét diện rộng: `stat_order`, vị trí field, rating=0 giả trên nhiều cầu thủ/giải | **45 cầu thủ cụ thể** (15 cầu thủ xếp hạng rating cao nhất mỗi giải, lấy từ `top-players/overall&scope=5`) × 3 giải: NBA, EuroLeague, LBA | ✅ xem bảng dưới |
| CMP-01 | `average_rating` là field đầu tiên của group `general`, đứng trước `age` | LeBron James, `statistics/comparison` | ✅ `['average_rating','age','height']` |
| CMP-02 | Shape đúng `{value, total: null, percent: null}` | LeBron James | ✅ `{"value": 7.3, "total": null, "percent": null}` |
| CMP-03 | Tổng số field toàn bộ `comparison.statistics` | LeBron James — đếm qua 6 group `general/matches/points/rebounds/others/extra` | ✅ 22 field (3+2+5+3+7+2) |
| CMP-04 | `average_rating` (mùa) khớp AVG tự tính từ rating từng trận (`statisticsMap`) | LeBron James — đối chiếu 2 route cùng 1 cầu thủ | ✅ lệch ≤ 0.3 (route Match Stats chỉ 1 trang, có thể thiếu vài trận so với route comparison tính cả mùa) |
| NOT-01 | `statistics/overall` không được có field `rating` ở bất kỳ đâu trong response | LeBron James, scope=5 | ✅ response không chứa chuỗi `"rating"` |
| NOT-02 | `statistics/seasons` không được có field `rating` | LeBron James | ✅ response không chứa chuỗi `"rating"` |

### MS-05 — chi tiết số liệu quét diện rộng (45 cầu thủ, 3 giải, 558 trận)

Cách chọn mẫu: với mỗi giải, lấy **season hiện tại** (`is_current=1`), gọi
`GET /unique-tournament/{cid}/season/{sid}/top-players/overall?scope=5`, lấy **15 cầu thủ xếp
hạng rating trung bình mùa cao nhất**, rồi gọi Match Stats cho từng người.

| Giải | Cầu thủ | Tổng lượt trận | Có rating | Null (đúng) | rating=0 (bug) | stat_order sai | field order sai |
|---|---|---|---|---|---|---|---|
| NBA | 15 | 288 | 287 | 1 | 0 | 0 | 0 |
| EuroLeague | 15 | 157 | 146 | 11 | 0 | 0 | 0 |
| LBA | 15 | 113 | 111 | 2 | 0 | 0 | 0 |
| **Tổng** | **45** | **558** | **544** | **14** | **0** | **0** | **0** |

Nhận xét số liệu: EuroLeague có tỷ lệ null cao hơn hẳn (11/157 ≈ 7%) so với NBA (1/288 ≈ 0,3%) —
hợp lý vì quy mô dữ liệu rating ở giải châu Âu mới bắt đầu ghi nhận gần đây hơn NBA (đã xác nhận
ở US-6879: rating chỉ có từ mùa 2024-2025).

### Tổng số điểm kiểm thực tế qua toàn bộ US-7024

| Loại | Số lượng |
|---|---|
| Test case Playwright | 11 |
| Cầu thủ khác nhau được test | 46 (1 mẫu sâu LeBron + 45 diện rộng) |
| Giải | 3 (NBA, EuroLeague, LBA) |
| Lượt trận kiểm `rating` trong `statisticsMap` | 558 + 17 (LeBron) = **575** |
| Lượt kiểm `rating` null hợp lệ | 14 + 1 = **15** |
| Lượt phát hiện `rating=0` sai | **0** |
| Field đếm trong `comparison.statistics` | 22/22 nhóm, đúng dự tính ticket |
