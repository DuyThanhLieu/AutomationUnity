# UTD-1411 — [API][Basketball][Search] Dịch tên đội/giải lấy từ index cũ như uni-football-api

**Môi trường:** Production (`api.uni-score.com`)
**Ngày test:** 2026-12-08
**Phạm vi:** UAT API trên Production, test đúng Search API (lần test trước — comment 22164 — test nhầm endpoint `relevant-matches`, kết luận PARTIAL vì chưa xác minh được logic dịch tại Search).

**Route:** `GET /api/v2/search/all?q=<keyword>&sport=basketball&language=vi`

## Kết luận: 🔴 FAIL — tên đội/giải bóng rổ vẫn KHÔNG được dịch ở Search trên Production, trong khi bóng đá dịch đúng

| Keyword | Môn | Tên trả về (`language=vi`) | Country (nested, có dịch) | Trạng thái |
|---|---|---|---|---|
| Vietnam | Basketball | `Vietnam`, `Vietnam U16` | `Việt Nam` ✅ | 🔴 FAIL — tên đội không dịch |
| Vietnam | Football | `Việt Nam`, `U22 Việt Nam` | `Việt Nam` ✅ | ✅ PASS (baseline đối chứng) |
| Thailand | Basketball | `Thailand`, `Thailand (W)` | `Thái Lan` ✅ | 🔴 FAIL |
| China | Basketball | `China`, `China 2` | `Trung Quốc` ✅ | 🔴 FAIL |
| Philippines | Basketball | `Philippines` | `Philippines` (không có bản dịch TV nên giữ nguyên — không tính) | — |

## Chi tiết

```
GET /api/v2/search/all?q=Vietnam&sport=basketball&language=vi
→ {"name": "Vietnam", "country": {"name": "Việt Nam"}}   ← tên đội KHÔNG dịch

GET /api/v2/search/all?q=Vietnam&sport=football&language=vi
→ {"name": "Việt Nam", "country": {"name": "Việt Nam"}}  ← tên đội dịch đúng
```

Cùng 1 request pattern (`search/all`, cùng `language=vi`), cùng 1 loại entity (đội tuyển quốc gia), nhưng bóng rổ không áp dụng dịch tên entity trong khi bóng đá áp dụng đúng. Field `country` (nested) ở cả 2 môn đều dịch đúng — cho thấy pipeline dịch chung vẫn hoạt động, chỉ riêng phần tên đội/giải bóng rổ (`basketball_competitors`/`basketball_competitions`) chưa được áp dụng logic đọc từ index cũ như spec yêu cầu.

Đối chứng thêm 2 keyword khác (Thailand, China) cho kết quả nhất quán — tên đội bóng rổ luôn giữ nguyên gốc tiếng Anh dù `country` dịch đúng, xác nhận đây là lỗi hệ thống chứ không phải trường hợp đơn lẻ.

## Tổng kết

Search API trên Production chưa áp dụng logic dịch tên đội/giải bóng rổ từ index cũ (`basketball_competitors.locale`, `basketball_competitions.locale`) như spec ticket yêu cầu — tên đội/giải bóng rổ vẫn hiển thị tiếng Anh gốc dù có bản dịch tiếng Việt tồn tại (xác nhận qua field `country` cùng request). Bóng đá hoạt động đúng, dùng làm baseline đối chứng.

**Chưa đăng Jira — chờ anh duyệt.**
