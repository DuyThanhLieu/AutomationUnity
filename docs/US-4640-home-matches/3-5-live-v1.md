# Trận đang diễn ra — endpoint live (v1)

> Nguồn: Vuong Phan, doc 3/5 trong US-4640

**POST** `/api/v2/sport/football/events/live/locale/{locale}`

Endpoint trả mọi trận bóng đá đang live tại thời điểm gọi, dùng cho tab "Live" của trang chủ. Endpoint không nhận ngày hay type. Trận được xếp hạng theo cùng quy tắc ưu tiên của UTD-533 (gợi ý, giải yêu thích, giải hot). Sau đó V1 chọn 10 giải để trả chi tiết trong `events` và gom các giải còn lại thành danh sách `otherCompetitions`. Tài liệu này mô tả từng bước và minh hoạ bằng dữ liệu production thật.

- Service: `api-football-home-matches` (Go)
- Ticket: UTD-533
- Dữ liệu lấy từ prod: 23/09/2026, 21:05 giờ VN
- Host prod: `api.uni-score.com`
- Liên quan: scheduled-v2 · scheduled-v1

**Đầu vào:** Chỉ cần `locale`. Không có ngày, không có type: danh sách luôn là "mọi trận đang live ngay lúc này" mà pod đang giữ trong RAM.

**Events:** Tối đa 10 giải. Sau khi xếp hạng, V1 **sắp lại toàn bộ theo thứ tự giải**, nên trận gợi ý hay trận ghim của admin **không chắc nằm đầu danh sách**.

**Giải đấu khác:** Mỗi giải ngoài top 10 là một dòng có `match_count`. Mở một giải bằng `competitionIds`. Gửi `competitionId` (số ít) sẽ **luôn nhận danh sách rỗng**.

**Lưu lượng:** Khoảng 11.400 request/ngày, bằng 1,4% của live-v2 (khoảng 818.000). Response được memo 500 ms trên từng pod.

## 01. Tổng quan

Endpoint live có hai phiên bản chạy chung một service và một pipeline xếp hạng. Chúng chỉ khác nhau ở bước cuối, lúc đóng gói response:

| Phần | live (v1) — tài liệu này | live-v2 |
|---|---|---|
| `data.events` | Trận của 10 giải được chọn, sắp theo thứ tự giải (xem mục 05). | Tất cả trận live, giữ nguyên thứ tự xếp hạng, thêm phần gom trận theo bảng và `aggHomeScore`/`aggAwayScore`. |
| `data.otherCompetitions` | Mỗi giải còn lại một dòng kèm số trận. | Không có |
| `data.pagination` | `page`, `size` (5000), `hasNextPage`, `total`. `total` là tổng số trận live, gồm cả trận nằm trong giải khác. | Giống, nhưng `total` bằng đúng số `events`. |
| Lọc theo giải | `competitionIds` (và `competitionId`, nhưng trường này bị lỗi) | Bị bỏ qua |

**⚠️ Tên metric dễ nhầm:** Trong metric `fhm_requests_total`, route v1 được gắn nhãn `endpoint="live-v1"`, còn live-v2 lại có nhãn `endpoint="live"`. Số liệu 24 giờ (VictoriaMetrics, lấy ngày 23/09/2026): live-v1 có 11.078 request vào được cache và 287 request không vào cache. live-v2 có 608.714 và 209.631. Khi xem dashboard, đừng đọc nhãn `live` là route v1.

## 02. Request & response

**URL:**
```
POST https://api.uni-score.com/api/v2/sport/football/events/live/locale/{locale}?language={lang}&offset={phút}
```

Route có ở cả `/api/v1/…` và `/api/v2/…`, hai route cùng một handler. Mount tại `cmd/api/main.go:475`.

| Tham số | Vị trí | Ý nghĩa |
|---|---|---|
| `locale` | path | Mã quốc gia của người dùng (VN, GB, US…). Quyết định đội tuyển quốc gia nào được ưu tiên, danh sách giải hot, CLB nổi tiếng và admin top match. |
| `language` | query | Ngôn ngữ để dịch tên giải, quốc gia, khu vực và đội. Giá trị không hợp lệ sẽ rơi về mặc định. |
| `offset` | query | Lệch múi giờ, tính bằng phút. Endpoint live **không dùng offset để lọc trận**. Offset (theo quy ước `getTimezoneOffset` của JS, ví dụ VN là -420) chỉ quyết định có lấy thêm admin top match của ngày mai hay không (xem bước 10 ở mục 03). Trường `offsetTimezone` trong body bị ghi đè bằng giá trị này, nên gửi trong body không có tác dụng. |

**Body (JSON, tất cả tuỳ chọn):**

