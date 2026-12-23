# Lịch thi đấu trang chủ — endpoint scheduled-v1

> Nguồn: Vuong Phan, doc 2/5 trong US-4640

**POST** `/api/v2/sport/football/scheduled-events-pagination`

Phiên bản cũ của danh sách trận trang chủ. Ở phần events, V1 dùng chung thuật toán sắp xếp với scheduled-v2 nhưng bỏ các bước hậu xử lý vòng bảng. Phần "Giải đấu khác" là danh sách giải phẳng thay vì nhóm theo quốc gia. Tài liệu này chỉ mô tả những điểm V1 khác V2 và minh hoạ bằng dữ liệu production thật. Phần logic chung (khung giờ, gợi ý, giải hot…) xem ở tài liệu scheduled-v2.

- Service: `api-football-home-matches` (Go)
- Ticket: UTD-533
- Dữ liệu lấy từ prod: 23/09/2026
- Host prod: `api.uni-score.com`
- Đọc trước: Tài liệu scheduled-v2

**Events:** Cùng danh sách trận, cùng thứ tự và cùng cờ gợi ý như V2. Trên 2 ngày đã đối chiếu (VN 15/09 và 18/09), id và thứ tự trận trùng 100%.

**Thiếu so với V2:** Không có `tournament.group_id`, không sắp lại World Cup theo bảng, không gom trận cùng bảng, không lan `hasBracket` cho cả giải.

**Giải đấu khác:** Mỗi dòng là một giải, sắp theo tier rồi đến tên. Ví dụ VN 15/09: V1 có 118 dòng, V2 có 69 nhóm. Mở một giải bằng `competitionId` (số ít).

**Lưu lượng:** Khoảng 1.200 request/ngày, bằng 0,09% của V2. Có một lỗi cache với `competitionId`, xem mục 12.

## 01. Tổng quan

scheduled-v1 và scheduled-v2 chạy chung một service và một pipeline tính toán. V1 là route cũ, được giữ lại cho các client chưa chuyển sang V2. Response vẫn có ba phần:

| Phần | V1 trả gì | So với V2 |
|---|---|---|
| `data.events` | Danh sách trận phẳng đã sắp theo 10 vị trí ưu tiên của UTD-533: gợi ý, giải yêu thích, giải hot, bù đủ 10 giải. | Gần giống. Cùng trận và cùng thứ tự. Chỉ thiếu phần hậu xử lý vòng bảng (xem mục 04). |
| `data.otherCompetitions` | Danh sách giải, mỗi dòng một giải kèm số trận, sắp theo tier tăng dần. | Khác. V2 trả nhóm quốc gia / châu lục và mỗi nhóm chứa nhiều giải. |
| `data.pagination` | `page`, `size` (5000), `hasNextPage`, `total`. | Giống |
| `data.topMatches` | Chỉ có trong luồng `competitionId` và luôn là mảng rỗng `[]`. | V2 không có key này. |

**Nên dùng V1 hay V2?** Client mới nên dùng V2. V1 chỉ còn khoảng 1.200 request mỗi ngày, so với khoảng 1,31 triệu request của V2 (số liệu 24 giờ trên VictoriaMetrics, metric `fhm_requests_total`, lấy ngày 23/09/2026). Tài liệu này dành cho người đang bảo trì client cũ hoặc đang lên kế hoạch migrate.

## 02. Request & response

**URL:**
```
POST https://api.uni-score.com/api/v2/sport/football/scheduled-events-pagination/{start_date}/locale/{locale}/type/{type}?language={lang}&offset={phút}
```

Khác V2 ở chỗ path không có hậu tố `-v2`. Route có ở cả `/api/v1/…` và `/api/v2/…`, hai route cùng một handler. Mount tại `cmd/api/main.go:473`.

Các tham số path và query (`start_date`, `locale`, `type`, `language`, `offset`) có ý nghĩa và cách validate giống hệt V2. Xem mục 02 của tài liệu V2.

**Body (JSON, tất cả tuỳ chọn):**

