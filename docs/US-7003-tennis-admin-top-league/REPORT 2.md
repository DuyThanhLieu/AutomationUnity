# US-7003 — [API][Tennis][Admin] Bổ sung handle top league tennis ở admin

**Môi trường:** Production (`api.uni-score.com`)
**Ngày test:** 2026-12-08
**Phạm vi:** Chỉ test API (đọc, không thao tác ghi/sửa trên Admin), tiếp nối report Staging đã PASS (comment 22298, 07/12/2026)

## Kết luận: ✅ PASS — route API hoạt động đúng trên Production

| # | Hạng mục | Kết quả Production | Trạng thái |
|---|---|---|---|
| 1 | API Tennis Pin Leagues hoạt động | `GET /tennis/pin-leagues/locale/:locale` → HTTP 200 | ✅ PASS |
| 2 | Response đúng cấu trúc JSON, `code=2, error_code=0, message=Success` khi rỗng | Khớp đúng | ✅ PASS |
| 3 | API trả đúng service | `x-served-by: api-tennis-homepage` (Staging: `staging-api-tennis-homepage`) | ✅ PASS |
| 4 | Xử lý danh sách rỗng không lỗi | `data: []` | ✅ PASS |
| 5 | Cache header đúng | `cache-control: public, max-age=3, s-maxage=3` | ✅ PASS |
| 6 | Multi-language (EN/VI/DE/ES/TH) | Cả 5 locale trả 200, cấu trúc nhất quán | ✅ PASS |
| 7 | Tennis competition trả đúng display name | Route `category/:id/unique-tournaments` trả tên giải đúng, đầy đủ (vd "ATP Challenger Irving, USA") | ✅ PASS |

---

## 1. Pin Leagues API

```
GET /api/v2/tennis/pin-leagues/locale/en
→ {"code":2,"error_code":0,"message":"Success","data":[]}
```

Headers:
```
x-served-by: api-tennis-homepage
cache-control: public, max-age=3, s-maxage=3
```

`data: []` khớp với tình trạng đã biết từ US-7840: bản ghi Pin League Tennis duy nhất trong hệ thống đã hết hạn — không phải lỗi của ticket này.

## 2. Multi-language

```
locale/en  → code:2, data:[]
locale/vi  → code:2, data:[]
locale/de  → code:2, data:[]
locale/es  → code:2, data:[]
locale/th  → code:2, data:[]
```

Cả 5 locale xử lý nhất quán, không lỗi.

## 3. Tennis Competition — display name

```
GET /tennis/category/jy2us9rm86yr7fj/unique-tournaments
→ danh sách giải đấu Challenger, tên đầy đủ đúng (vd "ATP Challenger Irving, USA", "ATP Challenger Yokohama, Japan Men Singles"...)
```

Dữ liệu tên giải hiển thị đúng, không rỗng/lỗi — khớp phần "Verify Tennis Competition" đã PASS trên Staging.

## Phạm vi không test

Theo yêu cầu "test api thôi", **không thực hiện** các mục cần thao tác ghi trên Admin (cập nhật Display Name/Short Name qua Dashboard, verify cache invalidation sau khi sửa) — các mục này đã PASS đầy đủ trên Staging (report comment 22298, mục 2-4) và không lặp lại trên Production vì không có yêu cầu thao tác ghi dữ liệu.

## Tổng kết

Các route API đọc liên quan đến ticket (Pin Leagues, Tennis Competition display name) hoạt động đúng trên Production, nhất quán với kết quả PASS trên Staging. Không phát hiện bug trên Production trong phạm vi đã test (chỉ API, không thao tác Admin).

**Chưa đăng Jira — chờ anh duyệt.**
