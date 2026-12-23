# UTD-1385 — [API][Basketball][Teams, Players] Làm tròn số thập phân trong thống kê

**Môi trường:** Staging (`opta-api.uniscore.vn`, `staging.uniscore.vn`) — đối chiếu thêm Production (`api.uni-score.com`, `uniscore.com`)
**Ngày test:** 2026-12-08
**Status Jira lúc test:** UAT (SMOKE TEST)

## Yêu cầu (theo mô tả ticket)

> Làm tròn số thập phân trong thống kê
> - thống kê player: 0 chữ số thập phân
> - shotmap: 1 chữ số thập phân
> - ẩn field `opponentFieldGoalPercentage` trong team compare stats

**Lưu ý phạm vi áp dụng (đã xác nhận với anh Justin):** yêu cầu "0 chữ số thập phân" chỉ áp dụng cho số liệu **theo từng trận cụ thể** (box score/bảng điểm). Số liệu **"Per Game"** (trung bình/trận tính theo mùa giải — gồm cả tab "Player Stats" trên trang chi tiết cầu thủ và mục "Dẫn đầu chỉ số" trên trang So sánh đội) được phép giữ 1 chữ số thập phân theo chủ đích thiết kế, **không tính là bug**.

## Kết luận: ✅ PASS

| # | Yêu cầu | Kết quả | Trạng thái |
|---|---|---|---|
| 1 | Thống kê player theo trận (box score): 0 chữ số thập phân | PTS/MIN/REB/AST hiển thị đúng số nguyên | ✅ PASS |
| 2 | Shotmap: 1 chữ số thập phân | Field `pct` theo khu vực ném (areas) đúng 1 chữ số thập phân | ✅ PASS |
| 3 | Ẩn `opponentFieldGoalPercentage` trong team compare stats | Không tìm thấy field này trong response — đã bị ẩn/loại bỏ | ✅ PASS |

---

## 1. ✅ Box score (Bảng điểm) trận đấu — đã đúng số nguyên

Kiểm tra trận NBA Rockets 121-110 Suns (`event_id=ykcv4zx2vkhfv5u`), route `event/{id}/players/{player_id}/statistics`:

```json
"points": "35", "rebounds": "12", "assists": "8", "steals": "1",
"blocks": "0", "minutes_played": "37", "turnovers": "3"
```

Toàn bộ field đếm số nguyên (điểm, rebound, kiến tạo, cướp bóng, chặn, phút thi đấu...) đều hiển thị `display` dạng số nguyên — khớp UI Bảng điểm (PTS/MIN/REB/AST đều là số nguyên). **PASS.**

---

## 2. ✅ Shotmap — đã đúng 1 chữ số thập phân

**Route (theo trận):** `event/{event_id}/players/{player_id}/shotmap`
**Route (theo mùa giải — khớp mục "Season Shotmap"):** `players/{player_id}/unique-tournament/{tid}/season/{sid}/shotmap`

Field tỷ lệ `pct` theo từng khu vực ném khớp đúng với % hiển thị trên bản đồ nhiệt (40%, 33.3%, 70.6%, 60%...) trong screenshot, và đúng 1 chữ số thập phân:

```json
"field_goals": { "made": 46, "attempted": 80, "pct": 57.5 },
"areas": [
  { "area": 1, "pct": 40 },
  { "area": 5, "pct": 46.2 },
  { "area": 6, "pct": 33.3 },
  { "area": 7, "pct": 70.6 }
]
```

Route shotmap theo từng trận cũng có field phần trăm 1 chữ số thập phân ở `players/{id}/statistics`, ví dụ: `Q1 three_pointers: 33.3`, `Q4 field_goals: 57.1`. **PASS.**

---

## 3. ✅ Field `opponentFieldGoalPercentage` — đã bị ẩn khỏi team compare stats

**Route:** `teams/{team_id}/unique-tournament/{tid}/season/{sid}/statistics/overall` (cấp dữ liệu cho "Thống kê tổng quan", "Tấn công", "Lấy lại bóng", "Phòng ngự" trên trang So sánh đội)

Đã rà soát toàn bộ response — không tìm thấy field `opponentFieldGoalPercentage`. Chỉ có field tương tự cho 3 điểm: `threePointPercentageAllowed`, không có field FG% tương ứng cho đối thủ. **PASS.**

---

## 4. Ghi chú — số liệu "Per Game" có 1 chữ số thập phân là chủ đích, không phải bug

Trong quá trình test có phát hiện các route sau vẫn trả 1 chữ số thập phân:

- Tab **"Player Stats"** (trang chi tiết cầu thủ), route `players/{id}/unique-tournament/{tid}/season/{sid}/statistics/overall`, mục "Per Game": Minutes per game 29.6, Free throws 3.4, 2 pointers 4.6, Field goals 7.0...
- Mục **"Dẫn đầu chỉ số"** (trang So sánh đội), route `teams/{id}/.../top-players/overall`: điểm số 12.3, kiến tạo 3.9, cướp bóng 1.1...
- Đã đối chiếu Production (`api.uni-score.com`) — cho kết quả tương tự ở cả 2 route trên.

Ban đầu nghi vấn đây là FAIL, nhưng theo xác nhận của anh Justin: yêu cầu "0 chữ số thập phân" trong ticket chỉ áp dụng cho số liệu theo từng trận cụ thể (box score), còn "Per Game" (trung bình/trận theo mùa) được phép 1 chữ số thập phân theo chủ đích thiết kế. **Không tính là bug.**

---

## Tổng kết

Cả 3 yêu cầu chính của ticket đã đúng: box score theo trận là số nguyên, shotmap 1 chữ số thập phân, và field `opponentFieldGoalPercentage` đã bị ẩn khỏi team compare stats.

**Chưa đăng Jira — chờ anh duyệt.**
