# US-7765 — [API][Tennis][Match detail] Tournament stats ở tab details

**Môi trường:** Production (`api.uni-score.com`)
**Ngày test:** 2026-12-08
**Route:** `GET /api/v2/tennis/event/{id}/home/{home_id}/away/{away_id}/tournament-stats?language=en-GB`
**Phạm vi:** UAT trên Production, đối chiếu với report Staging đã PASS trước đó (comment 22374 + 22398, test bởi Xuân Chiến Nguyễn)

## Bối cảnh

Ticket đã PASS đầy đủ trên Staging (quét 399 trận, 55 trận singles có dữ liệu, 4 điểm nghi vấn ban đầu đều được dev xác nhận là đúng thiết kế). Report Staging ghi chú quan trọng:

> **Prod:** dữ liệu chưa đầy đủ vì UTD-1421 (copy 2 bảng stats tennis từ DB staging sang DB prod) còn To Do. Đối chiếu 3 trận upcoming: Podgorichani - Vlajic có dữ liệu giống staging, Ganesan - Liborio và Bini - Urrea thì API prod trả rỗng.

Report này test lại trên Production với mẫu lớn hơn (29 trận singles đã kết thúc) để xác nhận quy mô/tính chất của việc thiếu dữ liệu.

## Kết luận: ⚠️ API hoạt động đúng, nhưng dữ liệu trên Production còn thiếu một phần (đã biết trước, không phải bug logic)

| # | Hạng mục | Kết quả | Trạng thái |
|---|---|---|---|
| 1 | Route trả đúng format khi có data | `HTTP 200`, cấu trúc JSON hợp lệ | ✅ PASS |
| 2 | Route trả đúng khi thiếu data | `data: null` (không lỗi 500, không trả rác) | ✅ PASS (xử lý đúng) |
| 3 | Tỷ lệ dữ liệu đầy đủ trên Production | 17/29 trận (~59%) có data, 12/29 (~41%) `null` | ⚠️ Dữ liệu chưa đầy đủ — do UTD-1421 (migrate DB) chưa xong, đã biết trước, không phải bug mới |

---

## 1. Phương pháp test

Lấy danh sách trận tennis **singles đã ENDED** ngày hôm trước (07/12/2026) qua `GET /api/v2/sport/tennis/scheduled-events/{date}/offset/-420` — thu được 178 trận singles. Lấy mẫu đều (mỗi 6 trận lấy 1) → 29 trận, gọi route `tournament-stats` cho từng trận.

## 2. Kết quả mẫu 29 trận

```
HAS_DATA: 17 trận (~59%)
NULL:     12 trận (~41%)
```

Ví dụ trận có data: `ATP Challenger Copenhagen` (A.Cazaux vs T.Genier), `ATP Challenger La Paz` (A.Urrea vs S.Lora), `M25 Singapore` (Deni Hadzialijagic vs Robert Dolya)...

Ví dụ trận `null`: `M15 Hamilton` (R.Nakano vs Thando Thebe), `W50 Punta Cana` (H.Kaler vs M.Schaefbauer), `M25 Islamabad` (E.Ecker vs M.Alkotop)...

## 3. Không có pattern rõ theo giải đấu

Đáng chú ý: **cùng một giải** vừa có trận `HAS_DATA` vừa có trận `NULL` — ví dụ `M25 Islamabad Singles` và `W15 Hamilton Singles` đều xuất hiện ở cả 2 nhóm. Điều này cho thấy việc thiếu dữ liệu **không phải do một giải cụ thể chưa được hỗ trợ**, mà có vẻ ngẫu nhiên theo từng trận — khớp với mô tả "copy dữ liệu từ Staging sang Production còn To Do" (tức là quá trình đồng bộ đang thực hiện dần, chưa phủ hết toàn bộ trận).

## 4. Hành vi API khi thiếu data — đúng

Khi thiếu dữ liệu, route trả `{"code":2,"data":null,"message":""}` — không lỗi 500, không trả cấu trúc rác. Theo mô tả dev đã xác nhận trên Staging (comment 22398, câu hỏi #2): khi season/trận không có nguồn stats hợp lệ, API trả `EMPTY_DATA` để FE ẩn block — hành vi `null` quan sát được trên Production nhất quán với thiết kế đó.

## Tổng kết

Về mặt **logic API**, route hoạt động đúng trên Production: trả đúng cấu trúc khi có data, trả `null` gọn gàng khi thiếu data (không lỗi). Vấn đề duy nhất là **dữ liệu nguồn trên Production chưa đầy đủ** (~41% trận mẫu thiếu), đúng như đã cảnh báo trước trong report Staging — nguyên nhân là tác vụ migrate dữ liệu UTD-1421 chưa hoàn tất, không phải lỗi của ticket US-7765 hay bug logic. Tỷ lệ thiếu dữ liệu (41%) khá đáng kể, cần dev xác nhận tiến độ UTD-1421 trước khi release chính thức tính năng này, hoặc nên chờ UTD-1421 hoàn tất trước khi QA Production.

**Chưa đăng Jira — chờ anh duyệt.**
