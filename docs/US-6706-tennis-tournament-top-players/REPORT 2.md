# US-6706 — [API][Tennis][Tournament] Top Players tab

**Môi trường:** Production (`api.uni-score.com`)
**Ngày test:** 2026-12-08
**Phạm vi:** UAT API trên Production, tiếp nối report Staging đã PASS cho cả v1 và v2 (comment 21542 + 21543, 01/12/2026 — quét 14 giải đơn thật, 0 sai lệch). Lưu ý: comment 22571 trên ticket này thực ra là nội dung report US-6834 (bóng đá) bị đăng nhầm ticket, không liên quan US-6706.

## Kết luận: ✅ PASS — route v2 hoạt động đúng trên Production

**Route:** `GET /api/v2/tennis/unique-tournament/{ref_id}/season/{season_id}/top-players`

| # | Hạng mục | Kết quả Production | Trạng thái |
|---|---|---|---|
| 1 | Thứ tự 9 nhóm chỉ số | Đúng 100% thứ tự spec (`first_serve_rate → ... → tiebreaks_won_rate`) | ✅ PASS |
| 2 | Hướng sort 9/9 nhóm (8 desc + `double_faults_per_match` asc) | Đúng cả 9 nhóm, test với ATP Challenger Copenhagen | ✅ PASS |
| 3 | Công thức `value` từ `detail` | `18/1=18` (O.Okonkwo, aces_per_match) khớp chính xác | ✅ PASS |
| 4 | Giải đôi (doubles) trả rỗng | `code:2, statistics:[]` | ✅ PASS |
| 5 | Query `stat` + limit tự đổi 3→20 | `page:1, limit:20`, trả 16/16 player có sẵn | ✅ PASS |
| 6 | Validate `limit`/`page` không hợp lệ | `limit=abc&page=xyz` → dùng default (`page:1, limit:3`), HTTP 200 | ✅ PASS |
| 7 | `limit` vượt max 100 | `limit=1000` → cap về 100, trả hết 16 player có sẵn | ✅ PASS |
| 8 | `stat` không hợp lệ | `stat=invalid_stat_xyz` → `code:2, statistics:[]`, HTTP 200 (không 400) | ✅ PASS |

---

## 1. Thứ tự 9 nhóm chỉ số

```
GET /api/v2/tennis/unique-tournament/a8qv3pjr97jr7fj/season/1ztvuljc3x4r5s2/top-players?language=en
```

```
first_serve_rate → first_serve_points_rate → second_serve_rate → second_serve_points_rate →
aces_per_match → break_points_rate → break_points_saved_rate → double_faults_per_match →
tiebreaks_won_rate
```

Đúng 100% thứ tự spec.

## 2. Hướng sort — ATP Challenger Copenhagen

```
first_serve_rate          desc  [72.6, 72.4, 71.6]
first_serve_points_rate   desc  [100, 84, 83.6]
second_serve_rate         desc  [100, 94.4, 94.1]
second_serve_points_rate  desc  [81, 72.2, 71.4]
aces_per_match            desc  [18, 14, 9]
break_points_rate         desc  [100, 100, 75]
break_points_saved_rate   desc  [100, 100, 85.7]
double_faults_per_match   asc   [0, 1, 1]      ← đúng field duy nhất tăng dần
tiebreaks_won_rate        desc  [100, 100, 100]
```

9/9 nhóm đúng hướng sort.

## 3. Công thức value

```json
{"player":{"shortName":"O.Okonkwo"}, "value":18, "detail":{"success":18,"total":1}, "matches":1}
```

`value = detail.success / matches = 18/1 = 18` — khớp chính xác.

## 4. Giải đôi trả rỗng

```
GET /unique-tournament/s5ofw4tmr6on5ek/season/q69zr6j50jqsah5/top-players
→ {"code":2,"data":{"statistics":[]},"message":""}
```

## 5-8. Query param & validation

```
?stat=aces_per_match                    → page:1, limit:20 (tự đổi từ 3), 16 player
?limit=abc&page=xyz                      → page:1, limit:3 (default), HTTP 200
?stat=aces_per_match&limit=1000          → limit:100 (cap), trả hết 16 player có sẵn
?stat=invalid_stat_xyz                   → code:2, statistics:[], HTTP 200 (không 400)
```

Toàn bộ 4 case edge đều đúng, không có case nào trả lỗi 400 khi lẽ ra phải dùng default — khớp hành vi Staging.

## Tổng kết

Route v2 Top Players tennis hoạt động đúng trên Production: thứ tự 9 nhóm chỉ số, hướng sort, công thức tính value, xử lý giải đôi rỗng, và toàn bộ edge case validate query param đều khớp đúng kết quả Staging đã PASS. Không phát hiện bug trên Production.

**Chưa đăng Jira — chờ anh duyệt.**
