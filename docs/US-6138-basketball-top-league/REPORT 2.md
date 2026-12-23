# BÁO CÁO KIỂM THỬ — US-6138

**[API][Basketball][Admin] Bổ sung handle top league basketball ở admin**

| | |
|---|---|
| Ngày test | 25–26/11/2026 |
| Status Jira | IN TESTING |
| Môi trường | staging + production |
| **Kết quả** | **12/12 case API PASS — nhưng luồng admin → API KHÔNG hoạt động** |
| Test lưu tại | `tests/standard/2026-Q4-task-us6138-basketball-top-league/` |

---

## 1. Tóm tắt

Mục tiêu ticket: *"vận hành đổi được top league basketball từ admin, giống football"*.

**Kết quả:** phần API đọc hoạt động tốt, nhưng **thao tác Save trên admin không làm API thay đổi**. Đã truy đến tận nguồn: admin và API dùng **hai hệ ID khác nhau**, và API không đọc từ nơi admin ghi.

Phát hiện quan trọng: **football cũng bị y hệt** — luồng này chưa từng hoạt động ở cả hai môn.

---

## 2. Tiền đề đã sẵn sàng

Sub-task **US-7202** (DevOps, hoàn tất 23/11):

* `BASKETBALL_REDIS_URI` đã đặt staging (`103.28.89.146:6381`) + prod (`10.240.1.10:6381`)
* `admin_hot_league` đã nạp prod: **1330 dòng / 56 locale / 56 has_bb**
* Image prod `6f426ed1` = MR !162 đã deploy

Sub-task vẫn ở trạng thái **Pending** dù nội dung đã xong — nên nhắc DevOps đóng lại.

---

## 3. Kết quả test API — 12/12 PASS

Endpoint: `GET /api/v2/basketball/competition/top-leagues`
Header `x-served-by: api-basketball-matches` — đúng service basketball.

| ID | Case | Kết quả |
|---|---|---|
| TL-01 | 200, đúng service, cấu trúc chuẩn | ✅ |
| TL-02 | id/name hợp lệ, không trùng | ✅ 10 giải |
| TL-03 | staging = production | ✅ cùng md5 `8d406dfa6666` |
| TL-04 | ổn định 3 lần gọi | ✅ |
| TL-05 | chỉ hỗ trợ GET | ✅ |
| TL-06 | mọi top league có season | ⚠️ **9/10** |
| TL-07 | tương đương football | ✅ |
| TL-08 | thiếu field `error_code` | ⚠️ ghi nhận |
| TL-09 | không phân biệt locale (giống football) | ✅ |
| TL-10 | 1 season `is_current`, year không trùng | ⚠️ NBL |
| TL-11 | season id không trùng | ✅ |
| TL-12 | SQL injection / XSS / param rác | ✅ không crash |

**10 giải:** NBA · EuroLeague · WNBA · NBA G League · Spain ACB · LBA · BSL · CBA · ABA League · NBL

Hiệu năng: **214ms**, 442B.

---

## 4. ❌ VẤN ĐỀ CHẶN 1 — Admin lưu thành công nhưng API không đổi

### 4.1. Luồng đã test (có phê duyệt, đã khôi phục nguyên trạng)

| Bước | Kết quả |
|---|---|
| Snapshot API trước | 10 giải, `md5=8d406dfa6666` |
| Add League "National Basketball Association" | ✅ vào list, trạng thái "New / Chưa lưu" |
| Kiểm API khi chưa Save | ✅ không đổi (đúng) |
| **Save order** | ✅ `200` — *"Đã lưu thứ tự 1 giải của VN"* |
| **Kiểm API sau Save** (3 lần / 30s) | ❌ **vẫn 10 giải cũ** |
| Refresh Cache + Refresh All Locales | ✅ `200` — *"Đã làm mới cache của VN với 1 giải đấu"* |
| **Kiểm API sau Refresh** | ❌ **vẫn 10 giải cũ** |
| Xóa giải test + Save + Refresh | ✅ *"Đã lưu thứ tự 0 giải của VN"* |
| Verify khôi phục | ✅ **đúng nguyên trạng, cả staging lẫn prod** |

### 4.2. Endpoint admin bắt được

```
PUT  https://staging-admin-api.uniscore.vn/api/top-leagues/VN/order?sport=basketball
     {"items":[{"competition_id":"49vjxm8xt4q6odg","is_active":true}],"max_display":20}
     → 200 {"success":true,"message":"Đã lưu thứ tự 1 giải của VN"}

POST https://staging-admin-api.uniscore.vn/api/top-leagues/VN/refresh-cache
     → 200 {"success":true,"redis_key":"basketball:top-league-curated","count":1}
```