| Trường | Kiểu | Tác dụng trên V1 | So với V2 |
|---|---|---|---|
| `competitionId` | string (id đã mã hoá) | Chuyển sang luồng mở một giải: trả mọi trận của giải đó trong ngày (xem mục 07). | Chỉ V1. V2 chỉ validate trường này và bỏ qua. |
| `competitionIds` | string[], tối đa 100 | Bị bỏ qua. Request vẫn chạy luồng mặc định và trả toàn bộ trang chủ. | Chỉ V2 |
| `competitionsFavorite` | string[] | Giải yêu thích, xếp ngay sau khối gợi ý. | Giống |
| `matchesFavorite` | string[] | Đẩy trận yêu thích lên đầu trong giải của nó. | Giống |
| `sortByMatchTime` | boolean | `true` thì sắp theo giờ: 100 trận/trang, không có gợi ý, `otherCompetitions` rỗng. Trường này được ưu tiên hơn `competitionId`. | Giống |
| `sortOtherMatches` | string | Bị bỏ qua. Danh sách giải khác luôn sắp theo tier rồi đến tên. | Chỉ V2 |
| `page` | số dương | Mặc định 1. Admin top match chỉ có ở trang 1. | Giống |

**⚠️ Gửi nhầm trường không báo lỗi:** V1 kiểm tra `competitionId` (số ít), còn V2 kiểm tra `competitionIds` (số nhiều). Nếu gửi `competitionIds` lên V1, hoặc `competitionId` lên V2, server không báo lỗi mà trả nguyên trang chủ mặc định. Client sẽ thấy "mở giải X nhưng lại ra toàn bộ danh sách". Hành vi này được port từ bản NestJS cũ, xem chú thích ở `internal/app/scheduled/service.go:320`.

Body sai kiểu vẫn trả HTTP 422 giống V2. Ngày sai định dạng trả `{"code":-1,"message":"Invalid date format"}`.

**Response (luồng mặc định):**
```json
{
  "code": 1,
  "data": {
    "events": [ /* SportEvent — giống V2 nhưng không có tournament.group_id */ ],
    "otherCompetitions": [
      {
        "competition_id": "7au4xbko8et97f7",
        "competition_name": "Superliga",
        "competition_short_name": "Superliga",
        "competition_tier": 21,
        "primary_color": "#015a9c",
        "secondary_color": "#4199da",
        "match_count": 1,
        "match_live_count": 0,
        "country_id": "g0p78tirpgufuip",
        "country_name": "Đan Mạch",
        "category_id": "70asdo2npgu7tmm",
        "category_name": "Châu Âu"
      }
      /* … mỗi giải một dòng */
    ],
    "pagination": { "page": 1, "size": 5000, "hasNextPage": false, "total": 276 }
  }
}
```

**Gọi thử:**
```bash
curl -s -X POST 'https://api.uni-score.com/api/v2/sport/football/scheduled-events-pagination/2026-09-15/locale/VN/type/all?language=vi' \
  -H 'Content-Type: application/json' -d '{}'
```

## 03. Luồng xử lý

Các bước có nhãn khác V2 là chỗ V1 đi đường riêng. Các bước còn lại dùng chung code với V2.

1. **Parse & validate request** — Path, query và body được kiểm tra giống V2. Body sai kiểu trả 422.
2. **Quyết định có dùng cache RAM hay không (khác V2)** — Request được cache khi body không có trường yêu thích, `competitionIds`, `sortByMatchTime` hay `sortOtherMatches` khác mặc định, offset là mặc định và ngày nằm trong ±45 ngày. Key là `ngày|locale|type|language|page`. V1 có cache RAM riêng trên từng pod và không có snapshot dựng sẵn trên Redis như V2: khi pod chưa có key, chính pod đó tính. **Lưu ý: điều kiện trên không kiểm tra `competitionId`** (xem lỗi cache, mục 12).
3. **Làm mới cache theo thay đổi** — Refresher chạy mỗi 250 ms và chỉ build lại key còn được đọc trong 2 phút gần nhất. Key được build lại khi dữ liệu nguồn thay đổi (lịch trong ngày, tỉ số live, Opta), sớm nhất 300 ms một lần với ngày còn trận live và 3 giây với ngày đã xong. Nếu không có gì thay đổi, key vẫn bị build lại sau tối đa 30 giây. Cơ chế này giống V2.
4. **Cập nhật trạng thái và tỉ số lúc trả response** — Ngay trước khi trả, tỉ số và trạng thái trận được cập nhật tới thời điểm hiện tại. Giống V2.
5. **Rẽ nhánh theo body (khác V2)** — `sortByMatchTime` → luồng sắp theo giờ. Nếu không, `competitionId` → luồng mở một giải. Nếu không có cả hai → luồng mặc định. (V2 rẽ nhánh theo `competitionIds`.)
6. **Luồng mặc định: sắp xếp trang chủ** — Dùng chung hàm `GetScheduledEventsDefaultSorting` với V2. Các bước giống hệt V2: khung giờ, lọc theo type, khối gợi ý, giải yêu thích, giải hot, bù đủ 10 giải, admin top match, phân trang, fallback DB.
7. **Đóng gói response V1 (khác V2)** — V1 trả `events` nguyên như kết quả sắp xếp. V2 còn chạy thêm ba bước: sắp lại trận World Cup theo bảng, gom trận cùng bảng và gắn `group_id`, lan `hasBracket` cho cả giải. `otherCompetitions` được trả dạng danh sách giải phẳng thay vì gom nhóm.

