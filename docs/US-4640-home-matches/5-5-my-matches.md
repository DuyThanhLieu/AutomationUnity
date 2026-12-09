# Trận của tôi — endpoint my-matches

> Nguồn: Vuong Phan, doc 5/5 trong US-4640

**POST** `/api/v2/sport/football/sport-events/my-matches/locale/{locale}/type/{type}`

Endpoint trả các trận của đội và trận người dùng đang theo dõi trong một ngày, là nguồn dữ liệu của tab "Trận của tôi" (My matches) trên web và app. Không có gợi ý, không có xếp hạng theo UTD-533: danh sách chỉ gồm trận khớp với `teamsFavorite` hoặc `matchesFavorite` mà client gửi lên.

- Service: `api-football-home-matches` (Go)
- Ticket: UTD-533
- Dữ liệu prod: 24/09/2026 10:44–10:47 giờ VN
- Host prod: `api.uni-score.com`
- Liên quan: scheduled-v2 · scheduled-v1 · live · live-v2

**Đầu vào:** `type` (all / upcoming / live / finish), `startDate` **bắt buộc**, và danh sách yêu thích. Không có yêu thích thì luôn trả danh sách rỗng.

**Ngày:** Ngày được tính theo **múi giờ mặc định của locale**. `offsetTimezone` chỉ có tác dụng với 11 locale có nhiều múi giờ (US, BR, AU…). Với VN và GB, giá trị này bị bỏ qua.

**Thứ tự:** all / upcoming / finish: sắp theo độ ưu tiên giải **của locale** rồi đến giờ, **không gom theo giải**. live: gom theo giải. Client vẽ header theo đoạn liền nhau.

**Tải:** Khoảng 1,73 triệu request/ngày, nhiều nhất trong 5 endpoint, và **không có cache**: mỗi request chạy cả pipeline. p50 4,5 ms, p95 24 ms, p99 157 ms.

## 01. Tổng quan

my-matches có bốn chế độ theo `type` trên path. Ba chế độ `all`, `upcoming` và `finish` truy vấn Elasticsearch (index `home_page`) theo ngày. Chế độ `live` không dùng Elasticsearch, cũng không dùng ngày, mà lọc thẳng từ dữ liệu realtime.

| type | Tab trên app | Nguồn | Khung giờ | Trạng thái giữ lại | Thứ tự |
|---|---|---|---|---|---|
| `all` | Tất cả | Elasticsearch, cộng realtime cho trận live thiếu trong ES | Đúng một ngày địa phương. Hôm nay: thêm trận bắt đầu từ hôm trước mà còn đang live. | Mọi trạng thái (trừ trận "treo" quá 2 giờ, mục 05) | Ưu tiên giải theo locale, rồi giờ |
| `upcoming` | Sắp diễn ra | Elasticsearch | Một ngày. Hôm nay từ 12:00: kéo dài thêm 7 giờ sang sáng hôm sau. | Chỉ `not_started` (code 0) | Như trên |
| `finish` | Kết thúc | Elasticsearch | Một ngày. Hôm nay trước 12:00: lùi thêm 7 giờ về tối hôm trước. | Chỉ `ended`, `AET`, `AP` (100, 110, 120) | Như trên |
| `live` | Đang diễn ra | Realtime (`matches_real_time`) | Không dùng ngày: mọi trận yêu thích đang live | Đang live | Gom theo giải, trong giải theo giờ |

Một trận "khớp yêu thích" khi id trận nằm trong `matchesFavorite`, hoặc đội nhà hay đội khách nằm trong `teamsFavorite`. Không có tiêu chí nào khác: không có giải yêu thích, không có gợi ý theo quốc gia, không có admin top match.

## 02. Request & response

**URL:**
```
POST https://api.uni-score.com/api/v2/sport/football/sport-events/my-matches/locale/{locale}/type/{type}?language={lang}&offset={phút}
```

Route có ở cả `/api/v1/…` và `/api/v2/…`, cùng một handler. Mount tại `cmd/api/main.go:474`. Server trả HTTP 200.

| Tham số | Vị trí | Ý nghĩa |
|---|---|---|
| `locale` | path, bắt buộc | Mã quốc gia (VN, GB, US…). Quyết định múi giờ của ngày và độ ưu tiên giải dùng để sắp (mục 06). |
| `type` | path, bắt buộc | `all`, `upcoming`, `live` hoặc `finish`. Giá trị khác trả 422. |
| `language` | query | Ngôn ngữ để dịch tên giải và tên đội. Rỗng hoặc không hợp lệ thì dùng `en`. Tên quốc gia/khu vực không được dịch (mục 10). |
| `offset` | query | Lệch múi giờ theo quy ước `getTimezoneOffset` của JS (UTC+7 là -420). Nếu có, giá trị này ghi đè `offsetTimezone` trong body. |

**Body (JSON):**

