# US-6699 — [WEB][Tennis][Homepage] Match List

## Kết quả: ✅ PASS trên Web — ghi chú bổ sung về bug US-6697 (API) chưa tái hiện được lúc này

| | |
|---|---|
| Ngày test | 01/12/2026 |
| Trạng thái ticket | READY TO TEST |
| Môi trường | Staging `staging.uniscore.vn` (đối chiếu `opta-api.uniscore.vn`) |
| Ticket liên quan | US-6697 (API, đã test — tìm thấy 2 bug: `event-count.tennis_live` lệch số, `sortByMatchTime` lệch thứ tự nhẹ) |

US-6699 không có comment/mô tả riêng — test dựa trên đúng nội dung US-6697 nhưng kiểm trên giao diện
Web thay vì gọi API trực tiếp.

---

## 1. Trang chủ Tennis — load đúng, gọi đúng endpoint

```
https://staging.uniscore.vn/en/tennis
```

Gọi đúng 5 API: `event-count`, `locale`, `sport/tennis/categories`, `tennis/competition/top-leagues`,
`tennis/scheduled-events-pagination-v2`. Không có lỗi console, không có request thừa/lặp.

## 2. Đối chiếu badge số liệu "Other matches" với API — ✅ khớp 100%

| Group | UI hiển thị | API `match_count`/`match_live_count` | Khớp? |
|---|---|---|---|
| Challenger | 83 | 83 / 0 | ✅ |
| Exhibition | 1 / 31 | 31 / 1 | ✅ |
| ITF Men | 12 / 148 | 148 / 12 | ✅ |
| ITF Women | 2 / 160 | 160 / 2 | ✅ |
| WTA 125K | 18 | 18 / 0 | ✅ |
| Other | 12 | 12 / 0 | ✅ |

Toàn bộ số liệu nhóm hiển thị trên Web khớp chính xác với response API tại cùng thời điểm.

## 3. Badge "Live" tổng (liên quan bug US-6697) — không tái hiện được lúc test này

Lúc chụp ảnh đầu tiên, badge hiện **"Live 15"**, khớp đúng tổng 3 nhóm có live
(Exhibition 1 + ITF Men 12 + ITF Women 2 = 15). Verify `event-count.tennis_live` tại đúng thời điểm
này qua gọi song song (`concurrent.futures`) với `live-v2`:

```
event-count tennis_live: 14   |   live-v2 actual: 14   (vài giây sau khi chụp ảnh, data đã đổi 15→14)
```

Chạy lặp lại **5 lần liên tiếp** (cách nhau ~3s): **5/5 lần đều khớp chính xác (14=14)**.

**So với lần test US-6697 trước đó (cùng ngày, sáng sớm hơn):** lúc đó `event-count` lệch nghiêm
trọng so với `live-v2` (báo 4-7 trận trong khi thực có 11-14 trận live) — đã xác nhận bằng nhiều lần
gọi song song độc lập và đối chứng basketball cùng endpoint hoạt động đúng.

**Kết luận phần này:** bug `event-count.tennis_live` đã phát hiện ở US-6697 **không tái hiện được
ở lần test này** (giờ, dữ liệu trận đấu khác hoàn toàn so với lúc phát hiện bug). Có 2 khả năng:
(a) bug chỉ xảy ra trong 1 khung giờ/điều kiện cụ thể (không loại trừ cache hoặc race condition
tạm thời), hoặc (b) đã được fix giữa 2 lần test. **Không đủ căn cứ để khẳng định bug đã hết** — đề
xuất dev tự kiểm tra log/cache thay vì dựa vào phép thử lại của QA, vì bug đã có bằng chứng xác thực
rõ ràng (3 lần gọi song song độc lập, đối chứng chéo basketball) ở lần phát hiện đầu.

## 4. Verify UI hiển thị đúng trận live thật — ✅ khớp

Expand nhóm "ITF Men" trong "Other matches", cuộn tới giải "Belarus F4, Singles Qualifying" — thấy
4 trận đang live (hiển thị "S1 0-0", viền highlight vàng/cam phân biệt với trận chưa đấu).

Đối chiếu trực tiếp với API `live-v2`:

| Trận (UI) | API (`live-v2`) | Khớp? |
|---|---|---|
| D.Laporta... vs M.Kase... (S1 0-0) | D.Laporta Osante vs M.Kaserer, FIRST_SET, 0-0 | ✅ |
| M.Vav... vs T.Milov... (S1 0-0) | M.Vavassori vs T.Milovanov, FIRST_SET, 0-0 | ✅ |
| T.Vais... vs E.Galea (S1 0-0) | T.Vaisman vs E.Galea, FIRST_SET, 0-0 | ✅ |
| G.Sarit... vs Davide... (S1 0-0) | G.Saritas vs Davide Profili, FIRST_SET, 0-0 | ✅ |

**4/4 trận khớp chính xác tên cầu thủ, tỷ số, trạng thái set.**

Trận live và trận chưa đấu (15:30, 17:00, 18:30) được hiển thị xen kẽ trong cùng 1 group ở view
"All" — đây là thiết kế hợp lý (view "All" không tách riêng live lên đầu; cần chuyển tab "Live" để
lọc riêng).

## 5. Phần chưa kiểm được trong phiên này

- Tab "Live" riêng (lọc chỉ hiện trận đang live) — thao tác click qua automation chưa trigger đúng
  filter (nội dung "Other matches" không đổi sau khi click tab Live), cần xác minh lại bằng thao tác
  tay trên trình duyệt thật hoặc kiểm tra selector chính xác hơn. Đây là hạn chế của phương pháp
  test tự động, chưa kết luận là bug.
- Bug `sortByMatchTime` lệch thứ tự nhẹ (phát hiện ở US-6697, API) — chưa kiểm xem có biểu hiện ra
  UI Web hay không (ví dụ feature "sắp xếp theo giờ" nếu Web có nút riêng cho việc này).

## 6. Bảng tổng hợp

| Hạng mục | Kết quả |
|---|---|
| Trang chủ Tennis load đúng, gọi đúng API | ✅ |
| Badge số liệu nhóm (match_count/match_live_count) | ✅ khớp 100% |
| Badge tổng "Live X" tại thời điểm test | ✅ khớp (5/5 lần gọi song song) — không tái hiện bug US-6697 |
| Trận live hiển thị đúng (tên, tỷ số, trạng thái set) | ✅ khớp 100% với `live-v2` |
| Tab "Live" riêng (filter) | ⬜ chưa verify được qua automation |
| Biểu hiện UI của bug `sortByMatchTime` | ⬜ chưa kiểm |

## 7. Kết luận

✅ **Các phần đã test trên Web đều PASS** — UI hiển thị đúng số liệu, đúng trận đấu, đúng trạng thái
live, khớp hoàn toàn với API tại cùng thời điểm.

⚠️ Bug `event-count.tennis_live` lệch số (phát hiện ở US-6697) **không tái hiện được** ở lần test
này — cần làm rõ với dev đây là bug đã fix hay chỉ xảy ra trong điều kiện/khung giờ cụ thể, không
nên coi là "đã hết bug" chỉ vì 1 lần test sau không thấy lại.

Còn 2 phần chưa kiểm hết (tab Live riêng, biểu hiện UI của bug sort) — cần làm thêm nếu anh muốn phủ
đầy đủ phạm vi US-6699.

Chưa đăng Jira — chờ anh duyệt.