## 04. V1 so với V2

| Hạng mục | scheduled-v1 | scheduled-v2 |
|---|---|---|
| Path | `…/scheduled-events-pagination/…` | `…/scheduled-events-pagination-v2/…` |
| Mở danh sách trận của giải khác | `competitionId`: một giải | `competitionIds`: nhiều giải, tối đa 100 |
| Gửi nhầm trường | `competitionIds` bị bỏ qua, trả trang chủ | `competitionId` bị bỏ qua, trả trang chủ |
| `otherCompetitions` | Mỗi dòng một giải, sắp theo tier rồi tên | Nhóm theo quốc gia hoặc châu lục, mỗi nhóm nhiều giải |
| `sortOtherMatches` | Bỏ qua | `alphabetical` / `tournament_ranking` / `country` |
| Giải không có quốc gia và châu lục | Vẫn hiện (ví dụ BPMC ngày 15/09) | Bị bỏ, không vào nhóm nào |
| `tournament.group_id` | Không có | Có, ví dụ `s4luxy1od1tedsb_3` = OCA bảng C |
| Sắp lại World Cup theo bảng | Không | Bảng có đội tuyển của locale lên trước, rồi theo giờ đá sớm nhất của bảng. Gắn gợi ý cho cả bảng đó. |
| Gom trận cùng bảng (UOB-613) | Không | Trận cùng bảng được kéo về đứng liền sau trận đầu tiên của bảng |
| Lan `hasBracket` | Không: chỉ trận có cờ mới mang cờ | Một trận trong giải có cờ thì mọi trận của giải đều có cờ |
| Cache | RAM trên từng pod | RAM trên từng pod + snapshot trên Redis do builder dựng |
| Lưu lượng (24h, 23/09) | ≈ 1.182 request (923 không cache được, 259 cache được) | ≈ 1,31 triệu request |

**Giống hệt V2:** Khung thời gian theo type và buổi sáng/chiều, lọc all / upcoming / finish, trận live từ hôm qua, admin top match, các nhóm gợi ý (ĐTQG U20+, CLB nước mình ở cúp châu lục, derby), giải yêu thích, giải hot theo locale, bù đủ 10 giải, ĐTQG U19−, trận có một đội trong top list, `group_num`, `group_stage_count`, `stage`, fallback DB, cập nhật tỉ số lúc trả response.

## 05. Thứ tự events

V1 dùng cùng hàm sắp xếp với V2, nên thứ tự 10 vị trí của ticket UTD-533 áp dụng y nguyên. Tóm tắt thứ tự trong code:

1. **Admin top match** — Chỉ ở trang 1, sắp theo `order`. *(Gợi ý)*
2. **World Cup rạng sáng** — V1 có nhóm này nhưng không sắp lại World Cup theo bảng như V2. *(Gợi ý)*
3. **ĐTQG U20+ của locale** — Sắp theo `youth_type`. *(Gợi ý)*
4. **CLB nước mình ở cúp châu lục, derby top list** — Sắp theo thứ hạng giải. *(Gợi ý)*
5. **Giải yêu thích** — `competitionsFavorite`. *(Người dùng)*
6. **Giải hot của locale** — Thứ tự do admin xếp. *(Admin)*
7. **ĐTQG U19−, trận có một đội trong top list** — Sắp theo `youth_type`, rồi theo tier. *(Tự động)*
8. **Bù đủ 10 giải** — Giải có tier tốt nhất trong ngày. *(Tự động)*

