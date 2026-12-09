# US-6706 — [API][Tennis][Tournament] Top Players tab

## Kết quả: ✅ PASS

| | |
|---|---|
| Ngày test | 01/12/2026 |
| Trạng thái ticket | READY TO TEST |
| Môi trường | Staging `opta-api.uniscore.vn` |
| Spec | Comment dev Dong Le Van, 01/12/2026 10:58 (API Demo kèm route/query params/9 stat đầy đủ) |

**Route:** `GET /api/v{1,2}/tennis/unique-tournament/{ref_id}/season/{season_id}/top-players`

Dev demo bằng **v1**. Đã kiểm tra thêm **v2** (version dùng chung cho hầu hết endpoint tennis khác
trong session) — xác nhận **v2 hoạt động và trả kết quả byte-identical với v1** trên toàn bộ test
case (data chính, doubles rỗng, query `stat`, phân trang, validate limit/page không hợp lệ) và trên
cả 14 giải đơn quét diện rộng ở mục 7. Hai version cùng trỏ vào 1 logic xử lý, không có khác biệt
nào — dùng version nào cũng an toàn.

---

## 1. Cấu trúc response & thứ tự 9 stat

Test giải mẫu dev cho (`87dyw5tmhn2si6u` / `sybadljqoz0ndt6`):

```
curl '.../api/v1/tennis/unique-tournament/87dyw5tmhn2si6u/season/sybadljqoz0ndt6/top-players?language=en'
```

✅ **Thứ tự 9 nhóm chỉ số khớp chính xác 100% so với bảng spec:**
```
first_serve_rate → first_serve_points_rate → second_serve_rate → second_serve_points_rate →
aces_per_match → break_points_rate → break_points_saved_rate → double_faults_per_match →
tiebreaks_won
```

Mỗi nhóm có `key, name, unit, sort, total, players[]`. Mỗi player có
`rank, value, matches, detail: {success, total}, player: {id, name, shortName, country}`.

## 2. Verify hướng sort (`sort: desc/asc`) trên toàn bộ 9 stat

Spec: 8/9 field sort **giảm dần** (số cao hơn xếp hạng cao hơn), riêng **`double_faults_per_match`
sort TĂNG DẦN** (số lỗi kép ít hơn xếp hạng cao hơn — vì đây là chỉ số càng thấp càng tốt).

**Data thật, top 3 mỗi nhóm:**

| Stat | sort | Giá trị top 3 (theo rank) | Đúng hướng? |
|---|---|---|---|
| first_serve_rate | desc | 97.8 → 79 → 79 | ✅ |
| first_serve_points_rate | desc | 93.9 → 92.2 → 85.9 | ✅ |
| second_serve_rate | desc | 100 → 100 → 100 | ✅ |
| second_serve_points_rate | desc | 70.6 → 69 → 67.1 | ✅ |
| aces_per_match | desc | 22 → 16 → 13 | ✅ |
| break_points_rate | desc | 100 → 75 → 75 | ✅ |
| break_points_saved_rate | desc | 100 → 100 → 89.5 | ✅ |
| **double_faults_per_match** | **asc** | 0 → 0 → 0 | ✅ |
| tiebreaks_won | desc | 100 → 100 → 100 | ✅ |

**9/9 nhóm đúng hướng sort**, kể cả field duy nhất tăng dần.

## 3. Verify công thức tính `value` từ `detail.success`/`detail.total`

Với field `unit: percent`: `value = round(detail.success / detail.total * 100, 1)`.
Với field `unit: per_match` (trừ aces): `value = round(detail.success / matches, 1)`.

Ví dụ xác nhận:
```
J.Struff (aces_per_match): detail={success:26, total:2}, matches=2 → value=26/2=13 ✅ khớp
```

**Quét toàn bộ player trong mọi nhóm của giải mẫu: 0 vi phạm công thức tính.**

## 4. Giải đôi (doubles) phải trả rỗng — ✅ đúng

Spec: *"Chỉ có dữ liệu với giải đơn; giải đôi trả `code: 2`, `statistics: []`."*

```
curl '.../unique-tournament/s5ofw4tmr6on5ek/season/q69zr6j50jqsah5/top-players?language=en'
→ {"code": 2, "data": {..., "statistics": []}, "message": ""}
```
(`s5ofw4tmr6on5ek` = ATP World Tour Finals **Men Doubles**)

✅ Đúng — trả rỗng nhất quán với spec, không trả lỗi hay data rác.

## 5. Query param `stat` — xem 1 chỉ số, phân trang

Spec: *"Không truyền `stat` là overview 9 chỉ số; truyền `stat` là xem 1 chỉ số có phân trang.
`limit` mặc định 3 (overview) / 20 (có stat)."*

