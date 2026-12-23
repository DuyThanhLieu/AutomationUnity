# Lịch thi đấu trang chủ — endpoint scheduled-v2

> Nguồn: Vuong Phan, doc 1/5 trong US-4640, link gốc: https://claude.ai/artifact/3pvWK7qRovtK5XYpzFuHV9

**POST** `/api/v2/sport/football/scheduled-events-pagination-v2`

Endpoint trả danh sách trận của một ngày cho màn hình Home (web & app): trận nào được gợi ý, trận nào đứng trước, giải nào bị gom vào "Giải đấu khác". Tài liệu này đối chiếu logic trong code với ticket UTD-533 và minh hoạ bằng dữ liệu production thật.

- Service: `api-football-home-matches` (Go)
- Ticket: UTD-533 (+ UTD-785 World Cup, UOB-613)
- Dữ liệu lấy từ prod: 23/09/2026
- Host prod: `api.uni-score.com`

**Một câu:** Server trả `events` đã sắp xếp sẵn và `otherCompetitions` đã gom nhóm. Client chỉ render theo đúng thứ tự trả về.

- **Gợi ý:** Trận có `tournament.suggestion = 1` luôn nằm liền nhau ở đầu danh sách: admin top match, World Cup, ĐTQG U20+, CLB nước mình ở cúp châu lục, derby.
- **10 giải:** Sau khối gợi ý là giải yêu thích và giải hot do admin cấu hình. Nếu chưa đủ 10 giải, server bù thêm giải có tier tốt nhất.
- **Còn lại:** Mọi giải khác nằm trong `otherCompetitions`, gom theo quốc gia hoặc châu lục. Khi mở nhóm, client gọi lại endpoint với `competitionIds`.

## 01. Tổng quan

Mỗi request lấy một ngày (theo giờ địa phương của locale) và trả về hai phần:

| Phần | Nội dung | Client làm gì |
|---|---|---|
| `data.events` | Danh sách trận phẳng, đã sắp theo 10 vị trí ưu tiên của ticket. Chỉ gồm trận thuộc: gợi ý, giải yêu thích, giải hot và giải được bù cho đủ 10. | Render theo đúng thứ tự. Các trận liên tiếp cùng giải (và cùng bảng) gộp dưới một header. |
| `data.otherCompetitions` | Danh sách nhóm (quốc gia / châu lục) chứa các giải còn lại kèm số trận. Mục này không chứa trận. | Render dạng accordion "Giải đấu khác". Khi mở một nhóm, gọi lại endpoint với `competitionIds` của nhóm đó. |
| `data.pagination` | `page`, `size` (5000), `hasNextPage`, `total`. | Thực tế toàn bộ ngày nằm trong trang 1. `total` là tổng trận của cả ngày (events + otherCompetitions, có thể lệch vài trận), không phải số dòng của `events`. |

**Phạm vi:** Vị trí 1 của ticket ("My match", tức trận người dùng đã theo dõi) do endpoint `my-matches` phục vụ. Nó không nằm trong response này. Tài liệu cho `my-matches`, `live` và `scheduled v1` sẽ viết riêng.

## 02. Request & response

**URL:**
```
POST https://api.uni-score.com/api/v2/sport/football/scheduled-events-pagination-v2/{start_date}/locale/{locale}/type/{type}?language={lang}&offset={phút}
```

Route `/api/v1/…/scheduled-events-pagination-v2/…` cũng tồn tại và chạy cùng handler. Mount tại `cmd/api/main.go:472`.

| Tham số | Vị trí | Giá trị | Ghi chú |
|---|---|---|---|
| `start_date` | path | `YYYY-MM-DD` | Ngày theo giờ địa phương. Sai định dạng thì trả `{"code":-1,"message":"Invalid date format"}`. |
| `locale` | path | `VN`, `GB`, `TH`… | Quyết định: múi giờ mặc định, danh sách giải hot, đội tuyển quốc gia, quốc gia của CLB "nhà". |
| `type` | path | `all` \| `upcoming` \| `finish` | Tab "Tất cả / Sắp diễn ra / Kết thúc". Xem mục 05. |
| `language` | query | `vi`, `en`… | Ngôn ngữ tên đội, giải, quốc gia, châu lục. |
| `offset` | query | số phút, ví dụ `-420` | Tuỳ chọn. Chỉ được nhận nếu nằm trong danh sách offset hợp lệ của locale (nước nhiều múi giờ). Nếu không, server dùng UTC offset của locale × −60 (VN = -420). Trường `offsetTimezone` trong body bị bỏ qua. |

**Body (JSON, tất cả tuỳ chọn):**

