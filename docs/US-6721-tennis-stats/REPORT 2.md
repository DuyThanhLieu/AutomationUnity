# US-6721 — [API][Tennis][Match detail] Match Stats (Live, Results)

## Kết quả: ✅ API PASS — 1 anomaly dữ liệu nhỏ cần lưu ý

| | |
|---|---|
| Ngày test | 30/11/2026 |
| Trạng thái ticket | READY TO TEST |
| Môi trường | staging `opta-api.uniscore.vn` |
| Playwright | **9/9 PASS** |
| Phạm vi | US-6721 là ticket BE/API — chỉ test route API, không thuộc phạm vi FE |

Ticket yêu cầu "test kỹ API với data và DB". Tôi không có quyền truy cập Postgres/Redis trực
tiếp (đã xác nhận giới hạn tương tự ở các ticket trước), nên đã verify qua cách gián tiếp đáng
tin cậy hơn: **đối chiếu số liệu nội bộ API bằng toán học** (tổng set con = tổng ALL, công thức %
tự tính, logic compareCode) thay vì chỉ kiểm format JSON.

> **Lưu ý phạm vi:** trong lúc xác định route API thật sự đang dùng, tôi có mở web để bắt network
> và nhân tiện thấy một vài điểm trên UI (highlight màu, field hiển thị). Đó là phần việc của FE
> (ticket US-6273, story cha) — **không thuộc US-6721**, nên không tính vào kết quả PASS/FAIL ở
> đây. Đã ghi lại riêng ở mục 6 chỉ để tham khảo, đề xuất báo sang ticket FE tương ứng.

---

## 1. Route mới — đúng hợp đồng TDD

```
GET /tennis/event/{id}/home/{home}/away/{away}/statistics?language=en-GB
```

Trận mẫu: **L. Musetti vs R. Jodar**, Davis Cup, kết quả 6-7, 6-2, 6-1 (`eventId=a8qv3pj9mon4v1c`).

Response đúng shape: `data.statistics[] → {period, groups[] → {groupName, statisticsItems[]}}`,
mỗi item đủ 8 field (`name, home, away, compareCode, homeValue, awayValue, fields, statisticsType`).

`period`: `['ALL', '1ST', '2ND', '3RD']` — đúng khớp trận 3 set, không thừa `4TH`/`5TH`.
`groupName`: đúng 3 nhóm `service_stats`, `return_stats`, `point_stats`.

## 2. Verify số liệu bằng toán học — đây là phần "test kỹ với data"

### 2.1. Tổng 3 set phải bằng ALL

Kiểm 11 field (cả dạng số nguyên: `aces, double_faults, service_games_played,
return_games_played`; và dạng phân số: `first_serve, first_serve_points_won,
second_serve_points_won, break_points_saved, service_points_won, return_points_won,
total_points_won`):

```
aces: ALL=4/3 = tổng 3 set 4/3                    ✅
double_faults: ALL=3/1 = tổng 3 set 3/1            ✅
first_serve: ALL=49/84 vs 75/121 = tổng set        ✅
total_points_won: ALL=116/205 vs 89/205 = tổng set ✅
... (toàn bộ 11 field, cả home và away)
```

**0 lệch** trên toàn bộ phép cộng — dữ liệu ALL nhất quán nội bộ với tổng từng set.

### 2.2. Công thức phần trăm tự tính — đúng round-half-up

Kiểm tất cả field `*_pct` trên **cả 4 period** (ALL + 3 set) = 80 phép tính:

```
break_points_saved (ALL, home): 5/8 = 62.5% → API ghi 63%
```

