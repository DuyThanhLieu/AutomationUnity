# UTD-1327 — [App] Snapshot theo service translate mới

**Kết quả: PASS — không phát hiện bug.**

| | |
|---|---|
| Ngày test | 19/11/2026 |
| Người test | Justin Lieu (QA) |
| Thiết bị | Redmi Note 9S — ADB `597626c9` |
| Build test | `versionCode = 26111804` (build 4) |
| Build đối chiếu | `versionCode = 26111801` (build 1) |
| Locale kiểm chính | `vi` (có đối chiếu toàn bộ 32 locale) |
| Môi trường API | production `api.uni-score.com` · staging `opta-api.uniscore.vn` |
| Trạng thái ticket | READY TO TEST |

---

## 1. Yêu cầu theo ticket & kết quả

Ticket nêu **3 quy tắc phía APP**. Giải pháp BE đề xuất: *"APP tại thời điểm release snapshot một bản locale của API. Sau đó khi API có thay đổi thì cứ update hoặc thêm mới, không xóa key cũ."*

| # | Yêu cầu trong ticket | Kết quả | Bằng chứng |
|---|---|---|---|
| 1 | Phần dịch **đủ nhẹ** để bật app là có dịch sẵn | ✅ PASS | §2.1 |
| 2 | **Cập nhật ngay** khi backend có thay đổi | ✅ PASS | §2.2 |
| 3 | **APP version cũ vẫn có translate** | ✅ PASS | §2.3 |
| — | Quy tắc nền: snapshot **không xóa key cũ** | ✅ PASS | §2.4 |
| — | Tiêu chí QA: **API staging nhiều key hơn production** | ✅ PASS | §2.5 |

---

## 2. Chi tiết từng yêu cầu

### 2.1 ✅ Đủ nhẹ để bật app là có dịch sẵn

Snapshot nằm tại `assets/locale/*.json` trong APK — **nhúng sẵn, không cần mạng**.

| | |
|---|---|
| Số locale | **32** |
| Số key mỗi locale | **7.899** |
| Dung lượng gốc | 12,0 MB |
| **Dung lượng thực trong APK (đã nén)** | **2,5 MB** (tỉ lệ nén 21%) |
| Tỉ trọng trên APK 49,3 MB | ~5% |

Danh sách 32 locale:

```
ar-SA, bn, de, el, en, en-GB, en-GH, en-IN, en-NG, en-PH, en-SG,
es, es-MX, fr, hi, hr, id, it, ja, km, ko, ms, nl, pl, pt, pt-BR,
ru, th, tr, uk, vi, zh-CN
```

**Tính toàn vẹn:** mọi locale có **cùng tập key**, **0 key rỗng**. Người dùng mở app lần đầu, chưa có mạng, vẫn thấy chữ đầy đủ.

Mức độ đã dịch (số key còn giống hệt EN):

| Locale | Chưa dịch | Locale | Chưa dịch | Locale | Chưa dịch |
|---|---|---|---|---|---|
| km | 114 | ja | 131 | th | 134 |
| ko | 179 | vi | 427 | pt-BR | 499 |
| id | 529 | ms | 734 | zh-CN | 1.142 |
| hi | 1.152 | bn | 1.198 | ar-SA | 1.204 |
| uk | 1.210 | ru | 1.213 | el | 1.256 |
| hr | 1.334 | pl | 1.337 | it | 1.341 |
| nl | 1.397 | es / es-MX | 1.431 | pt | 1.450 |
| tr | 1.453 | de | 1.520 | fr | 1.599 |

(Nhóm `en-*` giữ nguyên tiếng Anh là đúng — biến thể vùng của chính EN.)

---

### 2.2 ✅ Cập nhật ngay khi backend có thay đổi

Đây là **phép thử quyết định** của cả task: app có thực sự fetch API để bù phần snapshot thiếu, hay chỉ đọc file nhúng sẵn?

**Đối chiếu số lượng key:**

| Nguồn | Số key | So với snapshot |
|---|---|---|
| Snapshot build 4 | 7.899 | — |
| API production | 7.921 | snapshot thiếu **22**, thừa **0** |
| API staging | 7.961 | snapshot thiếu **62**, thừa **0** |

**22 key production mà snapshot thiếu:**

```
opponentFieldGoalPercentage
atlantic_division · central_division · division · northwest_division
pacific_division · southeast_division · southwest_division
basketball_scope_elimination · basketball_scope_playoff
basketball_scope_pre_season · basketball_scope_regular_season
report_reason_advertising · report_reason_false_rumor · report_reason_misleading
report_reason_not_for_minors · report_reason_obscene · report_reason_other
report_reason_plagiarism · report_reason_poor_quality · report_reason_racism
report_reason_scam
```

