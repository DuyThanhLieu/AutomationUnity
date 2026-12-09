# Trận đang diễn ra — endpoint live-v2

> Nguồn: Vuong Phan, doc 4/5 trong US-4640

**POST** `/api/v2/sport/football/events/live-v2/locale/{locale}`

Endpoint trả mọi trận bóng đá đang live tại thời điểm gọi và là nguồn dữ liệu chính của tab "Live" trên trang chủ web và app. Trận được xếp hạng theo quy tắc ưu tiên của UTD-533: gợi ý theo quốc gia người dùng, giải yêu thích, giải hot. Khác với live v1, live-v2 trả toàn bộ trận theo đúng thứ tự xếp hạng, không chọn 10 giải, không có "giải đấu khác". Response có thêm hai phần: gom các trận cùng bảng đấu và các trường tỉ số tổng hai lượt.

- Service: `api-football-home-matches` (Go)
- Ticket: UTD-533
- Dữ liệu prod: 23/09/2026 21:05–21:09 và 24/09/2026 10:32 giờ VN
- Host prod: `api.uni-score.com`
- Liên quan: live v1 · scheduled-v2 · scheduled-v1

**Đầu vào:** Chỉ cần `locale`. Không có ngày, không có type. Danh sách luôn là "mọi trận đang live ngay lúc này".

**Thứ tự:** Đúng thứ tự xếp hạng: khối gợi ý và trận admin ghim đứng đầu. Vì vậy **một giải có thể xuất hiện ở nhiều chỗ** trong danh sách. Client phải vẽ header theo từng đoạn liền nhau, không gom theo giải trên toàn danh sách.

**Bảng đấu:** Trận vòng bảng có `tournament.group_id`. Các trận cùng bảng được kéo về đứng liền nhau để client vẽ một section cho mỗi bảng.

**Lưu lượng:** Khoảng 818.000 request/ngày, gấp khoảng 70 lần live v1. Khoảng 74% request dùng memo 500 ms trên pod.

## 01. Tổng quan

live và live-v2 dùng chung một service và một pipeline xếp hạng (bước 1–11 ở mục 03). Hai bản chỉ khác nhau ở bước cuối, lúc đóng gói response:

| Phần | live (v1) | live-v2 — tài liệu này |
|---|---|---|
| `data.events` | Trận của 10 giải được chọn, sắp lại theo thứ tự giải. | Tất cả trận live, giữ thứ tự xếp hạng, có gom trận theo bảng (mục 06). |
| `data.otherCompetitions` | Mỗi giải ngoài top 10 là một dòng. | Không có key (trừ response rỗng `code: 2`, xem mục 02) |
| `data.pagination.total` | Tổng số trận live. | Tổng số trận live, bằng `events.length`. |
| `aggHomeScore` / `aggAwayScore` | Không có. | Có trên mọi event (mục 07). |
| `tournament.group_id` | Không có (trừ vài trận đã có sẵn). | Có với trận vòng bảng có metadata. |
| `competitionIds` / `competitionId` | Lọc theo giải. | Bị bỏ qua, response vẫn là danh sách đầy đủ. |
| `matchesFavorite` | Ưu tiên giải vào top 10, ghim trận khi sắp theo giờ. | Chỉ dùng khi `sortByMatchTime: true`. |
| Serialize JSON | `json.Marshal` toàn bộ. | Ghép từ các fragment JSON cache theo từng trận (mục 12). Kết quả giống từng byte. |

Dữ liệu prod lúc 21:06 ngày 23/09 (locale VN) cho thấy 28 trận đầu của live-v2 trùng hoàn toàn, cả thứ tự, với 28 trận trong `events` của v1. Mười trận còn lại (vị trí 29–38) chính là các trận mà v1 gom vào `otherCompetitions`. Với locale GB thì khác: v1 sắp lại theo giải nên thứ tự đổi (mục 05).

**Nhãn metric:** Trong `fhm_requests_total`, live-v2 có nhãn `endpoint="live"`, còn live v1 có nhãn `"live-v1"`. Số liệu 24 giờ tính đến 23/09/2026: live-v2 có 608.714 request vào memo và 209.631 request tính mới.

## 02. Request & response

**URL:**
```
POST https://api.uni-score.com/api/v2/sport/football/events/live-v2/locale/{locale}?language={lang}&offset={phút}
```

Route có ở cả `/api/v1/…` và `/api/v2/…`, hai route cùng một handler. Mount tại `cmd/api/main.go:476`.

| Tham số | Vị trí | Ý nghĩa |
|---|---|---|
| `locale` | path | Mã quốc gia của người dùng (VN, GB, US…). Quyết định đội tuyển quốc gia nào được ưu tiên, danh sách giải hot, CLB nổi tiếng và admin top match. |
| `language` | query | Ngôn ngữ để dịch tên giải, quốc gia, khu vực và đội. Giá trị không hợp lệ sẽ rơi về mặc định. |
| `offset` | query | Lệch múi giờ, tính bằng phút, theo quy ước `getTimezoneOffset` của JS (VN là -420). Endpoint live không dùng offset để lọc trận. Offset chỉ quyết định có lấy thêm admin top match của ngày mai hay không (bước 10). Giá trị này ghi đè `offsetTimezone` trong body. |

**Body (JSON, tất cả tuỳ chọn):**