| Trường | Kiểu | Tác dụng |
|---|---|---|
| `competitionsFavorite` | string[] | Giải yêu thích (chỉ lấy 50 phần tử cuối). Các giải này được đưa lên đầu danh sách 10 giải. |
| `matchesFavorite` | string[] | Trận yêu thích. Giải của các trận này được ưu tiên vào top 10 (ngay sau giải yêu thích). Khi bật `sortByMatchTime`, các trận này được ghim lên đầu. |
| `competitionIds` | string[] (id đã mã hoá), tối đa 100 | Chuyển sang luồng lọc theo giải: chỉ trả các trận live của những giải này (xem mục 07). |
| `competitionId` | string | Chỉ dùng khi `competitionIds` rỗng. **Bị lỗi:** id bị giải mã hai lần nên không khớp giải nào, kết quả luôn rỗng (xem mục 07). |
| `sortByMatchTime` | boolean | `true` thì bỏ qua top 10 và sắp mọi trận theo giờ bắt đầu. Được ưu tiên hơn `competitionIds`. |
| `page` | số dương | Mặc định 1. Mỗi trang có 5000 trận, nên thực tế luôn dùng trang 1. Server chấp nhận cả `"2"` hay `true` và tự ép kiểu sang số. |
| `offsetTimezone` | string | Được validate nhưng bị bỏ qua. Hãy dùng `?offset=`. |

Body sai kiểu trả HTTP 422, dùng chung bộ kiểm tra với scheduled (trừ `sortOtherMatches`, trường này bị bỏ đi mà không báo lỗi).

**Response (luồng mặc định):**
```json
{
  "code": 1,
  "message": "",
  "data": {
    "events": [ /* SportEvent — xem mục 11 */ ],
    "otherCompetitions": [
      {
        "competition_id": "jz5xx7notg8rbib",
        "competition_name": "CAF U20 Africa Cup of Nations qualification",
        "competition_short_name": "caf-u20-africa-cup-of-nations-qualification",
        "competition_tier": 1000,
        "primary_color": "#e41636",
        "secondary_color": "#bc1723",
        "match_count": 2,
        "country_id": null,
        "country_name": "",
        "category_id": "9d23xmvkhxqg8ny",
        "category_name": "Châu Phi"
      }
      /* … mỗi giải ngoài top 10 một dòng */
    ],
    "pagination": { "page": 1, "size": 5000, "hasNextPage": false, "total": 38 }
  }
}
```

**Các trường hợp đặc biệt:**

| Tình huống | Response | Client nên làm |
|---|---|---|
| Không có trận nào đang live | `code: 2` (EMPTY_DATA). `events: []`, `otherCompetitions: []`, `pagination` có mọi trường bằng 0. | Hiện trạng thái trống "Hiện không có trận nào đang diễn ra". Không coi đây là lỗi. |
| Lỗi đọc dữ liệu live | code lỗi (CodeResError), phần `data` giống trường hợp rỗng. | Giữ danh sách cũ trên màn hình và thử lại ở lần poll sau. |
| Lỗi encode ở server | HTTP 200, body `{}`. | Coi như lỗi tạm thời và giữ danh sách cũ. |
| Body sai kiểu | HTTP 422 kèm danh sách lỗi. | Lỗi của client, cần sửa request. |

**Gọi thử:**
```bash
curl -s -X POST 'https://api.uni-score.com/api/v2/sport/football/events/live/locale/VN?language=vi' \
  -H 'Content-Type: application/json' -d '{}'
```

## 03. Luồng xử lý

Các bước 1–11 dùng chung với live-v2. Chỉ bước 12 là riêng của V1.

1. **Parse & validate** — Đọc `locale`, `language`, `?offset=` và body. Body sai kiểu trả 422. `page` được ép sang số.
2. **Memo 500 ms** — Nếu body không có `competitionsFavorite`, `matchesFavorite`, `competitionIds` hay `competitionId`, response được lấy từ memo RAM của pod theo key `v1|locale|language|offset|page|sortByMatchTime`. Chi tiết ở mục 12.
3. **Giải mã id trong body** — Giải mã danh sách yêu thích. `competitionIds` được giải mã. Nếu mảng này rỗng thì dùng `competitionId`, nhưng trường này bị giải mã hai lần (port nguyên từ bản NestJS).
4. **Lấy mọi trận đang live** — Đọc map `matches_real_time` trong RAM của pod. Map này được cập nhật liên tục từ luồng realtime nên bước này không cần gọi Redis. Map rỗng thì trả ngay `code: 2`.
5. **Danh sách giải hot** — Lấy hai danh sách: (a) hot list của đúng locale, dùng để xếp hạng ở bước 8; (b) hot list của locale, nếu không có thì dùng của GB, dùng để chọn 10 giải ở bước 12.
6. **Dựng SportEvent** — Ghép dữ liệu live với lịch trong ngày (`matches_daily`) và bảng mapping, rồi phủ thêm dữ liệu Opta (tỉ số, phút, thẻ, phạt góc) nếu có. Trận được duyệt theo id nên kết quả ổn định giữa các lần gọi.
7. **Gắn tên vòng / bảng** — Trận vòng bảng của mọi giải có metadata được gắn `tournament.stage` và `group_stage_count`. Trận knock-out của UEFA và World Cup được gắn tên vòng. Nếu `stage_id` cũ không ra tên, server lấy lại `stage_id` đúng từ Postgres.
8. **Sắp cơ bản** — Sắp theo tier của giải (`priority`, không có thì coi là 1000), rồi đến tên giải (tên gốc, trước khi dịch). Sau đó gom trận cùng giải lại, trong mỗi giải sắp theo giờ bắt đầu.
9. **Xếp hạng theo locale** — Chia trận vào 8 nhóm ưu tiên và nối lại theo thứ tự cố định (xem mục 04). Trận thuộc nhóm "gợi ý" được gắn `tournament.suggestion = 1`.
10. **Admin top match** — Đọc Redis `top-match:<ngày>:<locale>`. Ngày được tính theo giờ Việt Nam (UTC+7). Nếu ngày đó trùng với ngày hiện tại theo offset của client (`now − offset phút`, ví dụ VN gửi -420) thì đọc thêm key của ngày mai. Trận ghim của ngày mai được xếp nối tiếp sau vị trí cuối cùng của hôm nay. Trận được ghim sẽ chuyển tới vị trí `order` admin đặt và được gắn cờ gợi ý.
11. **Dịch tên** — Dịch tên giải, quốc gia, khu vực và đội theo `language`. Giải châu lục hay quốc tế chỉ giữ `tournament.category` và bỏ `country`. Giải quốc nội có cả `country` và `category` (cùng giá trị).
12. **Đóng gói V1 (riêng V1)** — Rẽ nhánh: `sortByMatchTime` → sắp theo giờ (mục 08). Nếu không, có `competitionIds` → lọc theo giải (mục 07). Nếu không có cả hai → chọn 10 giải và gom giải khác (mục 05, 06). Cuối cùng mã hoá id và trả về.

