# US-7446 — [API][Football][Match detail] Update so sánh stats từ player pop-up trong & sau trận

## Kết quả: ✅ PASS trên API (phần logic/data) — chưa verify được UI "so sánh 2 cầu thủ" trực tiếp

| | |
|---|---|
| Ngày test | 03/12/2026 |
| Môi trường | Staging `opta-api.uniscore.vn` |
| Ticket cha | US-7445 ([API\|App\|Web], cùng tên) |
| Phạm vi | Route `GET /event/{match_id}/player/{player_id}/statistics/arrangement` — tìm được qua network capture khi click vào cầu thủ trong tab Lineups của Match Detail (trận live Leverkusen vs Leipzig) |

Ticket không có description/comment chi tiết. Route được xác định qua thao tác thực tế trên Web:
vào Match Detail → tab Lineups → click cầu thủ trong sơ đồ đội hình → mở popup → gọi
`statistics/arrangement`, trả về `negative_stats` (giống pattern highlight màu ở US-7587/7590),
đúng khớp với nội dung ticket "so sánh stats ... dịch theo API".

---

## 1. Cấu trúc response & field `negative_stats`

Test với Patrik Schick (Leverkusen, tiền đạo) trong trận **Leverkusen vs Leipzig** (DFB Pokal,
đang live lúc test, 1-2, phút 38).

Response chia theo nhóm: `match_stat`, `attacking_stat`, `passing_stat`, `defending_stat`,
`other_stat`, `more_stat` — tổng cộng 49 field, kèm map `negative_stats` chỉ định đúng/sai cho
từng field.

## 2. Verify tính nhất quán của `negative_stats` — ✅ đúng

So sánh `negative_stats` map giữa 2 cầu thủ khác nhau trong cùng trận (Schick vs Baku, Leipzig):
**giống hệt nhau (100%)** — xác nhận đây là định nghĩa cố định theo field, không phụ thuộc dữ liệu
cầu thủ, đúng thiết kế.

## 3. Verify tính đúng đắn logic của từng field `negative: true`

11 field được đánh dấu negative: `yellow_cards, red_cards, yellow2red_cards, blocked_shots,
offsides, big_chances_missed, poss_losts, fouls, error_lead_to_goal, own_goals, dispossessed`.

Đối chiếu từng field với ý nghĩa bóng đá thực tế — **tất cả đều đúng**, bao gồm cả field ban đầu
nghi ngờ:

- **`blocked_shots`** (nghi ngờ ban đầu: "sút bị chặn" hay "chặn được sút của đối thủ"?) — verify
  bằng cách kiểm tra 1 defender (Tapsoba): field này nằm trong nhóm **`attacking_stat`**, tách biệt
  hoàn toàn với field `blocks` (nằm trong `defending_stat`, ý nghĩa khác). Xác nhận `blocked_shots`
  = "số cú sút của chính cầu thủ này bị chặn" → đúng là negative (sút mà bị chặn là không tốt).

## 4. Phát hiện ban đầu nghi ngờ bug — đã loại trừ sau khi verify kỹ

Phát hiện trận đã kết thúc (Viettel vs Persib, V-League) thiếu 2 field so với trận đang live
(`xg`, `penalty_goals`) khi so sánh cùng 1 cầu thủ Schick ở 2 trận khác nhau.

**Nghi vấn ban đầu:** có thể là bug "mất field sau khi trận kết thúc".

**Đã loại trừ bằng kiểm tra chéo:**
1. Lần so sánh đầu lấy nhầm cầu thủ là thủ môn (`L.Caruso`, position `G`) — không công bằng vì GK
   có bộ field hoàn toàn khác (thêm `saves, punches, good_high_claim...`). Thử lại với defender
   thật (`T.Hiếu`, position `D`) cùng trận — vẫn thiếu `xg`/`penalty_goals`.
2. Verify quyết định: lấy 1 trận Bundesliga khác **đã kết thúc từ trước** (Leverkusen vs
   Paderborn), cùng cầu thủ Schick — **có đầy đủ `xg` và `penalty_goals`**.

**Kết luận: đây không phải bug "live vs finished"** — field `xg` thiếu ở trận V-League là do
**giải đấu/provider** (giải nhỏ hơn không được Opta cung cấp dữ liệu Expected Goals), không liên
quan đến trạng thái trận đấu. Đúng theo pattern đã ghi nhận trước đây (data thiếu ở giải chưa
chính thức/hạng thấp thường do giới hạn provider, không phải bug app).

## 5. Phần chưa verify được: UI "So sánh 2 cầu thủ" (click icon compare trong popup)

Popup player có icon 2 người (compare) ở góc trên phải. Đã thử click qua Playwright nhiều lần với
tọa độ khác nhau nhưng chưa trigger được đúng luồng chọn cầu thủ thứ 2 để xem rõ layout
"so sánh 2 cầu thủ trong 1 trận" trên UI thực tế. Dữ liệu API phía sau (`statistics/arrangement`)
đã verify đúng, nhưng chưa xác nhận trực tiếp UI hiển thị đúng/dịch đúng tên field tiếng Việt khi
ở chế độ so sánh 2 người.

**Đề xuất:** nếu cần verify đầy đủ UI, nên thao tác tay trên trình duyệt thật hoặc cung cấp
selector/flow chính xác hơn, vì automation qua tọa độ pixel không ổn định với overlay động này.

## 6. Bảng tổng hợp

| Hạng mục | Kết quả |
|---|---|
| Route `statistics/arrangement` trả đúng cấu trúc | ✅ |
| `negative_stats` nhất quán giữa các cầu thủ | ✅ |
| Tính đúng logic bóng đá của 11 field negative | ✅ (bao gồm `blocked_shots` đã verify kỹ) |
| Nghi ngờ bug field thiếu live/finished | ✅ đã loại trừ — do giải đấu/provider, không phải bug |
| UI so sánh 2 cầu thủ (click icon compare) | ⬜ chưa verify được qua automation |

## 7. Kết luận

✅ **Phần API/logic của US-7446 đã verify đúng** — cấu trúc response, tính nhất quán và đúng đắn
của `negative_stats` đều chính xác. 1 nghi ngờ bug ban đầu (field thiếu ở trận finished) đã được
điều tra kỹ và xác định không phải bug, chỉ là giới hạn dữ liệu provider cho giải đấu nhỏ.

Chưa verify được phần UI thực tế của chế độ "so sánh 2 cầu thủ" (click icon compare trong popup) —
cần thêm thời gian/hướng dẫn thao tác cụ thể để hoàn thiện.

Chưa đăng Jira — chờ anh duyệt.