| Trường | Kiểu | Tác dụng trên live-v2 |
|---|---|---|
| `competitionsFavorite` | string[] | Giải yêu thích (chỉ lấy 50 phần tử cuối). Trận của các giải này vào nhóm 4 của bảng xếp hạng, đứng ngay sau khối gợi ý. Request có trường này không dùng memo. |
| `sortByMatchTime` | boolean | `true` thì sắp mọi trận theo giờ bắt đầu, không gom trận theo bảng (mục 08). |
| `matchesFavorite` | string[] | Chỉ có tác dụng khi `sortByMatchTime: true`: các trận này được ghim lên đầu theo thứ tự trong mảng. Ở chế độ mặc định, trường này bị bỏ qua. |
| `competitionIds`, `competitionId` | string[], string | Vẫn được validate nhưng bị bỏ qua. live-v2 không có luồng lọc theo giải. Muốn danh sách live của một giải, dùng live v1 với `competitionIds`. |
| `page` | số dương | Mặc định 1. Mỗi trang có 5000 trận nên thực tế luôn là trang 1. Server tự ép `"2"` hay `true` sang số. |
| `offsetTimezone` | string | Được validate nhưng bị ghi đè bởi `?offset=`. |

Body sai kiểu trả HTTP 422, dùng chung bộ kiểm tra với scheduled (trừ `sortOtherMatches`, trường này bị bỏ đi mà không báo lỗi).

**Response:**
```json
{
  "code": 1,
  "message": "",
  "data": {
    "events": [ /* SportEvent theo thứ tự xếp hạng — xem mục 11 */ ],
    "pagination": { "page": 1, "size": 5000, "hasNextPage": false, "total": 38 }
  }
}
```

**Các trường hợp đặc biệt:**

| Tình huống | Response | Client nên làm |
|---|---|---|
| Không có trận nào đang live | `code: 2` (EMPTY_DATA). `events: []`, `pagination` có mọi trường bằng 0, và có thêm `otherCompetitions: []` vì dùng chung object rỗng với v1. | Hiện trạng thái trống "Hiện không có trận nào đang diễn ra". Không coi đây là lỗi. Bỏ qua key `otherCompetitions`. |
| Lỗi đọc dữ liệu live | code lỗi (CodeResError), phần `data` giống trường hợp rỗng. | Giữ danh sách cũ trên màn hình và thử lại ở lần poll sau. |
| Lỗi encode ở server | HTTP 200, body `{}`. | Coi như lỗi tạm thời và giữ danh sách cũ. |
| Body sai kiểu | HTTP 422 kèm danh sách lỗi. | Lỗi của client, cần sửa request. |

**Gọi thử:**
```bash
curl -s -X POST 'https://api.uni-score.com/api/v2/sport/football/events/live-v2/locale/VN?language=vi' \
  -H 'Content-Type: application/json' -H 'Accept-Encoding: gzip' --compressed -d '{}'
```

## 03. Luồng xử lý

Các bước 1–11 dùng chung với live v1. Bước 12 là phần riêng của live-v2.

1. **Parse & validate** — Đọc `locale`, `language`, `?offset=` và body. Body sai kiểu trả 422. `page` được ép sang số.
2. **Memo 500 ms** — Nếu body không có `competitionsFavorite`, và không phải trường hợp `sortByMatchTime` đi cùng `matchesFavorite`, response được lấy từ memo RAM của pod theo key `v2|locale|language|offset|page|sortByMatchTime` (mục 12).
3. **Giải mã id trong body** — Giải mã danh sách yêu thích. `competitionIds` và `competitionId` cũng được giải mã nhưng live-v2 không dùng đến.
4. **Lấy mọi trận đang live** — Đọc map `matches_real_time` trong RAM của pod. Map này được cập nhật liên tục từ luồng realtime. Map rỗng thì trả ngay `code: 2`.
5. **Danh sách giải hot** — Lấy hot list của đúng locale để xếp hạng ở bước 9. Hot list dự phòng GB chỉ dùng cho top 10 của v1, live-v2 không dùng.
6. **Dựng SportEvent** — Ghép dữ liệu live với `matches_daily` và bảng mapping, rồi phủ dữ liệu Opta (tỉ số, phút, thẻ, phạt góc) nếu có. DTO của mỗi trận được cache theo phiên bản dữ liệu, nên lần gọi sau chỉ dựng lại những trận vừa thay đổi.
7. **Gắn vòng / bảng** — Trận vòng bảng của mọi giải có metadata được gắn `tournament.stage` (`{id, key, name, slug}`) và `group_stage_count`. Trận knock-out của UEFA và World Cup được gắn tên vòng. Server cũng giữ lại `stages.order` để dùng ở bước 12.
8. **Sắp cơ bản** — Sắp theo tier của giải (`priority`, không có thì coi là 1000), rồi đến tên giải gốc. Gom trận cùng giải lại, trong mỗi giải sắp theo giờ bắt đầu.
9. **Xếp hạng theo locale** — Chia trận vào 8 nhóm ưu tiên và nối lại theo thứ tự cố định (mục 04). Trận thuộc nhóm gợi ý được gắn `tournament.suggestion = 1`.
10. **Admin top match** — Đọc Redis `top-match:<ngày>:<locale>`, ngày tính theo giờ Việt Nam. Nếu ngày đó trùng với ngày hiện tại theo offset của client thì đọc thêm key của ngày mai. Trận được ghim chuyển tới vị trí `order` admin đặt và được gắn `suggestion = 1`.
11. **Dịch tên** — Dịch tên giải, quốc gia, khu vực và đội theo `language`. Giải châu lục hay quốc tế chỉ giữ `tournament.category` và bỏ `country`.
12. **Đóng gói live-v2 (riêng V2)** — `sortByMatchTime` → sắp theo giờ (mục 08). Nếu không:
    - (a) pass riêng cho World Cup (hiện không có tác dụng trên prod, xem mục 06);
    - (b) gắn `group_id` và gom trận cùng bảng (mục 06);
    - (c) phân trang (size 5000) và mã hoá id;
    - (d) thêm `aggHomeScore`/`aggAwayScore` (mục 07);
    - (e) ghép JSON từ fragment cache (mục 12).

