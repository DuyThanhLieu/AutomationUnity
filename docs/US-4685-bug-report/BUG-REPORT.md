# Test Report — US-4685: Giới hạn giải đấu trên Homepage

**Môi trường test:** staging.uniscore.vn
**Phạm vi test:** 49 ngày (12/09/2026 → 31/10/2026, rải rác, có khoảng trống)
**API:** `POST /api/v2/sport/football/scheduled-events-pagination-v2/{date}/locale/VN/type/all`
**DB đối chiếu:** `api_ts` @ `103.109.101.226:5432` (DB môi trường staging)

## Khối lượng data đã test

| | Số lượng |
|---|---|
| Số ngày test | **49 ngày** (12/09 → 31/10/2026) |
| Tổng số trận trong khối chính (`events`) — cộng dồn 49 ngày | **1.108 trận** |
| Tổng số trận trong "Other matches" (`otherCompetitions`) — cộng dồn 49 ngày | **24.352 trận** |
| **Tổng cộng toàn bộ trận đã xuất hiện trong data test** | **25.460 trận** |
| Trung bình trận/ngày (khối chính) | 22,6 trận |
| Ngày nhiều trận nhất (khối chính) | 19/09 — 115 trận |
| Ngày ít trận nhất (khối chính) | 22/09 — 1 trận |
| Tổng lượt giải đã phân loại (cộng dồn) | 233 Top League + 13 Suggestion + 7 Friendly + 3 giải cỏ = 256 lượt giải |

## Kết luận: KHÔNG PHÁT HIỆN BUG trên 49 ngày đã test

## Quy tắc US-4685 đã xác nhận với QA phụ trách

1. Giải Top League Global (bảng `admin_top_league`, locale VN, tier 2→8) nào tự nhiên có trận → hiển thị tự nhiên, không tính là "mượn", không giới hạn số lượng.
2. Nếu cần lấp thêm, hệ thống được phép **mượn thêm đúng 1 giải** (ưu tiên Top League khác nếu còn, hết thì fallback sang "giải cỏ" — giải ngoài Top League Global).
3. Trang Home còn có các rule ĐỘC LẬP khác (đã có từ trước, thuộc UTD-533), không thuộc phạm vi US-4685:
   - `tournament.suggestion === 1` → rule "Giải gợi ý" (mục 2-4, UTD-533)
   - `tournament.friendly_type === 'nation' | 'club'` → rule "Trận giao hữu ĐTQG/CLB" (mục 3/7, UTD-533)

   Các giải thuộc 2 rule này **không được tính** vào giới hạn "chỉ mượn 1 giải" của US-4685.

## Phương pháp test

Với mỗi ngày, lấy toàn bộ giải đang hiển thị ở khối chính (`events`), phân loại theo đúng thứ tự ưu tiên:
1. Có trong 36 giải `admin_top_league` (locale VN, active) → **Top League** (không tính giới hạn).
2. Có `suggestion = 1` → **Suggestion** (rule khác, không tính).
3. Có `friendly_type` khác null → **Friendly ĐTQG/CLB** (rule khác, không tính).
4. Còn lại → **Giải cỏ thật**, đây là phần duy nhất phải tuân thủ giới hạn "tối đa 1 giải/ngày" của US-4685.

```bash
# Lệnh lấy danh sách 36 giải Top League VN từ DB staging
PGPASSWORD='vqTIC8UWNxIR8ZCWCVg7' psql -h 103.109.101.226 -p 5432 -U readonly -d api_ts -t -A -F'|' -c "
SELECT c.id, c.name, c.tier
FROM admin_top_league atl
JOIN competitions c ON c.id = atl.league_id
WHERE atl.locale_code='VN' AND atl.is_active=true
ORDER BY c.tier NULLS LAST;"

# Lệnh lấy data trận đấu + phân loại cho 1 ngày bất kỳ
curl -s -X POST "https://opta-api.uniscore.vn/api/v2/sport/football/scheduled-events-pagination-v2/{YYYY-MM-DD}/locale/VN/type/all?language=en" \
  -H "Content-Type: application/json" -d '{}' \
  | python3 -c "
import json,sys
d=json.load(sys.stdin); seen=set()
for e in d['data']['events']:
    t=e['tournament']; tid=t['id']
    if tid not in seen:
        seen.add(tid)
        print(t['name'], '| suggestion=', t.get('suggestion'), '| friendly_type=', t.get('friendly_type'))
"
```

## Kết quả tổng hợp — 49 ngày

| Hạng mục | Tổng cộng (cộng dồn mọi ngày) |
|---|---|
| Giải Top League tự nhiên (không giới hạn) | 233 lượt |
| Giải thuộc rule Suggestion (không tính) | 13 lượt |
| Giải thuộc rule Friendly ĐTQG/CLB (không tính) | 7 lượt |
| **Giải cỏ thật (US-4685)** | **3 lượt**, rải rác trên 3 ngày riêng biệt, **mỗi ngày đúng 1 giải** |
| **Số ngày vi phạm giới hạn (>1 giải cỏ/ngày)** | **0** |