| Trường | Kiểu | Tác dụng |
|---|---|---|
| `startDate` | string ISO 8601, **bắt buộc** | Ngày cần xem, dạng `YYYY-MM-DD` theo lịch địa phương. Bắt buộc với cả `type=live`, dù nhánh live không dùng đến. |
| `teamsFavorite` | string[] | Id đội yêu thích (đã mã hoá, lấy nguyên từ response khác). Chỉ lấy 50 phần tử cuối của mảng. |
| `matchesFavorite` | string[] | Id trận yêu thích. Chỉ lấy 50 phần tử cuối. |
| `offsetTimezone` | string | Lệch múi giờ, cùng quy ước với `?offset=`. Chỉ được dùng nếu locale có danh sách offset cho phép và giá trị nằm trong danh sách đó (xem mục 04). |
| `page` | number | Được validate (phải là số) nhưng không được dùng. Response luôn là trang 1, size 5000. |

**Response:**
```json
{
  "code": 1,
  "message": "",
  "data": {
    "events": [ /* SportEvent, xem mục 10 */ ],
    "pagination": { "page": 1, "size": 5000, "hasNextPage": false, "total": 5 }
  }
}
```

**Các trường hợp đặc biệt (đã gọi thật trên prod):**

| Tình huống | Response | Client nên làm |
|---|---|---|
| Không gửi `teamsFavorite` và `matchesFavorite` (hoặc cả hai rỗng) | `{"code":1,"data":{"events":[],"pagination":{"hasNextPage":false,"page":1,"size":50,"total":0}},"message":""}` | Hiện màn hình "Bạn chưa theo dõi đội nào" và nút thêm đội. Nên không gọi API khi danh sách yêu thích rỗng. |
| Có yêu thích nhưng không có trận nào trong khung giờ | `code: 1`, `events: []`, `size: 5000`, `total: 0` | Hiện "Không có trận nào trong ngày này". Lưu ý `size` khác trường hợp trên (50 so với 5000), client không nên dựa vào `size`. |
| `type=live` khi không có trận live nào trên hệ thống | `code: 1`, dữ liệu rỗng với `size: 50` | Hiện "Không có trận nào đang diễn ra". Khác live-v2, ở đây **không có** `code: 2`. |
| Elasticsearch lỗi hoặc `startDate` không đọc được thành ngày | code lỗi, `message: "Error getting my matches"`, dữ liệu rỗng với `size: 50` | Giữ danh sách cũ nếu có, hiện nút thử lại. |
| Thiếu `startDate` | HTTP 422 `{"status":422,"errors":{"startDate":"startDate must be a valid ISO 8601 date string"}}` | Lỗi client. |
| `type` sai | HTTP 422 `{"status":422,"errors":{"type":"type must be one of the following values: all, upcoming, live, finish"}}` | Lỗi client. Nếu body cũng sai thì lỗi body được báo trước. |

**Gọi thử:**
```bash
curl -s -X POST 'https://api.uni-score.com/api/v2/sport/football/sport-events/my-matches/locale/VN/type/all?language=vi' \
  -H 'Content-Type: application/json' --compressed \
  -d '{"offsetTimezone":"-420","startDate":"2026-09-20",
       "teamsFavorite":["c467w80old4rt8p","jqcfxzpoe8jsdt6","h5bhxp8o914r35v","h5bhxp8o920r35v",
                        "bm0nxitory5s3t6","2es0s3kohl5ntnv","go6v7illv9zntnv","o6jamrlugwos3t6"],
       "matchesFavorite":["n97akmln2d9mwnv"]}'
```

Các id trên là Arsenal, Liverpool, Real Madrid, Barcelona, Bayern, Inter, Hà Nội, Vancouver FC và trận Xelaju MC – Antigua. Đây là bộ yêu thích dùng cho mọi ví dụ trong tài liệu.

## 03. Luồng xử lý

**Phần chung:**
1. **Parse & validate** — Validate body trước (`startDate`, kiểu của các mảng), rồi đến path (`type`, `locale`). `?offset=` ghi đè `offsetTimezone`. Không có cache: request nào cũng chạy tiếp.
2. **Giải mã yêu thích** — Lấy 50 phần tử cuối của mỗi mảng rồi giải mã hashid sang id gốc.
3. **Rẽ nhánh theo type** — `live` → nhánh realtime. `all` → nhánh all. `upcoming` / `finish` → nhánh theo type.
4. **Dịch tên** — Tra index competitions và competitors theo `language`, rồi ghi đè `tournament.name`, `homeTeam.name`, `awayTeam.name` nếu bản dịch không rỗng. Lỗi thì giữ tên gốc.
5. **Mã hoá id, phân trang, tổng hai lượt** — Mã hoá mọi id, gắn `pagination` (trang 1, size 5000), thêm `aggHomeScore`/`aggAwayScore` cho từng trận.

