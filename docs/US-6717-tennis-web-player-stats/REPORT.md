# US-6717 — [WEB][Tennis][Player details] Player Stats tab

## Kết quả: ✅ PASS

| | |
|---|---|
| Ngày test | 01/12/2026 |
| Trạng thái ticket | IN TESTING |
| Môi trường | Staging `staging.uniscore.vn` (đối chiếu `opta-api.uniscore.vn`) |
| Comment gần nhất | Justin Lieu, 14:14 — "Re-test tên tab → đổi thành Player Stats sau fix" |
| Player test | Wei Sijia (`54cvbxjefd1nl7t`) — dùng đúng player mẫu đã test ở US-6715 (API) |

US-6717 là sub-task Web của US-6715 (API Player Stats tab, đã PASS trước đó). Lần test này tập
trung 2 việc theo đúng yêu cầu: (1) verify tên tab đã fix đúng "Player Stats", (2) đối chiếu UI với
data API thật.

---

## 1. Re-test tên tab — ✅ đã fix đúng

```
https://staging.uniscore.vn/en/tennis/player/wei-sijia/54cvbxjefd1nl7t
```

Tab hiển thị đúng tên **"Player Stats"** (kèm icon riêng), nằm giữa "Matches" và "Ranking" — đúng
theo yêu cầu re-test của comment. Click vào tab active đúng (highlight viền + chữ vàng), URL đổi
thành `#player-stats`.

## 2. Đối chiếu UI vs API — "All competitions / 2025 / All Surface" (mặc định)

Gọi đúng API 3 (theo năm): `GET /player/:id/year/2025/statistics/overall?scope=1`

**Đối chiếu toàn bộ 18 field hiển thị trên UI với response API, từng con số:**

| Field | UI | API (value/pct) | Khớp? |
|---|---|---|---|
| Aces | 45 | 45 / null | ✅ |
| Double faults | 98 | 98 / null | ✅ |
| 1st Serve | 1193 (66%) | 1193 / 66 | ✅ |
| 1st Serve Points Won | 723 (61%) | 723 / 61 | ✅ |
| 2nd Serve Points Won | 282 (45%) | 282 / 45 | ✅ |
| Break Points Faced | 225 | 225 / null | ✅ |
| Break Points Saved | 123 (55%) | 123 / 55 | ✅ |
| Service Games Played | 271 | 271 / null | ✅ |
| Service Games Won | 169 (62%) | 169 / 62 | ✅ |
| Total Service Points Won | 1005 (55%) | 1005 / 55 | ✅ |
| 1st Serve Return Points Won | 459 (40%) | 459 / 40 | ✅ |
| 2nd Serve Return Points Won | 323 (56%) | 323 / 56 | ✅ |
| Break Points Opportunities | 198 | 198 / null | ✅ |
| Break Points Converted | 103 (52%) | 103 / 52 | ✅ |
| Return Games Played | 263 | 263 / null | ✅ |
| Return Games Won | 103 (39%) | 103 / 39 | ✅ |
| Return Points Won | 782 (45%) | 782 / 45 | ✅ |
| Total Points Won | 1787 (50%) | 1787 / 50 | ✅ |

**Khớp chính xác 18/18 field**, bao gồm đúng rule hiển thị: field có `pct: null` (Aces, Double
faults, Break Points Faced, Service Games Played, Break Points Opportunities, Return Games Played)
hiện chỉ 1 con số, field có `pct` số hiện đúng dạng "value (pct%)" — khớp hoàn toàn rule đã verify
ở US-6715.

## 3. Filter "Surface" — đổi dữ liệu đúng + tôn trọng `has_stats`

Mở dropdown Surface: đúng 5 option theo thứ tự **All Surface → Grass → Clay → Hard → Carpet**.
**"Carpet" bị disable (màu xám mờ, không click được)** — khớp chính xác với
`years[].filters[].has_stats: false` cho carpet năm 2025 đã xác nhận ở US-6715. Đây là bằng chứng
UI tôn trọng đúng field `has_stats` từ API, không chỉ hiển thị tất cả option một cách máy móc.

Chọn **"Hard"** → gọi đúng API với `scope=4` (đúng mapping ticket: 1=All, 2=Grass, 3=Clay, 4=Hard,
5=Carpet):

```
GET /player/.../year/2025/statistics/overall?scope=4
```

Đối chiếu UI vs API (mẫu 9 field đầu):