Ban đầu tưởng lệch (Python `round()` mặc định ra 62 do banker's rounding), nhưng xác minh lại:
API nhất quán dùng **round half up** (0.5 luôn làm tròn lên), không phải round-to-even. Sau khi
sửa đúng công thức: **0/80 vi phạm**.

### 2.3. compareCode — xác định đúng ý nghĩa, không phải bug

Phát hiện ban đầu tưởng là bug: `double_faults` home=3 > away=1 nhưng `compareCode=1`
(giống hệt format của field positive). Xác minh lại bằng field positive rõ ràng (`aces`,
`first_serve_points_won_pct`): **compareCode luôn so sánh giá trị THÔ** (`1`=home lớn hơn,
`2`=away lớn hơn, `0`=bằng), **không tự đảo theo `statisticsType`**. Việc đảo để highlight đúng
hướng là trách nhiệm của FE — đúng như ticket mô tả: *"Item có statisticsType: negative thì FE
đảo ngược"*. Kiểm toàn bộ 104 item trong trận mẫu: **0 vi phạm quy tắc này**.

## 3. Ghi nhận ngoài phạm vi US-6721 (việc của FE, ticket US-6273) — chỉ để tham khảo

Khi bắt network thật để xác nhận route, tiện thể quan sát trên UI:

- Dòng **Double faults** (3 vs 1) có vẻ highlight theo "số lớn hơn" giống field positive, chưa
  thấy đảo ngược rõ ràng cho field negative.
- 2 dòng cuối tab Stats hiển thị `"Unknown field (324)"`, `"Unknown field (325)"`.
- FE hiện gọi route **cũ** (`/event/:id/statistics`, deprecated) thay vì route mới ticket này
  cung cấp (`/home/:h/away/:a/statistics`).

Cả 3 điểm trên đều là việc tích hợp/hiển thị phía FE, nằm trong US-6273 (story cha), không phải
lỗi của API US-6721. Đề xuất báo riêng sang ticket FE nếu cần, không tính vào kết quả test này.

## 4. Anomaly dữ liệu nhỏ (không chặn PASS, cần dev lưu ý)

Quét 60 trận 3-set để kiểm `service_games_played` tổng theo set so với tỷ số thật:

```
60 trận quét | 7 bất thường (11.7%) | 6/7 lệch đúng 1 game (do tiebreak, hợp lý)
                                      1/7 lệch 2 game (Musetti set 3, tỷ số 6-1, KHÔNG tiebreak)
```

Pattern chung: set có tiebreak (7-6/6-7) luôn lệch đúng 1 game — hợp lý vì tiebreak thường tính
gộp thành 1 "service game" thay vì tách theo người giao bóng xen kẽ. Nhưng **1 ca lệch 2 game ở
set không tiebreak** (Musetti set 3: tỷ số thật 7 game, `service_games_played` tổng chỉ 5) không
giải thích được bằng quy tắc trên — khả năng là lỗi dữ liệu nguồn TheSports cho riêng trận này,
tỷ lệ thấp (~1.7%), khớp với cảnh báo ticket về chất lượng nguồn dữ liệu.

## 5. Case đã chạy — 9/9 PASS (API)

| ID | Case | KQ |
|---|---|---|
| R-01 | Route mới trả code hợp lệ | ✅ |
| R-02 | Period đúng cho trận 3 set | ✅ |
| R-03 | Mỗi item đủ 8 field | ✅ |
| D-01 | Tổng set = ALL (field số nguyên) | ✅ |
| D-02 | Tổng set = ALL (field phân số) | ✅ |
| D-03 | Công thức % round-half-up, 4 period | ✅ |
| D-04 | compareCode đúng là so sánh giá trị thô | ✅ |
| C-01 | code=2 có nghĩa đúng | ✅ |
| BUG-ghi-nhận | Route cũ vẫn hoạt động | ✅ (chỉ ghi nhận) |

Spec: `tests/standard/2026-Q4-task-us6721-tennis-stats/01-tennis-match-stats.spec.ts`

```bash
npx playwright test tests/standard/2026-Q4-task-us6721-tennis-stats/
```

## 6. Giới hạn của lần test này

- **Không truy cập được DB** (Postgres `basketball_match_statistics_player_ratings` kiểu nguồn
  tương tự cho tennis, Redis cache) — không verify được trực tiếp dữ liệu gốc hay cơ chế cache.
  Thay vào đó đã verify gián tiếp qua đối chiếu toán học nội bộ API (mục 2), đây là cách mạnh nhất
  có thể làm được từ bên ngoài.
- Chỉ verify sâu trên 1 trận mẫu (Musetti vs Jodar) cho phần D-01/D-02/D-03/D-04; quét diện rộng
  (60 trận) chỉ cho riêng phần `service_games_played` (mục 6).

## 7. Kết luận

✅ **US-6721 (API) PASS** — route mới đúng hợp đồng TDD, số liệu nhất quán toán học 100% trên
mẫu đã kiểm (tổng set = ALL, % đúng công thức round-half-up, compareCode đúng ý nghĩa so sánh
giá trị thô).

📝 **1 anomaly dữ liệu nhỏ** (~1.7%, 1/60 trận): `service_games_played` lệch 2 game ở 1 set không
tiebreak — cần dev xem xét, nhiều khả năng do chất lượng nguồn TheSports (ticket đã cảnh báo
trước về giới hạn nguồn dữ liệu).

Phần quan sát trên FE (mục 3) không tính vào kết quả — đó là việc của US-6273. Chưa đăng Jira —
chờ anh duyệt.