## 04. Xếp hạng trận theo locale (bước 9)

Mỗi trận rơi vào nhóm đầu tiên mà nó thoả điều kiện, theo đúng thứ tự dưới đây. Các nhóm sau đó được nối lại theo thứ tự này. Đây cũng chính là thứ tự của live-v2.

1. **Đội tuyển quốc gia của locale, từ U20 trở lên** — Ví dụ locale VN: tuyển Việt Nam, U23 Việt Nam. Sắp theo `youth_type` (đội lớn trước). Trận được gắn `youth_type`. *(gợi ý)*
2. **CLB nổi tiếng của quốc gia người dùng** — Đội thuộc quốc gia của locale và đang đá giải nằm trong danh sách "famous" (tra Elasticsearch, cache 60 giây). Sắp theo giờ bắt đầu. *(gợi ý)*
3. **Derby giữa hai đội "sub-top"** — Cả hai đội đều nằm trong danh sách sub-top. Sắp theo tier của giải, rồi đến giờ. *(gợi ý)*
4. **Giải yêu thích** — Giải nằm trong `competitionsFavorite`. *(ưu tiên)*
5. **Giải hot của locale** — Sắp theo vị trí của giải trong hot list. Nhóm này chỉ dùng hot list của đúng locale, không rơi về GB. *(ưu tiên)*
6. **Đội tuyển trẻ dưới U20 của locale** — U17, U19… Sắp theo `youth_type`. Trận được gắn `youth_type` nhưng **không** được gắn cờ gợi ý. *(thường)*
7. **Trận có một đội sub-top** — Sắp theo tier của giải, rồi đến giờ. *(thường)*
8. **Còn lại** — Giữ thứ tự sắp cơ bản ở bước 8: tier tăng dần, rồi tên giải. *(thường)*

Sau đó admin top match (bước 10) có thể chèn trận ghim vào một vị trí cụ thể. Trên V1, thứ tự này còn bị sắp lại theo giải ở bước tiếp theo.

## 05. V1: chọn 10 giải và sắp lại theo giải

Đây là điểm khác biệt lớn nhất giữa V1 và live-v2.

**Bước A: lập danh sách 10 giải**
1. Nối ba danh sách theo thứ tự: giải yêu thích (`competitionsFavorite`) → giải của các trận yêu thích (`matchesFavorite`) → hot list của locale (nếu locale không có thì dùng của GB).
2. Chỉ giữ những giải đang có trận live, rồi cắt lấy 10 phần tử đầu. Phần tử trùng không bị loại, nên một giải vừa yêu thích vừa hot sẽ chiếm hai suất.
3. Nếu chưa đủ 10, lấy thêm các giải khác theo thứ tự chúng xuất hiện lần đầu trong danh sách đã xếp hạng ở mục 04.

**Bước B: sắp lại events theo thứ tự giải**

`events` chỉ gồm trận của những giải trong danh sách, sắp ổn định theo vị trí của giải trong danh sách đó. Hệ quả:
- Tất cả trận của cùng một giải luôn đứng liền nhau. Client có thể vẽ header theo giải mà không lo bị tách.
- Thứ tự trong một giải vẫn giữ theo kết quả xếp hạng (trận gợi ý hay trận ghim đứng trước trận thường của cùng giải).
- Thứ tự giữa các giải theo danh sách top 10, **không theo nhóm gợi ý**. Nếu giải có trận gợi ý không nằm trong hot list, giải đó chỉ được thêm ở bước bù và có thể đứng sau các giải hot. Tương tự, trận admin ghim ở vị trí 1 có thể bị đẩy xuống.

