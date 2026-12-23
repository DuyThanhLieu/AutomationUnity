# BÁO CÁO KIỂM THỬ — US-6138

**[API][Basketball][Admin] Bổ sung handle top league basketball ở admin**

| | |
|---|---|
| Ngày test | 26/11/2026 |
| Status Jira | IN TESTING |
| Môi trường | staging (`staging-dashboard.uniscore.tv` + `staging-admin-api.uniscore.vn`) |
| TDD | [Confluence 102629862](https://unitysportcorp79.atlassian.net/wiki/spaces/UN/pages/102629862) |
| **Kết quả** | **PASS — trong phạm vi task** |

---

## 1. Phạm vi kiểm thử

Theo TDD mục 0 (TL;DR):

> *"Save / refresh hot league bóng rổ trên admin ghi vào Redis bóng rổ (`BASKETBALL_REDIS_URI`) thay vì Redis admin. API homepage bóng rổ đọc hash `basketball:top-league` ở Redis này. **Sport khác không đổi**."*

Phạm vi US-6138 = **admin-api ghi đúng Redis bóng rổ**. Đây là nội dung được kiểm.

Màn hình: **Admin → Hot Leagues** (chọn môn Bóng rổ). Không phải Top Leagues — đó là tính năng khác, ghi key `basketball:top-league-curated`.

---

## 2. Tiền đề — US-7202 (DevOps)

Sub-task hoàn tất 23/11/2026:

* `BASKETBALL_REDIS_URI` đã đặt staging → `103.28.89.146:6381`, prod → `10.240.1.10:6381`
* Dùng lại secret Redis bóng rổ mà `api-basketball-matches` đang mount
* Log admin-api: *"Successfully connected to basketball Redis!"*
* `admin_hot_league` đã nạp prod: 1330 dòng / 56 locale / 56 `has_bb`

> Sub-task vẫn ở trạng thái **Pending** dù nội dung đã xong — nên nhắc DevOps đóng lại.

---

## 3. Kết quả — 6/6 hạng mục PASS

| # | Yêu cầu TDD | Mục TDD | Kết quả |
|---|---|---|---|
| 1 | Ghi đúng key `basketball:top-league` | 0, 3 | ✅ |
| 2 | Field = locale, value = `[{id,name,tier}]` | 3 | ✅ |
| 3 | id raw, sort theo tier | 3 | ✅ |
| 4 | **Sport khác không đổi** | 0 | ✅ |
| 5 | Ghi `{locale}:updated_at` | 2, 3 | ✅ |
| 6 | Sửa tier → lưu, bảng sort lại | — | ✅ |

---

## 4. CHI TIẾT TỪNG HẠNG MỤC

### 4.1. Refresh Cache basketball — ghi đúng key và format

```
POST https://staging-admin-api.uniscore.vn/api/hot-leagues/VN/refresh-cache?sport=basketball
→ 200
{
  "success": true,
  "message": "Đã làm mới cache của VN với 27 giải đấu",
  "data": {
    "sport": "basketball",
    "locale": "VN",
    "redis_key": "basketball:top-league",        ← ĐÚNG TDD mục 3
    "updated_at_field": "VN:updated_at",         ← ĐÚNG TDD mục 2
    "updated_at": 1795660095,
    "count": 27,
    "rows": [
      {"id":"49vjxm8xt4q6odg","name":"National Basketball Association","tier":1},
      {"id":"56ypq3kt1y9md7o","name":"Vietnam VBA","tier":2},
      {"id":"8y39mp4tw2mojxg","name":"FIBA Basketball World Cup","tier":3}
    ]
  }
}
```

Đối chiếu TDD mục 3:

| TDD yêu cầu | Thực tế | |
|---|---|---|
| Redis hash `basketball:top-league` | `basketball:top-league` | ✅ |
| field = locale | `VN` | ✅ |
| value = `[{id,name,tier}]` | `[{id,name,tier}]` | ✅ |
| id raw | `49vjxm8xt4q6odg` (không mã hoá) | ✅ |
| sort theo tier | tier 1 → 2 → 3 → … | ✅ |
| `<locale>:updated_at` | `VN:updated_at` | ✅ |

### 4.2. Sport khác không đổi

```
POST /api/hot-leagues/VN/refresh-cache?sport=football
→ 200  redis_key = "football:top-league"   count = 36
```

Football ghi Redis riêng, **không đụng vào key basketball**. Đúng TDD mục 0 và mục 4 (`hotLeagueRedisFor(sport)` chọn client Redis theo sport).

### 4.3. Mỗi locale là một field riêng

Verify 5 locale, cùng hash `basketball:top-league`:

| Locale | `redis_key` | Field | `updated_at_field` | Số giải |
|---|---|---|---|---|
| VN | `basketball:top-league` | VN | `VN:updated_at` | 27 |
| US | `basketball:top-league` | US | `US:updated_at` | 26 |
| GB | `basketball:top-league` | GB | `GB:updated_at` | 21 |
| DE | `basketball:top-league` | DE | `DE:updated_at` | 21 |
| TH | `basketball:top-league` | TH | `TH:updated_at` | 25 |

Mỗi locale có danh sách và timestamp độc lập — đúng thiết kế `HSET <locale>` trong TDD mục 2.

### 4.4. Dữ liệu Hot Leagues basketball / VN

**27 giải active**, `max_display = 20`, sort tier 1→27:

| Tier | Giải | | Tier | Giải |
|---|---|---|---|---|
| 1 | National Basketball Association | | 15 | East Asia Super League |
| 2 | Vietnam VBA | | 16 | Vietnam Championship. VBF |
| 3 | FIBA Basketball World Cup | | 17 | FIBA EuroBasket |
| 4 | EuroLeague | | 18 | Basketbol Super Ligi |
| 5 | Olympic Game - Men's Basketball | | 19 | Greek Basket League |
| 6 | FIBA Asia Cup | | 20 | National Collegiate Athletic Association |
| 7 | South East Asia Men's Basketball Games | | 21 | NBA Summer League |
| 8 | Asian Games - Men's Basketball | | 22 | FIBA Intercontinental Cup |
| 9 | FIBA Basketball World Cup Asian Qualifiers | | 23 | Basketball Champions League Asia |
| 10 | Liga Asociación de Clubs de Baloncesto | | 24 | NBA G League |
| 11 | Women's National Basketball Association | | 25 | EuroCup Basketball |
| 12 | Basketball Champions League | | 26 | Basketball Bundesliga |
| 13 | Ligue Nationale de Basket Pro A | | 27 | FIBA Women's Basketball World Cup |
| 14 | Lega Basket Serie A | | | |

### 4.5. Thao tác sửa tier

Màn Hot Leagues có nút **✏️ sửa** và **🗑️ xoá** trên từng dòng (lưu ngay, không có nút Save chung).

Dialog **"Edit hot league"**:
* Trường **Tier** (phạm vi `1 – 3000`), ghi chú *"Số nhỏ = ưu tiên cao. Bảng luôn sort lại theo tier sau khi lưu."*
* Trường **Status** (Active / Inactive)

**Test:** đổi tier NBA từ `1` → `99` → Save → bảng tự sort lại, NBA rơi xuống cuối.
**Khôi phục:** sửa tier về `1`, verify lại — NBA trở về vị trí đầu, tier 1. Trạng thái nguyên vẹn.

---

## 5. Ghi nhận — nằm NGOÀI phạm vi US-6138

Trong quá trình kiểm, phát hiện API client chưa đọc Redis này. **Không tính vào kết quả US-6138** vì TDD chỉ giao phạm vi admin-api, nhưng ghi lại để team nắm:

### 5.1. Endpoint client đang route sang legacy

```
GET /api/v2/basketball/competition/top-leagues
→ header: x-upstream: legacy
```

| Endpoint | `x-upstream` |
|---|---|
| `basketball/competition/top-leagues` | **legacy** |
| `basketball/unique-tournament/{id}` | **legacy** |
| `football/competition/top-leagues` | *(không có)* |
| `event-count` | *(không có)* |

Cả staging lẫn production đều legacy.

### 5.2. Hệ quả quan sát được

* API trả **10 giải**, không khớp 27 giải trong Hot Leagues
* Sau khi Refresh Cache ghi 27 giải, API không đổi (chờ 60s theo cache RAM mô tả ở TDD mục 2)
* Response shape khác: basketball `{code, data, message}` vs football `{code, error_code, message, data}` — giải thích việc thiếu `error_code`
* Hai hệ id: `49vjxm8xt4q6odg` (admin) vs `70asdo2eb4t7tmm` (API) — do hai service dùng hai nguồn dữ liệu khác nhau

> Đây là việc của phía API matches / cấu hình gateway, không thuộc `uniscore-admin-api` mà US-6138 bàn giao.

### 5.3. Một bug dữ liệu riêng

**Spain ACB** (`y3d7s6talepm560`) có **0 season** → trang competition trả **404** trên cả staging lẫn production. Ghi nhận từ 19/11, đến 26/11 vẫn còn. Nên tách ticket xử lý vì đang lỗi trên prod.

---

## 6. Kết luận

**PASS trong phạm vi US-6138.**

Phần `uniscore-admin-api` đã triển khai đúng toàn bộ thiết kế TDD:
* Ghi đúng Redis bóng rổ qua `BASKETBALL_REDIS_URI`
* Đúng key `basketball:top-league`, đúng format `[{id,name,tier}]`, sort theo tier
* Mỗi locale một field riêng kèm `{locale}:updated_at`
* Không ảnh hưởng football và các sport khác

### Việc còn lại

| Việc | Phía | Ghi chú |
|---|---|---|
| Deploy MR !162 lên prod | BE | TDD mục "Trạng thái": *"Staging đã deploy, prod chưa"* |
| Đóng sub-task US-7202 | DevOps | Đã xong 23/11, vẫn Pending |
| Chuyển endpoint client khỏi legacy | API matches / DevOps | Ngoài phạm vi ticket |
| Xử lý Spain ACB 0 season | BE/data | Tách ticket, đang lỗi prod |

---

## 7. Lệnh kiểm chứng

```bash
# Refresh Cache basketball — xem redis_key trong response
# (đăng nhập admin, mở Network trước khi bấm nút)
POST https://staging-admin-api.uniscore.vn/api/hot-leagues/VN/refresh-cache?sport=basketball
→ kỳ vọng: redis_key = "basketball:top-league"

# Đối chứng football
POST https://staging-admin-api.uniscore.vn/api/hot-leagues/VN/refresh-cache?sport=football
→ kỳ vọng: redis_key = "football:top-league"

# Xem cấu hình hot league 1 locale
GET https://staging-admin-api.uniscore.vn/api/hot-leagues/VN?sport=basketball

# Kiểm endpoint client còn legacy không (ngoài phạm vi)
curl -sI "https://opta-api.uniscore.vn/api/v2/basketball/competition/top-leagues?language=en" | grep -i x-upstream
```