## 04. Xếp hạng trận theo locale (bước 9)

Mỗi trận rơi vào nhóm đầu tiên mà nó thoả điều kiện, theo đúng thứ tự dưới đây. Các nhóm được nối lại theo thứ tự này, và live-v2 giữ nguyên thứ tự đó trong response.

1. **Đội tuyển quốc gia của locale, từ U20 trở lên** — Ví dụ locale VN: tuyển Việt Nam, U23 Việt Nam (`youth_type` ≤ 5). Sắp theo `youth_type`. Trận được gắn `youth_type`. *(gợi ý)*
2. **CLB nổi tiếng của quốc gia người dùng** — Tra Elasticsearch (cache 60 giây). Sắp theo giờ bắt đầu. *(gợi ý)*
3. **Derby giữa hai đội "sub-top"** — Cả hai đội đều nằm trong danh sách sub-top. Sắp theo tier của giải, rồi đến giờ. *(gợi ý)*
4. **Giải yêu thích** — Giải nằm trong `competitionsFavorite`. Giữ thứ tự sắp cơ bản. *(ưu tiên)*
5. **Giải hot của locale** — Sắp theo vị trí của giải trong hot list của đúng locale. *(ưu tiên)*
6. **Đội tuyển trẻ dưới U20 của locale** — U17, U19… (`youth_type` > 5). Sắp theo `youth_type`. Có `youth_type` nhưng không có cờ gợi ý. *(thường)*
7. **Trận có một đội sub-top** — Sắp theo tier của giải, rồi đến giờ. *(thường)*
8. **Còn lại** — Giữ thứ tự sắp cơ bản ở bước 8: tier tăng dần, rồi tên giải. *(thường)*

Sau đó admin top match (bước 10) đưa trận ghim về vị trí `order`. Trận ghim cũng được gắn `suggestion = 1`, nên trên app nó thuộc khối gợi ý.

## 05. Thứ tự trong response

live-v2 giữ nguyên thứ tự của bước 9–10. Chỉ có một ngoại lệ là gom trận cùng bảng (mục 06). Hệ quả cho client:

- **Khối gợi ý luôn đứng đầu:** mọi trận có `tournament.suggestion === 1` (nhóm 1–3 và trận admin ghim) nằm liền nhau ở đầu mảng. Điều này đúng với yêu cầu của UTD-533, khác với v1.
- **Trận của một giải có thể nằm ở nhiều chỗ.** Các nhóm xếp hạng hoạt động theo trận, không theo giải. Ví dụ một trận Premier League có CLB nổi tiếng sẽ vào nhóm 2, còn các trận Premier League khác ở nhóm 5. Trận của đội trẻ quốc gia vào nhóm 6, còn trận khác cùng giải giao hữu ở nhóm 8.
- Trong phạm vi một nhóm, trận cùng giải vẫn đứng liền nhau vì bước 8 đã gom sẵn.

**⚠️ Client không được gom theo `tournament.id` trên toàn danh sách:** Nếu client tự gom mọi trận cùng giải về một chỗ, khối gợi ý sẽ bị phá. Hãy duyệt mảng theo thứ tự và mở header mới mỗi khi `tournament.id`, `tournament.group_id` hoặc cờ `suggestion` thay đổi so với trận ngay trước. Cùng một giải có thể có hai header ở hai vị trí khác nhau, và đó là hành vi đúng.

**Minh hoạ trên prod: locale GB, 21:09 giờ VN ngày 23/09/2026**

"Sweden U17 – N. Ireland U17" có U17 Bắc Ireland là đội trẻ của GB (`youth_type` 8), nên trận này vào nhóm 6. Không trận nào khớp hot list GB, nên nhóm 6 đứng trước nhóm 8 và trận này lên vị trí 1. Trận "Finland U17 – France U17" cùng giải International Friendly thì ở nhóm 8, vị trí 4. Như vậy International Friendly có hai header trên live-v2. v1 thì kéo hai trận về cạnh nhau vì v1 sắp lại theo giải.

| # | live-v2 — International Friendly ở vị trí 1 và 4 | live v1 — sắp lại theo giải, đứng cạnh nhau |
|---|---|---|
| 1 | Sweden U17 – N. Ireland U17 (International Friendly, youth_type 8) | Sweden U17 – N. Ireland U17 |
| 2 | PAOK (W) – Spartak Myjava (W) (UEFA EL W) | Finland U17 – France U17 |
| 3 | Kladno – Banik (Czech Cup) | PAOK (W) – Spartak Myjava (W) |
| 4 | Finland U17 – France U17 (International Friendly) | Kladno – Banik |
| 5 | Kmka – Zimamoto SC (Premier League) | Kmka – Zimamoto SC |
| 6 | Mlandege – KVZSC (Premier League) | Mlandege – KVZSC |

