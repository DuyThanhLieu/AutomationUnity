# BUG REPORT — Trang competition Basketball trả 404

**Môi trường:** `https://staging.uniscore.vn` · API `https://opta-api.uniscore.vn`
**Ngày test:** 19/11/2026 · **QA:** Justin Lieu

Phát hiện **2 lỗi độc lập**, thuộc **2 phía khác nhau**. Cần tách thành 2 ticket.

| | Bug A | Bug B |
|---|---|---|
| Tiêu đề | Link competition dùng `stage.id` thay vì `tournament.id` | Giải Spain ACB không có season |
| Phía sửa | **FE (client)** | **BE / data** |
| Phạm vi | 3 giải · 63 trận / 9 ngày | 1 giải |
| Mức độ | Cao — lặp lại mỗi mùa giải có stage | Trung bình — 1 giải chết link |

---

# BUG A — Link competition dùng `stage.id` thay vì `tournament.id`

**Phía sửa: FE** · **Mức độ: Cao**

## Mô tả

Trên trang lịch thi đấu Basketball, các nhóm trận có header 2 dòng (tên giải + tên vòng đấu). Khi bấm vào header này, web dựng URL bằng **`tournament.stage.id`** thay vì **`tournament.id`**, dẫn đến 404.

BE trả dữ liệu đầy đủ và đúng — `tournament.id` nằm sẵn trong cùng một object mà FE đang đọc.

## Các bước tái hiện

1. Mở `https://staging.uniscore.vn/en/basketball?date=2026-11-21`
2. Cuộn tới nhóm trận có header **"NBA – NBA Cup Group Stage"**
3. Bấm vào header đó
4. **Kết quả:** trang 404
5. **Mong đợi:** mở trang competition của NBA

Tái hiện tương tự với:
- `?date=2026-11-19` → header **"BCL / Regular season"**
- `?date=2026-11-21` → header **"NBA G League / Tip-Off Tournament"**

## Nguyên nhân

API `GET /api/v2/basketball/scheduled-events-pagination-v2/{date}/locale/VN/type/all` trả về:

```json
"tournament": {
  "id": "70asdo2eb4t7tmm",                  ← tournament.id — FE PHẢI dùng cái này
  "name": "NBA",                             ← dòng 1 của header
  "slug": "national-basketball-association",
  "season_id": "no03wn1afw2sah5",
  "stage": {
    "id": "ym2xwf8aen4r006",                 ← stage.id — FE ĐANG dùng NHẦM cái này
    "name": "NBA Cup Group Stage",           ← dòng 2 của header
    "key": "nba_cup_group_stage",
    "slug": "nba-cup-group-stage"
  }
}
```

FE render header đúng (lấy `tournament.name` + `stage.name`) nhưng gắn link bằng `stage.id`.

## Bằng chứng

Cùng slug, chỉ khác id — chứng minh lỗi nằm ở việc chọn sai trường:

| URL | id dùng | HTTP |
|---|---|---|
| `/en/basketball/competition/national-basketball-association/ym2xwf8aen4r006` | `stage.id` | **404** |
| `/en/basketball/competition/national-basketball-association/70asdo2eb4t7tmm` | `tournament.id` | **200** |

Đã kiểm chứng thêm: **slug không ảnh hưởng routing**. URL `/competition/xxx-sai-slug/70asdo2eb4t7tmm` vẫn trả 200. Chỉ id quyết định.

Lý do `stage.id` trả 404: endpoint `GET /api/v2/basketball/unique-tournament/{id}` chỉ nhận tournament id. Truyền stage id vào trả `{"code": 2, "data": null}` → trang không có dữ liệu để render.

## Phạm vi ảnh hưởng

Quét 9 ngày (17–25/11/2026), tổng **709 trận**:

