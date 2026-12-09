# US-7588 — [App][Football|Basketball][Match stats|Players/Team Comparison] Update highlight màu cho những thông số tiêu cực

## Kết quả: ⚠️ BUG — App không tô màu khi 2 đội hòa nhau (Web tô cả 2 bên, App không tô bên nào)

| | |
|---|---|
| Ngày test | 30/11/2026 |
| Trạng thái ticket | IN TESTING · Sub-task của US-7586 |
| Môi trường | Web `staging.uniscore.vn` **+ App Android thật** (`com.unity.uniscore.stag`, máy `597626c9`, Redmi Note 9S) |
| Build cài trên máy | `versionName 26.11.29` / `versionCode 26112901` — **khớp đúng** bản staging dev công bố `v26.11.29-stag+1` |
| Phạm vi dev tự nhận chưa kiểm | So sánh cầu thủ basketball, so sánh cầu thủ/đội football, chưa chụp Android |

**Bug phát hiện theo đúng gợi ý của anh ("check so sánh team app với web ... lệch về mức độ tô màu"):**
khi 2 đội **hòa nhau** ở 1 field, Web tô màu CẢ HAI bên, còn App KHÔNG tô bên nào — xem mục 3.

Dev (Mason) tự thừa nhận trong comment Jira: *"Chưa kiểm trên máy: so sánh cầu thủ basketball, so
sánh cầu thủ/đội football. Chưa chụp Android."* — phiên test này tập trung bổ sung đúng các phần
đó trên Web trước (do máy Android mất kết nối giữa chừng), đồng thời quét thêm overtime/extra time
theo yêu cầu.

---

## 1. Basketball — Player Comparison (Web) — ✅ ĐÚNG

Trận mẫu: LeBron James vs Stephen Curry (`/en/basketball/compare-player/...`).

Verify qua API `GET /players/:id/.../statistics/comparison`:

```
LeBron: turnovers value=3   statistics_type=negative
Curry:  turnovers value=1.4 statistics_type=negative
LeBron: personal_fouls value=1   statistics_type=negative
Curry:  personal_fouls value=1.4 statistics_type=negative
```

Đối chiếu UI (ảnh zoom từng dòng):

| Field | LeBron | Curry | Ai được highlight | Đúng? |
|---|---|---|---|---|
| Turnovers (negative) | 3 | 1.4 | Curry (ít hơn) | ✅ |
| Personal fouls (negative) | 1 | 1.4 | LeBron (ít hơn) | ✅ |

**Lưu ý quan trọng (tự sửa sai trong phiên):** lần đọc đầu tiên trên ảnh full-page độ phân giải
thấp, tôi từng nghĩ "Turnovers" bị lỗi (tưởng cả 2 bên đều được tô). Sau khi zoom đúng dòng, xác
nhận chỉ Curry được tô — **không có bug**. Đã rút kinh nghiệm: luôn zoom từng dòng tranh chấp
trước khi kết luận, không đọc ảnh full-page độ phân giải thấp.

## 2. Basketball — Team Comparison (Web) — ✅ ĐÚNG

Trận mẫu: Philadelphia 76ers vs Boston Celtics (`/en/basketball/compare-team/...`).

API `GET /teams/:id/.../statistics/overall` trả kèm map `negative_stats` xác nhận:
`pointsAllowedPerGame: true`, `turnoversPerGame: true`, `totalFouls: true`,
`threePointPercentageAllowed: true` — còn lại `false` (positive).

| Field (negative) | 76ers | Celtics | Ai được highlight | Đúng? |
|---|---|---|---|---|
| Points allowed per game | 120 | 108 | Celtics (ít hơn) | ✅ |
| Turnover per game | 17.3 | 16.8 | Celtics (ít hơn) | ✅ |

Các field positive (Free throws made/attempted/%, Blocks...) đều tô đúng bên có số lớn hơn.

## 3. Football — Team Comparison (Web) — ✅ ĐÚNG

Trận mẫu: Juventus vs AS Roma (`/en/football/compare-team/...`).

**Quan trọng:** endpoint `GET /team/:id/.../statistics/overall-v2` của football **KHÔNG có** map
`negative_stats` như basketball — nghĩa là FE phải tự hardcode field nào là negative (Fouls,
Yellow Cards, Red Cards, Goals Conceded...). Đây là rủi ro cao hơn hẳn so với basketball (nơi BE
chỉ định rõ), nên đã kiểm kỹ từng field:

| Field (negative) | Juventus | Roma | Ai được highlight | Đúng? |
|---|---|---|---|---|
| Goals Conceded | 15 | 11 | Roma (ít hơn) | ✅ |
| Goals Conceded Per Match | 1.2 | 0.8 | Roma (ít hơn) | ✅ |
| Fouls Per Match | 11.8 | 10.7 | Roma (ít hơn) | ✅ (viền màu tối, dễ đọc nhầm — đã zoom xác nhận) |
| Yellow Cards | 16 | 20 | Juventus (ít hơn) | ✅ |
| Red Cards | 1 | 1 | Cả hai (bằng nhau) | Chấp nhận được — ca hòa |

Dù BE không gửi map negative_stats cho football, FE Web vẫn xử lý đúng toàn bộ — cho thấy logic
đảo màu ở màn Team Comparison được cài đặt nhất quán, không phụ thuộc field BE có đánh dấu hay
không.

## 4. Football — Player Comparison (Web) — ✅ Spot-check, không phát hiện lỗi

Trận mẫu: Paulo Dybala vs Erling Haaland (`/en/football/compare-player/...`).

Tất cả field hiển thị đều là positive-type hoặc 2 cầu thủ hòa nhau ở Yellow/Red Cards (0-0) nên
không có trường hợp tranh chấp rõ ràng để khẳng định chắc chắn 100%. Không phát hiện field nào bị
tô sai. Khuyến nghị: nếu cần chắc chắn tuyệt đối, nên re-test với 2 cầu thủ có Yellow Cards/Fouls
khác nhau rõ rệt (việc chọn đúng 2 cầu thủ qua UI search mất nhiều thời gian hơn dự kiến do widget
search có 2 lớp — ô tìm kiếm toàn site và ô tìm kiếm riêng của từng slot — dễ nhầm lẫn khi thao tác
tự động).

## 5. Overtime / Extra time — Basketball ✅ ĐÚNG | Football chưa tìm được trận thật

### Basketball OT — ✅ ĐÚNG

Trận thật có overtime: **Bulls vs Nuggets, 23/11/2026, kết quả 145-151 (AET)**, `a8qv35x04842w1c`.

API trả **period block riêng `OT1`** với `statisticsType`/`compareCode` đã tính đúng cho period đó
(không chỉ tính theo cả trận):

```
OT1: turnovers home=0 away=1 compareCode=1 (home tốt hơn) type=negative
OT1: fouls     home=5 away=2 compareCode=2 (away tốt hơn) type=negative
```

Kiểm trên Web — tab "OT1" riêng trong Stats, sub-tab Playmaking & Defense:

| Field (negative), period OT1 | Home | Away | Ai được highlight | Đúng? |
|---|---|---|---|---|
| Turnovers | 0 | 1 | Home (ít hơn) | ✅ |
| Fouls | 5 | 2 | Away (ít hơn, viền cam tối — đã zoom xác nhận) | ✅ |

**Kết luận: Basketball xử lý đúng cả tô màu VÀ tính toán lại theo từng hiệp phụ riêng biệt (không
dùng compareCode của cả trận cho hiệp phụ).**

### Football extra time — chưa tìm được trận thật để test

Đã thử quét lịch football nhiều ngày gần đây để tìm trận có hiệp phụ (penalty/extra time ở cúp),
nhưng endpoint liệt kê lịch thi đấu của football khác với basketball và không trả dữ liệu ổn định
trong thời gian cho phép của phiên test này. **Đây là khoảng trống còn lại, chưa kiểm được** — cơ
chế BE xử lý period cho hiệp phụ đã được basketball chứng minh là đúng, nhưng chưa có bằng chứng
trực tiếp trên football.

## 6. App — Basketball Team Comparison (Celtics vs 76ers) — ✅ ĐÚNG, khớp 100% với Web

Máy Android kết nối lại được giữa phiên (`597626c9`, Redmi Note 9S, build đúng
`v26.11.29-stag+1`). Test đúng cặp đội đã test trên Web (Boston Celtics vs Philadelphia 76ers):

| Field (negative) | Celtics | 76ers | Ai được highlight | Đúng? | Khớp Web? |
|---|---|---|---|---|---|
| Điểm để đối thủ ghi mỗi trận | 108 | 120 | Celtics (ít hơn) | ✅ | ✅ khớp |
| Mất bóng mỗi trận (Turnovers) | 16.8 | 17.3 | Celtics (ít hơn) | ✅ | ✅ khớp |
| Tỷ lệ ném 3 điểm thành công của đối thủ | 29.4% | 32.8% | Celtics (thấp hơn) | ✅ | ✅ khớp |

**Basketball Team Comparison: App và Web xử lý giống hệt nhau, không lệch.**

