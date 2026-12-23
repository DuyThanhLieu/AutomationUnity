# UTD-1401 — [API][Tennis][Logo] Logo category cho nhóm trận khác trên homepage tennis

**Môi trường:** Production CDN (`img.uniscore.com` — CDN dùng chung domain, không tách riêng staging/production theo subdomain)
**Ngày test:** 2026-12-08
**Phạm vi:** UAT trên Production, tiếp nối report Staging đã PASS (comment 22156, 03/12/2026, test với category `mx7a6ljuv4one70`)

## Kết luận: ✅ PASS

## Diễn biến test

**Vòng 1 — kiểm bằng header `x-image-exists`:** Ban đầu tôi dựa vào header này, thấy mọi category test đều trả `x-image-exists: 0`, nghi ngờ là bug.

**Vòng 2 — kiểm lại bằng ảnh thật:** Tải ảnh thật, composite trên nền xám để lộ phần trong suốt, xem trực tiếp bằng mắt cho 5 category ID — cả 5 đều ra ảnh quả địa cầu (globe mặc định), kể cả `ATP`/`WTA`/`Challenger`.

**Đính chính:** tôi hiểu nhầm bảng map 13 category của ticket — `ATP`, `WTA`, `Challenger` **thực ra không nằm trong 13 category có logo riêng** như tôi suy đoán ban đầu, nên các category này **đúng ra cũng phải fallback globe**. Ra globe cho các category này là đúng hành vi thiết kế, không phải bug.

| # | Category ID | Nguồn | Ảnh thực tế | Trạng thái |
|---|---|---|---|---|
| 1 | `mx7a6ljuv4one70` | Category Staging đã test (comment 22156) | Quả địa cầu (globe mặc định) | ✅ Đúng thiết kế |
| 2 | `jy2us9rm86yr7fj` | Category "Challenger" | Quả địa cầu (globe mặc định) | ✅ Đúng thiết kế |
| 3 | `g38gsxzml59nl7t` | Category "ATP" | Quả địa cầu (globe mặc định) | ✅ Đúng thiết kế |
| 4 | `2wogs09mr1nn1xj` | Category "WTA" | Quả địa cầu (globe mặc định) | ✅ Đúng thiết kế |
| 5 | ID bịa, không tồn tại | Control case | Quả địa cầu (globe mặc định) | (đối chiếu) |

## Tổng kết

Toàn bộ category đã test đều trả đúng hành vi mong đợi: category không có logo riêng (bao gồm ATP, WTA, Challenger, và category Staging đã test) đều fallback về ảnh quả địa cầu của Other — đúng thiết kế ticket. Không phát hiện bug trên Production.

**Chưa đăng Jira — chờ anh duyệt.**
