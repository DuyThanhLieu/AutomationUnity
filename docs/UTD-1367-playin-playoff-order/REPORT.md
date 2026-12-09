# UTD-1367 — [API] Enhance đổi thứ tự Play-in/Playoffs cho các bộ filter search

## Kết quả: ✅ PASS trên staging · ⏳ CHƯA LÊN PRODUCTION

| | |
|---|---|
| Ngày test | 26/11/2026 |
| Trạng thái ticket | IN TESTING |
| Môi trường | staging `opta-api.uniscore.vn` (+ đối chứng production) |
| Phạm vi | 9 giải × 4 mùa × 3 API = **74 response** |
| Playwright | staging **10/10 PASS** · production 4/10 (fix chưa deploy) |

---

## 1. Phạm vi — xác định bằng network capture

Ticket mô tả ngắn ("so sánh team/player/mùa giải") nên tôi bắt network thật trên
`staging.uniscore.vn` → trang competition NBA → tab Top Teams / Top Players.

Bộ filter lấy danh sách vòng đấu từ field **`data.scopes`** của 3 API:

```
GET /api/v2/basketball/unique-tournament/{cid}/season/{sid}/top-teams/overall
GET /api/v2/basketball/unique-tournament/{cid}/season/{sid}/top-players/overall
GET /api/v2/basketball/unique-tournament/{cid}/season/{sid}/top-players-per-game/all/overall
```

Click vào filter gọi lại chính API đó kèm `&scope={id}`.

### Quy ước key (theo UTD-1334 — tên key provider gây nhầm, API giữ nguyên)

| id | key | Ý nghĩa thật | NBA |
|---|---|---|---|
| 4 | `pre_season` | Preseason | 34 đội |
| 5 | `regular_season` | Regular season | 30 đội |
| 6 | `elimination` | **Playoffs chính thức** | 16 đội |
| 7 | `playoff` | **Play-in Tournament** | 8 đội |

Số đội đã verify thật, khớp luật NBA → xác nhận chắc chắn id 7 là Play-in, id 6 là Playoffs.

## 2. Fix đúng yêu cầu

**Trước fix** (UTD-1334 ghi nhận, và production hiện vẫn vậy):

```
4:pre_season → 5:regular_season → 6:elimination → 7:playoff
                                  └─ Playoffs ──┘  └─ Play-in ─┘   ❌ ngược trình tự
```

**Sau fix** (staging):

```
4:pre_season → 5:regular_season → 7:playoff → 6:elimination
                                  └ Play-in ┘  └─ Playoffs ─┘      ✅ đúng trình tự thi đấu
```

Đúng thực tế NBA: Play-in diễn ra **trước** Playoffs.

## 3. Quét diện rộng — 74 response, 0 vi phạm

9 giải (NBA, EuroLeague, WNBA, NBA G League, LBA, BSL, CBA, ABA League, NBL) × 4 mùa gần nhất × 3 API:

```
Đã kiểm 74 response | có đủ cặp Play-in + Playoffs: 10 | VI PHẠM: 0
```

**Toàn bộ 10/10 response có cả scope 6 & 7 đều cho 7 đứng trước 6.** Không sót chỗ nào.

Bảng thứ tự `top-teams` theo giải/mùa:

| Giải | 2026-27 | 2025-26 | 2024-25 | 2023-24 |
|---|---|---|---|---|
| NBA | `[4,5]` | `[4,5,7,6]` ✅ | `[4,5,7,6]` ✅ | `[4,5,7,6]` ✅ |
| EuroLeague | `[5]` | `[2,5,6]` | `[5,6]` | `[5]` |
| WNBA | `[4,5,6]` | `[4,5,6]` | `[4,5,6]` | `[4,5,6]` |
| NBA G League | `[4]` | `[4,5]` | `[2,5]` | — |
| LBA | `[5]` | `[5,6]` | `[5,6]` | `[5]` |
| CBA | `[5]` | `[5,6]` | `[5,6]` | `[5,6]` |
| NBL | `[4,5]` | `[4,5,6]` | — | — |

Giải chỉ có `[*,6]` không áp dụng được (không có Play-in) → bỏ qua, không tính vi phạm.

## 4. Case đã chạy