**⚠️ Trận gợi ý không chắc ở đầu danh sách:** UTD-533 muốn khối gợi ý đứng đầu. Trên live-v2 điều này đúng. Trên V1 thì không đảm bảo, vì bước B sắp lại theo giải. Muốn hiện khối "Gợi ý cho bạn" trên V1, client phải tự lọc các trận có `tournament.suggestion === 1` và đưa lên đầu. Đây là hành vi port nguyên từ bản NestJS (`getTopLeaguesIds` và `sortByTopLeagueIndex`), không phải lỗi mới.

**Minh hoạ trên prod: locale GB, 21:05–21:09 giờ VN ngày 23/09/2026**

Trận "Sweden U17 – N. Ireland U17" có U17 Bắc Ireland là đội trẻ của GB (youth_type 8), nên thuộc nhóm 6. Không giải live nào nằm trong hot list GB (đối chiếu với dữ liệu hot list trong repo), nên cả 10 giải đều đến từ bước bù, theo thứ tự xuất hiện. International Friendly xuất hiện đầu tiên nhờ trận của Bắc Ireland. Vì vậy V1 kéo cả trận "Finland U17 – France U17" lên đứng ngay sau, trong khi live-v2 để trận này ở vị trí 4.

| # | live (V1) — sắp lại theo giải | live-v2 — giữ thứ tự xếp hạng |
|---|---|---|
| 1 | Sweden U17 – N. Ireland U17 (International Friendly, youth_type 8) | Sweden U17 – N. Ireland U17 (International Friendly, youth_type 8) |
| 2 | Finland U17 – France U17 (International Friendly) | PAOK (W) – Spartak Myjava (W) (UEFA EL W) |
| 3 | PAOK (W) – Spartak Myjava (W) (UEFA EL W) | Kladno – Banik (Czech Cup) |
| 4 | Kladno – Banik (Czech Cup) | Finland U17 – France U17 (International Friendly) |
| 5 | Kmka – Zimamoto SC (Premier League) | Kmka – Zimamoto SC (Premier League) |
| 6 | Mlandege – KVZSC (Premier League) | Mlandege – KVZSC (Premier League) |
| 7 | JDT III U20 – Kedah U20 (President Cup) | JDT III U20 – Kedah U20 (President Cup) |
| 8 | CS Omega – Progresul Mogosoaia (Liga III) | CS Omega – Progresul Mogosoaia (Liga III) |

Hai request cách nhau khoảng 3 phút. Danh sách trận không đổi trong khoảng đó.

## 06. Giải đấu khác (otherCompetitions)

Các trận không thuộc 10 giải được gom lại, mỗi giải một dòng:

| Trường | Nguồn | Ghi chú |
|---|---|---|
| `competition_id` | `tournament.id` | Đã mã hoá. Dùng làm `competitionIds: [id]` khi người dùng bấm mở giải. |
| `competition_name` | `tournament.name` | Đã dịch theo `language`. |
| `competition_short_name` | `tournament.slug` | Là slug, **không phải** tên ngắn (ví dụ `ukrainian-u19-liga`). Đừng hiển thị trường này. |
| `competition_tier` | `tournament.priority` | Không có thì là 0. Giải chưa cấu hình tier thường có giá trị 1000. |
| `primary_color`, `secondary_color` | `tournament` | Không có thì là chuỗi rỗng. |
| `match_count` | đếm | Số trận đang live của giải. Không có `match_live_count` như scheduled-v1, vì mọi trận ở đây đều đang live. |
| `country_id`, `country_name` | `tournament.country` | Giải châu lục hay quốc tế có `country_id: null` và `country_name: ""`. |
| `category_id`, `category_name` | `tournament.category` | Khu vực, ví dụ "Châu Phi" hay "Quốc tế". Có thể là `null` hoặc chuỗi rỗng. |

**Thứ tự:** Các dòng theo thứ tự giải xuất hiện lần đầu trong danh sách đã xếp hạng. Server **không** sắp lại theo tier như scheduled-v1. Với đa số giải (nhóm 8), thứ tự này trùng với "tier tăng dần, rồi tên giải gốc". Nhưng một giải có trận ở nhóm cao hơn (ví dụ trận của đội trẻ quốc gia) sẽ được đẩy lên trước. Tên dùng để sắp là tên gốc, trước khi dịch. Vì vậy khi xem bằng tiếng Việt, danh sách có thể trông không theo thứ tự chữ cái (ví dụ "Cúp Slovakia" đứng ở vị trí của "Slovak Cup").

**Phân trang:** `pagination.total` là tổng số trận live (trận trong `events` cộng trận trong giải khác). `hasNextPage` lấy từ phân trang của danh sách giải khác. Mỗi trang có 5000 phần tử nên trong thực tế luôn chỉ có một trang, và client không cần phân trang.

## 07. Lọc theo giải (competitionIds)