| Trường | Kiểu | Tác dụng |
|---|---|---|
| `competitionsFavorite` | string[] (id đã mã hoá) | Giải yêu thích, xếp ở vị trí 5 (ngay sau khối gợi ý). |
| `matchesFavorite` | string[] | Trận yêu thích chỉ được đẩy lên đầu trong giải của nó. Trận này không bị loại khỏi khối gợi ý (xem khác biệt). |
| `competitionIds` | string[], tối đa 100 | Chuyển sang luồng lọc theo giải, dùng khi mở một nhóm trong "Giải đấu khác". Trả mọi trận của các giải này, trừ trận đã có trong events, sắp theo tên giải. |
| `sortByMatchTime` | boolean | `true` thì chuyển sang luồng sắp theo giờ: 100 trận/trang, không có gợi ý, `otherCompetitions` rỗng. |
| `sortOtherMatches` | `alphabetical` \| `tournament_ranking` \| `country` | Cách sắp các nhóm quốc gia trong `otherCompetitions`. Mặc định là `alphabetical` theo ngôn ngữ. |
| `page` | số dương | Mặc định 1. Admin top match chỉ xuất hiện ở trang 1. |
| `competitionId`, `offsetTimezone` | string | Chỉ được validate. V2 không dùng (`competitionId` số ít là của v1). |

Body sai kiểu thì trả HTTP 422:
```json
{"status":422,"errors":{"competitionIds":"competitionIds must contain no more than 100 elements"}}
```

**Response:**
```json
{
  "code": 1,                       // -1 khi lỗi (ví dụ ngày sai định dạng)
  "data": {
    "events": [ /* SportEvent — xem mục 13 */ ],
    "otherCompetitions": [ /* nhóm quốc gia / châu lục — xem mục 09 */ ],
    "pagination": { "page": 1, "size": 5000, "hasNextPage": false, "total": 276 }
  },
  "message": "..."
}
```

**Gọi thử:**
```bash
curl -s -X POST 'https://api.uni-score.com/api/v2/sport/football/scheduled-events-pagination-v2/2026-09-15/locale/VN/type/all?language=vi' \
  -H 'Content-Type: application/json' -d '{}'
```

## 03. Luồng xử lý

Luồng mặc định (không có `sortByMatchTime` hay `competitionIds`). Các bước chạy theo đúng thứ tự dưới đây.

1. **Validate body và ngày** — Body lỗi thì trả 422. Ngày sai định dạng thì trả `code -1` ngay, trước mọi truy vấn.
2. **Chọn luồng** — `sortByMatchTime` sang luồng sắp theo giờ. `competitionIds` sang luồng lọc giải. Còn lại đi luồng mặc định. Request mặc định được phục vụ từ snapshot trong RAM hoặc Redis (`snap:sched:v1:<date>|<locale>|<type>|<language>|<page>`, do builder dựng sẵn). Sau đó overlay tỉ số và trạng thái live mới nhất trước khi trả.
3. **Lấy trận trong ngày** — Đọc từ Elasticsearch. Nếu ngày có thể còn trận đang đá, overlay dữ liệu live, trận kết thúc hôm nay và giờ bóng lăn đã chỉnh. Nếu ES trả rỗng, dùng fallback Postgres.
4. **Lọc theo khung giờ và type** — Xem mục 04 và mục 05.
5. **Tách các nhóm** — World Cup, ĐTQG (U20+ và U19−), CLB nước mình ở cúp châu lục, giải yêu thích, giải hot, derby hoặc single của top 30 đội.
6. **Gộp theo thứ tự ưu tiên và gắn cờ gợi ý** — `MergeSectionsWithSuggestion` — `internal/core/usecase/merge.go:48`.
7. **Bù cho đủ 10 giải** — Nếu số giải khác nhau < 10, thêm (10 − n) giải có tier tốt nhất. `SelectFallbackMatchesByNewCompetitions`.
8. **Chèn admin top match lên đầu** — Chỉ ở trang 1. Loại trùng với phần còn lại.
9. **Hậu xử lý** — Sắp trận World Cup theo bảng, gom trận cùng bảng và gắn nhãn "Group X", lan truyền `hasBracket` trong cùng giải — `scheduled_v2.go:123`.
10. **Dựng `otherCompetitions`** — Các giải không có mặt trong events, gom theo quốc gia hoặc châu lục kèm số trận — `other_competitions.go`.

## 04. Khung thời gian của "một ngày"

Server quy đổi `start_date` sang giờ địa phương theo offset. Với ngày khác hôm nay, khung luôn là 00:00 → 23:59:59 giờ địa phương. Với hôm nay, khung phụ thuộc giờ hiện tại (sáng là 0–12h, chiều là 12–24h) và `type`:

| Hôm nay, lúc | `type = all` | `type = finish` | `type = upcoming` |
|---|---|---|---|
| Buổi sáng (00:00–11:59) | 00:00 → 23:59:59 | 17:00 hôm qua → 23:59:59 | 00:00 → 23:59:59 |
| Buổi chiều (12:00–23:59) | 00:00 → 23:59:59 | 00:00 → 23:59:59 | 00:00 → 07:00 sáng mai |