## 06. Gom trận theo bảng (group_id)

Mục tiêu: trong một giải có vòng bảng, các trận của cùng một bảng hiển thị trong một section (ví dụ "South Area • Group C"). Nếu chỉ sắp theo giờ, hai bảng đá cùng tối sẽ xen kẽ nhau và client sẽ cắt một bảng thành nhiều đoạn.

**Bước 1: gắn group_id**

Một trận được gắn `tournament.group_id` khi thoả cả ba điều kiện: `group_num > 0`, chưa có `group_id`, và có `tournament.stage.id`. Định dạng:

| Mùa giải | Định dạng | Ví dụ |
|---|---|---|
| Chỉ một vòng bảng (`group_stage_count < 2`) | `<competition_id>_<group_num>` | `o014smcogd3s6pk_2` (minh hoạ) |
| Nhiều vòng bảng (`group_stage_count ≥ 2`), ví dụ UEFA Nations League (League A–D), ASEAN Cup, EFL Trophy | `<competition_id>_<stage_id>_<group_num>` | `jz5xx7notg8rbib_mx7a61lkt5zse70_3` (prod, CAF U20) |

Mọi id trong `group_id` đều đã mã hoá. Client chỉ nên coi `group_id` là một chuỗi định danh để so sánh bằng nhau, không nên tách chuỗi để lấy thông tin. Tên hiển thị của bảng lấy từ `tournament.stage.name`.

**Bước 2: gom các trận cùng bảng**

- Mỗi bảng trở thành một cụm và được đặt tại vị trí của trận đầu tiên của bảng đó. Thứ tự bên trong cụm giữ nguyên. Những trận không có `group_id` giữ nguyên vị trí.
- Khoá của cụm là `suggestion | group_id`. Nếu một trận của bảng C nằm trong khối gợi ý (ví dụ U23 Việt Nam – U23 Philippines, bảng C Asian Games, locale VN) và các trận khác của bảng C nằm dưới, server **không** kéo cả bảng vào khối gợi ý. Bảng C sẽ thành hai section: một trong khối gợi ý, một ở dưới. Đây là điểm cố ý khác với bản NestJS cũ, vốn kéo cả bảng lên làm khối gợi ý bị lẫn trận thường.

**Bước 3: sắp các bảng của mùa có nhiều vòng bảng**

Với mùa có `group_stage_count ≥ 2`, sắp theo giờ có thể làm các bảng của League A, B, C, D xen kẽ nhau. Server sắp lại các cụm bảng theo `stages.order` của nhà cung cấp dữ liệu (League A = 1, B = 2…), rồi đến `group_num`. Stage không rõ thứ tự xếp cuối. Việc hoán vị chỉ diễn ra giữa các ô vốn thuộc cùng giải và cùng khối gợi ý, nên các giải khác không bị xê dịch.

**Minh hoạ (sơ đồ, không phải dữ liệu chụp — kiểu UEFA Nations League):**

Trước khi gom: A1 (League A, Group 1, 20:45) → B2 (League B, Group 2, 20:45) → A1' (League A, Group 1, 20:45) → B2' (League B, Group 2, 20:45) → X (giải khác).

Sau khi gom: A1, A1' (section League A · Group 1) → B2, B2' (section League B · Group 2) → X (giải khác).

Trên prod lúc chụp chỉ có một giải vòng bảng là CAF U20 Africa Cup of Nations qualification: hai trận U20 Zambia – U20 Botswana và U20 Malawi – U20 Comoros cùng có `group_id = jz5xx7notg8rbib_mx7a61lkt5zse70_3` và `stage.name = "South Area • Group C"`. Hai trận này đã đứng liền nhau (vị trí 29–30) nên bước gom không phải di chuyển gì.

**Pass riêng cho World Cup hiện không có tác dụng:** Trước bước 1, code có một pass port từ NestJS dành riêng cho FIFA World Cup: gắn `group_id = <id>_<group_num>`, đưa bảng có đội tuyển của locale lên và gắn cờ gợi ý. Pass này so `tournament.id` (lúc đó chưa mã hoá) với id World Cup đã mã hoá. Trên prod, `ENCODE_ID` đang bật, nên điều kiện không bao giờ đúng và pass này không làm gì (kết luận từ đọc code, hiện không có trận World Cup nam nào để kiểm chứng). Trận World Cup vòng bảng vẫn đi qua bước 1–3 như mọi giải khác nếu có `stage.id`. Xem câu hỏi mở #3 ở mục 13.

## 07. Tỉ số tổng hai lượt

Mọi event trên live-v2 có thêm các trường sau, tính từ `agg_score` của DTO:

| Trường | Giá trị | Hiển thị |
|---|---|---|
| `aggHomeScore`, `aggAwayScore` | `agg_score.home_score` / `away_score`. Không có thì là -1. Luôn có mặt. | Chỉ hiện khi cả hai giá trị ≥ 0, ví dụ "Tổng 3-2" dưới tỉ số. -1 nghĩa là không phải trận lượt về. |
| `agHomeScore`, `agAwayScore` | Chỉ có khi DTO có `ag_score`. | Tên trường giữ nguyên từ bản cũ. Nếu có thì dùng như trên. |

