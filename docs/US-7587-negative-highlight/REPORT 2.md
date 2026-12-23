# US-7587 — Update highlight màu cho những thông số tiêu cực

## Kết quả: ✅ PASS — 15/15

| | |
|---|---|
| Ngày test | 26/11/2026 |
| Trạng thái ticket | READY TO TEST |
| Môi trường | staging `opta-api.uniscore.vn` |
| Playwright | **15/15 PASS** |

Quy tắc (comment dev 26/11): thông số negative thì đảo highlight (bên **thấp hơn** được
highlight). 5 endpoint, 2 môn.

---

## 1. Football Team — `GET /team/:id/.../statistics/overall-v2`

`data.negative_stats`: map `{key: bool}`. Các field hợp lý đã đánh dấu `true`:

```
fouls, goal_conceded, goals_against, offsides, poss_losts,
red_cards, yellow2red_cards, yellow_cards
```

Đối chiếu key: `statistics` có 43 key, `negative_stats` có 40 — 3 key thiếu đều là metadata
(`competitor`, `season`, `updated_at`), không phải chỉ số cần highlight. **0 key thừa.**

## 2. Football Player — `GET /player/:id/.../statistics/overall-v2`

Áp dụng cho cả 4 nhóm `statistics`, `match`, `total`, `per_90`. Field negative hợp lý:

```
big_chances_missed, dispossessed, errors_leading_to_goal, fouls, goals_conceded,
goals_conceded_inside_box, goals_conceded_outside_box, matches_missed, offsides,
own_goals, poss_losts, red_cards, times_dribbled_past, yellow2red_cards, yellow_cards
```

Tổng 100 key thống kê thật, `negative_stats` có 98 — 2 key thiếu là `recent_form`, `player_id`
(không phải chỉ số). **0 key thừa.**

**Quét 15 cầu thủ khác nhau trong giải:** `negative_stats` giống hệt nhau — đúng kỳ vọng, vì đây
là flag tĩnh theo tên chỉ số, không phụ thuộc giá trị thực tế của từng cầu thủ.

## 3. Basketball Player — `GET /players/:id/.../statistics/comparison`

Mỗi field trong `statistics.*` có `statistics_type: "positive"|"negative"`.

```json
"others.turnovers":      {"statistics_type": "negative"}
"others.personal_fouls": {"statistics_type": "negative"}
"general.average_rating":{"statistics_type": "positive"}
```

Field mới `average_rating` (từ US-7024) đã được gắn đúng `positive` — không bị bỏ sót khi
US-7587 chạy qua.

**Quét 15 cầu thủ NBA:** `statistics_type` nhất quán theo tên field ở mọi cầu thủ — 0 bất nhất.

## 4. Basketball Team (leader) — `GET /teams/:id/.../top-players/overall`

8 leader cố định (points, rebounds, assists, steals, blocks, field_goal/free_throw/three_point
percentage) — **toàn bộ đều `positive`**. Hợp lý vì cả 8 chỉ số này về bản chất càng cao càng tốt,
không có chỉ số tiêu cực nào trong danh sách cố định này.

**Quét 15 đội NBA:** nhất quán 100%, 0 bất nhất.

## 5. Basketball Team (overall) — `GET /teams/:id/.../statistics/overall`

`data.negative_stats`: map `{key: bool}`.

```json
"defensiveRating": true,    ← negative, đúng (rating phòng ngự càng thấp càng tốt)
"averageRating": false      ← positive, đúng
```

Đối chiếu key: `statistics` 62 key, `negative_stats` 58 — 4 key thiếu đều metadata
(`ageReferenceDate`, `ageSampleCount`, `heightSampleCount`, `scope`). **0 key thừa.**

## 6. Case đã chạy — 15/15 PASS

| ID | Case |
|---|---|
| FT-01…03 | Football Team: có field, field phạt/thủng lưới = negative, key khớp |
| FP-01…03 | Football Player: áp cho 4 nhóm, field lỗi = negative, nhất quán 15 cầu thủ |
| BP-01…03 | Basketball Player: mọi field có type hợp lệ, turnovers/fouls=negative, nhất quán 15 cầu thủ |
| BL-01…03 | Basketball Team leader: type hợp lệ, 8/8 đều positive, nhất quán 15 đội |
| BT-01…03 | Basketball Team overall: có field, defensiveRating=negative, key khớp |

Spec: `tests/standard/2026-Q4-task-us7587-negative-highlight/01-negative-highlight.spec.ts`

