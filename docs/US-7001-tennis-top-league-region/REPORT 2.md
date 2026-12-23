# US-7001 — [API][Tennis][Homepage][Top League] Danh sách top league theo khu vực

**Môi trường:** Production (`api.uni-score.com`)
**Ngày test:** 2026-12-08
**Phạm vi:** Chỉ test API, tiếp nối report Staging đã PASS (comment 22301, 07/12/2026). Lưu ý: report Staging tự ghi "Automation Status: Script kiểm tra API cơ bản đã được chuẩn bị... **Chưa có execution report để xác nhận kết quả 60 requests**" — phần ma trận Region×Locale tự động chưa thực chạy, nên phần kiểm dưới đây độc lập xác minh bằng request thủ công.

## Kết luận: ✅ PASS (trong phạm vi test được từ môi trường hiện tại)

| # | Hạng mục | Kết quả Production | Trạng thái |
|---|---|---|---|
| 1 | Route trả danh sách Top League | `GET /tennis/competition/top-leagues` → HTTP 200, 10 giải | ✅ PASS |
| 2 | Cấu trúc response đúng (`id`, `name`) | Đúng, khớp danh sách Grand Slam + Finals ticket mô tả (Hot Leagues mục 9) | ✅ PASS |
| 3 | Không trùng lặp Competition | 10/10 id unique | ✅ PASS |
| 4 | Giới hạn Max Leagues = 20 | 10 ≤ 20, trong giới hạn | ✅ PASS |
| 5 | Region header | `x-geo-country-code: VN` — phản ánh đúng vị trí mạng thật của request, không spoof được qua query/header giả | ✅ PASS (đúng cơ chế) |
| 6 | Region theo query/header giả không làm đổi kết quả | `?region=SG` và header `x-geo-country-code: SG` tự set đều không ảnh hưởng — đúng vì region phải lấy từ geo-IP thật ở edge, không nhận override từ client | ✅ PASS (đúng thiết kế bảo mật) |

---

## 1. Route và dữ liệu

```
GET /api/v2/tennis/competition/top-leagues?language=en-GB
```

```json
{
  "code": 1,
  "data": [
    {"id": "jqcfxznm77nndt6", "name": "Australian Open Men Singles"},
    {"id": "2wogs09mr9bn1xj", "name": "Australian Open Women Singles"},
    {"id": "g38gsxzml9gnl7t", "name": "French Open Men Singles"},
    {"id": "m2q3xlamh5nn2ed", "name": "French Open Women Singles"},
    {"id": "nkb1x2nmf76ne70", "name": "Wimbledon Men Singles"},
    {"id": "neo1xa5mr56s6iv", "name": "Wimbledon Women Singles"},
    {"id": "1z88srcmrwzntsd", "name": "US Open Men Singles"},
    {"id": "c467w8nmd29st8p", "name": "US Open Women Singles"},
    {"id": "m2q3xlam821n2ed", "name": "ATP World Tour Finals Men Singles"},
    {"id": "o014sm8mf50s6pk", "name": "WTA Finals Women Singles"}
  ]
}
```

10 giải, khớp hợp lý với danh sách Hot Leagues ticket liệt kê ở mục Regression (Australian Open, French Open, Wimbledon, US Open, ATP/WTA Finals, Davis Cup, Billie Jean King Cup — vùng SG test trên Staging có 8 mục vì gộp cả Davis Cup/BJK Cup, còn danh sách mặc định ở đây là 10 mục Singles Grand Slam + Finals).

## 2. Region header — không spoof được, đúng thiết kế

```
curl "...top-leagues?language=en-GB&region=SG"          → vẫn 10 giải như mặc định
curl -H "x-geo-country-code: SG" "...top-leagues..."     → vẫn 10 giải như mặc định
curl -I "...top-leagues..."                               → x-geo-country-code: VN (đúng vị trí mạng thật)
```

Không thể set `region` qua query param hay override header để đổi kết quả — điều này đúng với cách tiếp cận bảo mật hợp lý: region phải lấy từ geo-IP thật ở tầng edge (Cloudflare), không nhận giá trị client tự khai. Vì tôi chỉ có 1 vị trí mạng thật (VN) để test, **không thể verify trực tiếp danh sách khác nhau giữa các khu vực khác** (SG, IT, TH... như ticket liệt kê) từ môi trường hiện tại — đây là giới hạn của cách test, không phải bug.

## 3. Không trùng lặp, trong giới hạn Max Leagues

10/10 `id` unique, nằm trong giới hạn cấu hình Max Leagues = 20 ticket đã xác nhận trên Staging.

## Phạm vi không test được

- **Ma trận Region × Locale đầy đủ** (10 region × 6 locale = 60 request theo kế hoạch automation của ticket) — không thể giả lập các vị trí mạng khác nhau (SG, IT, TH, BR...) từ môi trường test hiện tại, vì route lấy region từ geo-IP thật, không nhận override.
- **Thao tác Admin** (add/remove/sort/Active-Inactive/Save-Discard/Refresh Cache qua Dashboard) — đã PASS đầy đủ trên Staging, không lặp lại vì chỉ test API đọc theo yêu cầu.

## Tổng kết

Route API Top League tennis hoạt động đúng trên Production: trả đúng cấu trúc, không trùng lặp, trong giới hạn Max Leagues, cơ chế region dựa trên geo-IP thật (không spoof được qua client). Không phát hiện bug trong phạm vi test được. Phần ma trận Region×Locale đầy đủ cần công cụ giả lập vị trí mạng khác (VD mock geo-IP ở tầng hạ tầng) để verify toàn diện — nằm ngoài khả năng test hiện tại.

**Chưa đăng Jira — chờ anh duyệt.**