Một trận chỉ xuất hiện một lần, ở nhóm đầu tiên nhận nó. Khung giờ theo type, logic từng nhóm và các điểm lệch so với ticket được giải thích ở mục 04 → 08 của tài liệu V2.

## 06. Giải đấu khác: danh sách phẳng

**Giải nào nằm ở đây:** Mọi giải có trận trong khung giờ của ngày mà không có trận nào nằm trong `events`. Điều kiện loại trừ giống V2: một giải đã có mặt trong `events` (giải hot, giải được bù, giải của trận gợi ý…) sẽ không xuất hiện ở đây nữa.

**Thứ tự:**
- `competition_tier` tăng dần (tier nhỏ là giải lớn). Giải chưa xếp hạng có tier 99999 và nằm cuối.
- Cùng tier thì sắp theo `competition_name` (so sánh theo collation của DB).
- `sortOtherMatches` không có tác dụng. Server không gom theo quốc gia nên nhiều giải cùng một nước sẽ nằm rải rác. Ví dụ ngày 15/09, 6 giải của Anh nằm ở các vị trí 64, 65, 66, 82, 84 và 104 trong danh sách 118 dòng, còn V2 gom cả 6 giải vào một nhóm "Anh" gồm 12 trận.

**Trường của mỗi dòng:**

| Trường | Kiểu | Ý nghĩa |
|---|---|---|
| `competition_id` | string | Id giải đã mã hoá. Gửi lại ở `competitionId` để mở giải. |
| `competition_name`, `competition_short_name` | string | Tên theo `language`. |
| `competition_tier` | number | Hạng giải. 99999 là chưa xếp hạng. |
| `primary_color`, `secondary_color` | string \| null | Màu nhận diện giải. |
| `match_count` | number | Số trận của giải trong khung giờ và type của request. |
| `match_live_count` | number | Số trận đang live. Chỉ được tính khi `type=all` và ngày là hôm nay. Các trường hợp khác luôn bằng 0. |
| `country_id`, `country_name` | string \| null | Quốc gia của giải. `null` với giải châu lục hoặc quốc tế. |
| `category_id`, `category_name` | string \| null | Châu lục hoặc khu vực, ví dụ "Châu Âu", "Quốc tế". |

**Giải không có quốc gia và châu lục:** Ngày 15/09 (VN), giải BPMC có `country_*` và `category_*` đều là `null`, tier 99999 và 1 trận. V1 vẫn trả dòng này. V2 bỏ nó vì không gom được vào nhóm nào. Kết quả là tổng `match_count` của V1 là 250, của V2 là 249. Client V1 cần chịu được `null` ở các trường quốc gia, châu lục và màu.

## 07. Mở một giải: luồng competitionId

Khi người dùng chạm vào một dòng trong "Giải đấu khác", client gọi lại đúng URL đó (cùng ngày, locale, type, language) với body `{"competitionId": "<competition_id>"}`.

1. **Giải mã id** — Nếu id không giải mã được, server trả response rỗng: `events: []`, `pagination` toàn số 0.
2. **Truy vấn Elasticsearch** — Lấy mọi trận của giải trong khung giờ của ngày (tối đa 10.000), sắp theo giờ bắt đầu tăng dần.
3. **Loại trận đã có trên trang chủ** — Bỏ các trận đã nằm trong khối giải hot, khối CLB ở cúp châu lục và khối đội tuyển của trang chủ. Vì vậy, nếu mở một giải đang nằm trong `events`, kết quả có thể ít trận hoặc rỗng.
4. **Sắp xếp và trả về** — Sắp ổn định theo tên giải, nên với một giải thì giữ nguyên thứ tự theo giờ. Response có `events`, `topMatches: []`, `otherCompetitions: []` và `pagination`. `pagination.total` là tổng trận Elasticsearch trả về trước bước loại ở trên, nên có thể lớn hơn số dòng của `events`.

**Ví dụ thật: EKSTRAKLASA (Ba Lan), VN 15/09:**
```bash
curl -s -X POST 'https://api.uni-score.com/api/v2/sport/football/scheduled-events-pagination/2026-09-15/locale/VN/type/all?language=vi' \
  -H 'Content-Type: application/json' -d '{"competitionId":"ym2xwfio1lu669p"}'
```

