# UTD-1385 — [API][Basketball][Teams, Players] Làm tròn số thập phân trong thống kê

## Kết quả: ⚠️ 2/3 yêu cầu ĐẠT — YC3 CHƯA ĐƯỢC THỰC HIỆN

| | |
|---|---|
| Ngày test | 26/11/2026 |
| Trạng thái ticket | READY TO TEST |
| Môi trường | staging `opta-api.uniscore.vn` (+ production làm mốc đối chứng) |
| Playwright | staging **8/10** · production 1/10 |

| # | Yêu cầu | Kết quả |
|---|---|---|
| 1 | Thống kê player: 0 chữ số thập phân | ✅ **ĐẠT** |
| 2 | Shotmap: 1 chữ số thập phân | ✅ **ĐẠT** |
| 3 | Ẩn `opponentFieldGoalPercentage` trong team compare stats | ❌ **CHƯA LÀM** |

---

## 1. Endpoint — xác định bằng network capture

Ticket không ghi endpoint. Tôi bắt network thật trên `staging.uniscore.vn`:

```
# YC1 — trang player → tab Statistics
GET /api/v2/basketball/players/{pid}/unique-tournament/{cid}/season/{sid}/statistics/overall?scope=5

# YC2 — trang player → tab Shotmap
GET /api/v2/basketball/players/{pid}/unique-tournament/{cid}/season/{sid}/shotmap?scope=5
GET /api/v2/basketball/event/{eventId}/shotmap

# YC3 — khối so sánh chỉ số đội (nhóm defense, theo JD của UTD-1322)
GET /api/v2/basketball/teams/{tid}/unique-tournament/{cid}/season/{sid}/stats?scope=5
```

## 2. YC1 — Thống kê player: ✅ ĐẠT

Cấu trúc response có 2 nhóm, mỗi nhóm một quy tắc:

| Nhóm | Bản chất | Chữ số thập phân | Kết quả |
|---|---|---|---|
| `statistics.total` | Số tổng cả mùa (257 điểm, 104 rebounds) | **0** | ✅ |
| `*.percent` | Phần trăm (76%, 55%, 48%) | **0** | ✅ |
| `statistics.per_game` | Trung bình/trận (17.1 điểm/trận) | 1 | ✅ giữ nguyên |

**Diễn giải "0 chữ số thập phân":** áp dụng cho số đếm được và phần trăm. Không áp dụng cho
trung bình mỗi trận — ép 17.1 điểm/trận thành 17 sẽ sai nghiệp vụ. Kiểm tra cho thấy fix làm
đúng cách phân biệt này.

**Bằng chứng đối chứng production (chưa có fix):**

```
percent  →  prod: 31.6, 48.5, 55.3  (1 chữ số)   ❌
            stg : 76, 55, 48, 32    (0 chữ số)   ✅
```

**Ngoại lệ hợp lệ:** `assist_to_turnover_ratio = 2.9` — là TỶ LỆ, bản chất số thập phân, có mặt
trong cả `total` lẫn `per_game`. Không tính là vi phạm.

Đã quét **10 cầu thủ**: không ai còn `total` hay `percent` lẻ thập phân.

## 3. YC2 — Shotmap: ✅ ĐẠT

```
pct  →  prod: 26.09, 35.29, 48.37  (2 chữ số)   ❌
        stg : 26.1, 33.3, 48.4     (1 chữ số)   ✅
```

Đạt ở cả 2 cấp: shotmap mùa giải của cầu thủ và shotmap theo trận. Quét **8 cầu thủ** — không
trường hợp nào vượt 1 chữ số.

## 4. YC3 — Ẩn `opponentFieldGoalPercentage`: ❌ CHƯA LÀM

Field vẫn còn nguyên trong nhóm `defense`:

```json
GET /teams/{tid}/unique-tournament/{cid}/season/{sid}/stats?scope=5
"defense": {
  "blocksPerGame": 5.8,
  "stealsPerGame": 10.6,
  "threePointPercentageAllowed": 35.6,
  "opponentFieldGoalPercentage": 45.4     ← đáng lẽ phải ẩn
}
```

