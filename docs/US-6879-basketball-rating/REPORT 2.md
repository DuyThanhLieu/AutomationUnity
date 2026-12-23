# US-6879 — [API][Basketball] Công thức tính Rating Basketball

## Kết quả: ✅ PASS toàn bộ 4 sub-task

| | |
|---|---|
| Ngày test | 26/11/2026 |
| Trạng thái | READY TO TEST |
| Môi trường | **staging** `opta-api.uniscore.vn` |
| Playwright | **44/44 PASS** (23 sub-task 7023/7024/7025 + 21 của 7026) |

| Sub-task | Phạm vi | Case | Kết quả |
|---|---|---|---|
| **US-7023** | Match — lineups, best players, thống kê, so sánh cầu thủ | 7 | ✅ PASS |
| **US-7024** | Player detail — Match Stats, comparison theo mùa | 5 | ✅ PASS |
| **US-7025** | Team — averageRating, top players của đội | 4 | ✅ PASS |
| **US-7026** | League — Top Players, Top Stats của giải | 21 | ✅ PASS *(đã READY FOR RELEASE)* |
| **Biên + đa giải + diện rộng** | DNP, trận chưa đá, EuroLeague/LBA, 15+ trận | 7 | ✅ PASS |

Test đối chiếu theo **đúng đặc tả dev** trong comment 25/11/2026 — 10/10 endpoint dev liệt kê đều
trả rating đúng vị trí và định dạng.

---

## 1. US-7023 — Rating trong trận đấu

| # | Endpoint | Yêu cầu | KQ |
|---|---|---|---|
| 1 | `/:eventId/home/:h/away/:a/best-players` | `value` = rating, `label` = `"rating"` | ✅ |
| 2 | `/:eventId/lineups` (và dạng home/away) | `rating` mỗi cầu thủ, `null` nếu không có | ✅ |
| 3 | `/:eventId/players/:pid/statistics` | `player.rating` | ✅ |
| 4 | `/:eventId/players/:pid/compare` | `player.rating` + stat item `rating` đầu `ALL` | ✅ |
| 5 | `/:eventId/players/compare/list` | `rating` mỗi cầu thủ | ✅ |

**Vị trí field `rating` trong lineups:** ở **cấp `player`**, ngang hàng `statistics` — KHÔNG nằm
trong `statistics`. Ghi lại vì dễ tìm nhầm chỗ:

```json
{"player": {"id": "...", "name": "Collin Gillespie"},
 "position": "G", "substitute": true,
 "rating": 8.1,                            ← ở đây
 "statistics": {"timePresences": 28, ...}}
```

**best-players** đúng đặc tả:
```json
{"bestHomeTeamPlayer": {"label": "rating", "value": 8.1, "player": {"name": "Collin Gillespie"}},
 "bestAwayTeamPlayer": {"label": "rating", "value": 8.7, "player": {"name": "Luka Doncic"}}}
```

**compare** — `rating` là stat item **đầu tiên**:
```json
{"name": "rating", "display": "8.1", "value": 8.1, "made": null, "attempted": null}
{"name": "minutes_played", "display": "28", "value": 28, ...}
```

### Quét diện rộng — 82 trận NBA (15–25/11)

```
có rating: 1629  |  null: 494  |  best-players: 164  |  compare-list: 2123
VẤN ĐỀ: 0
```

Rating **nhất quán tuyệt đối** giữa 3 endpoint (lineups ↔ best-players ↔ compare-list), không một
sai lệch. 494 ca `null` là cầu thủ không ra sân — đúng yêu cầu.

## 2. US-7024 — Rating ở trang chi tiết cầu thủ

| # | Endpoint | Yêu cầu | KQ |
|---|---|---|---|
| 1 | `/:pid/competition/:c/season/:s/stats/page/:p` | `rating` là field ĐẦU mỗi trận; `stat_order` bắt đầu `"rating"` | ✅ |
| 2 | `/:pid/unique-tournament/:c/season/:s/statistics/comparison` | `general.average_rating` đứng trước `age`, shape `{value, total: null, percent: null}` | ✅ |