| Giải | Vòng đấu hiển thị | `stage.id` (404) | `tournament.id` (200) | Trận | Ngày xuất hiện |
|---|---|---|---|---|---|
| NBA G League | Tip-Off Tournament | `1z88sr8aoybntsd` | `1z88sr8a72gntsd` | 43 | cả 9 ngày |
| NBA | NBA Cup Group Stage | `ym2xwf8aen4r006` | `70asdo2eb4t7tmm` | 12 | 21/11, 25/11 |
| BCL | Regular Season | `mfiws1oagz2sdxd` | `nkb1x26a4xta33u` | 8 | 18/11, 19/11 |

**Tổng: 63 trận hỏng link.**

Phân bố theo ngày:

| Ngày | Tổng trận | Trận có `stage.id ≠ tournament.id` |
|---|---|---|
| 17/11 | 49 | 6 |
| 18/11 | 95 | 9 |
| 19/11 | 103 | 9 |
| 20/11 | 49 | 2 |
| 21/11 | 91 | 18 |
| 22/11 | 93 | 6 |
| 23/11 | 69 | 6 |
| 24/11 | 55 | 1 |
| 25/11 | 105 | 6 |

**Quy luật:** mọi trận có `stage.id ≠ tournament.id` đều sinh link 404. Lỗi không phụ thuộc tên stage — "NBA Cup Group Stage", "Tip-Off Tournament" hay "Regular Season" đều hỏng như nhau.

Đây là lỗi **lặp lại theo mùa giải**: mỗi khi giải bước vào vòng đấu có stage riêng, link lại hỏng.

## Đề xuất sửa

FE dùng `tournament.id` khi dựng URL competition. Nếu cần giữ ngữ cảnh stage, truyền qua query param hoặc anchor — không thay thế id chính.

```
❌ /en/basketball/competition/{tournament.slug}/{tournament.stage.id}
✅ /en/basketball/competition/{tournament.slug}/{tournament.id}
```

## Lưu ý khi debug

`stage.id` của BCL là `mfiws1oagz2sdxd`, còn `tournament.id` của EuroLeague là `mfiws1oal5uztg4` — **trùng 7 ký tự đầu `mfiws1o`** nhưng là 2 id khác nhau. Đọc lướt dễ tưởng BCL trỏ nhầm sang EuroLeague; thực tế không phải.

---

# BUG B — Giải Spain ACB không có season, link 404

**Phía sửa: BE / data** · **Mức độ: Trung bình**

## Mô tả

Giải **Spain ACB** được API `top-leagues` trả về nên hiển thị trong sidebar "Top Leagues" của trang Basketball. Nhưng khi bấm vào, trang trả 404 vì BE **không cấp season nào** cho giải này.

FE xử lý đúng hoàn toàn — lấy đúng `tournament.id`, dựng đúng URL, gọi đúng API. Vấn đề nằm ở dữ liệu BE tự mâu thuẫn.

## Các bước tái hiện

1. Mở `https://staging.uniscore.vn/en/basketball`
2. Trong sidebar **Top Leagues**, bấm **Spain ACB**
3. **Kết quả:** trang 404
4. **Mong đợi:** mở trang competition của Spain ACB

## Trace — chuỗi dữ liệu đứt ở đâu

### Bước 1 — `top-leagues` đưa Spain ACB vào sidebar

```
GET /api/v2/basketball/competition/top-leagues
→ { "id": "y3d7s6talepm560", "name": "Spain ACB" }     ✅ BE bảo FE hiển thị
```

### Bước 2 — `unique-tournament` xác nhận giải tồn tại

```
GET /api/v2/basketball/unique-tournament/y3d7s6talepm560
→ code: 3
  { "id": "y3d7s6talepm560", "name": "Spain ACB League",
    "short_name": "Spain ACB", "type": 1,
    "country": { "id": "qhd9ut9nbetxee9", "name": "Spain" } }   ✅ có dữ liệu
```

### Bước 3 — `seasons` ĐỨT ở đây