| # | Giờ (VN) | Giải | Trận | Tỉ số |
|---|---|---|---|---|
| 1 | 15/09 00:00 | EKSTRAKLASA (Ba Lan) | Radomiak – Piast | 0-2 |
| 2 | 15/09 23:00 | EKSTRAKLASA (Ba Lan) | Rakow – Zaglebie | 2-3 |

Trên trang chủ cùng ngày, dòng EKSTRAKLASA có `match_count: 2`, khớp với 2 trận trả về. `pagination = {"page":1,"size":5000,"hasNextPage":false,"total":2}`.

## 08. Ví dụ dữ liệu thật (production)

Hai ngày đã dùng trong tài liệu V2, gọi lại bằng V1 để so sánh trực tiếp. Trên hai ngày này, danh sách và thứ tự trận của V1 và V2 là như nhau.

Request: `POST /scheduled-events-pagination/2026-09-15/locale/VN/type/all?language=vi`, body `{}`

- events: 26
- giải trong events: 10
- trận gợi ý: 2
- trận thiếu `group_id` so với V2: 5
- otherCompetitions: 118 giải
- pagination.total: 276

| # | Giờ | Giải / bảng | Trận | Tỉ số | Gợi ý | group_id V1 | group_id V2 | Vị trí ticket | Ghi chú |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 15/09 17:00 | OCA Asian Games / Group C | U23 Việt Nam vs U23 Kuwait | 1-1 KT | ✓ | — | `s4luxy1od1tedsb_3` | VT 3 · ĐTQG U20+ | U23 Việt Nam (youth_type 2) → gợi ý. V2 có group_id bảng C, V1 không có. |
| 2 | 15/09 17:00 | AFC Champions League | Gamba Osaka vs CAHN | 4-1 KT | ✓ | | | VT 4 · CLB nhà ở cúp QT | CAHN (CLB Việt Nam) đá AFC CL → gợi ý. |
| 3 | 15/09 02:00 | Premier League | Leeds vs Newcastle | 4-1 KT | | | | VT 6 · Giải hot | |
| 4 | 15/09 02:00 | La Liga | Villarreal vs Real Betis | 1-2 KT | | | | VT 6 · Giải hot | |
| 5 | 15/09 01:45 | Serie A | Inter vs Udinese | 5-3 KT | | | | VT 6 · Giải hot | |
| 6 | 15/09 23:00 | Coppa Italia | Genoa vs SudTirol | 1-0 KT | | | | VT 6 · Giải hot | |
| 7 | 15/09 13:30 | OCA Asian Games / Group C | U23 Uzbekistan vs U23 Philippines | 5-1 KT | | — | `s4luxy1od1tedsb_3` | VT 6 · Giải hot | Cùng bảng C với #1, cùng vị trí như V2. |
| 8 | 15/09 17:30 | OCA Asian Games / Group D | U23 Qatar vs U23 Hàn Quốc | 1-4 KT | | — | `s4luxy1od1tedsb_4` | VT 6 · Giải hot | Bảng D. Client V1 phải dựa vào `stage` để tách header với #7. |
| 9-17 | | AFC Champions League (9 trận) | ... | | | | | VT 6 · Giải hot | |
| 18-19 | 15/09 20:45 | AFC Champions League 2 / Group B | Arkadag vs Al-Muharraq; Gol Gohar vs Al-Jazira | 1-0, 0-0 KT | | — | `87dyw5ro5pgni6u_2` | VT 6 · Giải hot | AFC CL2 bảng B: V2 có group_id `87dyw5ro5pgni6u_2`. |
| 20 | 15/09 06:00 | Serie A (Brazil) | Bahia vs Remo | 2-1 KT | | | | VT 9 · Bù đủ 10 giải | Chỉ 7 giải hot có trận → bù 3 giải có tier tốt nhất (giống V2). |
| 21-23 | | Primera Liga (BĐN, 3 trận) | ... | | | | | VT 9 · Bù đủ 10 giải | |
| 24-26 | | Division 1 (Argentina, 3 trận) | ... | | | | | VT 9 · Bù đủ 10 giải | |

**"Giải đấu khác": V1 so với V2 (12 dòng đầu)**

V1: 118 giải, tổng 250 trận