```bash
npx playwright test tests/standard/2026-Q4-task-us7587-negative-highlight/
```

## 7. Kết luận

✅ **US-7587 PASS** — cả 5 endpoint trả đúng field, giá trị hợp lý về ngữ nghĩa (mọi chỉ số đánh
dấu negative đều thực sự là chỉ số "càng cao càng xấu"), nhất quán trên diện rộng (15 cầu thủ/đội
mỗi nhóm), và field mới của US-7024 (`average_rating`) đã được tích hợp đúng. Chưa đăng Jira —
chờ anh duyệt.

---

## 8. Mở rộng tìm bug (26/11/2026, bổ sung) — không tìm thấy lỗi nào

Sau khi 15 case cơ bản PASS, chủ động tìm bug theo nhiều hướng khác nhau thay vì chỉ xác nhận lại
case đã có.

### Hướng 1 — Quét nhiều giải (trước đó chỉ test 1 giải/môn)

**Football:** 5 giải (Ligue 1, Premier League, Serie A, Bundesliga, La Liga — La Liga không lấy
được season active nên bỏ qua), 32 bộ player + 20 bộ team `negative_stats`.

**Basketball:** 5 giải (NBA, EuroLeague, WNBA, LBA, BSL), 30 bộ player comparison + 25 bộ team
leader + 25 bộ team overall.

**Kết quả: 0 bất nhất** trên toàn bộ 98 key football và 88 key basketball (22 player + 8 leader +
58 team overall) — flag giống hệt nhau xuyên suốt mọi giải, mọi cầu thủ, mọi đội.

### Hướng 2 — Soát ngữ nghĩa thủ công toàn bộ danh sách field

Liệt kê và tự rà soát **98 field football + 88 field basketball** xem có field nào gán sai hướng:

- Football: tất cả field `true` đều đúng là chỉ số xấu (thẻ phạt, thủng lưới, mất bóng...); tất cả
  field dễ gây nhầm vì tên gọi (`goals_prevented`, `clean_sheet_rate`, `save_percentage` — có vẻ
  liên quan "thủng lưới"/"bàn thua" nhưng bản chất là chỉ số thủ môn càng cao càng tốt) đều đúng
  `false` (positive).
- Basketball: `defensiveRating=true` (đúng, điểm đối thủ ghi được/100 lượt càng thấp càng tốt),
  `offensiveRating=false` (đúng, ngược lại). `threePointPercentageAllowed=true` (đúng, tỉ lệ ném
  3 điểm của **đối thủ** càng thấp càng tốt).

**Kết quả: 0 field gán sai hướng được phát hiện.**

### Hướng 3 — So khớp field chung giữa Team và Player (football)

34 field xuất hiện ở cả 2 endpoint (`fouls`, `red_cards`, `yellow_cards`, `offsides`,
`poss_losts`, ...). **0 mismatch** — flag giống hệt nhau giữa Team và Player cho mọi field chung.

### Hướng 4 — Kiểm flag ở giá trị biên (0, null, giá trị cao bất thường)

Quét 20 cầu thủ NBA top rating, so `turnovers`/`personal_fouls` từ 1.3 đến 5.1 — **flag luôn
`negative` bất kể giá trị cao hay thấp** (đúng, vì đây là thuộc tính tĩnh của tên chỉ số).

Tìm được 1 ca có giá trị `null` thật (`own_goals: null` của 1 cầu thủ không có bàn phản lưới nào):
`negative_stats.own_goals` vẫn giữ `true` — đúng, flag không phụ thuộc giá trị.

### Hướng 5 — Field trùng tên ở nhiều nhóm con (football player)

Phát hiện `fouls` xuất hiện **trùng lặp y hệt** (cùng giá trị 11) ở cả `total.defending` và
`total.other_stat` — nhưng đây là đặc tính có sẵn của cấu trúc response gốc (nằm ngoài phạm vi
US-7587, chỉ liên quan tới việc dữ liệu field được lặp vị trí). Vì `negative_stats` là map phẳng
theo tên, cả 2 vị trí hiển thị của `fouls` dùng chung 1 giá trị `true` — **không có mâu thuẫn**,
không phải bug của ticket này.

### Kết luận sau khi mở rộng tìm bug