```
GET /api/v2/basketball/unique-tournament/y3d7s6talepm560/seasons
→ { "code": 2, "error_code": 0, "message": "Success", "data": null }   ❌
```

Trang competition cần season để render → `data: null` → 404.

### Ý nghĩa của `code`

Đối chiếu để xác định `code: 2` nghĩa là gì:

| Gọi | code | data |
|---|---|---|
| `seasons` của LBA | **1** | 7 season |
| `seasons` của ABA League | **1** | 6 season |
| `seasons` của **Spain ACB** | **2** | **null** |
| `seasons` của **id bịa đặt** `zzzz999fake0000` | **2** | **null** |

`code: 1` = có dữ liệu · `code: 2` = không có dữ liệu.

**Spain ACB trả về đúng y hệt một id không tồn tại.** Ở endpoint `seasons`, BE coi giải này như chưa từng có.

### Bước 4 — mọi endpoint phụ đều trống

| Endpoint | code | data |
|---|---|---|
| `unique-tournament/{id}` | 3 | ✅ CÓ |
| `unique-tournament/{id}/seasons` | 2 | ❌ null |
| `unique-tournament/{id}/standings` | — | ❌ null |
| `unique-tournament/{id}/info` | — | ❌ null |

### Bước 5 — không có trận đấu nào

Quét lịch thi đấu **14 ngày (10–24/11/2026)**: **0 trận** thuộc Spain ACB.

Giải này **hoàn toàn trống dữ liệu** — chỉ còn mỗi bản ghi tên giải ở bước 2.

## Bằng chứng — tương quan 1-1

Quét toàn bộ **10 giải** trong `top-leagues`, đối chiếu số season với HTTP status:

| Giải | id | Số season | Web |
|---|---|---|---|
| NBA | `70asdo2eb4t7tmm` | 81 | ✅ 200 |
| EuroLeague | `mfiws1oal5uztg4` | 8 | ✅ 200 |
| WNBA | `3hc6ro10bou3bmq` | 7 | ✅ 200 |
| NBA G League | `1z88sr8a72gntsd` | 7 | ✅ 200 |
| **Spain ACB** | **`y3d7s6talepm560`** | **0** | **❌ 404** |
| LBA | `a5ey1tdrb1u97f7` | 7 | ✅ 200 |
| BSL | `aa804s0ubxpp4sj` | 8 | ✅ 200 |
| CBA | `qhd9ut9nbetxee9` | 32 | ✅ 200 |
| ABA League | `s5ofw49a8nt1anu` | 6 | ✅ 200 |
| NBL | `als40sp4b8uwd8j` | 10 | ✅ 200 |

**Đúng 1 giải có 0 season, và đúng giải đó 404.** 9 giải còn lại đều có season và đều 200. Tương quan tuyệt đối.

Đã loại trừ khả năng lỗi slug: link do chính web tự sinh (`/competition/spain-acb-league/y3d7s6talepm560`) cũng 404.

## Production cũng dính lỗi

Không phải vấn đề riêng staging:

| | Staging | Production |
|---|---|---|
| `top-leagues` có Spain ACB | ✅ có | ✅ có |
| `seasons` | `code: 2`, null | `code: 2`, null |
| Web | **404** | **302 → 404** |

Production redirect rồi vẫn 404. Người dùng thật đang gặp lỗi này.

## Đề xuất sửa

Chọn một trong hai:
1. **Bổ sung season** cho Spain ACB (nếu giải này đang hoạt động — Liga ACB là giải VĐQG Tây Ban Nha, mùa 2026-27 đang diễn ra)
2. **Loại khỏi `top-leagues`** (nếu chưa kịp import dữ liệu)

Không nên để BE vừa quảng bá một giải trong danh sách, vừa không cấp dữ liệu để mở nó.

**Nên thêm ràng buộc:** `top-leagues` chỉ trả về giải có ≥1 season. Như vậy lỗi cùng loại sẽ không tái diễn với giải khác.

---