Trong cả bốn lần chụp, mọi trận đều có `aggHomeScore = aggAwayScore = -1`, vì không có trận lượt về nào đang đá. `agg_score` gốc (`{home_score, away_score, related_id}`) vẫn nằm trong event. `related_id` là id trận lượt đi nếu có.

## 08. Sắp theo giờ (sortByMatchTime: true)

- Lấy danh sách đã xếp hạng (sau bước 11) và sắp ổn định theo `startTimestamp` tăng dần. Trận bắt đầu cùng giờ giữ thứ tự xếp hạng.
- Nếu có `matchesFavorite`, các trận đó được ghim lên đầu theo thứ tự trong mảng. Trường hợp này không dùng memo.
- Không gom trận theo bảng. Trận vòng bảng chỉ có `group_id` nếu đã có từ trước (thường là không có).
- Vẫn có `aggHomeScore`/`aggAwayScore`. Không có key `otherCompetitions`, giống chế độ mặc định.
- Cờ `tournament.suggestion` vẫn còn trên từng trận, nhưng trận gợi ý không còn đứng đầu.

Request thật với `{"sortByMatchTime":true}` lúc 10:32 ngày 24/09 cho ra 4 trận, cùng thứ tự với chế độ mặc định (vì các trận vốn đã tăng dần theo giờ bắt đầu), và response chỉ có hai key `events` và `pagination`.

## 09. Ví dụ dữ liệu thật

Phút thi đấu trong bảng do tài liệu này ước tính từ `time.currentPeriodStartTimestamp` tại thời điểm chụp. API không trả trường phút. Cột "v1 #" là vị trí của cùng trận trong `events` của live v1 cùng locale. "other" nghĩa là v1 gom trận này vào `otherCompetitions`.

**VN · mặc định (23/09 21:06):** 38 trận. Không có trận gợi ý, không có trận nào khớp hot list VN, nên thứ tự là tier tăng dần. Vị trí 1–28 trùng v1, vị trí 29–38 là những trận v1 gom vào `otherCompetitions`. Hai trận CAF U20 (29–30) có `group_id` và stage "South Area • Group C".

```bash
curl -s -X POST 'https://api.uni-score.com/api/v2/sport/football/events/live-v2/locale/VN?language=vi' \
  -H 'Content-Type: application/json' -d '{}'
```

- events: 38
- giải: 18
- header giải: 18
- trận có group_id: 2
- keys: events, pagination
- pagination.total: 38

| # | v1 # | Bắt đầu | Giải (tier) | Trận | Tỉ số | Phút |
|---|---|---|---|---|---|---|
| 1 | 1 | 20:00 | UEFA EL W (tier 140) | PAOK (W) vs Spartak Myjava (W) | 0-2 | 50' H2 |
| 2 | 2 | 21:00 | Czech Cup (Séc, tier 183) | Kladno vs Banik | 0-0 | 7' H1 |
| 3 | 3 | 21:00 | International Friendly (tier 198) | U17 Sweden vs U17 Bắc Ireland | 0-0 | 7' H1 |
| 4 | 4 | 21:00 | International Friendly (tier 198) | U17 Phần Lan vs U17 Pháp | 0-0 | 6' H1 |
| 5 | 5 | 20:00 | Premier League (Tanzania, tier 275) | Kmka vs Zimamoto SC | 0-1 | HT |
| 6 | 6 | 20:00 | Premier League (Tanzania, tier 275) | Mlandege vs KVZSC | 0-1 | HT |
| 7 | 7 | 19:30 | President Cup (Malaysia, tier 370) | JDT III U20 vs Kedah U20 | 2-0 | 73' H2 |
| 8-21 | 8-21 | 21:00 | Liga III (Romania, tier 458, 14 trận) | ... | | 5'-10' H1 |
| 22 | 22 | 20:00 | Reserve League (Argentina, tier 502) | Acassuso (R) vs Los Andes (R) | 1-0 | HT |
| 23 | 23 | 19:30 | B League (Israel, tier 516) | Tzeirey Tamra vs Beit Shean | 1-0 | 82' H2 |
| 24 | 24 | 19:20 | Youth League (Argentina, tier 660) | Metalurgico U20 vs Defensores Glew U20 | 1-1 | 90+' H2 |
| 25-28 | 25-28 | 21:00 | BIH PL-RS (tier 1000, 4 trận) | ... | | 7'-9' H1 |
| 29 | other | 20:00 | CAF U20 Africa Cup of Nations qualification (Châu Phi, tier 1000, South Area • Group C, `jz5xx7notg8rbib_mx7a61lkt5zse70_3`) | U20 Zambia vs U20 Botswana | 1-0 | HT |
| 30 | other | 20:00 | CAF U20 Africa Cup of Nations qualification (cùng group_id) | U20 Malawi vs U20 Comoros | 0-1 | HT |
| 31 | other | 20:00 | CONMEBOL Women's South American Games (Châu Mỹ, tier 1000) | Paraguay U20(W) vs Uruguay U20(W) | 0-1 | 48' H2 |
| 32 | other | 20:00 | FIFA U20 Women's World Cup (Quốc tế, tier 1000) | Ý U20(W) vs Tây Ban Nha U20(W) | 0-1 | 49' H2 |
| 33 | other | 21:00 | GHA SC W (Ghana, tier 1000) | FC Savannah (W) vs Fosu Royal Ladies (W) | 0-0 | 8' H1 |
| 34-35 | other | 20:00 | Italy Amateur Eccellenza Puglia (Ý, tier 1000, 2 trận) | Rosetana vs Avezzano; Francavilla vs Montorio 88 | 0-0; 1-1 | HT |
| 36 | other | 19:30 | MPRE LW (Malawi, tier 1000) | Ascent (W) vs Rumphi Sisters (W) | 4-1 | 76' H2 |
| 37 | other | 20:30 | Cúp Slovakia (Slovakia, tier 1000) | Levoca vs Tatran LM | 0-1 | 37' H1 |
| 38 | other | 19:00 | Ukrainian U19 Liga (Ukraina, tier 1000) | Zaporizhya U19 vs Obolon U19 | 1-2 | 68' H2 |