**Nhánh upcoming / finish:**
1. Không có yêu thích: trả rỗng (size 50).
2. Tính khung giờ theo `startDate`, `locale` và `type` (mục 04).
3. Query `home_page`: trận có id trong `matchesFavorite` hoặc `home_team_id`/`away_team_id` trong `teamsFavorite`, và `start_timestamp` trong khung giờ. Tối đa 500 trận.
4. Sắp theo ưu tiên giải của locale rồi đến giờ (mục 06).
5. Phủ dữ liệu live, dữ liệu vừa kết thúc, giờ đá cập nhật và chi tiết tỉ số Opta (mục 07).
6. Bỏ trận "treo" và lọc theo trạng thái (mục 05).

**Nhánh all:**
- Giống nhánh trên, nhưng khung giờ luôn là đúng một ngày.
- Nếu `startDate` là hôm nay: query ES lùi thêm 4 giờ để bắt trận đá qua nửa đêm.
- Sau khi phủ dữ liệu: chỉ giữ trận bắt đầu trong ngày, hoặc trận bắt đầu từ hôm trước mà đang live.
- Hôm nay: trận yêu thích đang live nhưng không có trong ES được dựng lại từ realtime và nối vào cuối danh sách.
- Không lọc theo trạng thái.

**Nhánh live:**
1. Đọc `matches_real_time`. Rỗng thì trả rỗng (size 50).
2. Giữ trận khớp yêu thích. Không có thì trả rỗng.
3. Dựng SportEvent từ dữ liệu realtime, `matches_daily`, bảng mapping và dữ liệu Opta live.
4. Sắp theo tier giải (`tournament.priority`, không có thì 1000), rồi tên giải. Gom theo giải, trong giải theo giờ bắt đầu.
5. Không dùng `startDate`, không dùng Elasticsearch để lấy trận.

## 04. Khung giờ theo type

**Múi giờ của "một ngày":** Server tính ngày địa phương là `[startDate 00:00, startDate 23:59:59.999]` theo offset. Offset được chọn như sau:
1. Lấy múi giờ mặc định của locale từ bảng `timezone_by_locale` (54 locale). Ví dụ VN là UTC+7, GB là UTC+0, US là UTC−5. Locale không có trong bảng thì dùng UTC+0.
2. Nếu client gửi `offset` (query) hoặc `offsetTimezone` (body), chỉ dùng khi locale có danh sách `allowedOffsets` và giá trị nằm trong danh sách. Chỉ 11 locale có danh sách này: US, CA, MX, BR, CL, AU, NZ, ES, PT, ID, RU.

**⚠️ GB luôn tính ngày theo UTC, kể cả mùa hè:** GB có `utc: "+0"` và không có `allowedOffsets`, nên người dùng ở Anh đang giờ mùa hè (BST, UTC+1) vẫn nhận ngày theo UTC. Trận đá lúc 00:30 BST ngày 21/09 (23:30 UTC ngày 20/09) sẽ nằm trong danh sách ngày 20/09. VN không bị ảnh hưởng vì không có giờ mùa hè. Đây là hành vi port nguyên từ NestJS.

**Khung giờ của từng type (locale VN):**

| type | Điều kiện | Khung giờ query (VN) |
|---|---|---|
| `all` | `startDate` không phải hôm nay | 00:00 → 23:59:59 của `startDate` |
| `all` | `startDate` là hôm nay | ES: 20:00 hôm trước → 23:59:59. Sau đó chỉ giữ trận từ 00:00, hoặc trận trước 00:00 mà đang live. |
| `upcoming` | Hôm nay, giờ địa phương từ 12:00 | 00:00 → 06:59:59 hôm sau (thêm 7 giờ) |
| `finish` | Hôm nay, giờ địa phương trước 12:00 | 17:00 hôm trước → 23:59:59 (lùi 7 giờ) |
| `upcoming` / `finish` | Các trường hợp còn lại | 00:00 → 23:59:59 của `startDate` |
| `live` | Mọi trường hợp | Không lọc theo ngày |

Ý đồ của việc nới khung: sáng sớm, tab "Kết thúc" của hôm nay còn trống, nên server lấy thêm kết quả tối qua. Buổi chiều, tab "Sắp diễn ra" của hôm nay gần hết trận, nên server lấy thêm trận đá rạng sáng mai (giờ châu Âu, châu Mỹ).

**Minh hoạ trên prod: 10:47 giờ VN ngày 24/09/2026 (buổi sáng)**

Cùng body `{"startDate":"2026-09-24","matchesFavorite":[U23 Nhật Bản – U23 Thái Lan, Iraq – Oman]}`. Cả hai trận đá tối 23/09.

- `type=finish` → **2 trận** (khung 17:00 23/09 → 23:59 24/09): U23 Nhật Bản 3–0 U23 Thái Lan (23/09 17:30, OCA Asian Games, priority 1000, KT); Iraq 1–1 Oman (23/09 21:30, Cúp Gulf, priority 50, KT)
- `type=all` → **0 trận** (khung 00:00 → 23:59 24/09): cả hai trận bắt đầu trước 00:00 ngày 24/09 và không còn live.

