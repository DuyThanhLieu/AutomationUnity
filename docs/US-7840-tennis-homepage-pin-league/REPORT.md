# US-7840 — [API][Tennis][Homepage] Pin League

**Môi trường:** Staging (`opta-api.uniscore.vn`, `staging-admin-api.uniscore.vn`, `staging-dashboard.uniscore.tv`)
**Ngày test:** 2026-12-08
**Status Jira lúc test:** UAT (SMOKE TEST)

## Phạm vi ticket

Thêm Pin League cho Tennis (cùng logic Football/Basketball): Admin API CRUD `pin_leagues` (DB tennis), Dashboard chọn sport Tennis, API `GET /api/v2/tennis/pin-leagues/locale/:locale` đọc theo `sport_code=tennis`, chưa xoá, trong khoảng hiệu lực, theo locale, mới nhất trước; cache Redis `tennis:pin_leagues_locale_<locale>` TTL 1h.

Đây là phần tiếp nối 2 comment test trước đó trên ticket (test plan 26 test case + 1 report sơ bộ), trong đó report trước kết luận: PASS các mục API availability/response structure/Dashboard hiển thị cơ bản, nhưng **"các chức năng lọc dữ liệu API theo locale, date range, competition mapping, sorting và Redis cache invalidation chưa được xác nhận bằng response API có dữ liệu tương ứng"**. Report này tiếp tục xác minh các phần còn thiếu đó.

## Kết luận: ✅ PASS (không phát hiện bug) — một số mục chưa đủ test data để verify

| # | Hạng mục | Kết quả | Trạng thái |
|---|---|---|---|
| 1 | API `pin-leagues/locale/:locale` trả `data: []` cho mọi locale | Đúng — vì bản ghi Pin League Tennis duy nhất hiện có đã **hết hạn** (`end_date` = 07/12/2026, hôm nay 08/12/2026) | ✅ PASS (hành vi đúng, không phải bug) |
| 2 | Lọc theo `sport_code = tennis` | Dashboard filter `sport=tennis` trả đúng 1 bản ghi tennis, tách biệt football/basketball | ✅ PASS |
| 3 | Competition mapping (`competition_id` → tên giải) | `competitionId: "x7lm7nfkeppq2wd"` trả `competitionName: null` — đã xác minh đây là **ID không tồn tại trong dữ liệu tennis thật** (test data không hợp lệ), không phải lỗi mapping | ✅ PASS (không phải bug, do data test) |
| 4 | Lọc theo locale, date range, sorting, Redis cache invalidation | Chưa verify được — hiện không có bản ghi nào còn hiệu lực để test luồng trả dữ liệu thật | ❌ CHƯA TEST ĐƯỢC (thiếu test data) |

---

## 1. ✅ Vì sao API luôn trả `data: []` — không phải bug

Gọi trực tiếp API trên Staging với nhiều locale:

```
GET /api/v2/tennis/pin-leagues/locale/en  → {"code":2,"error_code":0,"message":"Success","data":[]}
GET /api/v2/tennis/pin-leagues/locale/vi  → data: []
GET /api/v2/tennis/pin-leagues/locale/de  → data: []
GET /api/v2/tennis/pin-leagues/locale/es  → data: []
GET /api/v2/tennis/pin-leagues/locale/th  → data: []
```

Kiểm tra qua Admin Dashboard (`staging-admin-api.uniscore.vn/api/pin-leagues?limit=500&sport=tennis`), toàn hệ thống **chỉ có 1 bản ghi Pin League Tennis**:

```json
{
  "id": "955d6ef3-b29a-455c-84c2-432a0790ce6b",
  "locale": ["VN", "US"],
  "startDate": "1796106086",
  "endDate": "1796662799",
  "competitionId": "x7lm7nfkeppq2wd",
  "competitionName": null,
  "sportCode": "tennis",
  "isDeleted": false
}
```

Quy đổi timestamp: `startDate` = 01 Dec 2026 13:21, `endDate` = 07 Dec 2026 23:59. Thời điểm test (08 Dec 2026) đã **qua `end_date` 1 ngày** → bản ghi ở trạng thái "Ended" (xác nhận trên Dashboard UI). Theo đúng logic ticket `start_date <= now <= end_date`, bản ghi này hợp lệ bị loại khỏi response.

→ **API trả `data: []` là đúng hành vi**, không phải bug như nghi vấn ban đầu trong report trước — nguyên nhân là **thiếu test data còn hiệu lực**, không phải lỗi logic filter.

## 2. ✅ Lọc theo sport_code

Trên Dashboard Pin Leagues, chuyển filter từ "football" sang "tennis" → bảng chỉ còn đúng 1 dòng (bản ghi tennis nói trên), không lẫn dữ liệu Football (World Cup, Serie A) hay Basketball. Request thật: `GET staging-admin-api.uniscore.vn/api/pin-leagues?limit=500&sport=tennis` → trả đúng `count: 1`, `sportCode: "tennis"`. **PASS.**