```
stat_order[:5]           : ['rating', 'points', 'rebounds', 'assists', 'blocks']
statisticsMap[<eventId>] : {"rating": 7.2, "points": 15, "rebounds": 7, ...}   ← rating đầu tiên

general keys             : ['average_rating', 'age', 'height']   ← trước age ✅
average_rating           : {"value": 7.3, "total": null, "percent": null}   ← đúng shape ✅
```

## 3. US-7025 — Rating ở trang đội

| # | Endpoint | Yêu cầu | KQ |
|---|---|---|---|
| 1 | `/:tid/unique-tournament/:c/season/:s/statistics/overall` | `statistics.averageRating`, sau `heightSampleCount` | ✅ |
| 2 | `/:tid/unique-tournament/:c/season/:s/stats/top-players` | `rating` đầu `stat_order` và `top_players` | ✅ |

```
vị trí: heightSampleCount[39] → averageRating[40]    ← ngay sau, đúng đặc tả ✅
```

### Verify độc lập: averageRating khớp TUYỆT ĐỐI 30/30 đội

Gom rating từng cầu thủ từng trận từ `lineups` của **270 trận**, nhóm theo đội, tự tính trung bình:

| Đội | API | Tự tính | Lượt | Lệch |
|---|---|---|---|---|
| Houston Rockets | 7.0 | 7.0 | 174 | 0.00 |
| Philadelphia 76ers | 6.9 | 6.9 | 165 | 0.00 |
| Boston Celtics | 6.8 | 6.8 | 198 | 0.00 |
| Charlotte Hornets | 6.6 | 6.6 | 173 | 0.00 |
| Milwaukee Bucks | 6.7 | 6.7 | 203 | 0.00 |

**30/30 đội lệch 0.00.** `averageRating` đúng bằng AVG rating mọi lượt cầu thủ của đội trong mùa.

## 4. US-7026 — League (đã test riêng)

✅ PASS 21/21 — chi tiết tại [docs/US-7026-league-rating/REPORT.md](../US-7026-league-rating/REPORT.md).

Điểm chính: rating đứng đầu ở cả 3 route (gồm route đội dùng chung `playerranking.Stats`),
`statistic` của Top Stats đã nhận số thập phân, AVG mùa khớp tuyệt đối 30/30 cầu thủ khi tự tính
từ 330 trận. Ticket đã chuyển **READY FOR RELEASE**.

## 5. Quy tắc chung — đều đạt

| Quy tắc | Kết quả |
|---|---|
| Rating 1 chữ số thập phân (vd 7.4) | ✅ 1629 giá trị trên 82 trận, 0 sai |
| Thang 0–10 | ✅ không giá trị nào ngoài thang |
| Không có dữ liệu → `null` (hoặc bỏ field) | ✅ 494 ca null đúng; đội chưa có trận chấm → bỏ field |
| Nhất quán giữa các endpoint | ✅ 2123 lượt đối chiếu, 0 lệch |

## 6. Đối chứng production

Production fail **12/16** case — chưa có rating ở bất kỳ endpoint nào. Chênh lệch đúng bằng phạm
vi ticket, xác nhận đây là thay đổi của US-6879.

## 7. Case mở rộng — biên giá trị, đa giải, diện rộng

Sau khi 16 case đầu đã PASS, bổ sung thêm 7 case nhắm vào các khoảng trống: giá trị biên, giải
khác NBA, và quét nhiều trận liên tiếp thay vì chỉ 1 trận mẫu.

| ID | Case | Kết quả |
|---|---|---|
| EDGE-01 | Cầu thủ DNP (0 phút) → rating = `null`, không phải 0 | ✅ 9/9 cầu thủ đúng |
| EDGE-02 | Trận **chưa đá** (not_started) → lineups rỗng, không lỗi 5xx | ✅ |
| EDGE-03 | Rating ở biên trên | ✅ **rating cao nhất quan sát được = 10**, quét 35 trận |
| MULTI-01 | US-7023 hoạt động ở **EuroLeague, LBA** (ngoài NBA) | ✅ |
| MULTI-02 | US-7025 `averageRating` đúng định dạng ở EuroLeague | ✅ 10/10 đội |
| CONSIST-01 | Quét 15 trận liên tiếp, mọi cầu thủ có rating đúng định dạng | ✅ **307/391 lượt có rating**, 0 lỗi |
| CONSIST-02 | `lineups` khớp `best-players` trên nhiều trận | ✅ **44 cặp khớp/22 trận** |

