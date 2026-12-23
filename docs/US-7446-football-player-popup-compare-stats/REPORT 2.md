# US-7446 — [API][Football][Match detail] Update so sánh stats từ player pop-up trong & sau trận

**Môi trường:** Staging (`opta-api.uniscore.vn`) và Production (`api.uni-score.com`)
**Ngày test:** 2026-12-08
**Status Jira lúc test:** UAT (SMOKE TEST)
**Phạm vi:** chỉ test API (không đánh giá UI)

## Bối cảnh

Ticket đã có 1 report trước đó (comment 21852, 03/12/2026) kết luận **PASS phần API/logic dữ liệu**: route `statistics/arrangement` trả đúng cấu trúc, `negative_stats` nhất quán giữa các cầu thủ, đúng logic 11 field negative, loại trừ nghi vấn bug "mất field khi trận kết thúc" (do giới hạn provider ở giải nhỏ, không phải bug app).

Report này bổ sung: xác định đúng route API phục vụ luồng "so sánh 2 cầu thủ" từ player pop-up, test trực tiếp bằng request API (không qua UI) trên cả Staging và Production.

## Kết luận: ✅ PASS trên cả Staging và Production

| # | Hạng mục | Kết quả | Trạng thái |
|---|---|---|---|
| 1 | Route API `player-compare/.../vs/player/.../in-match` trên Staging | HTTP 200, cấu trúc đúng | ✅ PASS |
| 2 | Cùng route trên Production | HTTP 200, cấu trúc **giống hệt** Staging | ✅ PASS |
| 3 | So khớp cấu trúc `match_stat`, `position_stats`, `negative_stats` giữa 2 môi trường | Trùng khớp 100% field keys | ✅ PASS |

---

## 1. Route API

```
GET /api/v2/football/player-compare/event/{event_id}/player/{player1_id}/vs/player/{player2_id}/in-match?language=vi
```

Test case: trận **Venezia 2-1 Sassuolo** (Serie A, Vòng 14, đã kết thúc, `event_id=a8qv3rlqlk43r1c`) — Juan Jesus (Venezia) vs Jay Idzes (Sassuolo). Event_id này tồn tại trên cả 2 domain (Staging và Production share chung dữ liệu Opta).

**Gọi trực tiếp route trên cả 2 môi trường:**

```
curl https://opta-api.uniscore.vn/api/v2/football/player-compare/event/a8qv3rlqlk43r1c/player/5z3v0blqop5rq93/vs/player/b44vv3lqeka1rxp/in-match?language=vi
→ HTTP 200

curl https://api.uni-score.com/api/v2/football/player-compare/event/a8qv3rlqlk43r1c/player/5z3v0blqop5rq93/vs/player/b44vv3lqeka1rxp/in-match?language=vi
→ HTTP 200
```

**Cả 2 đều trả cấu trúc đúng:**
```json
"player1Stat": { "player": {"name": "Juan Jesus", "position": "D"}, "statistics": { "match_stat": {"rating": 6.71, "goals": 0, "xg": 0.05}, "position_stats": {"recoveries": 4, "clearances": 4, "duels_won": "4/7"} } },
"player2Stat": { "player": {"name": "Jay Idzes", "position": "D"}, "statistics": { "match_stat": {"rating": 6.58, "goals": 0, "xg": 0}, "position_stats": {"recoveries": 4, "clearances": 12, "duels_won": "3/6"} } }
```

Đã so khớp bằng script: tập field keys trong `match_stat`, `position_stats`, và `negative_stats` **giống hệt 100%** giữa 2 môi trường — xác nhận route API mới đã được deploy nhất quán trên cả Staging và Production.

Response có cấu trúc **giống hệt** route đã test kỹ trong US-7448 (`player1Stat`/`player2Stat`.`statistics` = `{match_stat, position_stats}`, kèm `negative_stats`). Xác nhận: luồng "so sánh 2 cầu thủ" từ player pop-up (US-7446) và tính năng "so sánh player trong/sau trận" (US-7448) dùng **chung 1 route/logic**. Vì US-7448 đã test kỹ và PASS (bao gồm hành vi "rating tô theo thang điểm tuyệt đối" kế thừa từ US-3575, không phải bug), kết luận tương tự áp dụng cho US-7446.

*(Lưu ý: route cũ `event/{id}/player/{p1}/compare/{p2}` vẫn còn tồn tại song song trên Production, cũng trả HTTP 200 — route API mới không thay thế/xoá route cũ, cả 2 cùng hoạt động.)*

## Tổng kết

Route API mới của US-7446 đã được deploy và hoạt động đúng trên **cả Staging lẫn Production**, cấu trúc nhất quán 100% giữa 2 môi trường, và khớp với US-7448 đã PASS trước đó. **Không phát hiện bug.**

**Chưa đăng Jira — chờ anh duyệt.**