| # | Giải | Quốc gia / KV | Tier | Trận |
|---|---|---|---|---|
| 1 | Superliga | Đan Mạch | 21 | 1 |
| 2 | EKSTRAKLASA | Ba Lan | 22 | 2 |
| 3 | La Liga2 | Tây Ban Nha | 24 | 1 |
| 4 | Ligue 2 | Pháp | 27 | 1 |
| 5 | Eliteserien | Na Uy | 31 | 1 |
| 6 | Super League | Thổ Nhĩ Kỳ | 32 | 1 |
| 7 | LigaPro A | Ecuador | 34 | 1 |
| 8 | Primera A | Colombia | 35 | 1 |
| 9 | Liga MX | Mexico | 41 | 1 |
| 10 | First Division | Síp | 43 | 1 |
| 11 | Primera Division | Uruguay | 44 | 1 |
| 12 | Allsvenskan | Thụy Điển | 46 | 2 |

V2: 69 nhóm, tổng 249 trận

| # | Nhóm | Loại | Số giải | Trận |
|---|---|---|---|---|
| 1 | Việt Nam | Quốc gia | 1 | 1 |
| 2 | Quốc tế | Khu vực | 1 | 9 |
| 3 | Châu Âu | Khu vực | 1 | 1 |
| 4 | Châu Á | Khu vực | 1 | 1 |
| 5 | Châu Phi | Khu vực | 1 | 2 |
| 6 | Ả Rập Xê Út | Quốc gia | 3 | 9 |
| 7 | Ai Cập | Quốc gia | 1 | 3 |
| 8 | Anh | Quốc gia | 6 | 12 |
| 9 | Argentina | Quốc gia | 4 | 10 |
| 10 | Armenia | Quốc gia | 1 | 4 |
| 11 | Ấn Độ | Quốc gia | 4 | 7 |
| 12 | Ba Lan | Quốc gia | 3 | 4 |

## 09. Ba khác biệt minh hoạ

Hai ngày ở mục 08 không có World Cup, không có hai bảng xen kẽ nhau, và không có giải nào vừa có trận có bracket vừa có trận không có. Vì vậy phần này dùng dữ liệu giả định để minh hoạ ba bước V1 bỏ qua.

**a. World Cup, locale GB, ngày chỉ có World Cup**

Ba trận: Anh – Croatia (bảng L, 20:00), Brazil – Maroc (bảng C, 17:00), Ghana – Panama (bảng L, 23:00).

- **V1:** 1) Anh – Croatia · bảng L *(Gợi ý)* 2) Brazil – Maroc · bảng C, 17:00 3) Ghana – Panama · bảng L, 23:00
  - Anh là ĐTQG của locale nên được gợi ý. Hai trận còn lại nằm trong khối giải hot, sắp theo giờ.
- **V2:** 1) Anh – Croatia · bảng L *(Gợi ý)* 2) Ghana – Panama · bảng L, 23:00 *(Gợi ý)* 3) Brazil – Maroc · bảng C, 17:00
  - Bảng L có đội Anh nên được đưa lên trước, và mọi trận của bảng L đều được gắn gợi ý.

**b. Hai bảng xen kẽ trong một giải (UOB-613)**

OCA Asian Games có ba trận: bảng A 15:00, bảng B 15:00, bảng A 18:00.

- **V1:** 1) Bảng A · 15:00 2) Bảng B · 15:00 3) Bảng A · 18:00
  - Nếu client dựng header theo các trận liên tiếp cùng bảng, sẽ có 3 header: A, B, A.
- **V2:** 1) Bảng A · 15:00 2) Bảng A · 18:00 3) Bảng B · 15:00
  - Trận bảng A 18:00 được kéo về đứng ngay sau trận bảng A đầu tiên. Kết quả là 2 header: A, B.

**c. hasBracket**

Một cúp có 3 trận trong ngày. Chỉ trận vòng knock-out có `hasBracket: true`.

| Trận | V1 hasBracket | V2 hasBracket |
|---|---|---|
| Trận 1 (vòng bảng) | false | true |
| Trận 2 (vòng bảng) | false | true |
| Trận 3 (knock-out) | true | true |