Mọi trận đều có `agg -1/-1` (không có tỉ số tổng hai lượt).

*(Tài liệu gốc còn có ví dụ GB · mặc định 23/09 21:09 và VN · giờ thấp điểm 24/09 10:32 — xem mục 05 cho ví dụ GB.)*

## 10. Hiển thị trên web / app

**Bố cục:**
- Khối "Gợi ý cho bạn": các trận liên tiếp ở đầu mảng có `tournament.suggestion === 1`. Vẽ một tiêu đề khối nếu có ít nhất một trận. Nếu không có trận gợi ý, bỏ tiêu đề này (như cả bốn snapshot trong tài liệu).
- Phần còn lại: giữ nguyên thứ tự server. Duyệt mảng và mở header giải mỗi khi `tournament.id` hoặc cờ gợi ý thay đổi so với trận trước.
- Section bảng: trong một giải, nếu trận có `group_id`, mở sub-header `tournament.stage.name` mỗi khi `group_id` đổi.
- Trạng thái trống khi `code === 2`.

Không tự sắp lại, không gom theo giải trên toàn danh sách, không cắt thành 10 giải. Server đã làm đúng theo UTD-533.

**Mã giả vẽ danh sách:**
```js
let prev = null;
for (const e of data.events) {
  const t = e.tournament;
  const key = [t.suggestion ?? 0, t.id].join('|');
  if (!prev || (prev.tournament.suggestion ?? 0) !== (t.suggestion ?? 0))
    if (t.suggestion === 1) header('Gợi ý cho bạn');
  if (!prev || key !== [prev.tournament.suggestion ?? 0,
                        prev.tournament.id].join('|'))
    leagueHeader(t);            // country/category · name
  if (t.group_id && t.group_id !== prev?.tournament.group_id)
    groupHeader(t.stage?.name); // "South Area • Group C"
  row(e);
  prev = e;
}
```

**Header giải:**
- Giải quốc nội: "`tournament.country.name` · `tournament.name`" (ví dụ "Romania · Liga III").
- Giải châu lục hay quốc tế: không có `country`, dùng `tournament.category.name` (ví dụ "Châu Phi · CAF U20 …").
- Một số giải không có cả hai (trên prod lúc chụp: UEFA EL W và BIH PL-RS). Khi đó chỉ hiện tên giải.
- Có thể dùng `primary_color` làm dải màu của header.

**Phút thi đấu:** API không trả phút. Client tự tính từ `status.code` và `time`:
- `5` (1st_half): `⌊(now − currentPeriodStartTimestamp)/60⌋ + 1`, quá 45 thì hiện "45+'".
- `6` (halftime): hiện "HT".
- `7` (2nd_half): như trên cộng 45, quá 90 thì hiện "90+'".
- `14` hiệp phụ, `13` luân lưu, `15` tạm dừng: hiện nhãn tương ứng.
- `time.announcedInjuryTime` tính bằng giây (ví dụ 360 = +6 phút, trận Seattle – Salt Lake ngày 24/09).

Công thức ở trên là gợi ý, cần đối chiếu với cách app hiện tại đang tính.

**Tỉ số & thông tin phụ:**
- Tỉ số: `homeScore.display` và `awayScore.display`.
- Tổng hai lượt: `aggHomeScore`/`aggAwayScore` khi cả hai ≥ 0 (mục 07).
- Thẻ đỏ: `homeRedCards`/`awayRedCards` (hiện icon khi > 0).
- Phạt góc, sút trúng đích: `homeCornerKicks`, `homeShotOnTarget`…
- `lineup`: 1 nghĩa là đã có đội hình.

**Làm mới dữ liệu:**
- Server memo 500 ms, dữ liệu live cập nhật liên tục. Poll mỗi 10–30 giây khi tab Live đang mở và app ở foreground.
- Luôn gửi `Accept-Encoding: gzip`. Response VN 38 trận nặng khoảng 64 KB khi chưa nén. Giờ cao điểm có vài trăm trận, response có thể lên vài trăm KB.
- So sánh theo id trận để chỉ cập nhật phần thay đổi. Trận kết thúc sẽ biến mất khỏi danh sách. Vị trí của trận có thể đổi giữa hai lần poll (ví dụ admin vừa ghim).
- Mỗi request có thể rơi vào pod khác nhau, nên tỉ số có thể lệch khoảng một giây giữa hai lần gọi. Tránh hiệu ứng "bàn thắng" khi tỉ số giảm.

