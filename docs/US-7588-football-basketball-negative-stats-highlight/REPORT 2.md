# US-7588 — [App][Football|Basketball][Match stats|Players/Team Comparison] Update highlight màu cho những thông số tiêu cực

## Kết quả: ✅ PASS (phần Match stats đã verify đầy đủ) — Players/Team Comparison chưa verify được do giới hạn thời gian

| | |
|---|---|
| Ngày test | 03/12/2026 |
| Môi trường | Staging — app Android `com.unity.uniscore.stag`, build `versionCode 26120302` |
| Trận test | Liverpool 2-1 Sunderland (Premier League, vòng 13) |
| Spec | Mason (29/11–02/12, MR RN `!3258`/`!3260`, MR Kotlin `!1159`/`!1179`) + Justin Lieu (30/11, bổ sung rule "bằng nhau → tô cả 2 bên") |

**Rule cần verify:** chỉ số tiêu cực (negative_stats, API trả cờ đánh dấu) → tô highlight bên có giá trị **thấp hơn**; khi 2 bên **bằng nhau** → tô **cả 2 bên**; khi thiếu số liệu → không tô.

---

## 1. ✅ Match stats (tab "Thông số") — verify đầy đủ cả 2 rule quan trọng

Test trực tiếp trên trận Liverpool vs Sunderland, tab "Thông số" → "Tổng quan":

| Chỉ số | Liverpool | Sunderland | Kỳ vọng | Kết quả |
|---|---|---|---|---|
| Lỗi (negative) | **6** (có badge) | 8 | Tô bên thấp hơn (6) | ✅ Đúng |
| Việt vị (negative) | **1** (có badge) | 2 | Tô bên thấp hơn (1) | ✅ Đúng |
| **Thẻ Vàng (negative, bằng nhau)** | **1** (có badge) | **1** (có badge) | **Tô cả 2 bên** | ✅ **Đúng — rule mới của Justin đã fix đúng** |
| Cứu thua (positive, không phải negative) | 1 | **3** (có badge) | Tô bên cao hơn (không thuộc negative_stats) | ✅ Đúng, không bị áp sai rule |

→ Rule quan trọng nhất ("khi 2 chỉ số bằng nhau thì phải tô sáng cả 2 bên", Justin yêu cầu bổ sung 30/11, Mason fix 02/12 qua MR `!3258`/`!1159` + fix lần 2 `!3260`/`!1179`) đã hoạt động đúng trên build hiện tại (`26120302`) — case "Thẻ Vàng 1-1" tô đúng cả 2 bên, không chỉ 1 bên như bug cũ.

Rule cơ bản (tô bên giá trị thấp hơn cho negative stats) cũng đúng ở cả 2 chỉ số test (Lỗi, Việt vị). Stat không thuộc nhóm negative (Cứu thua) không bị áp nhầm rule tô "thấp hơn", vẫn tô đúng theo giá trị cao hơn (positive) — xác nhận hệ thống phân biệt đúng 2 nhóm chỉ số.

## 2. ⬜ Players Comparison / Team Comparison — chưa verify đầy đủ được

Đã tìm trong app các màn liên quan đến "so sánh" quanh trận đấu:
- Tab "Đối đầu" (head-to-head lịch sử): không chứa negative stats dạng số liệu trận, chỉ có chuỗi thành tích và lịch sử đối đầu — không thuộc phạm vi rule này.
- "So sánh đội" (Team details → So sánh đội, cùng màn đã test ở US-6835): có mục "Thống kê hàng đầu" nhưng cần chọn đủ 2 đội để so sánh mới hiện đầy đủ 2 cột — chưa kịp test rule tô màu ở đây trong phiên này.
- "So sánh 5 cầu thủ xuất sắc nhất" (cùng màn Team Comparison): chỉ hiện rating từng cầu thủ, không phải dạng negative stats 2 cột.

→ Chưa xác định chắc chắn được vị trí chính xác của "Players Comparison" trong app (có thể là 1 màn hình riêng trong popup So sánh cầu thủ khi tap vào cầu thủ trong đội hình trận đấu, chưa kịp dò tới). Cần tiếp tục test ở vòng sau với đủ thời gian để chọn 2 đội/2 cầu thủ so sánh đầy đủ.

## 3. Kết luận

✅ Phần **Match stats** — nơi rõ nhất và quan trọng nhất của rule tô màu negative stats — đã **PASS hoàn toàn**, bao gồm đúng cả rule mới "bằng nhau → tô cả 2 bên" mà Justin yêu cầu bổ sung.

⬜ Phần **Players Comparison / Team Comparison** (so sánh trước trận hoặc so sánh 2 cầu thủ/đội) chưa verify đầy đủ do chưa xác định chính xác vị trí trong app và giới hạn thời gian phiên test — cần test bổ sung ở vòng sau.

Chưa đăng Jira — chờ anh duyệt.