## 05. Lọc theo trạng thái

Áp dụng cho ba nhánh dùng Elasticsearch, sau khi đã phủ dữ liệu live (nên trạng thái là trạng thái mới nhất, không phải trạng thái cũ trong ES).

**Bước 1: bỏ trận "treo"** — Trận bị bỏ nếu cả hai điều kiện đều đúng:
- `status.code` thuộc: 0 chưa đá, pending, postponed (hoãn), interrupted (gián đoạn), cancelled (huỷ), abandoned (bỏ dở), cut in half;
- và giờ bắt đầu đã qua hơn 2 giờ.

**⚠️ Hệ quả: trận hoãn hoặc huỷ ở ngày đã qua không hiện.** Nếu Arsenal có một trận bị hoãn tuần trước, tab "Tất cả" của ngày đó sẽ không có trận này. Trận hoãn chỉ hiện trong khoảng 2 giờ quanh giờ đá dự kiến, hoặc khi giờ đá dự kiến còn ở tương lai. Nếu product muốn hiện nhãn "Hoãn" cho ngày cũ thì cần đổi logic server.

**Bước 2: lọc theo type:**

| type | Giữ | Không bao giờ có |
|---|---|---|
| `upcoming` | `status.code = 0` (not_started) | Trận đang live, trận hoãn, trận huỷ |
| `finish` | 100 ended, 110 AET (sau hiệp phụ), 120 AP (sau luân lưu) | Trận huỷ, bỏ dở, hoãn |
| `all` | Mọi trận còn lại sau bước 1 | — |

Vì vậy trận đang đá chỉ xuất hiện ở tab "Tất cả" và "Đang diễn ra". Trận bị huỷ trong ngày chỉ xuất hiện ở "Tất cả", và chỉ trong 2 giờ quanh giờ đá dự kiến.

## 06. Thứ tự trong response

**Nhánh all / upcoming / finish:**

Server sắp từng trận (không phải từng giải) bằng khoá sau, tăng dần, sắp ổn định:
1. `tier` = `top_league_priority` của giải theo locale (trường script trong ES). Nếu giải không có giá trị này cho locale thì dùng `competition_tier`. Không có cả hai thì 10000.
2. `start_timestamp`.

Trận realtime bổ sung ở nhánh `all` (mục 03) luôn nằm cuối, sau mọi trận từ ES.

**⚠️ Không gom theo giải, và `tournament.priority` không phải khoá sắp:**
- Hai giải có cùng tier sẽ xen kẽ theo giờ. Ví dụ Premier League và một giải khác cùng tier 11: trận 18:30 của giải kia có thể nằm giữa hai trận Premier League 18:00 và 21:00. Client vẽ header theo đoạn liền nhau thì sẽ có hai header Premier League.
- `top_league_priority` bị loại khỏi response. `tournament.priority` trong response là tier chung, không phải giá trị theo locale, nên client không tự tái tạo được thứ tự này. Ví dụ ở dưới: Cúp Quốc gia (priority 173) đứng trước Canadian Premier League (164) với locale VN.

**Minh hoạ trên prod: cùng yêu thích, ngày 20/09/2026, locale VN và GB**

Khác biệt đến từ hai yếu tố: (1) khung ngày khác nhau (VN tính từ 17:00 UTC ngày 19/09, GB từ 00:00 UTC ngày 20/09), nên trận Sevilla – Barcelona (19:00 UTC ngày 19/09) chỉ có ở VN; (2) thứ tự Cúp Quốc gia Việt Nam và Canadian Premier League bị đảo.

VN (ngày = 17:00 UTC 19/09 → 16:59 UTC 20/09):
1. Bournemouth 0–1 Liverpool (20/09 20:00, England, Premier League, priority 11, KT)
2. Sevilla 1–3 Barcelona (20/09 02:00, Spain, La Liga, priority 12, KT)
3. Atl. Madrid 2–1 Real Madrid (20/09 21:15, Spain, La Liga, priority 12, KT)
4. Hà Nội 1–1 Đà Nẵng (20/09 19:15, Vietnam, National Cup, priority 173, Pen)
5. Pacific 1–1 Vancouver (20/09 07:10, Canada, Premier League, priority 164, KT)

GB (ngày = 00:00 → 23:59 UTC 20/09):
1. Bournemouth 0–1 Liverpool (20/09 13:00, England, Premier League, priority 11, KT)
2. Atl. Madrid 2–1 Real Madrid (20/09 14:15, Spain, La Liga, priority 12, KT)
3. Pacific 1–1 Vancouver (20/09 00:10, Canada, Premier League, priority 164, KT)
4. Hanoi 1–1 Da Nang (20/09 12:15, Vietnam, National Cup, priority 173, Pen)