**Phát hiện đáng chú ý:** rating chạm đúng **10.0** (giá trị biên trên của thang 0–10) ở ít nhất
1 cầu thủ trong 35 trận quét — xác nhận API không có lỗi làm tròn hay cắt ở biên.

**Trận chưa đá (27/11, Knicks vs Heat):** `lineups` trả `code=1` nhưng mảng `players` rỗng (đội
hình chưa công bố), `shotmap` trả `data=null`. Không lỗi 5xx, không rating giả — hành vi đúng.

## 8. Case đã chạy — 23/23 (chưa tính 21 case US-7026)

| ID | Case | Staging | Prod |
|---|---|---|---|
| M-01 | best-players: label/value đúng | ✅ | ✅ |
| M-02 | lineups: rating cấp player, 1 chữ số | ✅ | ❌ |
| M-03 | lineups 2 dạng cho cùng kết quả | ✅ | ✅ |
| M-04 | player statistics khớp lineups | ✅ | ❌ |
| M-05 | compare: stat item rating đầu tiên | ✅ | ❌ |
| M-06 | compare list: mỗi cầu thủ có rating | ✅ | ❌ |
| M-07 | Nhất quán giữa 4 endpoint (29 cầu thủ) | ✅ | ✅ |
| P-01 | Match Stats: `stat_order[0]` = rating | ✅ | ❌ |
| P-02 | rating là field đầu mỗi trận | ✅ | ❌ |
| P-03 | `average_rating` trước `age` | ✅ | ❌ |
| P-04 | Shape `{value, total: null, percent: null}` | ✅ | ❌ |
| P-05 | `average_rating` khớp AVG từng trận | ✅ | skip |
| T-01 | `averageRating` sau `heightSampleCount` | ✅ | ❌ |
| T-02 | Top Players: rating đứng đầu | ✅ | ❌ |
| T-03 | Quét 30 đội NBA | ✅ | ❌ |
| **T-04** | **averageRating = AVG tự tính, 30/30 đội** | ✅ | ❌ |

```bash
npx playwright test tests/standard/2026-Q4-task-us6879-basketball-rating/   # US-7023/7024/7025
npx playwright test tests/standard/2026-Q4-task-us7026-league-rating/       # US-7026
```

## 9. Ghi nhận

- **Rating chỉ có từ mùa 2024-2025 trở đi** (22/147 season khi quét 10 giải). Là giới hạn nguồn
  `basketball_match_statistics_player_ratings`, không phải lỗi — mùa cũ bỏ hẳn key rating, đúng
  quy tắc "không có dữ liệu thì null".
- **Phần cache chưa verify được từ ngoài:** US-7026 yêu cầu DEL `stats:season:top_players:<seasonId>`
  khi rating cuối trận (`is_final`) được ghi. Dữ liệu staging hiện đúng, nhưng không chứng minh
  được invalidation chạy khi có trận mới kết thúc — cần dev xác nhận hoặc kiểm trực tiếp Redis.

## 10. Kết luận

✅ **US-6879 PASS** — cả 4 sub-task đạt, 10/10 endpoint theo đặc tả dev trả rating đúng vị trí và
định dạng. Verify bằng nguồn độc lập ở hai cấp: đội (30/30 khớp tuyệt đối từ 270 trận) và cầu thủ
(30/30 khớp tuyệt đối từ 330 trận). Đã test thêm biên giá trị (rating chạm 10.0), trận chưa đá,
2 giải ngoài NBA, và quét liên tiếp 15–22 trận — không phát hiện lỗi nào ở bất kỳ case nào.

⏳ Chưa lên production. Còn 1 điểm cần dev xác nhận: cơ chế xoá cache `top_players`.