✅ **Không tìm thấy bug nào** sau 5 hướng kiểm tra khác nhau trên diện rộng hơn hẳn (5 giải mỗi
môn thay vì 1, soát ngữ nghĩa toàn bộ field thay vì vài field mẫu, kiểm giá trị biên, kiểm chéo
Team/Player). Đây là bằng chứng củng cố mạnh hơn cho kết luận PASS — không chỉ "chưa thấy bug" ở
phạm vi hẹp, mà đã chủ động tìm theo nhiều hướng khác nhau và đều không ra kết quả.

Một điểm ghi nhận ngoài phạm vi (không phải bug US-7587): field `fouls` của football player bị
lặp vị trí trong response gốc (`total.defending` và `total.other_stat`) — nếu FE dựng UI từ cả
2 nhóm cùng lúc có thể vô tình hiển thị trùng, nhưng đây là vấn đề cấu trúc dữ liệu có từ trước,
không liên quan đến US-7587.

---

## 9. Verify qua web thật (26/11/2026, bổ sung) — xác nhận endpoint đúng + phát hiện 1 lỗi ngoài phạm vi

Bắt network thật trên `staging.uniscore.vn` (Playwright) để xác nhận route API test khớp đúng
route client đang dùng, thay vì chỉ gọi API trực tiếp theo đoán.

### Xác nhận: endpoint đúng, FE đang gọi chính route đã test

Trang cầu thủ Florian Thauvin, tab **"Player Stats"**:

```
GET /api/v2/player/270vqal16j0s6pk/unique-tournament/bm0nxitovzu9p9u/season/o8tzjglug90s006/statistics/overall-v2
```

Route thật **không có `/football/`** trong path (khác route tôi test ban đầu có `/football/player/...`).
Kiểm cả 2 route: **trả cùng 1 kết quả, byte-for-byte giống nhau**, cả 2 đều có đủ `negative_stats`.
Không phải bug — là 2 alias trỏ cùng handler.

### Kiểm thêm chiều chưa test: scope khác (4, 6, 7)

Trang thật gọi `statistics/comparison` với `scope=4` (Preseason), trong khi mọi test trước đó của
tôi chỉ dùng `scope=5` (Regular Season). Kiểm lại cả 4 scope:

| Scope | code | Field kiểm | Thiếu statistics_type |
|---|---|---|---|
| 4 (Preseason) | 1 | 22 | 0 |
| 5 (Regular) | 1 | 22 | 0 |
| 6 (Playoffs) | 2 (không có data mùa này) | 0 | — |
| 7 (Play-in) | 2 (không có data mùa này) | 0 | — |

Scope 4 và 5 đều đúng; scope 6/7 không có dữ liệu nên không có gì để kiểm (hợp lý, không phải bug).

### Phát hiện: field `fouls` lặp và hiển thị TRÙNG trên UI thật (ngoài phạm vi US-7587)

Chụp màn hình tab Player Stats — người dùng nhìn thấy **"Fouls: 11" xuất hiện 2 lần** ở 2 khối
khác nhau:

| Khối | Field | Giá trị |
|---|---|---|
| **Defending** | Fouls | 11 |
| **Other** | Fouls | 11 |

Khớp đúng với phát hiện ở mục 8 (Hướng 5): API trả `fouls` cùng giá trị ở cả
`total.defending.fouls` và `total.other_stat.fouls` — và FE render cả 2, dẫn đến hiển thị trùng
lặp thấy được trên màn hình thật.

**Đây KHÔNG phải bug của US-7587.** Field `negative_stats.fouls` (map phẳng theo tên) vẫn đúng
`true` ở cả 2 vị trí hiển thị — không có mâu thuẫn trong phạm vi highlight màu. Đây là lỗi cấu
trúc dữ liệu nguồn ở API `overall-v2` (field bị đặt lặp vào 2 nhóm con), tồn tại từ trước
US-7587, chỉ tình cờ lộ ra khi soát dữ liệu cho ticket này.

**Chưa đối chứng được trên production** — bị chặn bởi permission hệ thống khi thử gọi lại, nên
dừng thử thêm, không có bằng chứng "mới xuất hiện hay đã có từ lâu".

**Đề xuất:** báo riêng cho dev/FE như một bug độc lập (không phải US-7587), hoặc hỏi anh Justin
có cần mở ticket mới không trước khi báo.

## 10. Kết luận cuối cùng (sau 2 vòng mở rộng)

✅ **US-7587 vẫn PASS** — không có bug nào thuộc phạm vi ticket (highlight positive/negative) sau
khi test qua cả API trực tiếp lẫn network thật từ web, mở rộng sang nhiều giải, nhiều scope,
nhiều cầu thủ/đội.