Khi body có `competitionIds`, V1 bỏ qua bước chọn 10 giải và trả:
- các trận live thuộc những giải đã gửi, giữ thứ tự xếp hạng ở mục 04;
- chỉ những trận có đủ id đội nhà và đội khách;
- loại các trận có đội tuyển quốc gia của locale (mọi lứa tuổi). Ví dụ với locale VN, trận của U23 Việt Nam sẽ không xuất hiện khi lọc giải của trận đó. Hành vi này port từ NestJS. Có lẽ lý do là các trận đó đã hiện ở khối gợi ý;
- `otherCompetitions: []`, `pagination.total` bằng số trận sau khi lọc.

**⚠️ `competitionId` (số ít) luôn trả rỗng:** Server giải mã `competitionId` một lần khi đọc body, rồi giải mã thêm một lần nữa khi đưa vào danh sách lọc (port nguyên từ bản NestJS). Id sau hai lần giải mã không khớp giải nào. Kiểm chứng trên prod lúc 21:05 ngày 23/09/2026 với Liga III (`87dyw5ro3j7ni6u`):

| Body | Kết quả |
|---|---|
| `{"competitionIds":["87dyw5ro3j7ni6u"]}` | 14 trận, `total: 14` |
| `{"competitionId":"87dyw5ro3j7ni6u"}` | 0 trận, `code: 1`, `total: 0` |

Client phải dùng `competitionIds`. Đây là điểm **ngược** với scheduled-v1, nơi `competitionId` là trường đúng.

## 08. Sắp theo giờ (sortByMatchTime: true)

- Mọi trận live được sắp ổn định theo `startTimestamp` tăng dần. Trận bắt đầu cùng giờ giữ thứ tự xếp hạng.
- Nếu có `matchesFavorite`, các trận đó được ghim lên đầu theo thứ tự trong mảng.
- Không chọn top 10, nên response chứa tất cả trận.
- Response **không có key** `otherCompetitions` (không phải mảng rỗng mà là không có key). Client phải xử lý trường hợp key này vắng mặt.
- Cờ `tournament.suggestion` vẫn còn trên từng trận, vì bước xếp hạng vẫn chạy.

## 09. Ví dụ dữ liệu thật

Chụp lúc 21:05 giờ VN ngày 23/09/2026 (14:05 UTC). Có tổng cộng 38 trận live. Phút thi đấu trong bảng do tài liệu này ước tính từ `time.currentPeriodStartTimestamp` tại thời điểm chụp, API không trả trường phút. Cột "V2 #" là vị trí của cùng trận trên live-v2 cùng locale.

**VN · mặc định:** Không giải live nào nằm trong hot list VN (đối chiếu với dữ liệu hot list trong repo), nên cả 10 giải đến từ bước bù và theo thứ tự tier. 28 trận của 10 giải nằm trong `events`, 10 trận của 8 giải còn lại nằm trong `otherCompetitions`. Thứ tự 28 trận trùng với 28 trận đầu của live-v2.

```bash
curl -s -X POST 'https://api.uni-score.com/api/v2/sport/football/events/live/locale/VN?language=vi' \
  -H 'Content-Type: application/json' -d '{}'
```

- events: 28
- giải trong events: 10
- otherCompetitions: 8 giải
- pagination.total: 38

| # | V2 # | Bắt đầu | Giải (tier) | Trận | Tỉ số | Phút (ước tính) |
|---|---|---|---|---|---|---|
| 1 | 1 | 20:00 | UEFA EL W (— không quốc gia/khu vực —, tier 140) | PAOK (W) vs Spartak Myjava (W) | 0-2 | 49' Hiệp 2 |
| 2 | 2 | 21:00 | Czech Cup (Cộng hòa Séc, tier 183) | Kladno vs Banik | 0-0 | 6' Hiệp 1 |
| 3 | 3 | 21:00 | International Friendly (Quốc tế, tier 198) | U17 Sweden vs U17 Bắc Ireland | 0-0 | 6' Hiệp 1 |
| 4 | 4 | 21:00 | International Friendly (Quốc tế, tier 198) | U17 Phần Lan vs U17 Pháp | 0-0 | 5' Hiệp 1 |
| 5 | 5 | 20:00 | Premier League (Tanzania, tier 275) | Kmka vs Zimamoto SC | 0-1 | HT |
| 6 | 6 | 20:00 | Premier League (Tanzania, tier 275) | Mlandege vs KVZSC | 0-1 | HT |
| 7 | 7 | 19:30 | President Cup (Malaysia, tier 370) | JDT III U20 vs Kedah U20 | 2-0 | 72' Hiệp 2 |
| 8-21 | 8-21 | 21:00 | Liga III (Romania, tier 458, 14 trận) | ... | | 4'-10' Hiệp 1 |
| 22 | 22 | 20:00 | Reserve League (Argentina, tier 502) | Acassuso (R) vs Los Andes (R) | 1-0 | HT |
| 23 | 23 | 19:30 | B League (Israel, tier 516) | Tzeirey Tamra vs Beit Shean | 1-0 | 81' Hiệp 2 |
| 24 | 24 | 19:20 | Youth League (Argentina, tier 660) | Metalurgico U20 vs Defensores Glew U20 | 1-1 | 90+' Hiệp 2 |
| 25-28 | 25-28 | 21:00 | BIH PL-RS (— không quốc gia/khu vực —, tier 1000, 4 trận) | ... | | 6'-8' Hiệp 1 |