**Trận live từ đêm qua (ticket vị trí 1):** Với `type=all` của hôm nay, server nhận thêm các trận đang đá (hiệp 1 đến luân lưu) có giờ bắt đầu trong 7 tiếng trước 00:00. Ví dụ trận đá lúc 23:30 hôm qua mà 00:40 vẫn đang hiệp 2 thì vẫn hiện ở ngày hôm nay cho đến khi kết thúc.

Code: `datewindow.QueryMatchTimestampV2` (`internal/core/domain/datewindow/datewindow.go:73`) và `BuildTypePredicate` (`internal/core/usecase/typepredicate.go:28`).

## 05. Lọc theo type

| type | Giữ lại | Loại bỏ |
|---|---|---|
| `all` | Mọi trận trong khung giờ | Trạng thái bất thường (Abnormal) hoặc chưa xác định (TBD). Trận Chưa đá / Hoãn / Gián đoạn / Cắt ngang / Huỷ mà giờ bắt đầu đã quá 2 tiếng. Vì vậy trận hoãn hoặc huỷ của các ngày đã qua không hiện. |
| `upcoming` | Chỉ trạng thái Chưa đá | Trận thiếu đội nhà, đội khách hoặc giải |
| `finish` | Chỉ trạng thái Kết thúc | Trận thiếu đội nhà, đội khách hoặc giải |

Sau khi lọc, các nhóm ở mục 06 được tính trên tập trận đã lọc. Ví dụ ở tab "Kết thúc" vẫn có khối gợi ý nếu U23 Việt Nam đã đá xong. Riêng World Cup rạng sáng chỉ áp dụng cho `type=all`.

**Trạng thái trả về (status):**

| code | description | type | Hiển thị gợi ý |
|---|---|---|---|
| 0 | not_started | not_started | Giờ bóng lăn "19:30" |
| 5 / 6 / 7 | 1st half / halftime / 2nd half | inprogress | Phút thi đấu, "HT", màu đỏ |
| 14 / 13 | overtime / penalties | inprogress | "Hiệp phụ", "Luân lưu" |
| 100 / 110 / 120 | ended / AET / AP | finished | "KT", "Sau HP", "Pen" |
| 60 / 70 / 80 | postponed / cancelled / abandoned | postponed / cancelled | "Hoãn", "Huỷ" |
| 15 / 90 / 1 | interrupted / cut in half / pending | khác | "Gián đoạn", "Chờ" |

## 06. Thứ tự hiển thị: ticket so với code

Cột trái là vị trí trong ticket UTD-533. Cột phải là nhóm tương ứng trong code và mức độ đã làm. "Gợi ý" nghĩa là trận được gắn `tournament.suggestion = 1`.

- **VT 1 — My match** (trận đang theo dõi): Endpoint `my-matches` phục vụ. Ở đây chỉ có phần "trận live từ hôm qua vẫn hiện ở hôm nay". *(Endpoint khác)*
- **VT 2 — Admin top match**: Redis `top-match:<date>:<locale>`, sắp theo `order`, chỉ ở trang 1, luôn đứng đầu. *(Đã làm · Gợi ý)*
- **VT 2\* — World Cup rạng sáng (UTD-785)**: Trận WC chưa đá từ 00:00 đến 05:00 sáng mai, hiện từ khoảng 16:00 hôm nay. *(Đã làm · cần xác nhận giờ)*
- **VT 3 — Đội tuyển quốc gia U20 trở lên**: Đội tuyển của locale có `youth_type` 1–5 (đội A, U23, U22, U21, U20; nữ đội A). Sắp theo `youth_type`. *(Đã làm · Gợi ý)*
- **VT 4 — CLB nước mình ở giải CLB quốc tế**: 17 giải châu lục hoặc liên lục địa. Đội có quốc tịch trùng quốc gia của locale. Sắp theo thứ hạng giải. *(Đã làm · Gợi ý)*
- **VT 4+ — Derby giữa 2 đội trong top list**: Top list trong code chỉ có 30 đội (20 CLB + 10 ĐTQG), trong khi ticket yêu cầu 100 CLB + 50 ĐTQG. Không áp dụng nếu trận đã thuộc giải hot, giải yêu thích hoặc cúp châu lục. *(Một phần · Gợi ý)*
- **VT 5 — Giải yêu thích**: `competitionsFavorite` trong body. Sắp theo thứ hạng giải. *(Đã làm)*
- **VT 6 + 9 — Top giải khu vực và top giải thế giới**: Code gộp hai vị trí này thành một danh sách giải hot do admin xếp theo từng locale. Chưa đủ 10 giải thì bù thêm giải có tier tốt nhất. *(Gộp làm 1)*
- **VT 7 — Đội tuyển quốc gia U19 trở xuống**: `youth_type` 6–9 (U19, U18, U17, U16 và các đội nữ trẻ). Sắp theo `youth_type`. *(Đã làm)*
- **VT 8 — Trận chỉ có 1 đội trong top list**: Bỏ qua nếu trận đã thuộc giải hot, giải yêu thích hoặc cúp châu lục. Sắp theo tier. *(Đã làm)*
- **VT 10 — Các trận khác**: Nằm trong `otherCompetitions`, không nằm trong `events`. *(Đã làm)*