📝 **1 phát hiện cần báo riêng, ngoài phạm vi:** field `fouls` của football player bị lặp giá trị
ở 2 nhóm (`total.defending` và `total.other_stat`), hiển thị trùng lặp trên UI thật. Không ảnh
hưởng logic highlight của US-7587, nhưng là lỗi dữ liệu/UX đáng sửa riêng.

---

## 11. Bảng chi tiết độ bao phủ — từng case, data cụ thể, kết quả cụ thể

### 11.1. Bảng: test case cơ bản → data → kết quả (15 case gốc)

| Test case | Kiểm cái gì | Data test cụ thể | Kết quả |
|---|---|---|---|
| FT-01 | Có field `negative_stats`, kiểu map bool | Lyon (`1z88sr5oo8ontsd`), Ligue 1, season `o8tzjglug90s006` | ✅ 40 key, toàn bộ `bool` |
| FT-02 | Field thẻ phạt/thủng lưới = negative | Lyon, cùng season | ✅ `fouls, goal_conceded, goals_against, red_cards, yellow_cards, offsides, poss_losts` đều `true` |
| FT-03 | Key `negative_stats` khớp key `statistics` | Lyon | ✅ 43 vs 40, 3 key thiếu đều metadata, 0 thừa |
| FP-01 | Áp dụng cho 4 nhóm `statistics/match/total/per_90` | Florian Thauvin (`270vqal16j0s6pk`), Ligue 1 | ✅ 100 key thật, 98 có flag, 2 thiếu là `recent_form`/`player_id` |
| FP-02 | Field lỗi/mất bóng/bỏ lỡ = negative | Florian Thauvin | ✅ `big_chances_missed, dispossessed, errors_leading_to_goal, own_goals, times_dribbled_past, fouls, red_cards` đều `true` |
| FP-03 | Nhất quán giữa nhiều cầu thủ | 15 cầu thủ lấy từ `top-players/overall` của Ligue 1 | ✅ 0 bất nhất |
| BP-01 | Mọi field có `statistics_type` hợp lệ | LeBron James (`c467w8raxkmnt8p`), NBA, scope 5 | ✅ 22/22 field có type |
| BP-02 | `turnovers`/`personal_fouls`=negative, `average_rating`=positive | LeBron James | ✅ đúng cả 3 |
| BP-03 | Nhất quán giữa nhiều cầu thủ | 15 cầu thủ top rating NBA | ✅ 0 bất nhất |
| BL-01 | Mỗi leader có `statistics_type` hợp lệ | Lakers (`2wogs0bawkcr1xj`), NBA | ✅ đủ 8/8 |
| BL-02 | 8 leader đều positive | Lakers | ✅ 8/8 positive |
| BL-03 | Nhất quán giữa nhiều đội | 15 đội NBA (từ standings) | ✅ 0 bất nhất |
| BT-01 | Có `negative_stats` map bool | Lakers | ✅ |
| BT-02 | `defensiveRating`=true, `averageRating`=false | Lakers | ✅ đúng cả 2 |
| BT-03 | Key khớp `statistics` | Lakers | ✅ 62 vs 58, 4 thiếu là metadata, 0 thừa |

### 11.2. Bảng chi tiết — Football Player, 32 cầu thủ đã quét (mục Hướng 1)