**otherCompetitions (8 giải):**

| # | Giải (id) | short_name (slug) | tier | match_count | country | category |
|---|---|---|---|---|---|---|
| 1 | CAF U20 Africa Cup of Nations qualification (`jz5xx7notg8rbib`) | caf-u20-africa-cup-of-nations-qualification | 1000 | 2 | null | Châu Phi (`9d23xmvkhxqg8ny`) |
| 2 | CONMEBOL Women's South American Games (`jqcfxzpoe4uzp9p`) | conmebol-womens-south-american-games | 1000 | 1 | null | Châu Mỹ (`0gx7lm7ph0m2wdk`) |
| 3 | FIFA U20 Women's World Cup (`glof8t46pvua33u`) | fifa-u20-womens-world-cup | 1000 | 1 | null | Quốc tế (`kp3glrw7hwqdyjv`) |
| 4 | GHA SC W (`bm0nxitoelzs3t6`) | gha-sc-w | 1000 | 1 | Ghana (`7au4xbkox5t97f7`) | Ghana (`4zp5rzghp5q82w1`) |
| 5 | Italy Amateur Eccellenza Puglia (`7au4xbko3v8r31c`) | italy-amateur-eccellenza-puglia | 1000 | 2 | Ý (`70asdo2npgu7tmm`) | Ý (`49vjxm8ghgr6odg`) |
| 6 | MPRE LW (`2wogs0kot6js1xj`) | mpre-lw | 1000 | 1 | Malawi (`2es0s3ko9jppjyr`) | Malawi (`9dn1m1gh1jmoepl`) |
| 7 | Cúp Slovakia (`jy2us9to1jp3bmq`) | slovak-cup | 1000 | 1 | Slovakia (`jqcfxzpoopuzp9p`) | Slovakia (`gpxwrxlhgpryk0j`) |
| 8 | Ukrainian U19 Liga (`g38gsxoownbrl7t`) | ukrainian-u19-liga | 1000 | 1 | Ukraina (`2lis8tcvpot2eym`) | Ukraina (`9kdj2ryohoq1zpg`) |

*(Tài liệu gốc còn có ví dụ locale GB và VN với `competitionIds = Liga III` — xem mục 05 cho ví dụ GB, mục 07 cho ví dụ lọc Liga III.)*

## 10. Hiển thị trên web / app

**Bố cục:**
- Khối "Gợi ý cho bạn" (tuỳ chọn): lọc các trận có `tournament.suggestion === 1` và đặt lên đầu, vì V1 không đảm bảo thứ tự này (mục 05).
- Các giải trong `events`: giữ nguyên thứ tự server. Vẽ header mỗi khi `tournament.id` đổi. Nếu có `tournament.stage.name` thì hiện thêm tên vòng hay bảng.
- "Giải đấu khác": mỗi dòng của `otherCompetitions` là một hàng có thể bấm. Hiện `competition_name`, quốc gia hoặc khu vực và badge `match_count` (ví dụ "2 trận live"). Khi bấm, gọi lại endpoint với `{"competitionIds":[competition_id]}` để mở rộng ngay tại chỗ.
- Trạng thái trống khi `code === 2`.

**Header giải:**
- Giải quốc nội: "`tournament.country.name` · `tournament.name`" (ví dụ "Romania · Liga III").
- Giải châu lục hay quốc tế: không có `country`, dùng `tournament.category.name` (ví dụ "Quốc tế · International Friendly").
- Một số giải không có cả hai (trên prod, 5/28 trận VN, ví dụ UEFA EL W và BIH PL-RS). Khi đó chỉ hiện tên giải.
- Có thể dùng `primary_color` làm dải màu của header.

**Phút thi đấu:** API không trả phút. Client tự tính từ `status.code` và `time`:
- `5` (1st_half): `⌊(now − currentPeriodStartTimestamp)/60⌋ + 1`, quá 45 thì hiện "45+'".
- `6` (halftime): hiện "HT". Lúc này `currentPeriodStartTimestamp` bằng 0.
- `7` (2nd_half): như trên cộng 45, quá 90 thì hiện "90+'".
- `14` (overtime), `13` (penalties), `15` (interrupted): hiện nhãn tương ứng.
- `time.announcedInjuryTime` (nếu > 0) có thể hiện dạng "+3".

Công thức ở trên là gợi ý, cần đối chiếu với cách app hiện tại đang tính.

**Tỉ số & thông tin phụ:**
- Tỉ số: `homeScore.display` và `awayScore.display`.
- Thẻ đỏ: `homeRedCards`/`awayRedCards` (hiện icon khi > 0).
- Phạt góc, sút trúng đích: `homeCornerKicks`, `homeShotOnTarget`…
- Tỉ số lượt đi / tổng: `agg_score` (giá trị -1 nghĩa là không có). V1 không có `aggHomeScore` như live-v2.
- `lineup`: 1 nghĩa là đã có đội hình, có thể hiện icon.