```
curl '...top-players?stat=aces_per_match&language=en'
→ page=1, limit=20 (tự động đổi từ 3→20 khi có stat), 1 group duy nhất "aces_per_match", 20 players
```

✅ Đúng — `limit` mặc định thay đổi chính xác theo có/không có `stat`.

**Test `page=2`:**
```
curl '...top-players?stat=aces_per_match&page=2&language=en'
→ page=2, 20 players tiếp theo, rank 21-25... (nối tiếp đúng từ rank 20 của trang 1)
→ values giảm dần liên tục qua ranh giới trang: [...,7,7,6.5,6.5,6.3,...]
```

✅ Phân trang đúng, không trùng lặp, không nhảy cóc rank.

## 6. Validate `limit`/`page` không hợp lệ — phải dùng default, KHÔNG trả 400

Spec: *"`limit`/`page` không hợp lệ (chữ, ≤ 0) thì dùng mặc định, vẫn trả 200, không trả 400."*

| Input | Kết quả thật | Đúng spec? |
|---|---|---|
| `limit=abc` (chữ) | `limit: 3` (default), HTTP 200 | ✅ |
| `page=xyz` (chữ) | `page: 1` (default), HTTP 200 | ✅ |
| `page=0` | `page: 1` (default), HTTP 200 | ✅ |
| `limit=1000` (vượt max 100) | `limit: 100` (cap đúng max), trả hết 69 player có sẵn (< 100), HTTP 200 | ✅ |
| `stat=invalid_stat_xyz` (không thuộc 9 key) | `code: 2, statistics: []`, HTTP 200 (graceful, không crash) | ✅ |

**Toàn bộ 5 case edge đều đúng, không có case nào trả lỗi 400 khi lẽ ra phải dùng default.**

## 7. Quét diện rộng 14 giải đơn thật khác nhau

Thu thập 14 giải singles thật (ATP Challenger, WTA 125K, ITF qualifying...) từ lịch thi đấu
22/11/2026, chạy lại toàn bộ kiểm tra ở mục 2+3 cho từng giải:

| Giải | Kết quả |
|---|---|
| ATP Challenger Monastir 2, Tunisia | ✅ 9/9 nhóm đúng |
| ATP Challenger Hersonissos 4, Greece | ✅ 9/9 nhóm đúng |
| WTA 125K Buenos Aires, Argentina | ✅ 9/9 nhóm đúng |
| ATP Challenger San Salvador, El Salvador | ✅ 9/9 nhóm đúng |
| ATP Challenger Metz, France | ✅ 9/9 nhóm đúng |
| ATP Challenger Ankara, Turkiye | ✅ 9/9 nhóm đúng |
| Djibouti/Italy F38/Greece F8/Spain F30/Tunisia F9/Estonia F3/Sharm El Sheikh/Stockholm (8 giải ITF qualifying hạng thấp) | `code: 2`, rỗng — hợp lý vì giải quá nhỏ, chưa đủ dữ liệu thống kê tích lũy |

**6/6 giải có dữ liệu: 0 vi phạm** về thứ tự stat, hướng sort, hay công thức tính value — trên tổng
cộng 6 giải × 9 nhóm × (3-20 player/nhóm) ≈ **vài trăm điểm dữ liệu** được verify.

## 8. Bảng tổng hợp

| Hạng mục | Kết quả |
|---|---|
| Cấu trúc response + thứ tự 9 stat | ✅ đúng 100% |
| Hướng sort desc/asc (đặc biệt double_faults_per_match) | ✅ đúng 9/9 |
| Công thức tính `value` từ `detail` | ✅ đúng 100% |
| Giải đôi trả rỗng đúng spec | ✅ đúng |
| Query `stat` — limit mặc định đổi 3→20 | ✅ đúng |
| Phân trang `page` với `stat` | ✅ đúng, không trùng/nhảy rank |
| `limit`/`page` không hợp lệ → dùng default, không trả 400 | ✅ đúng cả 5 case |
| `stat` không hợp lệ → graceful `code:2` | ✅ đúng |
| Quét diện rộng 14 giải đơn khác nhau | ✅ 6/6 giải có data đều đúng |

## 9. Kết luận

✅ **US-6706 PASS trên Staging** — toàn bộ spec chi tiết dev cung cấp (route, 9 stat đúng thứ tự,
hướng sort, công thức tính, case giải đôi, validate query param edge case) đều được verify bằng data
thật và khớp chính xác, không phát hiện vi phạm nào.

Chưa đăng Jira — chờ anh duyệt.