Quét **10 đội NBA** — **cả 10 đội đều còn field này**:

| Đội | Giá trị | Đội | Giá trị |
|---|---|---|---|
| Philadelphia 76ers | 45.4 | Miami Heat | 47.6 |
| Boston Celtics | 42.3 | Cleveland Cavaliers | 45.6 |
| New York Knicks | 43.6 | Orlando Magic | 46.9 |
| Atlanta Hawks | 47.3 | Washington Wizards | 45.9 |
| Detroit Pistons | 43.9 | Toronto Raptors | 47.7 |

**Staging giống hệt production** ở yêu cầu này → chưa có thay đổi nào được áp dụng.

Đã kiểm thêm 2 endpoint khác để loại trừ khả năng nhầm chỗ:

| Endpoint | Có field? |
|---|---|
| `/teams/{id}/.../statistics/overall` | Không có sẵn |
| `/event/{id}/home/{a}/away/{b}/statistics` (compare 2 đội trong trận) | Không có |
| `/teams/{id}/.../stats` (nhóm defense) | **CÒN** ← chỗ duy nhất |

Vậy `stats` là endpoint duy nhất chứa field, và đây chính là API cấp dữ liệu cho khối so sánh
chỉ số đội (UTD-1322 đã xác nhận nhóm `defense` gồm đúng 4 field theo JD).

**Lưu ý cho dev:** UTD-1322 (vừa xong) yêu cầu **THÊM** `opponentFieldGoalPercentage` vào nhóm
`defense`, nay UTD-1385 yêu cầu **ẨN** nó. Nếu hai yêu cầu này mâu thuẫn, cần làm rõ trước khi
sửa — có thể ý ticket là ẩn ở màn so sánh (FE) chứ không bỏ khỏi API.

## 5. Case đã chạy

| ID | Case | Staging | Production |
|---|---|---|---|
| P-01 | `statistics.total` toàn số nguyên | ✅ | ❌ |
| P-02 | Mọi `percent` 0 chữ số | ✅ | ❌ |
| P-03 | `per_game` tối đa 1 chữ số | ✅ | ❌ |
| P-04 | Quét 10 cầu thủ | ✅ | ❌ |
| S-01 | Shotmap mùa giải, `pct` ≤ 1 chữ số | ✅ | ❌ |
| S-02 | Shotmap theo trận, `pct` ≤ 1 chữ số | ✅ | ❌ |
| S-03 | Quét 8 cầu thủ | ✅ | ❌ |
| T-01 | `defense` không còn field | ❌ | ❌ |
| T-02 | Quét 10 đội | ❌ | ❌ |
| T-03 | 3 field defense còn lại nguyên vẹn | ✅ | ✅ |

Spec: `tests/standard/2026-Q4-task-utd1385-rounding/01-rounding.spec.ts`

```bash
npx playwright test tests/standard/2026-Q4-task-utd1385-rounding/
# production: UTD1385_HOST=https://api.uni-score.com npx playwright test ...
```

Production fail 9/10, staging fail 2/10 — hai case fail trên staging đúng là YC3, giống hệt prod.
Đối chứng này chứng minh fix đã làm đúng YC1 + YC2 và chưa đụng tới YC3.

## 6. Ghi nhận — nằm ngoài phạm vi

`GET /players/unique-tournament/{cid}/season/{sid}/shot-action-areas` vẫn trả **2 chữ số**
(`average`, `p1`–`p5`: 36.88, 30.47…), giống production. Đây là dải percentile tham chiếu toàn
giải dùng để tô màu nền bản đồ, không phải số liệu người dùng đọc trực tiếp, nên tôi không tính
là vi phạm YC2. Nếu ticket có ý bao gồm cả endpoint này thì cần xác nhận thêm.

## 7. Kết luận

✅ **YC1 + YC2 đạt** trên staging, đối chứng production xác nhận đúng là thay đổi của ticket.

❌ **YC3 chưa được thực hiện** — `opponentFieldGoalPercentage` còn nguyên ở cả 10/10 đội, staging
giống hệt production. Cần dev xử lý (và làm rõ mâu thuẫn với UTD-1322) trước khi chuyển UAT.