**Làm mới dữ liệu:**
- Server memo response 500 ms, dữ liệu live cập nhật liên tục. Poll mỗi 10–30 giây là hợp lý. Poll nhanh hơn 1 giây không có ích.
- Chỉ poll khi tab Live đang mở và app đang ở foreground.
- Mỗi request có thể rơi vào một pod khác nhau, nên tỉ số có thể lệch khoảng một giây giữa hai lần gọi. Tránh hiệu ứng "bàn thắng" khi tỉ số giảm.
- So sánh theo id trận để chỉ cập nhật phần thay đổi. Trận vừa kết thúc sẽ biến mất khỏi danh sách.

**Id & điều hướng:**
- Mọi id (trận, đội, giải, mùa, stage, quốc gia, khu vực) đều đã mã hoá. Gửi lại nguyên văn, không tự giải mã.
- Link trận dùng `slug` và `id`. Link giải dùng `tournament.slug` và `tournament.id`.
- `tournament.hasBracket: true` nghĩa là giải có sơ đồ nhánh đấu.

## 11. Trường dữ liệu của một event

Ví dụ thật (rút gọn) từ response VN:
```json
{
  "id": "o6jamrl1oj69w7q", "slug": "paok-saloniki-women-spartak-myjava-w",
  "startTimestamp": 1790168400,
  "status": { "code": 7, "description": "2nd_half", "type": "inprogress" },
  "time": { "currentPeriodStartTimestamp": 1790172130, "announcedInjuryTime": 0,
            "status": { "code": 7, "description": "2nd_half", "type": "inprogress" } },
  "homeTeam": { "id": "4m9appl8g50n2ed", "name": "PAOK (W)", "shortName": "PAOK (W)",
                "fullName": "PAOK (W)", "slug": "paok-saloniki-women" },
  "awayTeam": { "id": "go6v7ill0ezntnv", "name": "Spartak Myjava (W)", "..." : "..." },
  "homeScore": { "current": 0, "display": 0, "period1": 0, "period2": 0, "corner": 4,
                 "yellow_card": 1, "red_card": 0, "penalty_score": 0, "overTime_score": 0,
                 "ft_score_only": 0, "overTime_score_only": 0 },
  "awayScore": { "current": 2, "display": 2, "period1": 2 },
  "homeRedCards": 0, "awayRedCards": 0, "homeYellowCards": 1, "awayYellowCards": 0,
  "homeCornerKicks": 4, "awayCornerKicks": 0, "homeShotOnTarget": 2, "awayShotOnTarget": 4,
  "homePenalty": 0, "awayPenalty": 0, "incidentPen": [[], []],
  "agg_score": { "home_score": -1, "away_score": -1, "related_id": "" },
  "winnerCode": 0, "lineup": 1, "is_id": "", "roundInfo": { "round": 0 },
  "season_id": "sybadnlno7ssdt6", "stage_id": "cq0afillrw2r31c",
  "tournament": {
    "id": "o014smcogd3s6pk", "name": "UEFA EL W", "slug": "uefa-el-w",
    "priority": 140, "type": 0, "hasBracket": false, "group_num": 0,
    "primary_color": "#cd3a21ff", "secondary_color": "#5fb4b7", "season_id": "sybadnlno7ssdt6"
    // tuỳ trận: "country", "category", "stage", "group_stage_count", "suggestion"
  }
  // tuỳ trận: "youth_type"
}
```

| Trường | Ý nghĩa / cách dùng |
|---|---|
| `status.code` / `description` / `type` | Trạng thái trận. Trên endpoint live, `type` gần như luôn là `inprogress`. Mã thường gặp: 5 hiệp 1, 6 nghỉ giữa hiệp, 7 hiệp 2, 14 hiệp phụ, 13 luân lưu, 15 tạm dừng. |
| `time.currentPeriodStartTimestamp` | Unix giây, thời điểm bắt đầu hiệp hiện tại. Dùng để tính phút. Bằng 0 khi đang nghỉ giữa hiệp. |
| `homeScore` / `awayScore` | `display` là tỉ số để hiển thị. `period1`/`period2` là tỉ số từng hiệp. `penalty_score` là tỉ số luân lưu. |
| `tournament.suggestion` | 1 nếu trận thuộc nhóm gợi ý hoặc được admin ghim. Không có key nếu không phải gợi ý. |
| `youth_type` | Chỉ có khi một đội là đội tuyển quốc gia của locale. Giá trị là mã lứa tuổi của đội tuyển đó (ví dụ GB: U17 Bắc Ireland có `youth_type` 8). |
| `tournament.stage` | `{id, key, name, slug}`, ví dụ "South Area • Group C". Có ở trận vòng bảng hoặc knock-out có metadata. Đi kèm `group_stage_count`. |
| `tournament.country` / `category` | `{id, name, slug}` đã dịch. Xem cách hiển thị header ở mục 10. |
| `tournament.priority` | Tier của giải, số nhỏ hơn thì quan trọng hơn. Chỉ để tham khảo, client không cần tự sắp. |
| `is_id` | Id mapping sang nguồn dữ liệu khác, thường rỗng. |