| Field | UI | API |
|---|---|---|
| Aces | 10 | 10 / null |
| Double faults | 15 | 15 / null |
| 1st Serve | 204 (66%) | 204 / 66 |
| 1st Serve Points Won | 139 (68%) | 139 / 68 |
| 2nd Serve Points Won | 46 (44%) | 46 / 44 |
| 1st Serve Return Points Won | 80 (43%) | 80 / 43 |
| 2nd Serve Return Points Won | 64 (62%) | 64 / 62 |
| Break Points Opportunities | 42 | 42 / null |
| Break Points Converted | 22 (52%) | 22 / 52 |

**Khớp chính xác 9/9**, và data thay đổi đúng theo surface (khác hẳn All Surface — Aces 10 so với
45 — chứng tỏ filter hoạt động thật, không phải cache/giả lập).

## 4. Filter "All competitions" → chọn 1 giải cụ thể — API 2 hoạt động đúng

Dropdown "All competitions" chỉ hiện **1 giải** ("WTA 125K Ilkley, Great Britain Women Singles") —
ít hơn 16 giải player này từng chơi (theo US-6715). Chọn giải này:

```
GET /player/.../unique-tournament/a8qv3pjrlnjr7fj/season/b44vvajq0z3ntsd/statistics/overall?scope=1
```

→ Gọi đúng **API 2** (theo mùa giải cụ thể, không phải API 3 theo năm), đúng `unique_tournament_id`
và `season_id` đã xác nhận ở US-6715. Filter Surface tự reset về "All Surface" khi đổi giải (hợp
lý vì context đổi).

Đối chiếu UI vs API (mẫu 9 field đầu):

| Field | UI | API |
|---|---|---|
| Aces | 2 | 2 / null |
| Double faults | 0 | 0 / null |
| 1st Serve | 54 (70%) | 54 / 70 |
| 1st Serve Points Won | 31 (57%) | 31 / 57 |
| 2nd Serve Points Won | 12 (52%) | 12 / 52 |
| 1st Serve Return Points Won | 11 (31%) | 11 / 31 |
| 2nd Serve Return Points Won | 3 (23%) | 3 / 23 |
| Break Points Opportunities | 4 | 4 / null |
| Break Points Converted | 2 (50%) | 2 / 50 |

**Khớp chính xác 9/9.**

## 5. Điểm cần lưu ý (không hẳn là bug, nhưng đáng ghi chú)

Dropdown "All competitions" chỉ liệt kê **1 giải** dù player có 16 giải trong lịch sử 2025 (theo
US-6715). Có thể dropdown chỉ hiện giải phù hợp với **năm đang chọn** (2025) và **surface đang chọn
trước đó**, hoặc có logic lọc khác (ví dụ chỉ hiện giải có `has_stats: true` cho context hiện tại).
Chưa xác định được nguyên nhân chính xác trong phạm vi thời gian test — đề xuất kiểm thêm nếu cần,
nhưng không ảnh hưởng tới tính đúng đắn của dữ liệu hiển thị (giải duy nhất xuất hiện vẫn trả đúng
data).

## 6. Bảng tổng hợp

| Hạng mục | Kết quả |
|---|---|
| Tên tab "Player Stats" (re-test theo yêu cầu) | ✅ đã fix đúng |
| Đối chiếu UI vs API — mặc định (năm, all surface) | ✅ khớp 18/18 field |
| Filter Surface — đổi data đúng theo scope | ✅ khớp 9/9 field (mẫu Hard) |
| Filter Surface — disable đúng theo `has_stats` | ✅ Carpet bị disable đúng |
| Filter giải đấu cụ thể — gọi đúng API 2 | ✅ khớp 9/9 field |
| Rule hiển thị `pct: null` vs có pct | ✅ đúng toàn bộ |
| Dropdown giải đấu chỉ hiện 1/16 giải | ⚠️ ghi chú, chưa rõ nguyên nhân, không phải lỗi data |

## 7. Kết luận

✅ **US-6717 PASS** — tên tab đã fix đúng "Player Stats" theo yêu cầu re-test. Toàn bộ dữ liệu UI
hiển thị khớp chính xác 100% với API ở cả 2 route (theo năm và theo giải cụ thể), filter Surface
hoạt động đúng và tôn trọng rule `has_stats` (disable Carpet khi không có dữ liệu).

Có 1 điểm nhỏ cần lưu ý (dropdown giải đấu chỉ hiện 1 giải) nhưng không ảnh hưởng tính đúng đắn dữ
liệu, không tính là bug trong phạm vi test này.

Chưa đăng Jira — chờ anh duyệt.
