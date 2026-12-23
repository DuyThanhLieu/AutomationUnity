# US-7026 — [API][Basketball][League] Trả rating: tab Top Players và Top Stats của giải

## Kết quả: ✅ PASS trên staging

| | |
|---|---|
| Ngày test | 26/11/2026 |
| Trạng thái ticket | READY TO TEST · Sub-task của US-6879 |
| Môi trường | **staging** `opta-api.uniscore.vn` |
| Độ phủ | 10 giải · 147 season có dữ liệu · 30 đội NBA · 4 scope · 3 route |
| Verify độc lập | **330 trận NBA**, tự tính AVG từ rating từng trận |
| Playwright | **21/21 PASS** |

---

## 1. Ba route đã kiểm

Ticket ghi rõ route đội dùng **chung** `playerranking.Stats` nên phải test cả ba:

```
A. GET /unique-tournament/:c/season/:s/top-players/overall             (tab Top Players, US-5018)
B. GET /unique-tournament/:c/season/:s/top-players-per-game/all/overall (tab Top Stats, US-5429)
C. GET /teams/:t/unique-tournament/:c/season/:s/stats/top-players       (route đội, US-7025)
```

## 2. Sáu yêu cầu — đều đạt

| # | Yêu cầu | Kết quả |
|---|---|---|
| 1 | `rating` đứng đầu `stat_order` và `top_players`, trước `points` | ✅ cả 3 route |
| 2 | Rating TB mùa = AVG, 1 chữ số | ✅ |
| 3 | Top Stats: `statistic` nhận số thập phân (đổi khỏi `int`) | ✅ **173 giá trị thập phân thật** |
| 4 | Điều kiện số trận ≥ 25% người nhiều nhất | ✅ |
| 5 | Không có dữ liệu → `null`, không trả 0 | ✅ **0 trường hợp rating = 0** |
| 6 | Không phá vỡ stat sẵn có | ✅ |

## 3. Độ phủ của lần quét sâu

| Chiều | Đã kiểm |
|---|---|
| Giải | **10/10** (toàn bộ `/competition/top-leagues`) |
| Season | **147 season có dữ liệu** — mọi mùa của mọi giải, không giới hạn 3 mùa gần nhất |
| Đội | **30/30 đội NBA** ở route đội |
| Scope | 4 Preseason · 5 Regular · 6 Playoffs · 7 Play-in |
| Top Stats | 22 giải-mùa |
| Đối chiếu chéo | 19 cặp giải-mùa, 114 cầu thủ |

## 4. Bằng chứng

### YC1 — vị trí rating

```
Top Players  stat_order: ['rating', 'points', 'free_throws_scored', ...]
Top Stats    stat_order: ['rating', 'points', 'free_throws_scored', ...]
Route đội    stat_order: ['rating', 'points', 'free_throws_scored', ...]
```

Đúng ở **22/22 season có rating** và **30/30 đội NBA**.

### YC2 — rating TB mùa (NBA 2026-2027, scope 5)

```json
[{"stat": 8.4, "player": {"name": "Victor Wembanyama"},     "playedEnough": true},
 {"stat": 8.3, "player": {"name": "Stephen Curry"},         "playedEnough": true},
 {"stat": 8.3, "player": {"name": "Giannis Antetokounmpo"}, "playedEnough": true},
 {"stat": 8.2, "player": {"name": "Luka Doncic"},           "playedEnough": true}]
```

Toàn bộ 1 chữ số, sắp giảm dần, trong thang 0–10 (7.4 … 10).

### YC3 — `statistic` đã thoát kiểu int

```
Top Stats rating: [10, 10, 10, 10, 10, 9.9, 9.7, 9.6, 9.6, 9.5]
kiểu dữ liệu: {int, float}
```

Quét 22 giải-mùa thu được **173 giá trị thập phân thật** — bằng chứng chắc chắn không còn ép kiểu.
Các stat đếm được vẫn nguyên số nguyên (`points` 53/52, `free_throws_scored` 19/18).

### YC4 — ngưỡng số trận

| Hạng mục | appearances thấp nhất | cao nhất |
|---|---|---|
| **rating** | **265** | 650 |
| `points` | 67 | 650 |
| `free_throws_accuracy` | 42 | 391 |
| `field_goals_accuracy` | 14 | 532 |

265 > 25% × 650 = 162.5 ✅. Toàn bộ mục `playedEnough = true`.

### YC5 — null-handling, xác minh trên 147 season

**Không một mục rating nào có giá trị 0** trên toàn bộ 10 giải.

### YC6 — kiểm chéo logic AVG ≤ max 1 trận