| ID | Case | Staging | Prod |
|---|---|---|---|
| ORDER-01 ×3 | NBA mùa kết thúc, cả 3 API trả `[4,5,7,6]` | ✅ | ❌ trả `[4,5,6,7]` |
| ORDER-02 | Ngữ nghĩa đúng: Play-in 8 đội, Playoffs 16 đội | ✅ | ✅ |
| ORDER-03 | Mùa đang đá chỉ có `[4,5]` | ✅ | ✅ |
| WIDE-01 | 74 response, không nơi nào 6 trước 7 | ✅ | ❌ 5 vi phạm |
| WIDE-02 | Scope tăng dần theo trình tự 4→5→7→6 | ✅ | ❌ |
| LOCALE-01 | 10 locale cùng thứ tự | ✅ | ❌ |
| REG-01 | Mỗi scope trả đúng key, không lẫn id | ✅ | ✅ |
| REG-02 | Play-in ≠ Playoffs (không đổi nhầm nguồn dữ liệu) | ✅ | ✅ |

Spec: `tests/standard/2026-Q4-task-utd1367-playin-playoff-order/01-scope-order.spec.ts`

```bash
npx playwright test tests/standard/2026-Q4-task-utd1367-playin-playoff-order/
# production: UTD1367_HOST=https://api.uni-score.com npx playwright test ...
```

## 5. Hai điểm đã kiểm — KHÔNG phải bug

### 5.1 Field `name` trông ngược ngữ nghĩa — client không dùng field này

API trả `name` thô từ provider, nhìn qua thì ngược:

```json
{"id": 7, "key": "playoff",     "name": "Play offs"}              ← thực chất là Play-in
{"id": 6, "key": "elimination", "name": "Elimination (playoffs)"} ← thực chất là Playoffs
```

Nhưng client hiển thị qua locale key, và locale **dịch đúng**:

| Key locale | EN | VI |
|---|---|---|
| `basketball_scope_playoff` (id 7) | **Play-in Tournament** | Vòng play-in |
| `basketball_scope_elimination` (id 6) | **Playoffs** | Vòng đấu loại |

Kiểm trên web staging: dropdown filter render `"Preseason"`, `"Regular Season"` — đúng chuỗi locale,
không phải `name` thô. Khớp ghi nhận UTD-1334: *"thesport trả nhầm key nên API giữ nguyên, chỉ đổi phần dịch hiển thị"*.

### 5.2 Ba API trả danh sách scope khác nhau ở vài giải — phản ánh đúng dữ liệu

7 trường hợp 3 API cho danh sách scope khác nhau. Kiểm từng scope lệch thì thấy mỗi API chỉ
liệt kê scope mà chính nó **có dữ liệu thật**:

| Giải / mùa | scope | top-teams | top-players | tppg |
|---|---|---|---|---|
| NBL 2025-26 | 7 | `null` | `null` | **340 entries** |
| EuroLeague 2025-26 | 7 | `null` | `null` | **356 entries** |
| EuroLeague 2025-26 | 2 | **92** | **600** | `null` |

Danh sách khác nhau vì dữ liệu nguồn khác nhau, không phải API bịa scope. Thứ tự 7-trước-6 vẫn
đúng trong mọi trường hợp. UTD-1334 chỉ kiểm tính nhất quán này trên NBA (nơi cả 3 API vẫn khớp
tuyệt đối) → không mâu thuẫn.

## 6. Kết luận

✅ **Fix đúng và đủ trên staging** — 74 response, 0 trường hợp Playoffs đứng trước Play-in,
nhất quán qua 10 locale, param `scope` vẫn lọc đúng sau khi đổi thứ tự.

⏳ **Production chưa có fix** — vẫn trả `[4,5,6,7]`. Cần deploy rồi UAT lại.

---

## UAT (30/11/2026) — ✅ ĐÃ LÊN PRODUCTION

Ticket chuyển **UAT (SMOKE TEST)** (27/11/2026). Chạy lại full suite trên cả 2 môi trường.

```
Staging:     10/10 PASS (không đổi)
Production:  10/10 PASS  ← trước đó fail 6/10, giờ đã khớp 100% với staging
```

Xác nhận trực tiếp:

```
PRODUCTION: 4:pre_season → 5:regular_season → 7:playoff → 6:elimination
```

Đúng thứ tự `Play-in (7) → Playoffs (6)` — khớp hoàn toàn với staging, không còn lệch.

### Kết luận UAT

✅ **UTD-1367 ĐẠT UAT** — fix đã deploy production thành công, không hồi quy so với staging.
Không phát hiện vấn đề mới. Sẵn sàng đóng ticket.