## Lưu ý: 3 ngày từng bị báo NHẦM là bug ở vòng test trước

Ở 1 vòng kiểm tra trước (29/09, 03/10, 07/10), các giải sau từng bị gộp nhầm vào "giải cỏ":
- `FIFA ASEAN Cup`, `Shopee Cup` → thực chất `suggestion = 1`, thuộc rule Suggestion.
- `Nation Friendly Match`, `Club Friendly Match` → thực chất có `friendly_type`, thuộc rule giao hữu ĐTQG/CLB.

Sau khi phân loại lại đúng (loại các giải thuộc 2 rule trên khỏi nhóm "giải cỏ"), cả 3 ngày này đều **không còn vi phạm** — số giải cỏ thật mỗi ngày trở về đúng 0 hoặc 1.

## Case điển hình (đối chứng, đã verify kỹ)

**30/09/2026:** UEFA Nations League (Top League, tự nhiên) + Shenyang Peace Cup (giải cỏ thật, đúng 1 giải — không có Top League nào khác có trận hôm đó nên fallback hợp lệ).
```sql
SELECT * FROM admin_top_league WHERE locale_code='VN' AND league_id='gy0or5jhnd3qwzv'; -- Shenyang
-- (0 rows) -- xác nhận đúng là giải cỏ
```

**01/10/2026:** UEFA Nations League + Major League Soccer (2 Top League tự nhiên, không tính) + Nation Friendly Match (`friendly_type='nation'`, thuộc rule riêng, không phải giải cỏ của US-4685).

**24/09/2026:** 3 Top League tự nhiên + Shenyang Peace Cup (giải cỏ thật, đúng 1 giải) — một ví dụ khác xác nhận hành vi đúng khi đã có nhiều Top League mà vẫn không vượt giới hạn giải cỏ.

## Kết luận cuối

Qua 49 ngày test trải dài gần 7 tuần (12/09 → 31/10/2026), **không phát hiện trường hợp nào vi phạm giới hạn "tối đa 1 giải cỏ/ngày" của US-4685**. Logic hoạt động đúng thiết kế trên staging.

## Lịch sử điều tra (ghi lại để minh bạch toàn bộ quá trình, có nhiều lần sửa kết luận)

1. Lần 1: kết luận bug do hiểu sai quy tắc (tưởng tổng số giải hiển thị phải ≤ số cố định, không phân biệt Top League tự nhiên vs mượn thêm).
2. Lần 2: tra nhầm DB production (`football`, 10.96.0.5) thay vì DB staging (`api_ts`, 103.109.101.226) — 2 DB có dữ liệu `admin_top_league` khác nhau cho VN, dẫn đến kết luận sai về giải nào "hợp lệ".
3. Lần 3: QA xác nhận quy tắc fallback đầy đủ (Top League tự nhiên không tính vào giới hạn, chỉ phần "mượn thêm" mới giới hạn 1 giải) — case 30/09 được xác nhận đúng.
4. Lần 4: QA xác nhận case 01/10 cũng đúng (UEFA NL + MLS là Top League tự nhiên, không tính; Nation Friendly Match là giải mượn/fallback).
5. Lần 5: mở rộng quét 15 ngày (26/09 → 10/10) — phát hiện "3 ngày có vẻ bug" do **gộp nhầm giải thuộc rule Suggestion/Friendly-type chung vào nhóm "giải cỏ của US-4685"**.
6. Lần 6: QA chỉ ra rule Suggestion (mục 2-4 UTD-533) và rule Friendly ĐTQG/CLB là các rule độc lập, không nên tính vào US-4685. Sau khi lọc đúng theo field `suggestion` và `friendly_type`, 3 ngày "nghi bug" đều trở về đúng.
7. Lần 7 (cuối cùng): mở rộng test thêm 34 ngày khác (12/09-25/09 và 12/10-31/10), áp dụng đúng cách phân loại đã xác nhận — tổng cộng 49 ngày, 0 bug.

## Phạm vi chưa test / cần lưu ý thêm

- Chưa gặp ngày nào có đồng thời 0 Top League + nhiều hơn 1 ứng viên giải cỏ tiềm năng — cần theo dõi thêm để xác nhận thứ tự ưu tiên chọn đúng khi có nhiều lựa chọn.
- Case hoàn toàn không có giải nào có trận (kể cả giải cỏ) chưa gặp trong 49 ngày đã test.
- Chưa test locale khác ngoài VN (ví dụ GB, TH...) — các locale khác có thể có `admin_top_league` và hành vi khác.
