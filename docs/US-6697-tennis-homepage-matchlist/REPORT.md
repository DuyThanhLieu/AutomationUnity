# US-6697 — [API][Tennis][Homepage] Match List

**Môi trường:** Production (`api.uni-score.com`)
**Ngày test:** 2026-12-08
**Phạm vi:** UAT API trên Production, tiếp nối report Staging đã PASS 4/4 (comment 22157, 03/12/2026). Staging có ghi chú lệch sort nhẹ "3/95 cặp" chưa xử lý — report này kiểm riêng lại phần sort trên Production.

## Kết luận: ✅ PASS — 4/4 endpoint đúng, kể cả phần sort Staging từng ghi nhận lệch

| # | Endpoint | Kết quả Production | Trạng thái |
|---|---|---|---|
| 1 | `scheduled-events-pagination-v2` — mặc định | Đúng cấu trúc `events/topMatches/otherCompetitions/pagination`, field tennis đặc thù (`bestof`, `tiebreak`, `sub_ids`) đúng | ✅ PASS |
| 2 | `scheduled-events-pagination-v2` — `sortByMatchTime=true` | `size:100` đúng spec; **sort descending đúng 100/100, 0 vi phạm** (không còn lệch như Staging từng ghi 3/95) | ✅ PASS |
| 3 | `events/live-v2` | 13 trận live thật, `point` đúng định dạng (kể cả `AD-40` Advantage), 1 ca `None-None` do giới hạn provider (giải Exhibition hạng thấp) | ✅ PASS |
| 4 | `sport-events/my-matches` | Trả đúng trận của cặp doubles được follow; ID chéo môn (basketball) trả `events:[]`, không lỗi | ✅ PASS |

---

## 1. Scheduled Events mặc định

```
GET /tennis/scheduled-events-pagination-v2/2026-12-07/locale/VN/type/all?sortByMatchTime=false&page=1&language=en
→ otherCompetitions: 4 nhóm (Challenger 65, Exhibition 5, ITF Men 144, ITF Women 113), total 327
```

Mỗi nhóm đủ field `groupType, name, match_count, match_live_count, competition_ids[], competition_names[]` đúng cấu trúc Staging.

Ngày có `events[]` thật (2026-11-30, Davis Cup):
```json
{
  "tournament": {"name": "Davis Cup", "stage": {"name": "Davis Cup Double Matches"}},
  "homeTeam": {"name": "Musetti L / Vavassori A", "sub_ids": ["o8tzjyj76lbs006","a8qv3pjd50rr7fj"]},
  "homeScore": {"period1": 2, "period2": 6, "tiebreak2": 4},
  "bestof": 3
}
```

`sub_ids` đúng có giá trị cho doubles, rỗng cho singles — đúng thiết kế.

## 2. Sort & Pagination — không còn lệch

```
GET .../2026-11-30/...?sortByMatchTime=true&page=1
→ pagination: {page:1, size:100, hasNextPage:true, total:404}
```

Kiểm tra thứ tự `startTimestamp` của 100 trận trả về: **sort giảm dần (mới nhất trước), 0/99 cặp vi phạm** (cho phép bằng nhau khi cùng giờ thi đấu). Khác với report Staging từng ghi nhận lệch 3/95 cặp — trên Production hiện tại không phát hiện lệch.

## 3. Live Events

```
GET /tennis/events/live-v2/locale/VN?language=en
→ 13 trận live
```

```
THIRD_SET 0-0       Y.Demin vs J.Simundza
FIRST_SET AD-40      F.Peliwo vs P.Sornlaksup   ← đúng tình huống Advantage
FIRST_SET 7-8        M.Vavassori vs C.Cataldi
SECOND_SET 0-40      Tarita Hongsyok/... vs Wang Jiaqi/...  (doubles)
SECOND_SET None-None Viola Bedini vs A.Barth      ← 1 ca rỗng, giải Exhibition hạng thấp
```

Định dạng điểm đúng (`0/15/30/40/AD`), bao gồm case Advantage thật. 1 ca point rỗng khớp đúng ghi chú Staging (giới hạn provider, không phải bug app).

## 4. My Matches

```
GET /tennis/sport-events/my-matches/locale/VN/type/all?startDate=2026-11-30&offset=-420&teamsFavorite=hesv5gjvhnrsdxd
→ trả đúng 1 trận: Musetti L/Vavassori A vs Alcaraz C/Granollers-Pujol M
```

Test chéo môn — dùng ID team basketball (Houston Rockets) gọi route tennis:
```
→ events: [], total: null (không lỗi, không trả nhầm dữ liệu chéo môn)
```

## Tổng kết

Cả 4 endpoint hoạt động đúng trên Production, khớp report Staging đã PASS. Đáng chú ý: phần sort mà Staging từng ghi nhận lệch nhẹ (3/95 cặp) — kiểm lại trên Production với mẫu 100 trận cho kết quả 0 vi phạm, có thể đã được xử lý hoặc không tái hiện được trong mẫu test lần này. Không phát hiện bug mới trên Production.

**Chưa đăng Jira — chờ anh duyệt.**