**Thứ tự thực tế trong code (merge.go):**
Admin top match → World Cup → ĐTQG U20+ → CLB nước mình ở cúp châu lục → Derby → Giải yêu thích → Giải hot → ĐTQG U19− → Single → (bù đủ 10 giải). Một trận chỉ xuất hiện một lần, ở nhóm đầu tiên nhận nó.

Ví dụ: U23 Việt Nam đá OCA Asian Games, mà OCA cũng là giải hot. Trận đó nằm ở "ĐTQG U20+" và biến mất khỏi khối OCA phía dưới.

## 07. Chi tiết từng nhóm

**Admin top match:**
- Nguồn: Redis hash `top-match:<YYYY-MM-DD>:<locale>`, mỗi phần tử là `{"id","order"}`. Nếu ngày được hỏi là hôm nay, server đọc thêm hash của ngày mai (để lấy các trận rạng sáng).
- Trận vẫn phải nằm trong khung giờ và qua bộ lọc type. Trận được gắn gợi ý và sắp theo `order` tăng dần.
- Được chèn lên đầu trang 1. Nếu trận đã có ở phần dưới, nó bị xoá khỏi vị trí cũ (không hiện 2 lần).

**World Cup rạng sáng (UTD-785):**
- Chỉ áp dụng khi: `type=all`, ngày là hôm nay, và giờ địa phương hiện tại ≥ 23:59:59 − 8h (khoảng từ 16:00).
- Lấy các trận World Cup (`kp3glrw7hwqdyjv`) chưa đá có giờ bắt đầu từ 00:00 đến 05:00 sáng hôm sau. Sắp theo giờ, sau đó sắp lại theo bảng.
- Khối này chỉ được dùng nếu hôm nay không còn trận World Cup nào đang chờ đá hoặc đang đá trong các nhóm khác. Nếu còn, danh sách hôm nay tự có World Cup nên không cần kéo trận rạng sáng.
- Code: `SelectMatchesWC` — `select_sections.go:141`.

**Đội tuyển quốc gia (VT 3 và VT 7):**
Mỗi locale có danh sách đội tuyển riêng kèm `youth_type`. Server so khớp đội nhà hoặc đội khách:

| youth_type | Đội của VN | Nhóm |
|---|---|---|
| 1 | Việt Nam, Việt Nam nữ | VT 3 · Gợi ý |
| 2 | U23 Việt Nam | |
| 3 | U22 Việt Nam | |
| 4 | U21 Việt Nam | |
| 5 | U20 Việt Nam | |
| 6 | U19, nữ U19, nữ U20, nữ U23 | VT 7 |
| 7 | U18 | |
| 8 | U17, nữ U17 | |
| 9 | U16, nữ U16 | |
| (trống) | Futsal, nữ Futsal, U20 Futsal, Bóng đá bãi biển, U21 Báo Thanh Niên | Không vào nhóm nào |

Lưu ý: đội nữ U20 và U23 có `youth_type` 6, nên hiện ở VT 7 chứ không ở VT 3. Ticket ghi "nữ chỉ tính đội A", và dữ liệu đang khớp với câu đó.

**CLB nước mình ở giải CLB quốc tế (VT 4):**
- Tập giải "famous" (17 giải): UEFA Super Cup, Champions League, Europa League, Conference League, AFC Champions League, AFC Champions League 2, AFC Challenge League, Recopa, Copa Libertadores, Copa Sudamericana, CAF Super Cup, CAF Champions League, CAF Confederation Cup, CONCACAF Champions Cup, CONCACAF League, Leagues Cup, Shopee Cup.
- Đội "nhà" là đội thuộc trận của các giải trên trong ngày có `country_id` bằng quốc gia của locale. Ví dụ thật: CAHN với locale VN (15/09), Sunderland với locale GB (16/09).
- Sắp theo thứ hạng giải hot (nếu có), sau đó theo tier, rồi theo giờ bắt đầu.