**Nhánh live:** Sắp theo `tournament.priority` (0 hoặc thiếu thì 1000), rồi tên giải (không phân biệt hoa thường). Sau đó gom mọi trận cùng giải về một chỗ theo thứ tự xuất hiện đầu tiên, trong mỗi giải sắp theo giờ bắt đầu. Khoá sắp này **không phụ thuộc locale**, khác với ba nhánh kia. Vì vậy cùng một nhóm trận live có thể có thứ tự khác nhau giữa tab "Tất cả" và tab "Đang diễn ra".

## 07. Dữ liệu live & tỉ số

Dữ liệu trong ES có thể chậm. Ba nhánh dùng ES phủ thêm các nguồn sau lên từng trận, theo thứ tự:

1. **matches_daily** — Nếu trận bị đánh dấu xoá thì bỏ khỏi danh sách. Nếu có `match_time` mới thì cập nhật `startTimestamp` (trận đổi giờ).
2. **Realtime hoặc vừa kết thúc** — Trận đang có trong `matches_real_time`: dựng lại tỉ số, thẻ, phạt góc, sút trúng đích, `time`, `status` từ dữ liệu live (có phủ Opta nếu trận được Opta phủ sóng). Nếu không live nhưng có trong danh sách kết thúc hôm nay: dựng lại từ dữ liệu đó.
3. **Chi tiết tỉ số Opta** — Chỉ cho trận đã kết thúc (100/110/120) và không còn trong realtime: cập nhật tỉ số hiệp 1, hiệp phụ, luân lưu, thẻ, phạt góc từ Opta. Nguồn chính là field `opta_scores` theo ngày trong Redis (memo trên pod theo ngày). Trận thiếu trong field này được bổ sung từ index ES `opta_match_scores`. Nếu hai nguồn khác nhau thì Redis thắng.

Trên prod, cùng trận Vancouver – Inter Toronto lúc 10:44 ngày 24/09 có tỉ số, trạng thái và thời gian giống hệt nhau giữa `type=all` (ES + overlay) và `type=live` (realtime). Các trường khác nhau được liệt kê ở mục 10.

**Trận qua nửa đêm:** Ở tab "Tất cả" của hôm nay, một trận bắt đầu lúc 23:30 hôm qua và còn đang đá lúc 00:40 vẫn hiện (nhờ lùi 4 giờ). Khi trận kết thúc, trận đó biến mất khỏi hôm nay và chỉ còn ở ngày hôm qua. Trận bắt đầu trước 20:00 hôm qua không được bắt lại bằng ES, nhưng nếu còn live thì vẫn được bổ sung từ realtime và nằm cuối danh sách.

## 08. Ví dụ dữ liệu thật

Mọi ví dụ dùng cùng bộ yêu thích ở mục 02, mỗi ví dụ là một request lên prod. Giờ hiển thị theo ngày của locale: UTC+7 với VN, UTC với GB. Cột "Nguồn": `es` là trận lấy từ Elasticsearch rồi phủ dữ liệu live, `rt` là trận dựng từ realtime.

**all · VN · 20/09:** 5 trận đã kết thúc. Thứ tự: Premier League → La Liga (2 trận, theo giờ) → Cúp Quốc gia VN → Canadian PL. Trận Sevilla – Barcelona 02:00 thuộc ngày 20/09 theo giờ VN. Hà Nội – Đà Nẵng kết thúc bằng luân lưu (AP), pen 3-4.

```bash
curl -s -X POST 'https://api.uni-score.com/api/v2/sport/football/sport-events/my-matches/locale/VN/type/all?language=vi' \
  -H 'Content-Type: application/json' -d '{"offsetTimezone":"-420","startDate":"2026-09-20","teamsFavorite":[...8 đội...],"matchesFavorite":["n97akmln2d9mwnv"]}'
```

- code: 1
- events: 5
- giải: 4
- pagination: `{"hasNextPage":false,"page":1,"size":5000,"total":5}`

| # | Bắt đầu | Giải (nước, priority) | Trận | Tỉ số | Trạng thái | Nguồn |
|---|---|---|---|---|---|---|
| 1 | 20/09 20:00 | Premier League (England, 11) | Bournemouth vs Liverpool | 0-1 (H1 0-0) | ended (100) | es |
| 2 | 20/09 02:00 | La Liga (Spain, 12) | Sevilla vs Barcelona | 1-3 (H1 1-1) | ended (100) | es |
| 3 | 20/09 21:15 | La Liga (Spain, 12) | Atl. Madrid vs Real Madrid | 2-1 (H1 0-0) | ended (100) | es |
| 4 | 20/09 19:15 | National Cup (Vietnam, 173) | Hà Nội vs Đà Nẵng | 1-1, pen 3-4 (H1 1-1) | AP (120) | es |
| 5 | 20/09 07:10 | Premier League (Canada, 164) | Pacific vs Vancouver | 1-1 (H1 1-1) | ended (100) | es |

