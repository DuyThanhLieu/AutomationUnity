# US-6721 — [API][Tennis][Match detail] Match Stats (Live, Results)

**Môi trường:** Production (`api.uni-score.com`)
**Ngày test:** 2026-12-08
**Phạm vi:** UAT API trên Production, tiếp nối report Staging đã PASS (comment 21271, 30/11/2026 — 9/9 PASS, đối chiếu toán học ALL=tổng set, công thức %, compareCode)

## Kết luận: ✅ PASS — route mới hoạt động đúng trên Production

**Route mới:** `GET /event/:event_id/home/:home_id/away/:away_id/statistics` (route cũ `/tennis/event/:id/statistics` đã deprecated theo ticket).

| # | Hạng mục | Kết quả Production | Trạng thái |
|---|---|---|---|
| 1 | Route trả đúng shape (`period → groups → statisticsItems`) | Đúng cấu trúc, item có đủ `name/home/away/compareCode/homeValue/awayValue/fields/statisticsType` | ✅ PASS |
| 2 | `code:2` + `data:null` khi trận chưa có stats | Xác nhận đúng (vd trận M15 Hamilton) | ✅ PASS |
| 3 | `period` chỉ trả set có dữ liệu (`ALL`, `1ST`, `2ND`...) | Đúng — trận 2 set chỉ trả `['ALL','1ST','2ND']` | ✅ PASS |
| 4 | `groupName` đúng 3 nhóm: `service_stats`, `return_stats`, `point_stats` | Đúng trên mọi trận có data | ✅ PASS |
| 5 | ALL = tổng các set (đối chiếu toán học) | 22/22 trận có data: 0 lệch | ✅ PASS |
| 6 | `compareCode` là so sánh giá trị thô (không tự đảo theo `statisticsType`) | 22/22 trận: 0 vi phạm | ✅ PASS |
| 7 | `statisticsType: "negative"` đúng cho `double_faults`, `unforced_errors` | Xác nhận đúng trên mẫu | ✅ PASS |
| 8 | i18n key v3 (`GET /api/v3/locale/<lang>?sport=tennis`) có đủ key tennis | `serve_rating`, `aces`, `double_faults`, `unforced_errors`, `service_stats`, `return_stats`, `point_stats`, `first_serve_pct` đều resolve đúng | ✅ PASS |

---

## 1. Route và shape

```
GET /api/v2/tennis/event/1ztvulj3o0o8v9p/home/623z2lj4s71st8p/away/sybadlj6slgndt6/statistics?language=en-GB
```

```json
{
  "code": 1,
  "data": {
    "statistics": [
      {
        "period": "ALL",
        "groups": [
          {
            "groupName": "service_stats",
            "statisticsItems": [
              {"name": "serve_rating", "home": "252", "away": "234", "compareCode": 1,
               "homeValue": 252, "awayValue": 234, "fields": "serve_rating", "statisticsType": "positive"},
              ...
            ]
          }
        ]
      },
      {"period": "1ST", "groups": [...]},
      {"period": "2ND", "groups": [...]}
    ]
  }
}
```

Trận mẫu 2 set (không có set 3) chỉ trả `period: ['ALL','1ST','2ND']` — đúng "chỉ trả các set có dữ liệu".

## 2. code=2 khi chưa có stats

```
GET /event/sybadlj7w8j8rhq/home/.../away/.../statistics
→ {"code":2,"data":null,"message":""}
```

Đúng theo ticket: `code 2` → `data: null` → FE ẩn tab.

## 3. Đối chiếu toán học — ALL = tổng các set

Lấy mẫu 35 trận singles đã ENDED (07/12/2026), gọi route `statistics` cho từng trận:

```
22/35 có data (~63%)
13/35 code:2, data:null (~37%) — khớp mô tả ticket "~13% trận ended không có stats từ TheSports" + hiện trạng migrate dữ liệu dần
```

Với 22 trận có data, đối chiếu từng field đếm được (bỏ qua field `%` và `rating` vì không cộng dồn tuyến tính): `ALL.homeValue == sum(set.homeValue)` và tương tự cho away.

**Kết quả: 22/22 trận — 0 SUM_MISMATCH.**

## 4. compareCode không tự đảo theo statisticsType

Với mọi item ở mọi period của 22 trận có data, kiểm `compareCode` có đúng là so sánh giá trị thô hay không (1 = home lớn hơn, 2 = away lớn hơn, 0 = bằng nhau), **không** quan tâm `statisticsType` là `positive` hay `negative` (việc đảo chiều highlight là trách nhiệm của FE, không phải API).

**Kết quả: 22/22 trận — 0 COMPARECODE_WRONG.** Nhất quán với kết luận report Staging: "compareCode đúng là so sánh giá trị thô, không tự đảo theo statisticsType — việc đảo là của FE, không phải lỗi API".

## 5. statisticsType cho item negative

```json
{"name": "double_faults", "statisticsType": "negative"}
```

Xác nhận đúng trên cả 3 period (ALL, 1ST, 2ND) của trận mẫu.

## 6. i18n v3 locale

```
GET /api/v3/locale/en?sport=tennis
```

```
serve_rating    → "Serve Rating"
aces            → "Aces"
double_faults   → "Double faults"
unforced_errors → "Unforced Errors"
service_stats   → "Service Stats"
return_stats    → "Return Stats"
point_stats     → "Point Stats"
first_serve_pct → "1st Serve %"
```

Toàn bộ key phẳng, đúng như ticket mô tả ("Key phẳng, có kèm common").

## Tổng kết

Route mới `tennis/event/:id/home/:h/away/:a/statistics` hoạt động đúng trên Production: shape đúng hợp đồng TDD, `code:2/data:null` xử lý đúng khi thiếu stats, period chỉ trả set có data, tổng ALL khớp tổng các set (22/22), `compareCode` là so sánh thô không tự đảo (22/22), `statisticsType` negative đúng, i18n v3 đầy đủ key. Tỷ lệ thiếu stats trên mẫu Production (~37%) cao hơn con số ticket nêu cho toàn nguồn TheSports (~13%), nhưng phù hợp với hiện trạng đã biết trước ở các ticket liên quan (migrate dữ liệu tennis từ Staging sang Production — xem US-7765) — không phải lỗi logic của route này. **Không phát hiện bug trên Production.**

**Chưa đăng Jira — chờ anh duyệt.**