**Derby và Single (VT 4+ và VT 8):**
- Top list = đội tuyển của locale + 30 đội cố định (Arsenal, Man City, Real Madrid, Barcelona, Bayern, PSG, Argentina, Brazil, Pháp… xem phụ lục).
- Derby (cả 2 đội trong list) được gắn gợi ý. Single (1 đội) thì không, và đứng gần cuối.
- Cả hai đều bị bỏ qua nếu trận đã thuộc: ĐTQG, cúp châu lục có CLB nhà, giải yêu thích, giải hot, World Cup. Trên thực tế, Arsenal–Chelsea ở Premier League (giải hot của VN) vẫn nằm trong khối Premier League và không được gợi ý. Derby chỉ có tác dụng khi trận nằm ở giải không hot, ví dụ giao hữu CLB.

**Giải hot (VT 6 + 9):**
- Danh sách do admin cấu hình theo locale, lưu ở Redis `football:top-league`. Nếu locale chưa có trong Redis, server dùng seed dự phòng.
- Thứ tự do admin xếp, không theo tier của giải. Ví dụ VN: Premier League → La Liga → Serie A → Coppa Italia → OCA Asian Games → AFC Champions League → AFC CL 2 (ngày 15/09).
- Trong cùng một giải: trận thuộc `matchesFavorite` được cộng điểm nên lên trước. Các trận còn lại chủ yếu theo giờ bắt đầu.
- Danh sách này không bị giới hạn 10. Ví dụ GB ngày 16/09 có 33 giải hot cùng hiện.

**Bù cho đủ 10 giải (fallback):**
- Sau khi gộp, nếu số giải khác nhau trong events < 10, server lấy thêm (10 − n) giải mới có tier tốt nhất (tier nhỏ nhất). Toàn bộ trận của các giải đó được thêm vào cuối.
- Giải được bù thì không nằm trong `otherCompetitions`.
- Ví dụ VN 15/09 có 7 giải hot, nên server bù Serie A Brazil (tier 16), Primera Liga (18) và Division 1 Argentina (19).

## 08. Vòng bảng, nhãn stage và UOB-613