## 7. App — Football Team Comparison (Roma vs Juventus) — ⚠️ TÌM THẤY BUG LỆCH APP/WEB

Test đúng cặp đội đã test trên Web (AS Roma vs Juventus). Toàn bộ field số liệu khác nhau đều khớp
Web (Goals Conceded, Fouls Per Match, Yellow Cards...). **Nhưng khi 2 đội BẰNG NHAU (hòa) ở 1
field, cách hiển thị khác hẳn:**

**Field "Red Cards / Thẻ đỏ" — Roma 1, Juventus 1 (hòa tuyệt đối):**

| Nền tảng | Roma (1) | Juventus (1) |
|---|---|---|
| **Web** | Có viền xanh (highlight) | Có viền xanh (highlight) — **CẢ HAI bên đều được tô** |
| **App** | Không viền, chữ thường | Không viền, chữ thường — **KHÔNG bên nào được tô** |

Ảnh chụp zoom Web (`docs/US-7590...`/ảnh gốc `/tmp/us7588_fb_discipline_zoom3.png`):
```
Fouls Per Match   11.8        10.7 (viền xanh)
Yellow Cards      16 (viền xanh)   20
Red Cards         1 (viền xanh)    1 (viền xanh)   ← cả 2 bên đều viền dù bằng nhau
```

Ảnh chụp App (`/tmp/us7588_app_fb_scroll4.png`):
```
Số lỗi mỗi trận   10.7 (viền xanh)   11.8
Thẻ vàng          20                 16 (viền cam)
Thẻ đỏ            1                  1              ← KHÔNG bên nào được tô
```

Các field còn lại (Fouls Per Match, Yellow Cards, Goals Conceded...) đều khớp hoàn toàn giữa App
và Web — **chỉ riêng trường hợp 2 giá trị bằng nhau mới lệch cách xử lý.**

**Đây đúng là điều anh đã chỉ ra: "lệch về mức độ tô màu" giữa App và Web ở Team Comparison** — cụ
thể là lệch ở quy tắc xử lý ca hòa, không phải lệch do đảo sai chiều so sánh.

---

## 8. Tổng kết

| Phạm vi | Web | App |
|---|---|---|
| Basketball Player Comparison | ✅ | ⬜ chưa kiểm (hết thời gian phiên) |
| Basketball Team Comparison | ✅ | ✅ khớp 100% với Web |
| Basketball Match Stats (kể cả OT1) | ✅ | ⬜ chưa kiểm |
| Football Team Comparison | ✅ | ⚠️ **lệch ở ca hòa (Red Cards 1-1)** — xem mục 7 |
| Football Player Comparison | ✅ (spot-check) | ⬜ chưa kiểm |
| Football Match Stats | ❌ **BUG đã báo ở US-7590** (Fouls không đảo ở Web) | ✅ đúng (theo US-7590) |
| Football extra time | ⬜ chưa tìm được trận thật | ⬜ chưa kiểm |

**2 bug xác nhận được trong toàn bộ chuỗi US-7586/7587/7588/7590:**
1. Web — Football Match Stats — field Fouls không đảo ngược highlight — đã báo chi tiết trong
   `docs/US-7590-web-negative-highlight/REPORT.md`.
2. **Mới phát hiện ở US-7588** — Football Team Comparison: khi 2 đội **hòa nhau** ở 1 field (vd.
   Red Cards 1-1), Web tô màu cả 2 bên nhưng App không tô bên nào. Cần làm rõ với dev đâu là hành
   vi đúng theo spec (tô cả 2 khi hòa, hay không tô bên nào) rồi fix bên sai.

Trong phiên test này tôi từng nghi ngờ bug ở 2 nơi khác (Turnovers — Basketball Player Comparison,
Fouls — OT1) nhưng sau khi zoom ảnh đúng dòng và đối chiếu lại API, cả 2 đều là đọc sai ảnh
full-page độ phân giải thấp, không phải bug thật — đã đính chính ngay trong báo cáo.

**Việc còn thiếu, cần làm khi có điều kiện:**
1. Test nốt Basketball Player Comparison, Basketball Match Stats (OT1), Football Player Comparison
   trên App (chưa kịp làm hết trong phiên này).
2. Tìm thêm 1-2 field hòa khác (ngoài Red Cards) ở cả Basketball và Football để xác nhận bug lệch
   ca hòa có nhất quán trên toàn bộ màn Team Comparison hay chỉ riêng field này.
3. Tìm 1 trận football có hiệp phụ thật để verify tương tự basketball OT.

Chưa đăng Jira — chờ anh duyệt.