**Cá nhân hoá:**
- Muốn giải yêu thích lên sau khối gợi ý: gửi `competitionsFavorite`. Request đó luôn được tính mới (khoảng 20–30 ms CPU mỗi lần), nên chỉ gửi khi người dùng thực sự có giải yêu thích.
- `matchesFavorite` chỉ có tác dụng ở chế độ "sắp theo giờ". Ở chế độ mặc định, nếu muốn ghim trận yêu thích thì client phải tự làm.
- Id gửi lên phải là id đã mã hoá, lấy nguyên từ response.

## 11. Trường dữ liệu của một event

Ví dụ thật (rút gọn) từ response VN, trận vòng bảng lúc 21:06 ngày 23/09:
```json
{
  "id": "4m9appl6dv3wr6b",
  "startTimestamp": 1790168400,
  "status": { "code": 6, "description": "halftime", "type": "inprogress" },
  "time": { "currentPeriodStartTimestamp": 0, "announcedInjuryTime": 0, "status": {} },
  "homeTeam": { "id": "…", "name": "U20 Zambia", "shortName": "…", "fullName": "…", "slug": "…" },
  "awayTeam": { "id": "…", "name": "U20 Botswana" },
  "homeScore": { "current": 1, "display": 1, "period1": 1 },
  "awayScore": { "current": 0, "display": 0 },
  "agg_score": { "home_score": -1, "away_score": -1, "related_id": "" },
  "aggHomeScore": -1, "aggAwayScore": -1,
  "tournament": {
    "id": "jz5xx7notg8rbib",
    "name": "CAF U20 Africa Cup of Nations qualification",
    "slug": "caf-u20-africa-cup-of-nations-qualification",
    "priority": 1000, "type": 2, "hasBracket": false,
    "category": { "id": "2e72dozrpxth3we", "name": "Châu Phi", "slug": "africa" },
    "group_num": 3, "group_stage_count": 3,
    "stage": { "id": "mx7a61lkt5zse70", "key": "south_area-group_c",
               "name": "South Area • Group C", "slug": "south-area-group-c" },
    "group_id": "jz5xx7notg8rbib_mx7a61lkt5zse70_3",
    "primary_color": "#e41636", "secondary_color": "#bc1723", "season_id": "o6jamrlvwvzs3t6"
  }
  // còn lại giống live v1: thẻ, phạt góc, sút, lineup, roundInfo, season_id, stage_id…
}
```

| Trường | Ý nghĩa / cách dùng |
|---|---|
| `status.code` / `description` / `type` | Trạng thái trận. `type` gần như luôn là `inprogress`. Mã thường gặp: 5 hiệp 1, 6 nghỉ giữa hiệp, 7 hiệp 2, 14 hiệp phụ, 13 luân lưu, 15 tạm dừng. |
| `time.currentPeriodStartTimestamp` | Unix giây, thời điểm bắt đầu hiệp hiện tại. Bằng 0 khi nghỉ giữa hiệp. |
| `tournament.suggestion` | 1 nếu trận thuộc nhóm gợi ý hoặc được admin ghim. Không có key nếu không phải gợi ý. |
| `youth_type` | Chỉ có khi một đội là đội tuyển quốc gia của locale. Ví dụ GB: U17 Bắc Ireland có `youth_type` 8. |
| `tournament.group_num` | Số thứ tự bảng (Group C = 3). Bằng 0 nếu không phải vòng bảng. |
| `tournament.group_stage_count` | Số vòng bảng trong mùa. Từ 2 trở lên thì `group_id` có thêm `stage_id` và các bảng được sắp theo `stages.order`. |
| `tournament.stage` | `{id, key, name, slug}`. `name` dùng làm tiêu đề section bảng. |
| `tournament.group_id` | Khoá định danh của section bảng (mục 06). Chỉ dùng để so sánh bằng nhau. |
| `aggHomeScore` / `aggAwayScore` | Tỉ số tổng hai lượt, -1 nếu không có (mục 07). |
| `tournament.country` / `category` | `{id, name, slug}` đã dịch. Có thể thiếu một hoặc cả hai. |
| `tournament.priority` | Tier của giải, số nhỏ hơn thì quan trọng hơn. Chỉ để tham khảo. |

## 12. Cache & hiệu năng

| Body | Memo 500 ms? | Lý do |
|---|---|---|
| `{}`, hoặc chỉ có `page` / `offsetTimezone` | có | Không cá nhân hoá. |
| Có `matchesFavorite`, `competitionIds` hay `competitionId` (không có `sortByMatchTime`) | có | Chế độ mặc định bỏ qua các trường này, nên response giống `{}`. |
| `{"sortByMatchTime":true}` | có | `sortByMatchTime` nằm trong key. |
| `sortByMatchTime` kèm `matchesFavorite` | không | Trận ghim khác nhau theo từng người dùng. |
| Có `competitionsFavorite` | không | Ảnh hưởng đến thứ tự xếp hạng (nhóm 4). |