## 3. ✅ Competition mapping — competitionName null là do data test không hợp lệ, không phải bug

Bản ghi có `competitionId: "x7lm7nfkeppq2wd"`, `competitionName: null` — Dashboard hiển thị tên giải là "no name".

Report trước (comment 22289) ghi nhận Dashboard hiển thị tên "ATP Challenger Buenos Aires II, ARG Men Singles" cho bản ghi này. Đã tra cứu lại kỹ: giải thật **"ATP Challenger Buenos Aires II, ARG Men Singles"** có id là **`no03wn8mg19sah5`** (xác nhận qua `GET /api/v2/tennis/category/jy2us9rm86yr7fj/unique-tournaments`, category Challenger) — **khác hoàn toàn** với `x7lm7nfkeppq2wd` trong bản ghi Pin League hiện tại.

Đã quét toàn bộ 20 category tennis (ATP, Challenger, Davis Cup, WTA, ITF Men/Women, UTR, Juniors, Legends, United Cup, Wheelchairs...) bằng route `tennis/category/{id}/unique-tournaments` — **không tìm thấy `x7lm7nfkeppq2wd` ở bất kỳ category nào trong hệ thống dữ liệu tennis thật**.

→ **Kết luận: đây không phải bug của logic mapping/hiển thị tên giải.** `competition_id` trong bản ghi Pin League hiện có là một ID không tồn tại trong dữ liệu tennis thật — nhiều khả năng là dữ liệu test được nhập thủ công (không phải chọn từ danh sách competition thật) khi QA trước đó tạo bản ghi để thử nghiệm tính năng, nên `competitionName: null` là phản ứng đúng của hệ thống khi không tìm thấy competition tương ứng.

*(Lưu ý: TC02 trong test plan — "Validate Competition tồn tại trong tennis_unique_tournaments" — vẫn cần được test riêng bằng cách thử tạo mới 1 Pin League với competition_id không hợp lệ qua UI Dashboard, để xác nhận hệ thống có chặn đúng ngay từ bước tạo hay không. Việc này chưa thực hiện trong lần test này vì không thao tác tạo/sửa dữ liệu trên Admin Staging.)*

## 4. ❌ Chưa test được: lọc theo locale, date range, sorting, cache invalidation

Vì toàn hệ thống hiện chỉ có **1 bản ghi duy nhất và đã hết hạn**, không đủ test data để verify các case quan trọng trong test plan:
- TC11 (lọc theo start/end date với nhiều bản ghi ở các trạng thái khác nhau)
- TC12 (lọc theo locale với nhiều bản ghi locale khác nhau)
- TC13 (sắp xếp bản ghi mới nhất trước, cần ≥2 bản ghi)
- TC15–TC20 (Redis cache creation/hit/invalidation — cần API trả dữ liệu thật để so sánh cache vs fresh response)

**Không thể kết luận PASS/FAIL cho các mục này** — cần dev hoặc QA chuẩn bị thêm test data (tạo thêm Pin League Tennis còn hiệu lực, nhiều locale khác nhau) rồi test lại.

---

## Đề xuất

1. Chuẩn bị test data mới: ít nhất 2-3 bản ghi Pin League Tennis đang **Live** (start_date ≤ now ≤ end_date), competition_id lấy từ danh sách competition thật (vd `no03wn8mg19sah5` cho ATP Challenger Buenos Aires II), nhiều locale khác nhau, để test đầy đủ các case còn lại (lọc locale, sorting, cache).
2. Sau khi có data hợp lệ, gọi lại `GET /api/v2/tennis/pin-leagues/locale/:locale` để xác nhận response thật có đúng field `start_date/end_date/competition_id/competition_name` theo đúng contract Basketball hay không (hiện tại không thể verify vì data luôn rỗng).
3. Nếu muốn test riêng TC02 (validate competition tồn tại khi tạo), thử tạo mới 1 Pin League qua Dashboard UI với competition_id không hợp lệ và xác nhận hệ thống chặn đúng — cần thao tác tạo dữ liệu nên chỉ thực hiện khi có yêu cầu rõ ràng.

## Tổng kết

Sau khi kiểm tra kỹ, **không phát hiện bug** ở các mục đã test được: API trả rỗng đúng theo logic lọc ngày hiệu lực, lọc sport_code hoạt động đúng, và trường `competitionName: null` là hệ quả của dữ liệu test có competition_id không tồn tại chứ không phải lỗi mapping. Các mục còn lại (lọc locale/date/sort, cache Redis) chưa đủ test data để verify, không tính là FAIL.

**Chưa đăng Jira — chờ anh duyệt.**