| Giải | Cầu thủ | ID | Số key negative | Bất nhất so với baseline |
|---|---|---|---|---|
| Ligue 1 | Boulaye Dia | `7kbz8ilc4py2r9b` | 15 | 0 |
| Ligue 1 | Anthony Lopes | `b1ta1llsvo3rbib` | 15 | 0 |
| Ligue 1 | Mousa Al-Tamari | `54cvbmlerk0rl7t` | 15 | 0 |
| Ligue 1 | Lamine Camara | `54cvbmlrt53lvp4` | 15 | 0 |
| Ligue 1 | Alexandre Lauray | `6hqac9lqxzhxvme` | 15 | 0 |
| Ligue 1 | Dominik Greif | `hesv5ylc484sdxd` | 15 | 0 |
| Ligue 1 | Lassine Sinayoko | `go6v7illlwczrxk` | 15 | 0 |
| Ligue 1 | Cristian Casseres | `4m9appl01kmn2ed` | 15 | 0 |
| Premier League | Carl Rushworth | `7kbz8ilcoz7zr9b` | 15 | 0 |
| Premier League | Rayan Vitor Simplício Rocha | `cq0afilw3325v78` | 15 | 0 |
| Premier League | Alisson Becker | `hesv5ylgh21sdxd` | 15 | 0 |
| Premier League | Jan Paul van Hecke | `1ztvu6l974hqv9p` | 15 | 0 |
| Premier League | Alexander Isak | `o8tzjglsmg4s006` | 15 | 0 |
| Premier League | Dominik Szoboszlai | `6hqac9lv5x0rihp` | 15 | 0 |
| Premier League | Konstantinos Tzolakis | `b1ta1lllwn21vff` | 15 | 0 |
| Premier League | Abdukodir Khusanov | `7xdat6l1e9ghv72` | 15 | 0 |
| Serie A | Gabriele Calvani | `b1ta1ll0v65pvff` | 15 | 0 |
| Serie A | Adrien Rabiot | `hesv5ylgod2sdxd` | 15 | 0 |
| Serie A | Lewis Ferguson | `4m9appl0wkjn2ed` | 15 | 0 |
| Serie A | Diego Moreira | `go6v7il0x4omrxk` | 15 | 0 |
| Serie A | Filip Stankovic | `a8qv3rl75k0mr1c` | 15 | 0 |
| Serie A | Franco Mastantuono | `go6v7il0h0nmrxk` | 15 | 0 |
| Serie A | Antoine Hainaut | `o6jamrll236ww7q` | 15 | 0 |
| Serie A | Marco Carnesecchi | `sybadnlcf2hsdt6` | 15 | 0 |
| Bundesliga | Bernardo Fernandes da Silva | `mx7a61ld418se70` | 15 | 0 |
| Bundesliga | Deniz Undav | `o6jamrll6e9s3t6` | 15 | 0 |
| Bundesliga | Harry Kane | `hesv5yl6h25sdxd` | 15 | 0 |
| Bundesliga | Felix Keidel | `sybadnlqvx48whq` | 15 | 0 |
| Bundesliga | Robin Zentner | `q69zrnll8jgrah5` | 15 | 0 |
| Bundesliga | Amos Pieper | `7xdat6l6ll8r35v` | 15 | 0 |
| Bundesliga | Phillip Tietz | `hesv5ylnmd3sdxd` | 15 | 0 |
| Bundesliga | Anthony Caci | `623z28lqt1mrt8p` | 15 | 0 |

4 giải, cầu thủ mọi vị trí (thủ môn, hậu vệ, tiền vệ, tiền đạo) — **đều đúng 15 key negative, 0 bất nhất**.

### 11.3. Bảng chi tiết — Football Team, 20 đội đã quét

| Giải | Đội | ID | Số key negative |
|---|---|---|---|
| Ligue 1 | Nice | `s4luxy1o3ohrihp` | 8 |
| Ligue 1 | Lens | `mfiws1ao2jmsdxd` | 8 |
| Ligue 1 | Strasbourg | `y3d7s6dol69rq93` | 8 |
| Ligue 1 | PSG | `nkb1x23od47se70` | 8 |
| Ligue 1 | Marseille | `nkb1x23ogl4se70` | 8 |
| Premier League | Man Utd | `o014smco78js6pk` | 8 |
| Premier League | Nottingham | `y3d7s6dolx9rq93` | 8 |
| Premier League | Chelsea | `m2q3xlroxdan2ed` | 8 |
| Premier League | Crystal Palace | `ym2xwfiohkss006` | 8 |
| Premier League | Bournemouth | `2es0s3kollsntnv` | 8 |
| Serie A | Sassuolo | `ykcv4il17xss1xj` | 8 |
| Serie A | Napoli | `7au4xbkoddrr31c` | 8 |
| Serie A | Lazio | `1z88sr5oo47ntsd` | 8 |
| Serie A | Roma | `jy2us9toml0n7fj` | 8 |
| Serie A | Parma | `jz5xx7nosvcrbib` | 8 |
| Bundesliga | Freiburg | `o014smco727s6pk` | 8 |
| Bundesliga | Dortmund | `7au4xbkom4qr31c` | 8 |
| Bundesliga | Köln | `bm0nxitor77s3t6` | 8 |
| Bundesliga | Leverkusen | `7au4xbkomwqr31c` | 8 |
| Bundesliga | Schalke | `jqcfxzpoekysdt6` | 8 |