## Vấn đề phụ 1 — một id dùng cho 3 thực thể khác nhau

Phát hiện trong lúc trace. Id `qhd9ut9nbetxee9` đang đại diện cho **3 thứ hoàn toàn khác nhau**:

| Ngữ cảnh | Trả về |
|---|---|
| `top-leagues` | `{"id": "qhd9ut9nbetxee9", "name": "CBA"}` — giải Trung Quốc |
| `categories` | `{"id": "qhd9ut9nbetxee9", "name": "Spain"}` — quốc gia Tây Ban Nha |
| `country` của Spain ACB | `{"id": "qhd9ut9nbetxee9", "name": "Spain"}` |
| `unique-tournament/qhd9ut9nbetxee9` | `"Chinese Basketball Association"`, country = China |

Gọi `unique-tournament` với id này trả về **CBA (Trung Quốc)**, dù chính id đó đang được dùng làm country id của **Tây Ban Nha**.

Không gây lỗi trực tiếp hiện tại (vì competition và category dùng endpoint khác nhau), nhưng là **nguồn bug tiềm ẩn** nếu sau này có chỗ nào tra id mà không phân biệt loại thực thể. Nên dùng namespace riêng cho từng loại id.

## Vấn đề phụ 2 — tên giải bất nhất

Cùng id `y3d7s6talepm560` nhưng 2 API trả 2 tên khác nhau:

| API | `name` |
|---|---|
| `top-leagues` | `"Spain ACB"` |
| `unique-tournament` | `"Spain ACB League"` (kèm `short_name: "Spain ACB"`) |

Nên thống nhất luôn khi sửa.

---

# Phụ lục — Phân biệt 2 bug

Hai lỗi dễ bị gộp nhầm vì cùng biểu hiện 404, nhưng bản chất khác hẳn:

| | Bug A | Bug B |
|---|---|---|
| **BE trả dữ liệu** | ✅ Đúng, đủ (`tournament.id` có sẵn) | ❌ Thiếu season |
| **FE xử lý** | ❌ Lấy nhầm `stage.id` | ✅ Đúng hoàn toàn |
| **Nguồn API** | `scheduled-events-pagination-v2` | `top-leagues` |
| **Vị trí trên web** | Header nhóm trận trong lịch | Sidebar "Top Leagues" |
| **Phạm vi** | 3 giải · 63 trận / 9 ngày | 1 giải · cả staging lẫn production |
| **Phía sửa** | **FE** | **BE / data** |

Nếu gộp chung và giao hết cho FE, Bug B sẽ không bao giờ sửa được — FE không thể tự sinh ra season.

## Lệnh kiểm chứng nhanh

```bash
# BUG A — so sánh stage.id vs tournament.id
curl -s -o /dev/null -w '%{http_code}\n' \
  "https://staging.uniscore.vn/en/basketball/competition/national-basketball-association/ym2xwf8aen4r006"  # 404
curl -s -o /dev/null -w '%{http_code}\n' \
  "https://staging.uniscore.vn/en/basketball/competition/national-basketball-association/70asdo2eb4t7tmm"  # 200

# BUG A — xem nguồn dữ liệu
curl -s "https://opta-api.uniscore.vn/api/v2/basketball/scheduled-events-pagination-v2/2026-11-21/locale/VN/type/all?page=1&language=en" \
  | python3 -c "import json,sys; [print(e['tournament']['id'], '|', e['tournament']['stage']['id'], '|', e['tournament']['name'], '-', e['tournament']['stage']['name']) for e in json.load(sys.stdin)['data']['events'] if e.get('tournament',{}).get('stage',{}).get('id') != e.get('tournament',{}).get('id')]"

# BUG B — Spain ACB không có season
curl -s "https://opta-api.uniscore.vn/api/v2/basketball/unique-tournament/y3d7s6talepm560/seasons?language=en"
# => {"code":2,"error_code":0,"message":"Success","data":null}
```