*(Tài liệu gốc còn có ví dụ: all · GB · 20/09, all · VN · hôm nay 24/09, live · VN, finish · VN · hôm nay sáng — xem mục 04 và 06, upcoming · VN · 27/09, và trường hợp không có yêu thích.)*

## 09. Hiển thị trên web / app

**Bố cục màn hình:**
- Thanh ngày: chọn ngày → gửi `startDate` dạng `YYYY-MM-DD` theo lịch của người dùng.
- Tab type: Tất cả / Sắp diễn ra / Đang diễn ra / Kết thúc. Tab "Đang diễn ra" không phụ thuộc ngày, nên có thể ẩn thanh ngày hoặc chỉ bật tab này khi đang ở hôm nay.
- Danh sách: giữ nguyên thứ tự server. Duyệt mảng, mở header giải mỗi khi `tournament.id` khác trận ngay trước.
- Trạng thái trống: phân biệt "chưa theo dõi đội nào" (client tự biết) với "không có trận trong ngày".

**Mã giả vẽ danh sách:**
```js
if (!teamsFav.length && !matchesFav.length)
  return emptyNoFavorites();     // không cần gọi API
const res = await post(url, body);
if (res.code !== 1) return keepOldAndRetry();
if (!res.data.events.length) return emptyDay();
let prev = null;
for (const e of res.data.events) {
  if (e.tournament.id !== prev?.tournament.id)
    leagueHeader(e.tournament);  // category.name · name
  row(e);
  prev = e;
}
```

**Header giải:**
- Dùng "`tournament.category.name` · `tournament.name`", ví dụ "England · Premier League".
- Không dùng `tournament.country`: nhánh ES không có trường này, chỉ nhánh live có.
- `category.name` **chưa được dịch** ("Vietnam", "Asia" dù `language=vi`). Nếu cần tiếng Việt, client tự map theo `category.slug`.
- Trận vòng bảng có `tournament.stage.name` (ví dụ "Group A"), có thể hiện nhỏ bên dưới. my-matches không gắn `group_id`.

**Cột thời gian / trạng thái:**
- `not_started`: giờ bắt đầu từ `startTimestamp` theo giờ máy người dùng.
- `inprogress`: phút thi đấu, tính từ `status.code` và `time.currentPeriodStartTimestamp` như ở tài liệu live-v2. `time` là `{}` khi trận không live.
- `finished`: "KT". AP (120): "Pen". AET (110): "Sau HP".
- Trận ở ngày khác ngày đang chọn (do nới khung 7 giờ ở `upcoming` / `finish`): nên hiện kèm ngày, ví dụ "23/09 21:30".

**Tỉ số:**
- Tỉ số chính: `homeScore.display` / `awayScore.display`. Không dùng `current`: trường này là tỉ số hiệp 1 (ví dụ Vancouver 2-2: `current` là 1-2).
- Luân lưu (AP): `homeScore.penalty_score` / `awayScore.penalty_score`. Ví dụ Hà Nội 1-1 Đà Nẵng, pen 3-4.
- Hiệp 1: `period1`. Thẻ đỏ, phạt góc: `homeRedCards`, `homeCornerKicks`…
- Tổng hai lượt: `aggHomeScore`/`aggAwayScore` khi cả hai ≥ 0.
- `winnerCode` luôn là 0 trong mọi mẫu, kể cả trận có đội thắng. Không dùng để tô đậm đội thắng; tự so sánh `display` rồi `penalty_score`.
- `homeScore` là `{}` khi trận chưa đá. Khi đó hiện ô trống.

**Làm mới dữ liệu:**
- Mỗi request đều tính mới (không có cache), nên chỉ poll khi cần: tab "Đang diễn ra", hoặc tab "Tất cả" của hôm nay khi có trận live, mỗi 30–60 giây. Ngày đã qua hoặc tương lai: không cần poll.
- Gửi `Accept-Encoding: gzip`. Server không tự nén endpoint này, Cloudflare nén ở edge.
- Khi người dùng thêm/bỏ đội yêu thích, gọi lại ngay.
- Chỉ 50 đội và 50 trận cuối mảng được dùng. Nếu người dùng theo dõi nhiều hơn, client nên đặt các đội mới/quan trọng ở cuối mảng.

## 10. Trường dữ liệu của một event

