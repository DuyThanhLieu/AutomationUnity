# US-6708 — [WEB][Tennis][Tournament] Top Players tab

## Kết quả: ✅ PASS — các bug đã báo trong comment đều đã được fix đúng

| | |
|---|---|
| Ngày test | 03/12/2026 |
| Môi trường | Staging `staging.uniscore.vn` (Web) + `opta-api.uniscore.vn` |
| Tournament test | Australian Open Men Singles, mùa 2025 (`unique_tournament_id=jqcfxznm77nndt6`, `season_id=54cvbxjk9nznl7t`) |

**Route:** `GET /api/v2/tennis/unique-tournament/{id}/season/{season_id}/top-players?limit=100&language=vi`
Route dịch key chung: `GET /api/v3/locale/vi?sport=all&language=vi` (xác nhận: hệ thống đã chuyển
hẳn sang v3 cho phần dịch key theo comment Dong Le Van 02/12, v1/v2 chỉ giữ tương thích app cũ).

---

## Bối cảnh bug đã báo (comment Jira)

1. Justin (02/12): format số nguyên API trả ra hiển thị dư `.0` (`100.0, 0.0, 50.0`), và thiếu key dịch.
2. morningstar: xác nhận API dịch thiếu key, yêu cầu đọc comment trong API.
3. morningstar: fix bỏ số thập phân dư, nhưng lưu ý **design yêu cầu giữ số thập phân** cho các field vốn có phần lẻ thật (vd trung bình/trận).
4. Justin: xác nhận đã check lại.
5-6. morningstar/Dong Le Van: làm rõ hệ thống dịch key đã chuyển sang v3.

## 1. Verify key dịch — ✅ đủ 9/9, đúng nghĩa

| Key API | Tên gốc (EN) | Hiển thị Web (VI) |
|---|---|---|
| `first_serve_rate` | 1st Serve | Tỷ Lệ Giao Bóng 1 Thành Công |
| `first_serve_points_rate` | 1st Serve Points Won | Tỷ Lệ Thắng Điểm Giao Bóng 1 |
| `second_serve_rate` | 2nd Serve | Tỷ Lệ Giao Bóng 2 Thành Công |
| `second_serve_points_rate` | 2nd Serve Points Won | Tỷ Lệ Thắng Điểm Giao Bóng 2 |
| `aces_per_match` | Aces Per Match | Số Ace Mỗi Trận |
| `break_points_rate` | Break Points Converted | Tỷ Lệ Tận Dụng Break Point |
| `break_points_saved_rate` | Break Points Saved | Tỷ Lệ Cứu Break Point |
| `double_faults_per_match` | Double Faults Per Match | Số Lỗi Kép Mỗi Trận |
| `tiebreaks_won_rate` | Tiebreaks Won | Tỷ Lệ Thắng Tie-Break |

✅ Không còn thiếu key nào — đúng như morningstar yêu cầu fix.

## 2. Verify format số — ✅ đúng, không còn dư `.0`, giữ đúng số thập phân có nghĩa

- Raw JSON từ API: quét toàn bộ, **không có giá trị nào dạng `X.0`** (API trả số nguyên sạch, ví dụ `78`, `100`, không phải `78.0`).
- UI hiển thị: `80.1%`, `78.7%`, `78%`, `100%` — không có `.0` thừa ở bất kỳ dòng nào trong 9 bảng.
- Field có `unit: per_match` (Aces Per Match) **vẫn giữ đúng số thập phân có ý nghĩa thật**, ví dụ
  Quentin Halys `27.5` (detail: `success:55, total:2` → `55/2=27.5` chính xác) — đúng theo lưu ý
  design của morningstar "để số thập phân luôn" cho các field có phần lẻ thật, không xóa trụi mọi
  thập phân một cách máy móc.

✅ Cả 2 yêu cầu tưởng như mâu thuẫn (bỏ `.0` thừa + giữ thập phân có nghĩa) đều được xử lý đúng —
hệ thống phân biệt đúng giữa "số nguyên giả dạng float" và "số thập phân thật".

## 3. Verify tính toàn vẹn dữ liệu (độ bao phủ cao) — ✅ đúng toàn bộ

Quét toàn bộ 9 bảng × tới 100 player/bảng (giới hạn `limit=100`, tổng thật từ 153–239 tùy bảng):

| Kiểm tra | Kết quả |
|---|---|
| Giá trị `value` không có `None`/null bất thường | ✅ 0 vấn đề |
| Thứ tự sort đúng theo `sort: desc/asc` khai báo | ✅ đúng 9/9 bảng |
| `rank` liên tục đúng 1,2,3...100, không nhảy số | ✅ đúng 9/9 bảng |
| Pagination `limit=100` trả đúng 100 dòng (không thừa/thiếu) | ✅ đúng 9/9 bảng |

## 4. Case cần lưu ý (không phải bug, chỉ là UX/data thật)

- **`double_faults_per_match` top 3 đều ra `0`** (Kimmer Coppejans, Brandon Holt, Aleksandr
  Shevchenko) — verify qua `detail` (`success:0, total:3` v.v.) xác nhận đây là số liệu thật (chưa
  mắc lỗi kép nào trong số trận ít ỏi đã chơi đầu mùa), không phải bug tính toán.
- Khi vào tab lần đầu, Web mặc định chọn season **2026** (mùa chưa diễn ra, toàn bộ `total:0`,
  bảng rỗng) thay vì season 2025 có data thật gần nhất — đây là hành vi chọn mặc định theo năm
  hiện tại hệ thống, không phải lỗi hiển thị (đổi dropdown "Mùa" sang 2025 hiển thị đúng và đầy đủ
  ngay). Không nằm trong phạm vi bug đã báo ở ticket này, chỉ ghi nhận để lưu ý UX nếu cần.

## 5. Bảng tổng hợp

| Hạng mục | Kết quả |
|---|---|
| Key dịch đầy đủ 9/9 | ✅ |
| Format số nguyên không còn `.0` dư | ✅ |
| Giữ đúng số thập phân có nghĩa (per_match) | ✅ |
| Sort đúng thứ tự toàn bộ 9 bảng | ✅ |
| Rank liên tục đúng toàn bộ 9 bảng | ✅ |
| Pagination đúng limit | ✅ |

## 6. Kết luận

✅ **US-6708 PASS** — toàn bộ 2 bug đã báo trong comment (thiếu key dịch, format số dư `.0`) đã
được fix đúng và verify lại với data thật mùa 2025 của Australian Open Men Singles, quét đầy đủ cả
9 bảng thống kê tới 100 dòng/bảng. Không phát hiện bug mới.

Chưa đăng Jira — chờ anh duyệt.
