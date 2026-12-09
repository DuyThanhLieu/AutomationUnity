# US-6712 — [API][Tennis][Player details] Ranking tab

**Môi trường:** Production (`api.uni-score.com`)
**Ngày test:** 2026-12-08
**Phạm vi:** UAT API trên Production, tiếp nối report Staging đã PASS (comment 21853, 03/12/2026, 11 mục chi tiết)

## Kết luận: ✅ PASS — toàn bộ 10 mục verify khớp đúng Staging

**Route:** `GET /tennis/player/{ref_id}/rankings?type=official&offset=0&limit=50`
**Test case:** Jannik Sinner (`cq0af5j9h73n31c`) + Elena Rybakina (`ykcv47jetdan1xj`)

| # | Hạng mục | Kết quả Production | Trạng thái |
|---|---|---|---|
| 1 | Response cơ bản khớp docs | Zverev #1 (10350đ), Sinner #2 (7950đ), `player.index:1` đúng | ✅ PASS |
| 2 | `types[]` đủ 3 phần tử, đúng thứ tự/available | `official(true) → live(false) → utr(false)` | ✅ PASS |
| 3 | `type=live`/`type=utr` chưa có data | `pub_time:null, total:0, player:null, items:[]` | ✅ PASS |
| 4 | Validate query param (5 case) | type lạ→official, offset âm→0, limit≤0→50, limit>100→100, format sai→default | ✅ PASS (5/5) |
| 5 | Player không tồn tại | `code:2, data:null` | ✅ PASS |
| 6 | `offset` vượt `total` | `items:[]`, không lỗi, offset giữ nguyên | ✅ PASS |
| 7 | Đồng hạng (rank trùng) | 53 nhóm đồng hạng trên 1498 dòng ATP | ✅ PASS |
| 8 | Null-handling `rank_change`/`points_change`/`age` | rank_change 0/1498 null, points_change 23/1498 null, age 23/1498 null | ✅ PASS |
| 9 | System tự động theo giới tính | Sinner→ATP, Rybakina→WTA (index:0, rank:1) | ✅ PASS |
| 10 | Giới hạn nguồn dữ liệu (live/utr) | Vẫn chưa có — đã xác nhận trước là giới hạn provider, không phải bug | ✅ PASS (đã biết trước) |

---

## 1. Response cơ bản

```
GET /tennis/player/cq0af5j9h73n31c/rankings?type=official&offset=0&limit=50
```

```json
"items": [
  {"rank":1,"points":10350,"team":{"name":"Alexander Zverev"}},
  {"rank":2,"points":7950,"team":{"name":"Jannik Sinner"}},
  {"rank":3,"points":7600,"team":{"name":"Carlos Alcaraz Garfia"}}
],
"player": {"index":1,"rank":2,"points":7950}
```

`total: 1498`. Khớp chính xác thứ tự/giá trị đã ghi trong report Staging.

## 2. types[] và sub-tab live/utr

```json
"types": [
  {"type":"official","system":"ATP","available":true},
  {"type":"live","system":"ATP","available":false},
  {"type":"utr","system":"UTR","available":false}
]
```

```
type=live → {"pub_time":null,"total":0,"player":null,"items":[]}
type=utr  → {"pub_time":null,"total":0,"player":null,"items":[]}
```

Đúng 100% hành vi Staging.

## 3. Validate query param

| Input | Kết quả Production | Đúng spec? |
|---|---|---|
| `type=xyzinvalid` | Hiểu là `official` (total=1498) | ✅ |
| `offset=-5` | `offset: 0` | ✅ |
| `limit=0` | `limit: 50` | ✅ |
| `limit=500` | `limit: 100`, trả đúng 100 items | ✅ |
| `offset=abc&limit=xyz` | `offset: 0, limit: 50` | ✅ |

## 4. Player không tồn tại / offset vượt total

```
player/invalid_id_xyz123/rankings → {"code":2,"data":null,"message":""}
offset=2000 (total=1498) → items:[] (offset giữ nguyên 2000)
```

## 5. Đồng hạng + null-handling (quét toàn bộ 1498 dòng ATP)

```
Same-rank groups: 53 (vd rank 935: Markus Malaszszak & Yuki Mochizuki)
rank_change null: 0/1498
points_change null: 23/1498
age null: 23/1498
```

Tỷ lệ và hành vi tương đương report Staging (45 nhóm/1487 dòng — số dòng/nhóm khác nhẹ do bảng xếp hạng cập nhật liên tục theo thời gian, không phải sai lệch logic).

## 6. System tự động theo giới tính

```
Sinner (nam) → system: ATP
Rybakina (nữ) → system: WTA, player.index:0, rank:1 (đúng #1 WTA)
```

## Lưu ý phụ (không thuộc phạm vi bug của ticket này)

Khi tra cứu Rybakina qua search, phát hiện cùng pattern entity `(Srl)` đã ghi nhận ở US-7886 (`E.Rybakina (Srl)` xuất hiện song song `E.Rybakina` thật) — xác nhận đây là vấn đề chung của search tennis, không liên quan logic route Ranking.

## Tổng kết

Toàn bộ 10 mục đã verify trên Production đều khớp đúng kết quả Staging: response cơ bản, types[], validate query param, xử lý player không tồn tại/offset vượt total, đồng hạng, null-handling, và tự động chọn system theo giới tính. Giới hạn live/utr vẫn do thiếu nguồn dữ liệu provider — đã xác nhận trước, không phải bug. **Không phát hiện bug trên Production.**

**Chưa đăng Jira — chờ anh duyệt.**