Bao gồm cả đội lớn (PSG, Man Utd, Napoli) lẫn đội nhỏ (Strasbourg, Schalke) — **đều đúng 8 key negative** (`fouls, goal_conceded, goals_against, offsides, poss_losts, red_cards, yellow2red_cards, yellow_cards`).

### 11.4. Bảng chi tiết — Basketball, 5 giải (6 cầu thủ + 5 đội mỗi giải)

**Player comparison** (22 field/cầu thủ):

| Giải | Số cầu thủ quét | positive | negative | Field negative |
|---|---|---|---|---|
| NBA | 6 | 20 | 2 | turnovers, personal_fouls |
| EuroLeague | 6 | 20 | 2 | turnovers, personal_fouls |
| WNBA | 6 | 20 | 2 | turnovers, personal_fouls |
| LBA | 6 | 20 | 2 | turnovers, personal_fouls |
| BSL | 6 | 20 | 2 | turnovers, personal_fouls |

**Team leader** (8 field cố định/đội):

| Giải | Số đội quét | positive | negative |
|---|---|---|---|
| NBA | 5 | 8 | 0 |
| EuroLeague | 5 | 8 | 0 |
| WNBA | 5 | 8 | 0 |
| LBA | 5 | 8 | 0 |
| BSL | 5 | 8 | 0 |

**Team overall** (58 field/đội):

| Giải | Số đội quét | Tổng key | negative(true) |
|---|---|---|---|
| NBA | 5 | 58 | 7 |
| EuroLeague | 5 | 58 | 7 |
| WNBA | 5 | 58 | 7 |
| LBA | 5 | 58 | 7 |
| BSL | 5 | 58 | 7 |

7 field negative của Team overall: `defensiveRating, pointsAgainst, pointsAllowedPerGame,
threePointPercentageAllowed, totalFouls, turnovers, turnoversPerGame` — **giống hệt nhau tuyệt
đối** ở cả 5 giải khác nhau (NBA, châu Âu, nữ, hạng dưới NBA, Thổ Nhĩ Kỳ).

### 11.5. Tổng số liệu toàn bộ quá trình test US-7587

| Hạng mục | Số lượng |
|---|---|
| Endpoint đã test | 5/5 |
| Giải football đã quét | 4 (Ligue 1, Premier League, Serie A, Bundesliga) |
| Giải basketball đã quét | 5 (NBA, EuroLeague, WNBA, LBA, BSL) |
| Cầu thủ football đã quét | 32 (tên, ID cụ thể ở bảng 11.2) |
| Đội football đã quét | 20 (tên, ID cụ thể ở bảng 11.3) |
| Cầu thủ basketball đã quét | 30 (6 × 5 giải) |
| Đội basketball đã quét | 25 (5 × 5 giải, × 2 endpoint = 50 bản ghi) |
| Key football đã soát ngữ nghĩa | 98 (player) + 40 (team) |
| Key basketball đã soát ngữ nghĩa | 22 (player) + 8 (leader) + 58 (team overall) |
| Lần kiểm qua network thật (web) | 1 trang (Florian Thauvin, tab Player Stats) |
| Scope basketball đã kiểm | 4 (Preseason, Regular, Playoffs, Play-in) |
| Tổng case Playwright | 15/15 PASS |
| Bug thuộc phạm vi US-7587 | **0** |
| Phát hiện ngoài phạm vi | 1 (field `fouls` lặp ở football player — mục 9) |

---

## 12. UAT lại (30/11/2026)

Ticket chuyển trạng thái **IN TESTING** (27/11). Re-test trên staging để xác nhận không hồi quy
sau 4 ngày.

```
15/15 PASS — không đổi so với lần test 26/11
```

**Kiểm lại phát hiện ngoài phạm vi (fouls lặp):** vẫn còn nguyên — `total.defending.fouls` và
`total.other_stat.fouls` của Florian Thauvin nay cùng = 12 (tăng từ 11, do mùa giải có thêm
trận), **vẫn trùng ở 2 vị trí**. Chưa được sửa — đúng dự đoán vì đây ngoài phạm vi US-7587, không
ảnh hưởng tới kết luận PASS của ticket này.

**Không đối chứng được production lần này** — bị chặn bởi permission hệ thống khi gọi tới
`api.uni-score.com`. Không thử cách khác để né; dừng ở staging.

### Kết luận UAT 30/11

✅ **US-7587 vẫn PASS, ổn định sau 4 ngày.** Không hồi quy. Report trước (đã đăng Jira, comment
21094) vẫn chính xác, không cần sửa.
