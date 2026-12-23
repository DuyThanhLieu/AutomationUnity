# US-7590 — [Web][Football|Basketball][Match stats|Players/Team Comparison] Update highlight màu cho những thông số tiêu cực

## Kết quả: ⚠️ BUG — Web Football Match Stats chưa đảo ngược highlight

| | |
|---|---|
| Ngày test | 30/11/2026 |
| Trạng thái ticket | READY TO TEST |
| Môi trường | Web `staging.uniscore.vn` **so sánh với** App Android (`com.unity.uniscore.stag`) |
| Phạm vi | Match Stats — Basketball + Football, đối chiếu Web vs App |

API đã verify đúng ở US-7587 (field `statisticsType`/`negative_stats` chính xác). US-7590 kiểm
phần hiển thị trên Web — có đảo màu đúng theo field hay không.

---

## 1. Basketball — Web và App đều ĐÚNG

**Web** (trận 76ers vs Bulls, `4m9apbxq55gxr6b`):

| Field | Home | Away | Highlight |
|---|---|---|---|
| Turnovers | 14 | 13 | Away (13, ít hơn) được tô cam ✅ |
| Fouls | 23 | 20 | Away (20, ít hơn) được tô cam ✅ |
| Rebounds (positive) | 47 | 42 | Home (47, nhiều hơn) được tô xanh ✅ |

Verify bằng API: `compareCode` của basketball đã **tự đảo sẵn** theo `statisticsType`
(`turnovers home=14>away=13` nhưng `compareCode=2`, trỏ về phía away) — quét 75 item, 0 vi phạm.
Web chỉ cần tô theo `compareCode`, không cần tự đảo thêm — và đã làm đúng.

**App** (trận Spurs vs Celtics, ảnh chụp thật trên máy Android):

| Field | Home (Spurs) | Away (Celtics) | Highlight |
|---|---|---|---|
| Mất bóng (Turnovers) | 13 | 17 | Home (13, ít hơn) viền xanh đậm ✅ |
| Lỗi Cá Nhân (Fouls) | 13 | 20 | Home (13, ít hơn) viền xanh đậm ✅ |
| Cướp Bóng (Steals, positive) | 9 | 5 | Home (9, nhiều hơn) viền xanh đậm ✅ |

**Kết luận Basketball: cả Web và App đều đảo đúng. Không có bug.**

## 2. Football — ❌ Web SAI, App ĐÚNG

**Web** (trận MLS Charlotte vs Chicago, `270vqal55kr7w0m`):

API xác nhận: `fouls home=18 away=11, statisticsType=negative`. Ảnh chụp web zoom vào dòng Fouls:

```
"18" (home, NHIỀU lỗi hơn — tệ hơn) được tô VIỀN XANH DƯƯƠNG ĐẬM
"11" (away, ít lỗi hơn — tốt hơn) không được tô
```

**→ SAI.** Home có số liệu tệ hơn nhưng vẫn được highlight như thể đó là số liệu tốt — y hệt bug
đã phát hiện ở US-6721 (tennis), cho thấy đây là vấn đề chung của code Web xử lý Match Stats
bóng đá, không riêng tennis.

**App** (trận Serie A Roma vs Monza, ảnh chụp thật trên máy Android — cùng logic UI với web
nhưng khác codebase):

| Field | Roma (home) | Monza (away) | Highlight |
|---|---|---|---|
| Lỗi (Fouls) | 10 | 8 | Away (8, ít hơn) viền cam ✅ |
| Thẻ Vàng | 2 | 1 | Away (1, ít hơn) viền cam ✅ |
| Việt Vị (Offsides) | 0 | 1 | Home (0, ít hơn) viền xanh ✅ |

**Kết luận Football: App đảo đúng, Web KHÔNG đảo.**

## 3. So sánh tổng hợp Web vs App

| Môn | Web | App |
|---|---|---|
| Basketball | ✅ Đúng | ✅ Đúng |
| Football | ❌ **SAI — chưa đảo ngược** | ✅ Đúng |

Bug chỉ xuất hiện ở **1 tổ hợp duy nhất: Web + Football + Match Stats**. Mọi tổ hợp khác (Web
Basketball, App Basketball, App Football) đều đã xử lý đúng.

## 4. Vì sao chỉ Football Web bị lỗi, Basketball Web thì không?

Giả thuyết dựa trên bằng chứng API: basketball BE tự tính sẵn `compareCode` đã đảo theo
`statisticsType` (xác nhận ở US-7587/kiểm tay 75 item, 0 vi phạm), nên FE Web chỉ cần highlight
theo `compareCode` có sẵn — vô tình "đúng" mà không cần logic đảo riêng.

Football BE (US-6721 cho tennis, và cùng cấu trúc cho football) trả `compareCode` là **so sánh
giá trị thô**, không tự đảo — đòi hỏi FE phải tự đảo dựa vào `statisticsType`. Web chưa làm bước
này cho Football, trong khi App (codebase khác) đã làm đúng.

## 5. Kết luận

❌ **Bug xác nhận: Web — Football Match Stats chưa đảo highlight cho field `statisticsType:
negative`** (vd `fouls`, khả năng cả `yellow_cards`, `red_cards`, `offsides`...).

✅ Basketball Web, Basketball App, Football App đều đã đúng.

**Đề xuất:** báo FE Web sửa riêng phần Football Match Stats — áp dụng logic đảo ngược giống như
đã làm đúng ở Basketball Web, hoặc đồng bộ với logic App Football đã làm đúng. Chưa đăng Jira —
chờ anh duyệt.