Nếu client V1 hiện nút "Nhánh đấu" ở header giải, hãy kiểm tra bất kỳ trận nào của giải có cờ, không chỉ trận đầu tiên. Trận có trạng thái không hợp lệ (huỷ, hoãn…) không được tính khi V2 lan cờ.

## 10. Hiển thị trên web / app

**Danh sách trận (events):**
- Render đúng thứ tự server trả. Không tự sắp lại.
- Các trận có `tournament.suggestion = 1` luôn đứng liền nhau ở đầu. Đặt tiêu đề "Gợi ý cho bạn" cho khối này.
- Dựng header giải khi `tournament.id` hoặc `tournament.stage.id` khác trận ngay trước. V1 không có `group_id` nên dùng `stage` (ví dụ "Group C") để tách bảng.
- Chấp nhận việc một giải xuất hiện 2 lần: một lần trong khối gợi ý, một lần ở khối giải hot. Ví dụ OCA ngày 15/09 ở vị trí 1 và vị trí 7–8.
- Nhãn ô giờ: chưa đá thì hiện giờ bắt đầu, đang đá thì hiện LIVE, đã xong thì hiện KT, Pen hoặc Sau HP (theo status).

**Giải đấu khác (otherCompetitions):**
- Hiện một dòng mỗi giải theo thứ tự server trả: cờ hoặc tên quốc gia (hoặc châu lục), tên giải, `match_count`, và badge live nếu `match_live_count > 0`.
- Chạm vào một dòng: gọi lại cùng URL với `{"competitionId": competition_id}`, rồi hiện các trận trả về dưới dòng đó (hoặc ở màn hình mới).
- Nếu muốn gom theo quốc gia như V2, client tự nhóm theo `country_id`, hoặc `category_id` khi quốc gia là null. Cách nhanh hơn là chuyển sang V2.
- Xử lý null ở quốc gia, châu lục và màu (ví dụ BPMC).

**Checklist chuyển từ V1 sang V2:**
1. Đổi path sang `scheduled-events-pagination-v2`.
2. Đổi màn hình "Giải đấu khác" từ danh sách giải sang accordion theo nhóm (`name`, `groupType`, `competition_ids`, `match_count`).
3. Khi mở một nhóm, gửi `competitionIds` (mảng) thay vì `competitionId`.
4. Dùng `tournament.group_id` để dựng header bảng.
5. Có thể thêm lựa chọn sắp nhóm bằng `sortOtherMatches`.

## 11. Trường dữ liệu trong events

SportEvent của V1 có cùng cấu trúc với V2 (xem mục 13 của tài liệu V2). Các trường cần chú ý trong `tournament`:

| Trường | V1 | Ghi chú |
|---|---|---|
| `id`, `name`, `slug`, `category`, `section` | Có | Giống V2. |
| `priority` | Có | Tier của giải, ví dụ OCA là 1000 và Premier League là 11. |
| `suggestion` | Có | 1 là trận gợi ý. |
| `stage {id,key,name,slug}` | Có | Ví dụ `{"key":"group_c","name":"Group C"}`. |
| `group_num`, `group_stage_count` | Có | Số thứ tự bảng và số giai đoạn có bảng. |
| `hasBracket` | Có, nhưng không lan | Xem mục 09c. |
| `group_id` | Không có | V2 dạng `<tournament.id>_<group_num>`. |

**Ví dụ tournament thật (V1, VN 15/09, trận U23 Việt Nam – U23 Kuwait):**
```json
{
  "id": "s4luxy1od1tedsb", "name": "OCA Asian Games", "slug": "oca-asian-games",
  "category": {"id": "qhd9ut9qp3txee9", "name": "Châu Á", "slug": "asia"},
  "section": {"id": "ngy0or5jh3qwzv3", "name": "Asia"},
  "stage": {"id": "gk7aeql0d1nr6iv", "key": "group_c", "name": "Group C", "slug": "group-c"},
  "group_num": 3, "group_stage_count": 1, "hasBracket": false,
  "priority": 1000, "suggestion": 1,
  "primary_color": "#0c3ad2", "secondary_color": "#ad28b5", "season_id": "ykcv4il12gcs1xj"
  // V2 có thêm: "group_id": "s4luxy1od1tedsb_3"
}
```

## 12. Lưu ý & câu hỏi mở

### 🐛 Lỗi: request có competitionId dùng chung key cache với trang chủ