---

## 11. Test với lượng data khủng (26/11/2026, bổ sung)

Chạy quét diện rộng ở quy mô lớn hơn hẳn các lần trước — toàn bộ trận của **6 giải cấp dữ liệu nhiều nhất**, trải **210 ngày** (1/5 – 26/11/2026), chạy song song 25 luồng.

### Quy mô

```
1224 trận đã kết thúc  |  22.189 lượt cầu thủ có rating  |  129 đội
Giải: NBA 380 · WNBA 360 · EuroLeague 152 · LBA 116 · BSL 111 · NBA_G_League 105
```

### Kết quả tầng 1 — định dạng & tính hợp lệ (20.303 lượt, lần quét ban đầu 779 trận)

```
Tổng lượt cầu thủ: 20.303 | có rating: 15.361 (75,7%)
Giá trị: min=4.7 max=10 avg=6.77
VẤN ĐỀ: 0
```

Không một giá trị nào sai định dạng (quá 1 chữ số, ngoài thang 0–10) trên **15.361 giá trị**.

### Kết quả tầng 2 — lý do null (mẫu 200 trận, kiểm tra kỹ)

```
DNP (0 phút):              846
Đá rất ít giây (1–5s):     304
CÓ ĐÁ ĐỦ nhưng null:         0   ← không trường hợp nào
```

**100% ca null giải thích được** — không có cầu thủ nào đá đủ thời gian mà vẫn bị thiếu rating.

### Kết quả tầng 3 — đối chiếu averageRating 129 đội qua 6 giải (nguồn độc lập)

Lần quét đầu (779 trận, từ 1/9) phát hiện **14 ca lệch** — nhưng điều tra kỹ cho thấy đây là do
cách gom dữ liệu của tôi, không phải lỗi API:

- **10/14 ca** (NBA + hầu hết WNBA): do tôi quét thiếu — ví dụ New York Liberty chỉ gom được
  9/51 trận vì WNBA chơi mùa hè (5/2026), không phải mùa đông như NBA. Mở rộng khung quét về
  1/5 thì khớp lại ngay (API 6.8, tự tính 6.76 → làm tròn đều ra 6.8).
- **4/14 ca còn lại** (LBA, EuroLeague): có đội chơi **2 giai đoạn cách nhau 3 tháng** dưới cùng
  `season_id` (tháng 5–6 và tháng 9–11) — khả năng là playoffs mùa trước và khai mạc mùa sau bị
  gộp season_id phía provider. Lọc chỉ giữ trận từ 1/9 thì **cả 4/4 khớp tuyệt đối sau làm tròn**:

| Đội | API | Tự tính (đã lọc đúng mùa) | Làm tròn | Khớp |
|---|---|---|---|---|
| LBA `o014sm2a7v5n6pk` | 6.8 | 6.79 | 6.8 | ✅ |
| LBA `jy2us97a444s7fj` | 6.8 | 6.81 | 6.8 | ✅ |
| EuroLeague `s5ofw49alnar5ek` | 6.8 | 6.75 | 6.8 | ✅ |
| EuroLeague `jy2us97al13s7fj` | 6.7 | 6.68 | 6.7 | ✅ |

**Sau khi sửa cách gom dữ liệu: 0/14 ca là lỗi thật.** Toàn bộ là do phạm vi quét độc lập của
tôi chưa đúng (thiếu mùa WNBA, lẫn 2 giai đoạn mùa giải LBA/EuroLeague) — một lưu ý quan trọng
cho lần test sau: **không giả định mọi giải theo lịch mùa đông như NBA.**

### Kết luận sau khi test với lượng data khủng

✅ **Không phát hiện lỗi mới.** 1224 trận, 22.189 lượt rating, 129 đội trên 6 giải — tất cả đúng
định dạng, null-handling đúng 100%, và averageRating khớp tuyệt đối với nguồn độc lập khi gom
đúng phạm vi mùa giải. Đây là lần test có quy mô lớn nhất cho US-6879 tới nay, củng cố thêm độ
tin cậy của kết luận PASS.