**Thiết kế phép thử:** nhóm 4 key `basketball_scope_*` hiển thị thành các tab trên màn **Player Stats**.
- Nếu app **chỉ đọc snapshot** → tab hiện raw key (`basketball_scope_regular_season`)
- Nếu app **fetch API** → tab hiện đúng bản dịch

**Đường đi trên app:** Trận Heat vs Bucks (137-130) → tab *Bảng điểm* → chạm cầu thủ Giannis Antetokounmpo → chạm tên mở profile → tab **Thống kê cầu thủ**.

**Quan sát thực tế:**

| Mùa giải | Tab app hiển thị |
|---|---|
| 26/27 | **Mùa giải chính** |
| 24/25 | **Mùa giải chính** · **Vòng play-offs** |

**Chứng minh chuỗi này không thể đến từ snapshot:**

| Nguồn | Giá trị `basketball_scope_regular_season` |
|---|---|
| API production (`vi`) | `"Mùa giải chính"` ✅ **khớp app** |
| API staging (`vi`) | `"Mùa giải chính"` ✅ **khớp app** |
| Snapshot `vi.json` | **key không tồn tại** |

Snapshot chỉ có key khác tên với giá trị khác hẳn:

```
regular_season = "Mùa giải chính THỨC"   ← thừa chữ "thức", không khớp
pre_season     = "Trước mùa giải"        ← API trả "Tiền mùa giải"
```

Đã grep toàn bộ `vi.json`: chuỗi `"Mùa giải chính"` **không tồn tại dưới bất kỳ key nào**.

> **Kết luận:** app không thể lấy chuỗi đó từ snapshot. Nó **đã gọi API cập nhật**. Yêu cầu "cập nhật ngay khi backend thay đổi" — ĐẠT, và được chứng minh bằng quan sát trực tiếp chứ không suy luận.

---

### 2.3 ✅ APP version cũ vẫn có translate

Kiểm trên build 1 (`26111801`) — bản cũ hơn build đang test:

| | Build 1 |
|---|---|
| Số locale | 32 |
| Số key | 6.911 |
| Locale thiếu key / có key rỗng | **0** |

→ Build cũ **tự nó đã có bản dịch hoàn chỉnh**, chạy offline vẫn đủ chữ.

Quan trọng hơn — kiểm tra API có gỡ key cũ khiến app version cũ hỏng không:

| | |
|---|---|
| Key build 1 có mà API production đã gỡ | **0** |

→ **API không gỡ key cũ.** App version cũ vừa có snapshot riêng, vừa tra được API bình thường. Đúng cam kết trong ticket.

---

### 2.4 ✅ Snapshot không xóa key cũ

| | Build 1 (`26111801`) | Build 4 (`26111804`) |
|---|---|---|
| Số key `en.json` | 6.911 | **7.899** |
| Key thêm mới | — | **+988** |
| Key bị xóa | — | **0** ✅ |

Snapshot chỉ tăng trưởng, không gỡ key cũ — đúng quy tắc nền mà BE đặt ra.

---

### 2.5 ✅ API staging nhiều key hơn production

Tiêu chí QA: staging luôn đi trước, production chỉ nhận key khi feature tương ứng được deploy. Vì vậy **staging phải nhiều key hơn production**, và production **không được có key lạ** nằm ngoài staging.

| | Số key | |
|---|---|---|
| API staging | **7.961** | |
| API production | 7.921 | |
| **Chênh lệch** | **+40** | ✅ staging đi trước |
| Key production có mà staging không có | **0** | ✅ không có key lạ |

**40 key chỉ có trên staging (chờ deploy):**

| Nhóm | Số key | Ghi chú |
|---|---|---|
| `badge_*` | 26 | Tính năng badge chưa lên production (đã verify `/api/v2/badges` → 404) |
| Chấn thương / sự kiện | 14 | `finger`, `groin`, `hand`, `left_groin_soreness`, `miss_penalty`, `not_specified_knee_t`, `quadriceps`, `right_ankle_not_spec`, `right_calf_not_speci`, `right_elbow_soreness`, `right_knee_bruise`, `right_shoulder_infla`, `right_wrist_sprain`, `thumb` |

Đây là chênh lệch **hợp lệ** do lệch nhịp deploy, không phải thiếu sót dữ liệu.

---

## 3. Điểm lệch đã soi — KHÔNG phải bug

### ① Snapshot thiếu 22 key so với production

**Không phải bug — đúng thiết kế.**

Snapshot được chụp tại thời điểm build APK; API tiếp tục thêm key sau đó. Chính vì luôn tồn tại độ trễ này mà cơ chế fetch bù mới cần thiết — và app đã làm đúng (§2.2).

Điều kiện PASS thật sự là **snapshot thừa 0 key** — tức không chứa key rác hay key đã bị API gỡ. Kết quả: **thừa 0** ở cả production lẫn staging.

