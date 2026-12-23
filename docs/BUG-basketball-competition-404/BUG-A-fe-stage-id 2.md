# [BUG][FE][Web] Link competition Basketball dùng `stage.id` thay vì `tournament.id` → 404

**Môi trường:** `https://staging.uniscore.vn` · API `https://opta-api.uniscore.vn`
**Ngày test:** 19/11/2026 · **QA:** Justin Lieu
**Phía sửa:** FE (client) · **Mức độ:** Cao
**Phạm vi:** 3 giải · 63 trận trong 9 ngày khảo sát

---

## 1. Mô tả

Trên trang lịch thi đấu Basketball, các nhóm trận thuộc giải có vòng đấu riêng hiển thị header 2 dòng:

```
NBA                      ← tournament.name
NBA Cup Group Stage      ← tournament.stage.name
```

Khi bấm vào header này, web dựng URL bằng **`tournament.stage.id`** thay vì **`tournament.id`** → trang trả **404**.

BE trả dữ liệu đầy đủ và đúng: `tournament.id` nằm sẵn trong cùng object mà FE đang đọc để render header.

---

## 2. Các bước tái hiện

1. Mở `https://staging.uniscore.vn/en/basketball?date=2026-11-21`
2. Cuộn tới nhóm trận có header **"NBA – NBA Cup Group Stage"**
3. Bấm vào header đó
4. **Thực tế:** trang 404
5. **Mong đợi:** mở trang competition của NBA

**Tái hiện tương tự:**

| URL lịch | Header nhóm trận |
|---|---|
| `?date=2026-11-19` | **BCL / Regular season** |
| `?date=2026-11-21` | **NBA G League / Tip-Off Tournament** |
| `?date=2026-11-21` | **NBA / NBA Cup Group Stage** |

---

## 3. Nguyên nhân

API `GET /api/v2/basketball/scheduled-events-pagination-v2/{date}/locale/VN/type/all` trả về:

```json
"tournament": {
  "id": "70asdo2eb4t7tmm",                   ← tournament.id — FE PHẢI dùng cái này
  "name": "NBA",                              ← dòng 1 của header
  "slug": "national-basketball-association",
  "season_id": "no03wn1afw2sah5",
  "stage": {
    "id": "ym2xwf8aen4r006",                  ← stage.id — FE ĐANG dùng NHẦM
    "name": "NBA Cup Group Stage",            ← dòng 2 của header
    "key": "nba_cup_group_stage",
    "slug": "nba-cup-group-stage"
  }
}
```

FE render header đúng (ghép `tournament.name` + `stage.name`) nhưng gắn link bằng `stage.id`.

**Vì sao `stage.id` trả 404:** endpoint `GET /api/v2/basketball/unique-tournament/{id}` chỉ nhận tournament id. Truyền stage id vào trả `{"code": 2, "data": null}` → trang không có dữ liệu để render.

---

## 4. Bằng chứng

Cùng slug, chỉ khác id — chứng minh lỗi nằm ở việc chọn sai trường:

| URL | id dùng | HTTP |
|---|---|---|
| `/en/basketball/competition/national-basketball-association/ym2xwf8aen4r006` | `stage.id` | **404** |
| `/en/basketball/competition/national-basketball-association/70asdo2eb4t7tmm` | `tournament.id` | **200** |

**Đã loại trừ lỗi slug:** URL `/competition/xxx-sai-slug/70asdo2eb4t7tmm` vẫn trả **200**. Routing chỉ phụ thuộc id, không phụ thuộc slug.

---

## 5. Phạm vi ảnh hưởng

Quét 9 ngày (17–25/11/2026), tổng **709 trận**:

### Các giải bị ảnh hưởng

| Giải | Vòng đấu hiển thị | `stage.id` (404) | `tournament.id` (200) | Trận | Ngày xuất hiện |
|---|---|---|---|---|---|
| NBA G League | Tip-Off Tournament | `1z88sr8aoybntsd` | `1z88sr8a72gntsd` | 43 | cả 9 ngày |
| NBA | NBA Cup Group Stage | `ym2xwf8aen4r006` | `70asdo2eb4t7tmm` | 12 | 21/11, 25/11 |
| BCL | Regular Season | `mfiws1oagz2sdxd` | `nkb1x26a4xta33u` | 8 | 18/11, 19/11 |

**Tổng: 63 trận hỏng link.** Cả 3 `stage.id` đều 404, cả 3 `tournament.id` tương ứng đều 200.

### Phân bố theo ngày

| Ngày | Tổng trận | Trận có `stage.id ≠ tournament.id` |
|---|---|---|
| 17/11 | 49 | 6 |
| 18/11 | 95 | 9 |
| 19/11 | 103 | 9 |
| 20/11 | 49 | 2 |
| 21/11 | 91 | **18** |
| 22/11 | 93 | 6 |
| 23/11 | 69 | 6 |
| 24/11 | 55 | 1 |
| 25/11 | 105 | 6 |

### Quy luật

**Mọi trận có `stage.id ≠ tournament.id` đều sinh link 404.**

Lỗi không phụ thuộc tên stage — "NBA Cup Group Stage", "Tip-Off Tournament" hay "Regular Season" đều hỏng như nhau. Đây là lỗi **lặp lại theo mùa giải**: mỗi khi giải bước vào vòng đấu có stage riêng, link lại hỏng.

---

## 6. Đề xuất sửa

FE dùng `tournament.id` khi dựng URL competition:

```diff
- /en/basketball/competition/{tournament.slug}/{tournament.stage.id}
+ /en/basketball/competition/{tournament.slug}/{tournament.id}
```

Nếu cần giữ ngữ cảnh stage (ví dụ để mở đúng tab vòng đấu), truyền qua query param hoặc anchor — **không thay thế id chính**:

```
/en/basketball/competition/national-basketball-association/70asdo2eb4t7tmm?stage=nba-cup-group-stage
```

---

## 7. Lưu ý khi debug

`stage.id` của BCL là `mfiws1oagz2sdxd`, còn `tournament.id` của EuroLeague là `mfiws1oal5uztg4` — **trùng 7 ký tự đầu `mfiws1o`** nhưng là 2 id khác nhau.

Đọc lướt dễ tưởng BCL đang trỏ nhầm sang EuroLeague; thực tế không phải — đây vẫn là lỗi lấy nhầm `stage.id` của chính BCL.

---

## 8. Lệnh kiểm chứng nhanh

```bash
# So sánh stage.id vs tournament.id (cùng slug)
curl -s -o /dev/null -w 'stage.id      -> %{http_code}\n' \
  "https://staging.uniscore.vn/en/basketball/competition/national-basketball-association/ym2xwf8aen4r006"
curl -s -o /dev/null -w 'tournament.id -> %{http_code}\n' \
  "https://staging.uniscore.vn/en/basketball/competition/national-basketball-association/70asdo2eb4t7tmm"

# Liệt kê mọi trận có stage.id khác tournament.id trong 1 ngày
curl -s "https://opta-api.uniscore.vn/api/v2/basketball/scheduled-events-pagination-v2/2026-11-21/locale/VN/type/all?page=1&language=en" \
 | python3 -c "
import json,sys
for e in json.load(sys.stdin)['data']['events']:
    t=e.get('tournament') or {}; st=t.get('stage') or {}
    if st.get('id') and st['id']!=t.get('id'):
        print(f\"{t['name']} - {st['name']}  | tournament={t['id']}  stage={st['id']}\")
"
```