Hàm `isCacheable` (`internal/adapter/inbound/http/handler.go:271`) kiểm tra trường yêu thích, `competitionIds`, `sortByMatchTime` và `sortOtherMatches`, nhưng **không kiểm tra `competitionId`**. Handler live (`live_handler.go:98`) thì có kiểm tra trường này. Hệ quả là request "mở giải" trên V1 bị coi là request trang chủ và dùng chung key `ngày|locale|type|language|page`.

- **Key đã có trên pod:** người mở giải nhận lại toàn bộ trang chủ thay vì các trận của giải.
- **Key chưa có trên pod:** kết quả của giải (ví dụ 2 trận EKSTRAKLASA) được lưu dưới key của trang chủ. Người dùng khác vào trang chủ trên pod đó nhận chỉ 2 trận.
- **Refresher làm lỗi kéo dài:** mỗi lần đọc cache, hàm build lại của key được thay bằng hàm của request mới nhất. Sau một request mở giải, lần build lại tiếp theo (trong vòng 0,3–30 giây) sẽ ghi đè trang chủ bằng kết quả của giải. Lỗi chỉ hết khi có một request trang chủ đọc key rồi đến một lần build lại nữa. Vì vậy mỗi lần xảy ra thường kéo dài vài giây đến khoảng 30–60 giây, và chỉ trên một pod.

Đã xác nhận bằng unit test tạm (không commit): `isCacheable(competitionId)` trả `true`, `isCacheable(competitionIds)` trả `false`. **Lỗi không được thử trên production.** Một request mở giải thật trên prod trả đúng 2 trận, nhiều khả năng vì key lúc đó chưa có trên pod.

**Cách sửa đề xuất:** thêm `b.CompetitionID == ""` vào `isCacheable`, kèm test. V2 cũng dùng hàm này, nhưng vì V2 không đọc `competitionId` nên sau khi sửa, request V2 có trường này chỉ mất cache chứ không đổi kết quả.

### Câu hỏi mở khác

- Ai còn gọi V1? Khoảng 1.200 request/ngày. Nên tra log (user-agent, app version) để biết client nào và lên lịch tắt route.
- Khoảng 78% request V1 không dùng được cache (923 trên 1.182). Metric hiện tại không phân biệt lý do: trường yêu thích, `sortByMatchTime`, offset khác mặc định hay ngày ngoài ±45 ngày.
- `match_live_count` chỉ có giá trị khi `type=all` và ngày là hôm nay. Nếu app hiện badge live ở tab khác thì badge luôn bằng 0.
- Điểm lệch so với ticket UTD-533 (top list chỉ có 30 đội, VT 6 và VT 9 bị gộp, giờ World Cup cần xác nhận…) giống V2. Xem mục 14 của tài liệu V2.

## 13. Phụ lục: vị trí trong code

| Nội dung | File |
|---|---|
| Mount route V1 | `cmd/api/main.go:473` |
| Handler V1 (`NewHandlerV1`, `v1: true`) | `internal/adapter/inbound/http/handler.go:67` |
| Điều kiện cache (`isCacheable`) | `internal/adapter/inbound/http/handler.go:271` |
| Cache RAM và refresher | `internal/adapter/inbound/http/cache.go:348, :711`; `refresh.go:79` |
| Rẽ nhánh V1 (`ComputeV1`) | `internal/app/scheduled/service.go:324` |
| Luồng `competitionId` | `internal/app/scheduled/esflows.go:79` |
| Usecase V1 | `internal/core/usecase/scheduled_v1.go:35` |
| Dòng giải khác của V1 (`toRawMap`) | `internal/core/usecase/other_competitions.go:95` |
| Chọn và sắp giải khác | `internal/core/usecase/other_competitions.go:141` |
| Chỉ có ở V2: World Cup, hasBracket | `internal/core/usecase/scheduled_v2.go:170, :342` |
| Chỉ có ở V2: gom trận cùng bảng | `internal/core/usecase/groupstage.go:306` |
| Điều kiện cache của live (có kiểm tra `competitionId`) | `internal/adapter/inbound/http/live_handler.go:98` |

Dữ liệu lấy từ production (chỉ đọc) ngày 23/09/2026, mỗi ví dụ một request. Giờ hiển thị theo UTC+7. Logic được phân tích trên nhánh main tại commit 25f2d06.