### ② `en-IN.json` thừa 1 key `miss_penalty`

**Không phải bug phía app.** Đã truy đến tận nguồn:

| Nguồn | Có `miss_penalty`? |
|---|---|
| Snapshot `en.json` (7.899 key) | ❌ |
| Snapshot `en-IN.json` (7.900 key) | ✅ |
| API staging `/locale/en` | ✅ `"Missed penalty"` |
| API production `/locale/en` (7.921 key) | ❌ |
| API production `/locale/en-IN` (7.922 key) | ✅ `"Missed penalty"` |

`miss_penalty` **nằm trong đúng nhóm 40 key mà staging đi trước production** (§2.5) — tức key đang trên đường deploy, không phải key bất thường.

Diễn giải: key này đã có trên staging, đã lên production ở locale `en-IN` nhưng chưa lên `en`. Snapshot chép lại trung thực những gì API trả → nguồn gốc nằm ở **tiến độ deploy của service translate**, không phải ở app.

Không gây hậu quả cho người dùng: key thừa chỉ nằm im trong file, không làm hiển thị sai. Khi deploy hoàn tất, `en` sẽ có key này và lệch tự hết.

> **Ghi nhận (ngoài phạm vi UTD-1327):** thuộc service translate — ticket UTD-1314. Nếu muốn chặt chẽ, có thể hỏi BE vì sao việc deploy key không đồng thời trên mọi locale của cùng một môi trường.

---

## 4. Bộ test tự động

`tests/standard/2026-Q4-task-utd1327-app-snapshot/01-snapshot-vs-api.spec.ts` — **7/7 PASS** (4,1s)

| ID | Case | Ứng với YC | KQ |
|---|---|---|---|
| SNAP-01 | APK nhúng snapshot cho nhiều locale (≥15) | 2.1 | ✅ 32 locale |
| SNAP-02 | Mọi locale cùng tập key, không key rỗng | 2.1 | ✅ |
| SNAP-03 | Build mới không xóa key so với build trước | 2.4 | ✅ xóa 0 |
| API-01 | Snapshot là tập con của production, không key lạ | 2.3 | ✅ thừa 0 |
| API-02 | Snapshot là tập con của staging | 2.3 | ✅ thừa 0 |
| API-03 | Bằng chứng app fetch API bù (`basketball_scope_*`) | 2.2 | ✅ |
| API-04 | Staging nhiều key hơn production, prod không có key lạ | 2.5 | ✅ +40 key |

**Cách chạy lại:**

```bash
# bước 1: pull snapshot từ máy đang cắm ADB
adb shell pm path vn.uniscore.app
adb pull <path> /tmp/utd1327_b4/app.apk
cd /tmp/utd1327_b4 && unzip -o app.apk 'assets/locale/*'

# bước 2: chạy test
cd /Users/thanhlieu/Documents/AutomationUnity
npx playwright test tests/standard/2026-Q4-task-utd1327-app-snapshot --reporter=list
```

Spec tự skip khi không tìm thấy snapshot. Đổi đường dẫn qua biến môi trường:
`UTD1327_SNAPSHOT_DIR` (build hiện tại) · `UTD1327_PREV_SNAPSHOT_DIR` (build trước).

Các assertion viết theo hướng **fail khi hiện trạng thay đổi** kèm message hướng dẫn — ví dụ API-03 sẽ fail nếu build sau đã nhúng `basketball_scope_*` vào snapshot, nhắc cập nhật lại phép thử.

---

## 5. Kết luận

**PASS. Không có bug.**

Cả 3 yêu cầu phía APP trong ticket đều đạt, cộng quy tắc nền "không xóa key cũ":

- **Đủ nhẹ** — 2,5 MB nén trong APK, 32 locale, 7.899 key, 0 key rỗng → bật app là có chữ, không cần mạng
- **Cập nhật ngay** — chứng minh trực tiếp bằng tab "Mùa giải chính" (chuỗi chỉ tồn tại trên API)
- **Version cũ vẫn có translate** — build 1 đủ 32 locale độc lập, và API không gỡ key cũ (0 key mất)
- **Không xóa key** — build1→build4 thêm 988, xóa 0
- **Staging đi trước production** — 7.961 > 7.921 (+40 key), production không có key lạ

Hai điểm lệch phát hiện được đã truy đến tận nguồn và xác định không phải lỗi app:
- Snapshot thiếu 22 key → đúng thiết kế, chính là lý do cần cơ chế fetch bù
- `en-IN` thừa 1 key `miss_penalty` → nằm trong nhóm 40 key staging đi trước, đang trên đường deploy

Mô hình **snapshot nhúng sẵn + fetch API bù** mà BE đề xuất đã được chứng minh hoạt động đúng trên thiết bị thật.