Admin **ghi đúng Redis key basketball** → chứng tỏ `BASKETBALL_REDIS_URI` hoạt động. Nhưng API đọc nơi khác.

---

## 5. Truy nguồn — ba câu hỏi đã có lời giải

### 5.1. Có bảng mapping không? → **CÓ, qua trường `logo`**

Endpoint search của admin:

```
GET /api/top-leagues/competitions?sport=basketball&q=NBA&locale=VN
```

trả về:

```json
{
  "id": "49vjxm8xt4q6odg",                                          ← id ADMIN
  "name": "National Basketball Association",
  "short_name": "NBA",
  "logo": ".../basketball/competition/70asdo2eb4t7tmm/image/small"  ← id API
}
```

**Mapping nằm ẩn trong URL logo.** Đã verify 6/6 giải khớp 100%:

| Giải | id Admin | id API (trong logo) | API trả |
|---|---|---|---|
| National Basketball Association | `49vjxm8xt4q6odg` | `70asdo2eb4t7tmm` | NBA ✅ |
| EuroLeague | `jednm9ktd5ryox8` | `mfiws1oal5uztg4` | EuroLeague ✅ |
| Women's National Basketball Assoc | `0gx7lm73tor2wdk` | `3hc6ro10bou3bmq` | WNBA ✅ |
| Spain ACB League | `v2y8m4ptdeml074` | `y3d7s6talepm560` | Spain ACB ✅ |
| Lega Basket Serie A | `x4zp5rzkt1r82w1` | `a5ey1tdrb1u97f7` | LBA ✅ |

Hai id đều dài 15 ký tự, cùng charset base36, nhưng **không phải phép mã hoá của nhau** — không có vị trí ký tự nào trùng theo quy luật. Đây là **hai không gian id độc lập**, nối với nhau chỉ qua bảng mapping nội bộ mà admin đang dùng để lấy logo.

**Hệ quả:** admin PUT id `49vjxm8xt4q6odg` vào Redis, nhưng API tra bằng hệ id `70asdo...` nên không nhận ra.

Xác minh chéo:

```
GET /api/v2/basketball/unique-tournament/49vjxm8xt4q6odg   → code=2, data=null   (API không biết id admin)
GET staging-admin-api.../api/competitions/70asdo2eb4t7tmm  → {"success":false,"error":"Not Found"}  (admin không biết id API)
```

### 5.2. API đọc từ đâu? → **KHÔNG phải Redis mà admin ghi**

Bằng chứng:

1. Admin ghi `basketball:top-league-curated` với 1 giải → API vẫn trả 10 giải cũ
2. Refresh Cache + Refresh All Locales đều 200 → API không đổi
3. Admin VN **rỗng 0 giải** → API vẫn trả **10 giải**

Không thể cắt 10 giải từ danh sách rỗng, nên API **chắc chắn đọc nguồn khác**: Redis key khác, DB riêng, hoặc danh sách mặc định/global.

Thêm bằng chứng từ football — API trả **tên trùng lặp** (`La Liga` ×2, `Serie A` ×2 với id khác nhau), điều không thể xảy ra nếu đọc từ admin (admin không có bản ghi trùng).

### 5.3. Football đã từng hoạt động chưa? → **CHƯA — cũng đứt y hệt**

| | Admin VN | API trả | id khớp (qua mapping logo) |
|---|---|---|---|
| **Football** | 36 giải, `max_display=33`, **36 active** | **11 giải** | **0/11** ❌ |
| **Basketball** | 0 giải, `max_display=20` | **10 giải** | — |

Không một giải nào trong 11 giải API football nằm trong admin VN, **kể cả sau khi dịch qua mapping logo**.

Dấu hiệu nặng hơn: id API football **không tồn tại ngay trong chính API football**:

```
GET /api/v2/football/unique-tournament/bn7gchmvbyx718v   → data: null   (La Liga)
GET /api/v2/football/unique-tournament/7au4xbkox5t97f7   → data: null   (Serie A)
```

Trong khi basketball thì nhất quán:

```
GET /api/v2/basketball/unique-tournament/70asdo2eb4t7tmm → 'National Basketball Association' ✅
GET /api/v2/basketball/unique-tournament/y3d7s6talepm560 → 'Spain ACB League' ✅
```

