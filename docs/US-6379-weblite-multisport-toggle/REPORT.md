# US-6379 — [Web lite][Homepage][Admin] Chế độ bật/tắt xem nhiều môn

## Kết quả: ✅ PASS trên Web lite — không phát hiện bug

| | |
|---|---|
| Ngày test | 03/12/2026 |
| Môi trường | Staging Web lite `staging.uniscore.vn/amp/en/...` |
| Spec | Comment Jira (Justin 20/11, morningstar/Tony 23/11, re-test scope bổ sung 01/12) + đối chiếu hành vi App đã chốt ở US-7022 |

**Route chính:** `GET /api/v2/multi-sport?locale={locale}&language={lang}` — trả `admin_enabled`,
`enabled` (trạng thái user), `home_sports` (4 môn cố định), `other_sports` (môn còn lại).

---

## 1. Màu highlight — ✅ đúng, 1 màu đơn (không gradient)

Theo quyết định morningstar/Tony Stark Jr (23/11): web lite tối ưu UI nhẹ, **bỏ hết gradient**, chỉ
dùng 1 màu đơn để hiển thị — khác với bug ban đầu Justin báo (lúc đó design còn 2 màu xanh/nâu).

Verify thực tế: môn đang active trong popup "Sports list" (hàng Volleyball) chỉ có nền xám đơn, môn
active trên header chỉ có viền **xanh dương đơn** bao quanh — không có dải gradient 2 màu nào.
✅ Khớp đúng quyết định đã chốt, không còn là bug.

## 2. Icon môn "Other sports" hiện vào ô active trên header — ✅ đúng

Test: bật toggle "Show multiple sports" → header lập tức hiện đủ 4 icon cố định (Football,
Basketball, AM Football, Tennis) + 1 ô cuối gộp "icon môn đang chọn trong Other + 3 chấm `...`",
có viền active bao quanh khi môn đó đang được xem.

Thử đổi môn "Other" đang chọn (Volleyball → Badminton): ô cuối cùng **tự động đổi icon** theo đúng
môn vừa chọn, viền active di chuyển theo, khớp chính xác với hành vi app (ảnh tham khảo Figma
110971:61080 nêu trong comment Justin 20/11, và đã verify qua US-7022: "nút ... thành viên dài có
icon môn đó + 3 chấm, có viền active").

## 3. Giới hạn "Up to 5 sports" — ✅ đúng

Popup ghi rõ "Turn this on to pick several sports on the homepage. Up to 5 sports." — verify thực
tế: 4 môn cố định (`home_sports`) + 1 slot "Other" chỉ giữ được **1 môn tại một thời điểm** (chọn
môn Other mới sẽ thay thế môn cũ, không cộng dồn vượt quá 5) — đúng thiết kế.

## 4. Route `multi-sport` — cấu trúc & hành vi theo locale admin — ✅ đúng

```json
GET /api/v2/multi-sport?locale=VN&language=en
{
  "admin_enabled": true,
  "enabled": false,
  "home_sports": ["football","basketball","am_football","tennis"],
  "other_sports": ["volleyball","table_tennis","badminton","baseball","hockey","cricket"],
  "source": "admin_default"
}
```

- `enabled: false` (user chưa bật) + `source: "admin_default"` → đúng hành vi "chưa bật đa môn thì
  dropdown là danh sách mặc định" theo comment Nguyên Phạm Hoàng Phúc (20/11, US-7022, áp dụng
  tương tự web lite).
- Quét 11 locale phổ biến (VN, US, GB, TH, ID, MY, SG, PH, KR, JP, CN): **toàn bộ đều có
  `admin_enabled: true`** trên Staging — không tìm được locale nào đang tắt tính năng ở tầng admin
  để verify trực tiếp rule "locale admin tắt tính năng thì không có toggle, không kéo thả" (comment
  re-test 01/12, mục 1). **Đây là giới hạn dữ liệu môi trường Staging hiện tại, không phải bug** —
  cần admin tạo thử 1 locale tắt tính năng nếu muốn verify đầy đủ case này.

## 5. Bỏ interval polling — ✅ đúng, không phát hiện gọi lặp lại

Theo dõi toàn bộ network request trong 15 giây không thao tác gì sau khi load trang — route
`multi-sport` **chỉ gọi đúng 1 lần lúc load trang**, không có lần gọi lặp lại nào sau đó. Khớp đúng
yêu cầu bổ sung scope (comment 01/12): "Bỏ interval, danh sách môn chỉ cập nhật khi mở lại
app/quay lại homepage. Remote Config `interval_multi_sport_ms` mặc định 0 = tắt polling."

*(Lưu ý: chưa verify trực tiếp được hành vi "update khi focus lại homepage sau khi admin đổi danh
sách" vì cần thay đổi cấu hình admin thực tế giữa chừng phiên test — nên để riêng cho vòng test có
quyền chỉnh admin panel.)*

## 6. Bảng tổng hợp

| Hạng mục | Kết quả |
|---|---|
| Màu highlight 1 màu đơn (bỏ gradient) | ✅ |
| Icon môn Other hiện đúng vào ô active header | ✅ |
| Viền active di chuyển đúng khi đổi môn Other | ✅ |
| Giới hạn tối đa 5 môn (4 cố định + 1 slot Other) | ✅ |
| `enabled:false` → danh sách mặc định theo admin | ✅ |
| Locale admin tắt tính năng → không toggle | ⬜ chưa verify được (Staging không có locale nào tắt) |
| Bỏ interval polling (chỉ gọi 1 lần lúc load) | ✅ |
| Update khi focus lại homepage sau đổi admin | ⬜ chưa verify (cần quyền đổi admin giữa phiên) |

## 7. Kết luận

✅ **US-6379 PASS trên Web lite** cho toàn bộ các điểm có thể verify độc lập: màu highlight đúng 1
màu, icon môn Other hiện đúng vào header, giới hạn 5 môn đúng, danh sách mặc định theo admin đúng,
và xác nhận route `multi-sport` không còn polling lặp lại.

2 điểm chưa verify được (locale admin tắt tính năng, update khi admin đổi danh sách giữa phiên)
không phải do phát hiện bug, mà do giới hạn dữ liệu/quyền truy cập admin panel trong phiên test này
— cần vòng test riêng có quyền chỉnh admin hoặc 1 locale mẫu đã tắt sẵn trên Staging.

Chưa đăng Jira — chờ anh duyệt.