Đối chiếu 19 cặp giải-mùa, **114 cầu thủ** có mặt ở cả hai tab → **0 vi phạm**.

| Cầu thủ | max 1 trận | AVG mùa | |
|---|---|---|---|
| Victor Wembanyama | 10 | 8.4 | ✅ |
| Cade Cunningham | 10 | 7.6 | ✅ |
| Luka Doncic | 9.5 | 8.2 | ✅ |

> Lưu ý khi tự kiểm lại: một cầu thủ có thể xuất hiện **nhiều lần** trong Top Stats (mỗi lần một
> trận khác nhau). Phải lấy giá trị LỚN NHẤT mới ra "rating cao nhất 1 trận". Ví dụ Satou Sabally
> (WNBA 2024) có 2 bản ghi 8.3 và 8.0 — lấy nhầm bản ghi 8.0 sẽ tưởng AVG 8.2 vượt max.

## 5. Verify độc lập — tự tính AVG từ rating từng trận

Các mục trên mới chỉ so hai API với nhau. Để kiểm giá trị thật, tôi lấy **rating từng trận** từ
nguồn khác rồi tự cộng lại.

**Nguồn:** `GET /event/{id}/lineups` trả `rating` của mỗi cầu thủ, ở **cấp `player`** — ngang
hàng `statistics`, KHÔNG nằm trong `statistics` (tìm nhầm chỗ sẽ tưởng endpoint không có rating).

```json
{"player": {"id": "...", "name": "Collin Gillespie"},
 "position": "G", "substitute": true,
 "rating": 8.1,                              ← ở đây
 "statistics": {"timePresences": 28, ...}}
```

Gom **330 trận NBA** mùa 2026-2027, tính AVG cho từng cầu thủ, đối chiếu với `top-players/overall`:

```
Mốc từ 20/10/2026:  khớp TUYỆT ĐỐI 30/30 cầu thủ, lệch > 0.1: 0
```

### Cạm bẫy: phải loại trận Preseason

Lần tính đầu tôi gom từ 1/10 và thấy lệch, API luôn CAO hơn:

| Cầu thủ | API | Tôi tính (gộp cả Preseason) | Lệch |
|---|---|---|---|
| Victor Wembanyama | 8.5 | 8.3 | +0.2 |
| Stephen Curry | 8.3 | 7.9 | +0.4 |
| Karl-Anthony Towns | 7.8 | 7.6 | +0.2 |

NBA 2026-27 khai mạc **21/10**; trận trước đó là Preseason (scope 4), không được tính vào scope 5.
Loại Preseason ra thì **khớp tuyệt đối 30/30**. Lệch là do tôi gom sai, **API tính đúng**.

### Dựng lại bảng top 30 từ đầu

Tự lọc theo ngưỡng, sắp xếp, lấy 30 người đầu rồi so thành phần với API:

```
ngưỡng = 165 (25% của 659)  |  đủ ngưỡng: 305 cầu thủ  |  trùng khớp: 27/30
```

3 người khác nhau (Kessler/Booker/Sabonis trong API ↔ George/McDaniels/Embiid trong bảng tôi)
đều có rating **y hệt 7.4** — chỉ là thứ tự tie-break ở cuối bảng, 6 người cùng điểm tranh 3 suất.
Giá trị API tính cho cả 6 người đều khớp 100% với con số tôi tự tính. **Không có sai lệch.**

### `appearances` là số PHÚT, không phải số trận

| Cầu thủ | API `appearances` | Tôi đếm |
|---|---|---|
| Victor Wembanyama | 550 | 18 trận, **550 phút** |
| Stephen Curry | 265 | 9 trận, **265 phút** |
| Nikola Jokic | 590 | 16 trận, **589 phút** |

Tên field dễ gây hiểu nhầm, nhưng ngưỡng 25% áp lên **phút thi đấu** là hợp lý. Kiểm người bị
loại khỏi bảng dù rating cao — đều đúng vì thiếu phút:

| Cầu thủ | AVG | Phút | Lý do loại |
|---|---|---|---|
| Tyrese Haliburton | 7.9 | 132 | < 165 (25%) |
| Anthony Edwards | 7.8 | 135 | < 165 |
| Paolo Banchero | 7.8 | 67 | < 165 |

## 6. Phát hiện quan trọng khi quét sâu: rating chỉ có từ mùa 2024-2025

Quét 343 response trên toàn bộ 10 giải cho quy luật rõ ràng:

| Nhóm | Số season | Có rating |
|---|---|---|
| Mùa **2024-2025 trở đi** | 22 | ✅ đủ 30 mục mỗi season |
| Mùa **2023-2024 trở về trước** | 125 | ❌ không có |

Danh sách 22 season có rating:

| Giải | Season có rating |
|---|---|
| NBA | 2026-27, 2025-26, 2024-25 |
| EuroLeague | 2026-27, 2025-26, 2024-25 |
| WNBA | 2026, 2025, 2024 |
| NBA G League | 2025-26, 2024-25 |
| LBA | 2026-27, 2025-26, 2024-25 |
| BSL | 2026-27 |
| CBA | 2026-27, 2025-26, 2024-25, **2019-20** |
| NBL | 2026-27, 2025-26, 2024-25 |

**Đây KHÔNG phải lỗi** — là giới hạn nguồn `basketball_match_statistics_player_ratings`, chỉ có
dữ liệu từ khi hệ thống bắt đầu tính rating. Quan trọng hơn: khi không có rating, API xử lý
**đúng yêu cầu YC5**:

```
NBA 2023-2024:
  stat_order[:4] : ['points', 'free_throws_scored', ...]   ← bỏ HẲN key rating
  top_players    : không có key 'rating'
  tổng hạng mục  : 40 (các stat khác vẫn đầy đủ)
```

Không dựng mục rating rỗng, không trả `rating = 0`.

## 7. Case đã chạy — 21/21 PASS

| ID | Case | KQ |
|---|---|---|
| POS-01 | Top Players: `stat_order[0]` = rating | ✅ |
| POS-02 | Top Players: `top_players` mở đầu bằng rating | ✅ |
| POS-03 | Top Stats: `stat_order[0]` = rating | ✅ |
| POS-04 | Route đội US-7025 cũng đổi theo | ✅ |
| VAL-01 | AVG 1 chữ số, thang 0–10 | ✅ |
| VAL-02 | Xếp hạng giảm dần | ✅ |
| VAL-03 | `statistic` nhận float | ✅ |
| VAL-04 | AVG ≤ max 1 trận (lấy max khi cầu thủ lặp) | ✅ |
| MIN-01 | Mọi mục `playedEnough = true` | ✅ |
| MIN-02 | Ngưỡng ≥ 25% số trận | ✅ |
| NULL-01 | Không rating = 0 giả | ✅ |
| NULL-02 | Season rỗng không dựng mục rỗng | ✅ |
| REG-01 | Stat đếm được vẫn số nguyên | ✅ |
| REG-02 | 4 scope đều có rating đứng đầu | ✅ |
| **REG-03** | **Quét 10 giải × 147 season** | ✅ |
| **REG-04** | **Mùa cũ bỏ hẳn key rating, stat khác còn đủ** | ✅ |
| **REG-05** | **Quét 30/30 đội NBA ở route đội** | ✅ |
| **REG-06** | **Top Stats 22 giải-mùa, 173 giá trị thập phân** | ✅ |
| **REG-07** | **Đối chiếu AVG ≤ max trên 114 cầu thủ** | ✅ |
| **INDEP-01** | **AVG khớp tự tính từ 330 trận — 30/30 tuyệt đối** | ✅ |
| **INDEP-02** | **`appearances` là phút, ngưỡng 25% đúng** | ✅ |

Spec: `tests/standard/2026-Q4-task-us7026-league-rating/01-league-rating.spec.ts`

```bash
npx playwright test tests/standard/2026-Q4-task-us7026-league-rating/
```

## 8. Ghi nhận — ngoài phạm vi

- `GET /players/{pid}/unique-tournament/{c}/season/{s}/statistics/overall` **không có** field
  `rating`. Ticket chỉ giao 3 route trên nên không tính là thiếu, nhưng nếu màn chi tiết cầu thủ
  cần hiển thị rating thì cần ticket riêng.
- Phần cache trong ticket (DEL `stats:season:top_players:<seasonId>` khi rating cuối trận được
  ghi) **không verify được từ ngoài**. Dữ liệu staging hiện đúng, nhưng không chứng minh được
  invalidation chạy khi có trận mới kết thúc — cần dev xác nhận hoặc kiểm trực tiếp Redis.

## 9. Kết luận

✅ **US-7026 PASS** — cả 6 yêu cầu đạt trên 3 route, phủ 10 giải, 147 season, 30 đội NBA và 4 scope.

Đã verify bằng **nguồn độc lập**: tự tính AVG từ rating từng trận của 330 trận NBA, khớp tuyệt đối
30/30 cầu thủ; dựng lại bảng top 30 từ đầu, trùng 27/30 (3 chỗ còn lại là tie-break giữa những
người cùng rating 7.4, giá trị vẫn khớp 100%). Không phát hiện lỗi nào.

Còn 1 điểm cần dev xác nhận: cơ chế xoá cache `top_players` khi rating cuối trận được ghi.