- Memo nằm trên từng pod, key là `v2|locale|language|offset|page|sortByMatchTime`, TTL 500 ms (`LIVE_CACHE_TTL_MS`). Sau khi hết TTL, request có thể nhận bản cũ thêm tối đa 500 ms trong lúc pod build lại, nên dữ liệu trễ tối đa khoảng 1 giây. Mỗi pod giữ tối đa 512 key.
- Tỉ lệ thực tế trong 24 giờ: khoảng 74% request vào memo. 26% còn lại được tính mới: đó là request có `competitionsFavorite`, hoặc có `sortByMatchTime` kèm `matchesFavorite`.
- **Fragment cache:** ở chế độ mặc định, JSON của mỗi trận được encode một lần cho mỗi bộ (id trận, ngôn ngữ, phiên bản DTO, dấu vân tay các trường mà pipeline ghi sau khi dựng DTO: `suggestion`, `group_id`, `stage`, tên đã dịch, `youth_type`…). Response là envelope ghép các fragment theo thứ tự pipeline. Theo ghi chú trong code, trước khi có fragment cache, `json.Marshal` toàn bộ response chiếm khoảng 26% thời gian build (response khoảng 660 KB lúc có khoảng 390 trận live). Kết quả được test `TestLiveV2JSONMatchesMarshal` khoá giống từng byte với `json.Marshal`. Chế độ `sortByMatchTime` và các nhánh thoát sớm vẫn dùng `json.Marshal`.
- Response được nén gzip nếu client gửi `Accept-Encoding: gzip`.

## 13. Lưu ý & câu hỏi mở

| # | Vấn đề | Ảnh hưởng | Đề xuất |
|---|---|---|---|
| 1 | Một giải có thể xuất hiện ở nhiều chỗ | Client gom theo `tournament.id` sẽ phá khối gợi ý và thứ tự của UTD-533. | Client vẽ header theo đoạn liền nhau (mục 10). Đây là hành vi đúng. |
| 2 | `matchesFavorite` bị bỏ qua ở chế độ mặc định | Trận yêu thích không được đẩy lên ở tab Live mặc định. | Xác nhận với product. Nếu cần, thêm một nhóm ưu tiên hoặc để client tự ghim. |
| 3 | Pass World Cup không chạy khi `ENCODE_ID` bật | Ở World Cup tới, bảng có đội tuyển của locale sẽ không được gắn cờ gợi ý và đưa lên theo logic riêng. Trận đội tuyển locale vẫn lên đầu nhờ nhóm 1. Cần kiểm tra bản NestJS cũ có cùng hành vi không. | Quyết định: sửa so sánh sang id raw, hoặc xoá pass này vì bước group section đã bao quát. |
| 4 | `competitionIds`/`competitionId` bị bỏ qua mà không báo lỗi | Client tưởng đang lọc theo giải nhưng nhận danh sách đầy đủ. | Dùng live v1 với `competitionIds` cho màn hình "live theo giải". |
| 5 | Response rỗng có `otherCompetitions: []` | Cấu trúc response khác nhau giữa lúc rỗng và lúc có dữ liệu. | Client bỏ qua key này. Sau này có thể trả object rỗng riêng cho v2. |
| 6 | Ngày của admin top match tính theo UTC+7 | Locale ở múi giờ khác có thể thấy "hôm nay" lệch. | Port nguyên từ NestJS. Ghi nhận cho admin. |
| 7 | Kích thước response lớn giờ cao điểm | Khoảng 660 KB khi có khoảng 390 trận (theo ghi chú trong code), mà app poll mỗi 10–30 giây trên mobile. | Bắt buộc gzip. Có thể cân nhắc delta hoặc phân trang thật về sau. |
| 8 | Nhãn metric `live` là live-v2 | Dễ đọc nhầm lưu lượng. | Đổi nhãn thành `live-v2` khi có dịp sửa dashboard. |

## 14. Phụ lục: vị trí trong code

| Phần | File |
|---|---|
| Mount route | `cmd/api/main.go:421, :476` |
| Handler, điều kiện cache, key | `internal/adapter/inbound/http/live_handler.go:93, :105` |
| Validate body | `internal/adapter/inbound/http/validate.go:349` |
| `ComputeV2JSON`, pipeline chung (`prepare`) | `internal/app/live/service.go:251, :303` |
| Rẽ nhánh V2 (`branchV2`) | `internal/app/live/service.go:396` |
| Fragment cache | `internal/app/live/fragments.go`; test `fragments_test.go:108` |
| Xếp hạng 8 nhóm | `internal/core/usecase/live.go:193` |
| Admin top match | `internal/app/live/service.go:466`; `internal/core/usecase/live.go:381` |
| Pass World Cup | `internal/core/usecase/live_assemble.go:371` |
| Gắn group_id, gom bảng, sắp theo stages.order | `internal/core/usecase/groupstage.go:228, :242, :318` |
| Phân trang mặc định, sắp theo giờ | `internal/core/usecase/live_assemble.go:140, :98` |
| aggHomeScore | `internal/core/usecase/envelope.go:191` |

Dữ liệu lấy từ production (chỉ đọc), mỗi ví dụ một request: 21:05–21:09 giờ VN ngày 23/09/2026 và 10:32 giờ VN ngày 24/09/2026. Giờ hiển thị theo UTC+7. Logic được phân tích trên nhánh main tại commit 25f2d06.