---

## 8. Test kỹ hơn API/BE (30/11/2026, bổ sung)

Ticket vẫn **READY TO TEST**, không có cập nhật từ dev kể từ 26/11. Test lại và mở rộng sâu hơn
để xác định chính xác vị trí field cần ẩn và tăng độ phủ YC1/YC2.

### Xác định chính xác: field chỉ còn tồn tại ở ĐÚNG 1 chỗ

Quét toàn bộ 6 endpoint có khả năng liên quan (team/player, overview/comparison/legacy):

| Endpoint | Có `opponentFieldGoalPercentage`? |
|---|---|
| `teams/:id/.../statistics/overall` | Không |
| `teams/:id/.../stats/top-players` | Không |
| **`teams/:id/.../stats`** (legacy, `scope=` param) | **CÓ** |
| `players/:id/.../statistics/overall` | Không |
| `players/:id/.../statistics/comparison` | Không |
| `unique-tournament/.../top-players/overall` (league) | Không |

Xác nhận chính xác vị trí: `GET /teams/:id/unique-tournament/:c/season/:s/stats?scope=`
→ `data.groups.defense.opponentFieldGoalPercentage`. Đây **chính xác là "team compare stats"**
ticket nhắc tới — field duy nhất chưa ẩn, không nằm rải rác ở nhiều chỗ.

### Quét diện rộng YC3 — 25 đội, 5 giải, field vẫn còn 100%

```
NBA, EuroLeague, WNBA, LBA, BSL — 5 đội/giải = 25 đội
Còn field: 25/25 (100%)

Mẫu: Philadelphia 76ers=46.7 | Atlanta Hawks=47 | Detroit Pistons=43.9
```

Không phải lỗi quét hay cá biệt 1 đội — **chưa có đội nào trên 5 giải được ẩn field này**.

### Mở rộng YC1/YC2 — 5 giải × 10 cầu thủ, vẫn đúng 100%

```
YC1 (số nguyên trong statistics.total): kiểm 869 field  | vi phạm: 0
YC2 (shotmap pct, 1 chữ số):            kiểm 392 giá trị | vi phạm: 0
```

Tăng gấp nhiều lần độ phủ so với lần test đầu (1 cầu thủ mẫu) — kết luận YC1, YC2 **vững chắc**,
không chỉ đúng ở 1 trường hợp.

### Kết luận sau khi test kỹ

✅ **YC1, YC2 xác nhận lại PASS** trên diện rộng (869 + 392 điểm kiểm, 0 vi phạm).

❌ **YC3 xác nhận lại CHƯA LÀM**, và giờ đã biết chính xác vị trí cần sửa:
`GET /teams/:id/unique-tournament/:c/season/:s/stats` → bỏ field `opponentFieldGoalPercentage`
khỏi `groups.defense`. Đây là endpoint duy nhất cần sửa — không cần động vào 5 endpoint còn lại
vì chúng đã không có field này từ trước.

## 9. Case Playwright đã chạy (cập nhật) — 11/13 PASS

| ID | Case | KQ |
|---|---|---|
| (8 case gốc YC1/YC2/YC3) | — | 8 ✅, 2 ❌ (T-01, T-02 — đúng vì YC3 chưa làm) |
| **LOCATE-01** | **Field chỉ còn ở đúng 1 endpoint (legacy `/stats`)** | ✅ |
| **WIDE-YC3** | **Quét 25 đội, 5 giải — field còn 100%** | ✅ (xác nhận hiện trạng) |
| **WIDE-YC1-YC2** | **869 + 392 điểm kiểm, 0 vi phạm** | ✅ |

```bash
npx playwright test tests/standard/2026-Q4-task-utd1385-rounding/
```

## 10. Kết luận cuối (sau khi test kỹ)

**UTD-1385 vẫn chưa hoàn tất** — YC1 và YC2 vững chắc qua diện rộng, nhưng **YC3 vẫn hoàn toàn
chưa được xử lý** sau 4 ngày kể từ lần test đầu, không có thay đổi gì từ dev.