Ví dụ thật từ `type=all`, VN, ngày 20/09 (trận Hà Nội – Đà Nẵng, thắng thua bằng luân lưu). Rút gọn:
```json
{
  "id": "6hqac9lulwjqvme",
  "slug": "tt-hanoi-shb-da-nang",
  "startTimestamp": 1789906500,
  "status": { "code": 120, "description": "AP", "type": "finished" },
  "time": {},
  "homeTeam": { "id": "go6v7illv9zntnv", "name": "Hà Nội", "shortName": "Hanoi", "slug": "hanoi" },
  "awayTeam": { "id": "sybadnln7k2sdt6", "name": "Đà Nẵng", "shortName": "Da Nang", "slug": "da-nang" },
  "homeScore": { "display": 1, "current": 1, "period1": 1, "period2": 0, "penalty_score": 3,
                 "overTime_score": 0, "ft_score_only": 1, "corner": 5, "yellow_card": 1, "red_card": 0 },
  "awayScore": { "display": 1, "penalty_score": 4, "corner": 4, "yellow_card": 3 },
  "homePenalty": 3, "awayPenalty": 4, "homeCornerKicks": 5, "homeYellowCards": 1,
  "agg_score": { "home_score": -1, "away_score": -1, "related_id": "" },
  "aggHomeScore": -1, "aggAwayScore": -1,
  "winnerCode": 0, "lineup": 0, "roundInfo": { "round": 0 },
  "tournament": {
    "id": "o014smco5e2s6pk", "name": "National Cup", "slug": "national-cup", "priority": 173,
    "category": { "id": "bm0nxitodju9p9u", "name": "Vietnam", "slug": "vietnam" },
    "section": { "id": "ngy0or5jh3qwzv3", "name": "Asia" },
    "hasBracket": true, "group_num": 0, "group_stage_count": 0, "competition_abbr": "",
    "primary_color": "#64ae54", "secondary_color": "#00558e", "season_id": "go6v7il127antnv"
  },
  "season_id": "…", "stage_id": "…", "incidentPen": [[], []]
}
```

**Khác biệt giữa nhánh ES và nhánh live:** So sánh cùng trận Vancouver – Inter Toronto lúc 10:44 ngày 24/09. Tỉ số, trạng thái, `time` giống nhau. Các trường sau khác nhau:

| Trường | `type=all` (ES) | `type=live` | Ảnh hưởng |
|---|---|---|---|
| `lineup` | 0 | 1 | Nhánh ES không cập nhật cờ đội hình. Không dựa vào `lineup` ở tab Tất cả / Kết thúc để ẩn nút "Đội hình". |
| `tournament.country` | không có | `{id, name, slug}` | Dùng `category` cho header. |
| `tournament.section` | `{id, name}` (khu vực, ví dụ "Americas") | không có | Không nên dùng. |
| `tournament.type` | không có | 1 | — |
| `tournament.competition_abbr`, `group_stage_count` | `""`, 0 | không có | — |
| `homeTeam.slug` | `vancouver` | `vancouver-fc` | Link trang đội phải dùng `id`, không dùng `slug`. |
| `is_id` | không có | `""` | — |

**Trường cần lưu ý:**

| Trường | Ý nghĩa / cách dùng |
|---|---|
| `status.code` / `type` | 0 chưa đá (not_started), 5/6/7 hiệp 1/nghỉ/hiệp 2 (inprogress), 100/110/120 kết thúc (finished). |
| `homeScore.display` | Tỉ số hiển thị (tính cả hiệp phụ nếu có). |
| `homeScore.current`, `period1` | Tỉ số hiệp 1 (tên `current` là tên cũ, dễ gây nhầm). |
| `penalty_score`, `homePenalty` | Tỉ số luân lưu. |
| `tournament.priority` | Tier chung của giải. Không phải khoá sắp của ba nhánh ES (mục 06). |
| `tournament.stage` | Chỉ có với trận vòng bảng hoặc vòng có tên (ví dụ Asian Games "Group A"). |
| `tournament.hasBracket` | Giải có sơ đồ nhánh đấu (ví dụ Cúp Quốc gia). |
| `aggHomeScore` / `aggAwayScore` | Tổng hai lượt, -1 nếu không có. |

## 11. Cache & hiệu năng

- **Lưu lượng:** 1.729.697 request trong 24 giờ tính đến 10:46 ngày 24/09/2026 (`fhm_requests_total{endpoint="my-matches"}`). Đây là endpoint có lưu lượng lớn nhất trong 5 endpoint.
- **Độ trễ server:** p50 4,5 ms, p95 24 ms, p99 157 ms (`fhm_http_request_duration_seconds`, 24 giờ). p50 thấp gợi ý phần lớn request có yêu thích rỗng hoặc ít trận. Metric không chia theo `type`.
- **HTTP status:** 1.729.819 lần 200, 2 lần 422 trong 24 giờ.
- **Cache response:** Không có. Mỗi request đều đọc Redis (realtime, kết thúc hôm nay, `matches_daily`) và query ES (`home_page`, bản dịch). Header `cache-control: public, max-age=3` được gắn chung cho mọi route, nhưng Cloudflare không cache POST (`cf-cache-status: DYNAMIC`).
- **Memo Opta:** Field `opta_scores` theo ngày được giữ trong RAM của pod theo TTL của field, mỗi lần chỉ một request đọc Redis. Theo ghi chú trong code, memo này được thêm sau khi việc đọc field ở mọi request làm cạn pool kết nối Redis, khiến tỉ số rơi về dữ liệu cũ. Khi Redis lỗi, pod dùng lại bản cũ thay vì bỏ overlay.
- **Nén:** Server không nén (body khác nhau theo người dùng, nén mỗi request tốn CPU). Cloudflare nén gzip ở edge nếu client gửi `Accept-Encoding: gzip`.