- Trận vòng bảng có `tournament.group_id` dạng `<giải>_<số bảng>`, hoặc `<giải>_<stage>_<số bảng>` nếu mùa giải có nhiều giai đoạn bảng. Nhãn hiển thị nằm ở `tournament.stage.name`, ví dụ "Group C" hoặc "League C • Group A".
- Các trận cùng bảng được gom liền nhau trong khối của giải, theo thứ tự bảng (A, B, C…). Với giải nhiều giai đoạn, nhóm theo thứ tự stage.
- UEFA Nations League dùng tên bảng bằng số (biến môi trường `GROUP_SIGN_NUMBER_COMPETITIONS`).
- **UOB-613:** khoá gom nhóm có kèm cờ gợi ý. Trận U23 Việt Nam (gợi ý) ở bảng C không kéo các trận khác của bảng C lên khối gợi ý. Các trận đó ở lại khối OCA phía dưới. Xem ví dụ VN 15/09 (#1 và #7) và VN 18/09 (#1 và #13).

**Khác ticket:** Ticket UTD-533 viết "vòng bảng: trận cùng bảng của ĐTQG lên vị trí 3". Code hiện tại (sau UOB-613) cố ý không làm điều này. **Cần PO xác nhận hành vi nào đúng.**

## 09. Giải đấu khác (otherCompetitions)

**Chọn giải:**
- Gồm mọi giải có trận trong khung giờ, trừ: giải hot, giải yêu thích, giải được bù, trận đã nằm trong `events`, trận của đội tuyển quốc gia của locale.
- Mỗi giải có `match_count`. `match_live_count` chỉ được đếm với `type=all` của hôm nay.

**Gom nhóm và sắp xếp:**
- Quốc gia của người dùng luôn đứng đầu (ví dụ nhóm "Việt Nam" với locale VN), nếu hôm đó có giải.
- Tiếp theo là các nhóm châu lục (`groupType: "category"`) theo thứ tự cố định: Quốc tế → Châu Âu → Châu Mỹ → Châu Á → Châu Phi → Châu Đại Dương.
- Sau đó là các nhóm quốc gia (`groupType: "country"`), mặc định sắp theo tên (A→Z theo ngôn ngữ, ví dụ "Ả Rập Xê Út" đứng trước "Anh"). `sortOtherMatches=tournament_ranking` sắp theo thứ hạng giải, `country` sắp theo thứ hạng FIFA.
- Trong mỗi nhóm, các giải sắp theo tier rồi theo tên.
- Nhóm quốc gia mà mọi giải đều đã có trong `events` thì bị bỏ.

**Một nhóm trông như thế nào:**
```json
{
  "id": "bm0nxitodju9p9u", "groupType": "country", "name": "Việt Nam",
  "country_id": "bm0nxitodju9p9u",
  "match_count": 1, "match_live_count": 0,
  "competition_ids": ["2es0s3ko61zntnv"],
  "competition_names": ["Vietnam University National Championship"]
}
```
```json
{
  "id": "zpwuj", "groupType": "category", "name": "Quốc tế", "category_id": "nq8prta4pwtedsb",
  "country_id": null, "match_count": 9, "match_live_count": 0,
  "competition_ids": ["mfiws1aos0uztg4"], "competition_names": ["International Friendly"]
}
```

**Khi người dùng mở một nhóm:** Client gọi lại cùng URL với body chứa danh sách giải của nhóm:
```bash
curl -s -X POST 'https://api.uni-score.com/api/v2/sport/football/scheduled-events-pagination-v2/2026-09-15/locale/VN/type/all?language=vi' \
  -H 'Content-Type: application/json' \
  -d '{"competitionIds":["mfiws1aos0uztg4"]}'
```
Luồng này trả mọi trận của các giải đó, trừ trận đã có trong `events` (giải hot, giải yêu thích, cúp châu lục, ĐTQG, derby/single). Kết quả sắp theo tên giải, không gắn gợi ý, `otherCompetitions` rỗng.

## 10. Ví dụ dữ liệu thật (production)

Request thật: `POST /scheduled-events-pagination-v2/2026-09-15/locale/VN/type/all?language=vi`, body `{}`

- events: 26
- giải trong events: 10
- trận gợi ý: 2
- nhóm Giải đấu khác: 69
- pagination.total: 276

| # | Giờ | Giải / bảng | Trận | Tỉ số | Tier | Gợi ý | Vị trí ticket | Ghi chú |
|---|---|---|---|---|---|---|---|---|
| 1 | 15/09 17:00 | OCA Asian Games / Group C | U23 Việt Nam vs U23 Kuwait | 1-1 KT | 1000 | ✓ | VT 3 · ĐTQG U20+ | U23 Việt Nam có youth_type 2 → ĐTQG U20+ → gợi ý |
| 2 | 15/09 17:00 | AFC Champions League | Gamba Osaka vs CAHN | 4-1 KT | 54 | ✓ | VT 4 · CLB nhà ở cúp QT | CAHN (CLB Việt Nam) đá AFC CL → gợi ý |
| 3 | 15/09 02:00 | Premier League | Leeds vs Newcastle | 4-1 KT | 11 | | VT 6/9 · Giải hot | Giải hot đầu tiên theo thứ hạng admin của locale VN |
| 4 | 15/09 02:00 | La Liga | Villarreal vs Real Betis | 1-2 KT | 12 | | VT 6/9 · Giải hot | |
| 5 | 15/09 01:45 | Serie A | Inter vs Udinese | 5-3 KT | 13 | | VT 6/9 · Giải hot | |
| 6 | 15/09 23:00 | Coppa Italia | Genoa vs SudTirol | 1-0 KT | 20 | | VT 6/9 · Giải hot | |
| 7 | 15/09 13:30 | OCA Asian Games / Group C | U23 Uzbekistan vs U23 Philippines | 5-1 KT | 1000 | | VT 6/9 · Giải hot | Cùng bảng C với trận #1 nhưng KHÔNG bị kéo vào khối gợi ý (UOB-613) |
| 8 | 15/09 17:30 | OCA Asian Games / Group D | U23 Qatar vs U23 Hàn Quốc | 1-4 KT | 1000 | | VT 6/9 · Giải hot | |
| 9-17 | | AFC Champions League (9 trận) | ... | | 54 | | VT 6/9 · Giải hot | AFC CL (tier 54) đứng sau OCA (tier 1000): thứ tự giải hot do admin xếp, không theo tier |
| 18-19 | | AFC Champions League 2 / Group B (2 trận) | ... | | 93 | | VT 6/9 · Giải hot | |
| 20 | 15/09 06:00 | Serie A (Brazil) | Bahia vs Remo | 2-1 KT | 16 | | VT 9 · Bù đủ 10 giải | Chỉ có 7 giải hot có trận → bù 3 giải có tier thấp nhất |
| 21-23 | | Primera Liga (BĐN, 3 trận) | ... | | 18 | | VT 9 · Bù đủ 10 giải | |
| 24-26 | | Division 1 (Argentina, 3 trận) | ... | | 19 | | VT 9 · Bù đủ 10 giải | |

## 11. Ví dụ minh hoạ (không có trong dữ liệu thật)

Các nhóm dưới đây không xuất hiện trong những ngày đã lấy mẫu (World Cup 2026 đã kết thúc từ tháng 7, admin chưa cấu hình top match…). Giả định để minh hoạ quy tắc, locale VN, type=all, trang 1:

| # | Trận (giả định) | Vì sao |
|---|---|---|
| 1 | Man Utd – Liverpool | Admin top match, order 1 |
| 2 | WC: Brazil – Pháp (02:00 sáng mai) | World Cup rạng sáng, gọi lúc 18:00 |
| 3 | Việt Nam – Thái Lan | ĐTQG, youth_type 1 |
| 4 | U23 Việt Nam – U23 Indonesia | ĐTQG, youth_type 2 |
| 5 | Ulsan – Nam Định (AFC CL) | CLB nhà ở cúp châu lục |
| 6 | Real Madrid – Juventus (Giao hữu CLB) | Derby: 2 đội top list, giải không hot |
| 7 | Trận của giải yêu thích | competitionsFavorite |
| 8 | Arsenal – Chelsea (Premier League) | Giải hot. Không phải derby vì PL đã hot |
| 9 | U17 Việt Nam – U17 Lào | ĐTQG youth_type 8 |
| 10 | Bayern – Heidenheim (DFB Pokal, không hot) | Single: chỉ Bayern trong top list |
| 11 | … giải bù nếu < 10 giải | Fallback theo tier |

**World Cup: gọi lúc nào thì thấy trận rạng sáng?** Giả sử hôm nay 20/06 có trận WC 02:00 sáng 21/06 (giờ VN):

| Gọi lúc (VN) | Trận 02:00 sáng mai trong ngày 20/06? |
|---|---|
| 10:00 | Không (chưa đến 16:00) |
| 15:59 | Không |
| 16:00 → 23:59 | Có, đứng đầu và được gợi ý. Chỉ khi hôm nay không còn trận WC nào chưa đá hoặc đang đá. |
| Tab upcoming / finish | Không áp dụng |

Ticket viết "chỉ hiện nếu thời gian hiện tại trước end_today − 8h", còn code làm sau mốc đó. Xem khác biệt (mục 14).

## 12. Hướng dẫn hiển thị cho Web / App

**Danh sách chính (events):**
- Không sắp xếp lại. Thứ tự đã là thứ tự ưu tiên của ticket.
- Gộp header: các trận liên tiếp cùng `tournament.id` (và cùng `tournament.group_id` nếu có) nằm dưới một header gồm tên châu lục/quốc gia (`tournament.category.name`), tên giải (`tournament.name`) và nhãn bảng (`tournament.stage.name`). Một giải có thể xuất hiện ở 2 nơi (ví dụ OCA ở khối gợi ý và ở khối giải hot). Đó là 2 header riêng.
- Khối gợi ý: các trận có `tournament.suggestion = 1` luôn nằm liền nhau ở đầu danh sách. Có thể đặt dưới tiêu đề "Gợi ý cho bạn" hoặc gắn badge.
- Trạng thái và tỉ số: dùng `status.type` để chọn kiểu hiển thị. Tỉ số lấy từ `homeScore.display` / `awayScore.display`. Luân lưu lấy từ `penalty_score`.
- Giờ: `startTimestamp` là Unix giây (UTC). Hiển thị theo múi giờ người dùng, cùng offset với request.

**Giải đấu khác (otherCompetitions):**
- Render theo đúng thứ tự: nhóm quốc gia của người dùng, sau đó các nhóm châu lục, rồi các quốc gia A→Z.
- Header nhóm hiện `name` và `match_count`. Nếu `match_live_count > 0` thì thêm chấm đỏ "live".
- Khi mở nhóm, gọi endpoint với `{"competitionIds": group.competition_ids}` và gộp header như danh sách chính.
- Trận live hoặc tỉ số trong nhóm đã mở cần refresh bằng request mới. Response ban đầu chỉ có số đếm.

**Tab:** Tất cả dùng `type=all`, Sắp diễn ra dùng `upcoming`, Kết thúc dùng `finish`. Mỗi tab là một request riêng. Buổi chiều, tab "Sắp diễn ra" của hôm nay sẽ có cả trận đến 07:00 sáng mai.

## 13. Trường dữ liệu của một trận (events[i])

| Trường | Ví dụ (VN 15/09 #1) | Dùng để |
|---|---|---|
| `id`, `slug` | `7kbz8ilu00b0r9b` | Mở trang chi tiết trận |
| `startTimestamp` | 1789466400 (15/09 17:00 VN) | Giờ bóng lăn |
| `status.{code,description,type}` | 100 · ended · finished | Trạng thái |
| `homeTeam` / `awayTeam` | `{id, name:"U23 Việt Nam", shortName, slug}` | Tên đã dịch theo `language` |
| `homeScore` / `awayScore` | display 1, period1 0, period2 1, penalty_score 0, corner 8, yellow_card 2 | Tỉ số, hiệp, luân lưu, phạt góc, thẻ |
| `tournament.id`, `name`, `slug` | `s4luxy1od1tedsb` · OCA Asian Games | Header giải |
| `tournament.category` | `{id, name:"Châu Á", slug:"asia"}` | Tên quốc gia hoặc châu lục trên header |
| `tournament.priority` | 1000 | Tier của giải (thông tin, không cần dùng để sắp) |
| `tournament.suggestion` | 1 | Khối gợi ý. Không có trường này nghĩa là không gợi ý |
| `tournament.group_id`, `group_num` | `s4luxy1od1tedsb_3`, 3 | Gộp trận theo bảng |
| `tournament.stage` | `{id, key:"group_c", name:"Group C"}` | Nhãn bảng / vòng |
| `tournament.hasBracket` | false | Hiện nút "Nhánh đấu" |
| `tournament.primary_color`, `secondary_color`, `competition_abbr` | `#0c3ad2` | Trang trí |
| `roundInfo.round` | 1 | Vòng đấu |
| `agg_score`, `aggHomeScore`/`aggAwayScore` | -1 nếu không có | Tỉ số lượt đi/về |
| `homeRedCards`, … `awayShotOnTarget`, `incidentPen` | | Thống kê nhanh |
| `winnerCode`, `lineup`, `season_id`, `time` | | Phụ trợ |

## 14. Khác biệt với ticket và câu hỏi mở

| Ticket yêu cầu | Code hiện tại | Trạng thái |
|---|---|---|
| Trận đã yêu thích ở My match không hiện trong khối gợi ý | `matchesFavorite` chỉ đẩy trận lên đầu trong giải. Không có bước loại trận khỏi gợi ý. Client có thể tự lọc vì đã có danh sách yêu thích. | **Chưa làm** |
| Vòng knock-out: kéo các trận cùng ngày của cúp đó lên (không tính giao hữu) | Không tìm thấy logic tương ứng | **Chưa làm** |
| Vòng bảng: trận cùng bảng của ĐTQG lên vị trí 3 | Cố ý không làm (UOB-613): chỉ trận của đội nhà được gợi ý | **Cần xác nhận** |
| Top list 100 CLB + 50 ĐTQG cho derby và single | 30 đội cố định (20 CLB + 10 ĐTQG) cộng đội tuyển của locale | **Một phần** |
| Top giải khu vực (VT 6) tách với top giải thế giới (VT 9) | Một danh sách giải hot do admin xếp. Bù đủ 10 giải theo tier | **Gộp làm 1** |
| World Cup: "chỉ hiện nếu thời gian hiện tại trước end_today − 8h" | Hiện khi giờ hiện tại ≥ 23:59:59 − 8h (từ khoảng 16:00) | **Cần xác nhận** |
| ĐTQG U20+ / U19− | Đội có youth_type trống (futsal, bãi biển…) không vào nhóm nào và cũng bị loại khỏi "Giải đấu khác", nên có thể không hiện ở đâu | **Edge case** |

## 15. Phụ lục

**30 đội top list cố định:**
- CLB (20): AC Milan, Arsenal, AS Roma, Aston Villa, Atlético Madrid, Bayer Leverkusen, Bayern München, Borussia Dortmund, Chelsea, FC Barcelona, Inter, Juventus, Liverpool, Man City, Man Utd, Napoli, Newcastle, PSG, Real Madrid, Tottenham.
- ĐTQG (10): Argentina, Bỉ, Brazil, Anh, Pháp, Đức, Ý, Hà Lan, Bồ Đào Nha, Tây Ban Nha.

**Mã hoá id giải hay gặp:**
| Giải | ID |
|---|---|
| OCA Asian Games | `s4luxy1od1tedsb` |
| AFC Champions League | `c9dxsq8oo69r5s2` |
| AFC Champions League 2 | `87dyw5ro5pgni6u` |
| Premier League (Anh) | `mfiws1aoh0uztg4` |
| La Liga | `ym2xwfiotyu669p` |
| Serie A (Ý) | `7au4xbkox5t97f7` |
| Primera Liga (BĐN) | `2wogs0kof2u7tmm` |
| World Cup | `kp3glrw7hwqdyjv` |

**File code chính:**
- `internal/app/scheduled/service.go`: dispatch, cache, pipeline
- `internal/core/usecase/scheduled.go`: orchestration các nhóm
- `internal/core/usecase/merge.go`: thứ tự và gợi ý
- `internal/core/usecase/select_sections.go`: WC, famous, national, fallback
- `internal/core/usecase/groupstage.go`: gom bảng, UOB-613
- `internal/core/usecase/other_competitions.go`: Giải đấu khác
- `internal/core/domain/datewindow/datewindow.go`: khung giờ
- `internal/adapter/inbound/http/validate.go`: validate body

**Host:**
- Prod (Go): `api.uni-score.com`, header `x-service-name: api-football-home-matches`
- Staging (Go): `opta-api.uniscore.vn`
- `api.uniscore.com` là opta-api cũ (NestJS). **Không dùng host này để đối chiếu.**

Tài liệu dựng từ mã nguồn nhánh main (commit 25f2d06) và response production gọi ngày 23/09/2026. Giờ trong các ví dụ là giờ địa phương của locale (VN = UTC+7, GB = UTC+0).