## 12. Cache & độ tươi của dữ liệu

- Không có snapshot dựng sẵn trên Redis, và cũng không có refresher chạy nền như scheduled.
- Request không có trường cá nhân hoá (`competitionsFavorite`, `matchesFavorite`, `competitionIds`, `competitionId`) được memo trên từng pod với TTL 500 ms (biến `LIVE_CACHE_TTL_MS`). Khi hết TTL, request kế tiếp có thể nhận bản cũ thêm tối đa 500 ms nữa trong lúc pod build lại. Vì vậy dữ liệu trễ nhiều nhất khoảng 1 giây so với RAM của pod.
- Key: `v1|locale|language|offset|page|sortByMatchTime`. **Khác với scheduled-v1**, điều kiện cache của live có loại `competitionId`, nên live không bị lỗi trộn cache.
- Request có trường cá nhân hoá được tính mới mỗi lần, mất khoảng 20–30 ms CPU khi có vài trăm trận live.
- Response được nén gzip nếu client gửi `Accept-Encoding: gzip`. Response VN lúc chụp nặng khoảng 48 KB trước khi nén.

## 13. Lưu ý & câu hỏi mở

| # | Vấn đề | Ảnh hưởng | Đề xuất |
|---|---|---|---|
| 1 | `competitionId` bị giải mã hai lần | Mở giải bằng trường số ít luôn ra danh sách rỗng (đã kiểm chứng trên prod). | Client dùng `competitionIds`. Server có thể bỏ lần giải mã thứ hai nếu không còn client nào phụ thuộc vào hành vi cũ. |
| 2 | V1 sắp lại `events` theo giải | Trận gợi ý và trận admin ghim không chắc đứng đầu, trái với UTD-533. | Client tự đưa trận có `suggestion` lên đầu, hoặc chuyển sang live-v2. |
| 3 | Top 10 và xếp hạng dùng hai hot list khác nhau | Xếp hạng chỉ dùng hot list của locale. Top 10 thì rơi về hot list GB nếu locale không có. Locale thiếu hot list sẽ có top 10 theo GB nhưng thứ tự trong nhóm 5 lại trống. | Xác nhận với product xem đây có phải hành vi mong muốn. |
| 4 | Top 10 giữ phần tử trùng | Một giải vừa yêu thích vừa hot chiếm hai suất, nên thực tế có thể ít hơn 10 giải. | Port nguyên từ NestJS. Chưa có yêu cầu sửa. |
| 5 | Lọc theo giải loại trận của đội tuyển quốc gia locale | Người dùng VN mở giải có U23 Việt Nam sẽ không thấy trận đó trong danh sách giải. | Xác nhận với product. |
| 6 | `competition_short_name` là slug | Nếu hiển thị trường này, người dùng sẽ thấy chuỗi dạng `caf-u20-…`. | Hiển thị `competition_name`. |
| 7 | Ngày của admin top match tính theo UTC+7 | Với locale ở múi giờ khác, "hôm nay" của top match có thể lệch với ngày của người dùng. | Port nguyên từ NestJS. Ghi nhận để admin đặt top match cho đúng. |
| 8 | Nhãn metric live là `live-v2` | Dễ đọc nhầm lưu lượng trên dashboard. | Đổi nhãn thành `live-v2` khi có dịp sửa dashboard. |

## 14. Phụ lục: vị trí trong code

| Phần | File |
|---|---|
| Mount route | `cmd/api/main.go:420, :475` |
| Handler, điều kiện cache, key | `internal/adapter/inbound/http/live_handler.go:93, :105, :157` |
| Validate body | `internal/adapter/inbound/http/validate.go:349` |
| TTL memo (`LIVE_CACHE_TTL_MS`) | `internal/platform/config/config.go:317` |
| Giải mã body (`DecodeLive`) | `internal/core/domain/filter/filter.go:68` |
| Pipeline chung (`prepare`) | `internal/app/live/service.go:303` |
| Rẽ nhánh V1 (`branchV1`) | `internal/app/live/service.go:384` |
| Admin top match | `internal/app/live/service.go:466`; ngày: `helpers.go:69` |
| Sắp cơ bản | `internal/core/usecase/mymatches.go:157` |
| Xếp hạng 8 nhóm | `internal/core/usecase/live.go:193` |
| Chọn 10 giải | `internal/core/usecase/live_assemble.go:175` |
| Gom giải khác | `internal/core/usecase/live_assemble.go:223` |
| Lọc theo giải | `internal/core/usecase/live_assemble.go:149` |
| Sắp theo giờ | `internal/core/usecase/live_assemble.go:98` |
| Mã trạng thái | `internal/core/domain/status/football_status.go:30` |

Dữ liệu lấy từ production (chỉ đọc) lúc 21:05–21:09 giờ VN ngày 23/09/2026, mỗi ví dụ một request. Giờ hiển thị theo UTC+7. Logic được phân tích trên nhánh main tại commit 25f2d06.