## 12. Lưu ý & câu hỏi mở

| # | Vấn đề | Ảnh hưởng | Đề xuất |
|---|---|---|---|
| 1 | `offsetTimezone` bị bỏ qua với 43/54 locale, trong đó có VN và GB | GB giờ mùa hè nhận ngày theo UTC. Trận 00:30 BST nằm ở ngày hôm trước. | Xác nhận với product. Nếu cần, thêm `allowedOffsets` cho GB (0, −60) và các nước châu Âu có giờ mùa hè. |
| 2 | Nhánh ES không gom theo giải | Hai giải cùng tier xen kẽ nhau, một giải có thể có nhiều header. | Chấp nhận và vẽ theo đoạn liền nhau, hoặc gom theo giải ở server giống nhánh live. |
| 3 | Thứ tự nhánh live khác nhánh all | Cùng trận live, tab "Tất cả" và "Đang diễn ra" có thể xếp khác nhau. | Thống nhất một khoá sắp nếu product thấy cần. |
| 4 | Trận realtime bổ sung nằm cuối danh sách | Trận live thiếu trong ES đứng sau mọi trận khác, kể cả trận cùng giải. | Sắp lại toàn bộ sau khi nối, hoặc chấp nhận vì hiếm gặp. |
| 5 | Trận hoãn / huỷ ở ngày cũ bị ẩn | Người dùng không thấy trận của đội mình bị hoãn. | Xác nhận với product. |
| 6 | Tên quốc gia/khu vực không dịch; `lineup` luôn 0 ở nhánh ES; `winnerCode` luôn 0 | Hiển thị tiếng Anh, ẩn nhầm nút đội hình, không tô được đội thắng. | Client xử lý như mục 09. Về lâu dài bổ sung ở server. |
| 7 | `startDate` bắt buộc với `type=live`; `page` được validate nhưng không dùng | Hợp đồng API gây nhầm. | Ghi rõ trong tài liệu API cho client. |
| 8 | Không cache, lưu lượng lớn nhất | Mỗi request đọc Redis và query ES. | Client không gọi khi yêu thích rỗng, chỉ poll khi có trận live. Server có thể cân nhắc memo ngắn theo (locale, type, ngày, tập yêu thích đã sắp). |
| 9 | Giới hạn 500 trận từ ES, 50 đội, 50 trận | Hiếm khi chạm trong một ngày, nhưng yêu thích quá 50 bị cắt từ đầu mảng. | Ghi rõ cho client. |

## 13. Phụ lục: vị trí trong code

| Phần | File |
|---|---|
| Mount route | `cmd/api/main.go:474` |
| Handler | `internal/adapter/inbound/http/mymatches_handler.go:33` |
| Validate body / path | `internal/adapter/inbound/http/validate.go:362, :384` |
| Giải mã yêu thích (50 phần tử cuối) | `internal/core/domain/filter/filter.go:146` |
| Compute, rẽ nhánh | `internal/app/mymatches/service.go:147, :170` |
| Nhánh live / upcoming–finish / all | `internal/app/mymatches/service.go:190, :227, :253` |
| Query ES, sắp | `service.go:335`; `internal/core/usecase/mymatches.go:42, :82` |
| Khung giờ theo type | `internal/core/usecase/mymatches.go:108`; `internal/core/domain/datewindow/datewindow.go:116` |
| Chọn offset theo locale | `internal/core/usecase/scheduled.go:791`; `internal/core/domain/datamock/data/timezone_by_locale.json` |
| Overlay, bỏ trận treo, lọc type | `internal/core/usecase/process_es.go:21`; `scheduled.go:597, :615`; `live_overlay.go:214` |
| Chi tiết tỉ số Opta, memo | `service.go:359, :385`; `internal/app/mymatches/optamemo.go:99`; `internal/core/usecase/opta_overlay.go:47` |
| Sắp và gom nhánh live | `internal/core/usecase/mymatches.go:157` |
| Dịch tên | `service.go:430`; `mymatches.go:241` |
| Đóng gói, response rỗng | `mymatches.go:269, :304`; `internal/core/usecase/envelope.go:191` |

Dữ liệu lấy từ production (chỉ đọc), mỗi ví dụ một request, 10:44–10:47 giờ VN ngày 24/09/2026. Số liệu lưu lượng và độ trễ lấy từ Prometheus cùng thời điểm. Logic được phân tích trên nhánh main tại commit 25f2d06.