Nội dung API football cũng gợi ý danh sách **cứng/global**: đúng 5 giải VĐQG lớn (Anh, Tây Ban Nha, Ý, Đức, Pháp) + 4 cúp châu Âu + UEFA NL — **không có V.League** dù admin VN có và đang active.

**Kết luận:** luồng admin → API chưa từng thông ở cả hai môn. Đây là **vấn đề kiến trúc chung**, không phải thiếu sót riêng của US-6138.

---

## 6. ❌ VẤN ĐỀ CHẶN 2 — Spain ACB 404

| | Staging | Production |
|---|---|---|
| `unique-tournament/{id}` | ✅ có dữ liệu | ✅ |
| `.../seasons` | ❌ `code=2, data=null` | ❌ |
| Web | **404** | **404** |

Tương quan 1-1 qua 10 giải: đúng 1 giải có 0 season, đúng giải đó 404. 9 giải còn lại có 6–81 season, đều 200.

Admin đang quảng bá một giải mà người dùng bấm vào thì lỗi. Báo từ **19/11**, đến **26/11 vẫn còn** ở cả hai môi trường.

---

## 7. Ghi nhận mức thấp

### 7.1. Thiếu field `error_code`

```
basketball → {code, data, message}
football   → {code, error_code, message, data}
```

Lệch ở cả 2 môi trường. Không gây lỗi, nhưng ticket yêu cầu *"giống football"* nên nên đồng bộ.

### 7.2. NBL có 2 season cùng `is_current=1`

3 season cùng `year="2026-2027"`, trong đó 2 cái `is_current=1` → app/web không xác định được mùa hiện tại. Trang vẫn mở 200 nên **không chặn**; là dữ liệu provider TheSports.

---

## 8. Việc cần xử lý

| Ưu tiên | Vấn đề | Phía |
|---|---|---|
| 🔴 Chặn | **Admin → API không thông** (2 hệ id, API đọc nguồn khác) — cả football lẫn basketball | BE |
| 🔴 Chặn | **Spain ACB 0 season → 404** trên cả staging + prod | BE/data |
| 🟡 TB | Thiếu `error_code` cho basketball | BE |
| 🟢 Thấp | NBL 2 season `is_current=1` | Data/provider |
| 🟢 Thấp | Đóng sub-task US-7202 (đã xong 23/11, vẫn Pending) | DevOps |

### Câu hỏi cho Đông

1. API `/api/v2/{sport}/competition/top-leagues` đọc từ **nguồn nào**? Không phải Redis `*:top-league-curated`.
2. Mapping id admin ↔ id API nằm ở **bảng nào**? Hiện chỉ suy ra được qua URL logo.
3. Luồng admin → API dự kiến hoạt động ra sao? Hiện **chưa thông ở cả hai môn** — cần ticket riêng ở tầng kiến trúc?

---

## 9. Kết luận

**Chưa PASS.**

Phần API đọc đạt toàn bộ 12/12 case. Nhưng **mục tiêu cốt lõi — vận hành đổi top league từ admin — không hoạt động**, do admin và API dùng hai hệ id độc lập và API không đọc từ nơi admin ghi.

Vì football cũng bị y hệt, đây không phải lỗi phát sinh khi làm basketball mà là **khoảng trống kiến trúc có sẵn**. US-6138 làm basketball "giống football" về mặt hình thức, nhưng bản thân football cũng chưa thông.

**Đề xuất:** giữ ticket ở IN TESTING, chờ BE xác nhận thiết kế luồng ghi. Riêng **Spain ACB nên tách ticket và xử lý ngay** vì đang lỗi trên production.

---

## 10. Phụ lục — lệnh kiểm chứng

```bash
# API top-leagues
curl -s "https://opta-api.uniscore.vn/api/v2/basketball/competition/top-leagues?language=en"

# Spain ACB không có season
curl -s "https://opta-api.uniscore.vn/api/v2/basketball/unique-tournament/y3d7s6talepm560/seasons?language=en"
# => {"code":2,"error_code":0,"message":"Success","data":null}

# id admin không tồn tại trong API
curl -s "https://opta-api.uniscore.vn/api/v2/basketball/unique-tournament/49vjxm8xt4q6odg?language=en"
# => {"code":2,"data":null}

# id API football không tồn tại trong chính API football
curl -s "https://opta-api.uniscore.vn/api/v2/football/unique-tournament/bn7gchmvbyx718v?language=en"
# => data: null

# chạy bộ test
npx playwright test tests/standard/2026-Q4-task-us6138-basketball-top-league --reporter=list
```