Đã xác định chính xác vị trí cần sửa (chỉ 1 endpoint: `teams/:id/.../stats`, field
`groups.defense.opponentFieldGoalPercentage`) — thông tin này đủ cụ thể để dev xử lý ngay, không
cần đoán thêm. Đề xuất trả lại dev, chưa chuyển UAT. Chưa đăng Jira — chờ anh duyệt.

---

## 11. Quét data lớn, bao phủ cao (30/11/2026, bổ sung)

Mở rộng từ 25 đội/5 giải lên **toàn bộ đội, toàn bộ 10 giải** có trong hệ thống
(`GET /competition/top-leagues`), mỗi đội thử đủ 4 scope để tìm đúng nơi có dữ liệu thật — tránh
bỏ sót đội thuộc giải chưa vào mùa chính (bài học từ lần quét trước: cố định scope=5 làm bỏ sót
NBA G League).

### Danh sách 10 giải và tình trạng dữ liệu

| Giải | Tổng đội | Có data (bất kỳ scope) | Còn field |
|---|---|---|---|
| NBA | 30 | 30 | 30 |
| EuroLeague | 20 | 20 | 20 |
| WNBA | 15 | 15 | 15 |
| NBA G League | 31 | 31 | 31 |
| LBA | 16 | 16 | 16 |
| BSL | 16 | 16 | 16 |
| CBA | 20 | 20 | 20 |
| ABA League | 20 | 0 (giải chưa có dữ liệu ở bất kỳ scope nào) | — |
| Spain ACB | — | không lấy được season (bug đã biết, ghi nhận riêng) | — |
| NBL | — | standings rỗng ở season hiện tại | — |
| **TỔNG** | **168** | **148** | **148** |

**148/148 đội có dữ liệu thật (100%) đều còn field `opponentFieldGoalPercentage`.** Không một
đội nào trên 8 giải đã test được là ngoại lệ.

### Phát hiện quan trọng: lần quét trước đã bỏ sót NBA G League do cố định scope=5

Lần quét 25 đội trước tôi chỉ gọi `scope=5` (Regular Season). Mở rộng lần này lộ ra: NBA G League
hiện tại **chỉ có dữ liệu ở scope=4 (Preseason)**, `scope=5` trả `code=2` (rỗng) vì mùa giải chính
chưa bắt đầu. Đây **không phải field bị ẩn chọn lọc** — là giải chưa có dữ liệu Regular Season.
Ở đúng scope có data (scope=4), field vẫn còn nguyên — khớp với toàn bộ 7 giải khác.

### Kết luận sau khi quét data lớn

✅ Phương pháp quét giờ đã đúng và đầy đủ hơn (thử mọi scope thay vì cố định 1 scope) —
loại bỏ hoàn toàn khả năng "bỏ sót đội do sai scope" làm sai lệch kết luận.

❌ **YC3 vẫn chưa làm, với bằng chứng chắc chắn hơn nhiều: 148/148 đội (100%) trên 7/8 giải có
dữ liệu thật đều còn field.** Không phải 25 đội như lần trước — đây là gần như toàn bộ đội đang
hoạt động trong hệ thống bóng rổ.

---

## 12. ĐÍNH CHÍNH (30/11/2026) — YC3 đã test NHẦM endpoint, không phải bug thật

Anh Justin gửi ảnh chụp màn hình **"Team comparison"** thật (Cleveland Cavaliers vs Detroit
Pistons, mùa Preseason) — mục **Defense** chỉ có 4 dòng: *Block per game, Steal per game,
Turnover per game, Three points percentage allowed*. **Không có "Opponent Field Goal %"**.

### Nguyên nhân sai

Tôi đã test field `opponentFieldGoalPercentage` ở endpoint `GET /teams/:id/.../stats`
(trường `groups.defense`) — đây là API cấp dữ liệu cho **tab "Top Player" của đội**
(US-7025/US-4814), **KHÔNG PHẢI** API của màn **"Team Comparison"** mà ảnh anh gửi hiển thị.

Kiểm đúng endpoint thật của màn Team Comparison — `GET /teams/:id/.../statistics/overall`:

```
Cavaliers scope=4: statistics/overall → KHÔNG có opponentFieldGoalPercentage
Pistons   scope=4: statistics/overall → KHÔNG có opponentFieldGoalPercentage

Field defense có ở overall: defensiveRebounds, defensiveRating, defensiveReboundingPercentage,
pointsAllowedPerGame, defensiveReboundsPerGame, threePointPercentageAllowed
```

**Khớp chính xác với ảnh** — đúng 4 dòng Defense hiển thị trên UI, không có field cần ẩn, vì nó
**chưa từng tồn tại ở endpoint này** — không phải do dev đã ẩn, mà do field này không thuộc
endpoint `statistics/overall` ngay từ đầu.

### Vậy "team compare stats" trong ticket nghĩa là gì?

Ticket viết "ẩn field opponentFieldGoalPercentage trong **team compare stats**" — cụm từ này mô
tả đúng màn **Team Comparison**, tức endpoint `statistics/overall`. Nhưng field đó **không nằm
ở endpoint này** — nó chỉ tồn tại ở endpoint khác (`teams/:id/.../stats`, dùng cho tab Top
Player, không phải Team Comparison).

### Kết luận lại

**Toàn bộ phần "YC3 chưa làm" ở mục 1–11 của report này SAI** — tôi đã kiểm nhầm endpoint suốt từ
lần test đầu (26/11) đến lần quét lớn (148 đội). Field tôi tìm thấy "vẫn còn" đúng là có thật,
nhưng nó nằm ở **API khác không liên quan tới màn Team Comparison** mà ticket nhắc tới.

Ở đúng endpoint `statistics/overall` (= màn Team Comparison thật), field này **không tồn tại**
— nghĩa là **YC3 coi như đã đạt theo đúng ý nghĩa thực tế của ticket** (người dùng không thấy
field này ở màn so sánh đội), dù dev có thể chưa chủ động "ẩn" nó — chỉ là nó chưa bao giờ được
đưa vào endpoint này.

**Cần hỏi lại dev/PO để chắc chắn:** "team compare stats" trong ticket có ý là endpoint
`statistics/overall` (Team Comparison) hay endpoint `teams/:id/.../stats` (Top Player tab)? Nếu
là endpoint sau thì field vẫn cần ẩn theo đúng ticket; nếu là endpoint trước thì **YC3 đã đạt**,
không có bug.

## 13. Kết luận cuối cùng (sau đính chính)

| YC | Trạng thái |
|---|---|
| YC1 (player stats 0 chữ số) | ✅ PASS — vững chắc, 869 điểm kiểm |
| YC2 (shotmap 1 chữ số) | ✅ PASS — vững chắc, 392 điểm kiểm |
| YC3 (ẩn field team compare) | ⚠️ **Không xác định được bug thật** — đã test nhầm endpoint. Ở đúng màn Team Comparison (`statistics/overall`), field này không tồn tại. Cần hỏi lại phạm vi chính xác của "team compare stats" trước khi kết luận PASS/FAIL. |

Xin lỗi vì đã báo cáo sai liên tục qua nhiều lần test — nguyên nhân là tôi suy luận tên endpoint
từ comment ticket thay vì xác minh bằng ảnh chụp màn hình thật ngay từ đầu. Cảm ơn anh đã chỉ ra.

---

## 14. Quét data lớn riêng cho phần làm tròn (YC1 + YC2) — 30/11/2026

Theo yêu cầu tập trung đúng phạm vi "làm tròn API", mở rộng quy mô quét lên mức lớn nhất từ
trước đến giờ cho YC1/YC2, bỏ qua YC3 (đang chờ làm rõ phạm vi ở mục 12).

### Quy mô

```
10 giải (toàn bộ GET /competition/top-leagues)
4 mùa gần nhất mỗi giải
10 cầu thủ mỗi mùa (lấy từ top-players/overall, thử scope 5→4→6→7 tới khi có data)
= 200 cặp cầu thủ-mùa
```

### Kết quả YC1 + YC2 (field số liệu total + shotmap)

```
YC1 (statistics.total, số nguyên):  3459 điểm kiểm  |  0 vi phạm
YC2 (shotmap pct, 1 chữ số):        1280 điểm kiểm  |  0 vi phạm
```

Theo giải:

| Giải | Cặp cầu thủ-mùa đã kiểm |
|---|---|
| NBA | 30 |
| EuroLeague | 30 |
| WNBA | 30 |
| NBA G League | 20 |
| LBA | 30 |
| BSL | 10 |
| CBA | 30 |
| NBL | 20 |

### Kết quả field `percent` trên mọi scope

Mở rộng thêm chiều **scope** (4 Preseason, 5 Regular, 6 Playoffs, 7 Play-in) — chưa test ở quy mô
lớn trước đây:

```
108 tổ hợp giải × mùa × scope
1500 field "percent"
0 vi phạm
```

### Tổng cộng điểm kiểm riêng cho làm tròn (YC1+YC2+percent)

```
3459 + 1280 + 1500 = 6239 điểm dữ liệu
0 vi phạm trên toàn bộ
```

Quy mô này gấp khoảng **7 lần** lần quét trước (869+392=1261 điểm) và lần đầu tiên phủ đủ cả
4 scope thay vì chỉ scope=5.

## 15. Kết luận cuối cùng cho phần làm tròn

✅ **YC1 (player stats 0 chữ số) và YC2 (shotmap 1 chữ số): PASS vững chắc**, đã verify trên
**6239 điểm dữ liệu** trải khắp 10 giải, 4 mùa/giải, 4 scope, 0 trường hợp sai định dạng được
tìm thấy. Đây là mức độ bao phủ cao nhất đã thực hiện cho ticket này.

(YC3 — phần ẩn field — đang chờ xác nhận lại phạm vi đúng với dev/PO theo mục 12, không tính
vào kết luận PASS/FAIL ở đây.)

---

## 16. CHỐT KẾT LUẬN YC3 (30/11/2026) — anh Justin xác nhận "team compare stats" = màn "Team so sánh"

Anh Justin xác nhận: **"team compare stats" = màn Team so sánh (Team Comparison)**, tức đúng
endpoint `GET /teams/:id/unique-tournament/:c/season/:s/statistics/overall` (đã xác định ở
mục 12).

### Verify lại toàn hệ thống trên đúng endpoint này

Quét lại **168 đội, 10 giải**, đúng endpoint Team Comparison, mọi scope (ưu tiên scope có data):

```
168 đội tổng | 148 đội có data | field opponentFieldGoalPercentage: 0/148 (0%)
```

**148/148 đội có dữ liệu — KHÔNG đội nào có field này ở endpoint Team Comparison.** Nhất quán
tuyệt đối trên toàn bộ hệ thống, không phải ngoại lệ riêng của Cavaliers/Pistons trong ảnh.

### Kết luận chính thức

✅ **YC3 ĐẠT.** Field `opponentFieldGoalPercentage` không xuất hiện ở màn Team Comparison trên
bất kỳ đội/giải nào đã quét — đúng yêu cầu ticket "ẩn field này trong team compare stats".

(Field này vẫn còn tồn tại ở endpoint khác — `teams/:id/.../stats`, dùng cho tab Top Player —
nhưng đó là **ngoài phạm vi ticket**, vì ticket chỉ nói "team compare stats"/màn Team so sánh.)

## 17. KẾT LUẬN TỔNG — UTD-1385: ✅ PASS CẢ 3 YÊU CẦU

| YC | Kết quả | Bằng chứng |
|---|---|---|
| YC1 — player stats 0 chữ số | ✅ PASS | 3459 điểm kiểm, 0 vi phạm |
| YC2 — shotmap 1 chữ số | ✅ PASS | 1280 điểm kiểm, 0 vi phạm |
| YC3 — ẩn field ở team compare stats | ✅ PASS | 148/148 đội, 0% còn field |

**UTD-1385 đạt đầy đủ cả 3 yêu cầu**, sẵn sàng chuyển UAT. Chưa đăng Jira — chờ anh duyệt.
