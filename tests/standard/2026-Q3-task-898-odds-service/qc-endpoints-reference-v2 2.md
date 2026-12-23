# api-football-odds — endpoint cho QC automation

Nguồn: `api-football-odds` nhánh `dev` @ `29d3d34` (2026-09-30). Probe lại trên dev ngày 2026-10-05.
Tất cả **GET**, không body, không auth.

## Base URL

| Môi trường | Base | Service đang chạy |
|---|---|---|
| dev | `https://dev-api.uniscore.vn/api/v1` | **Go** (api-football-odds) cho 12 route bên dưới |
| staging | `https://opta-api.uniscore.vn/api/v1` | NestJS (opta-api) |
| Go local | `http://localhost:8090/api/v1` (`APP_PORT`) | api-football-odds |

Kiểm tra một response đến từ đâu:
- Header `x-service-name: dev-api-football-odds` ⇒ Go.
- Envelope Go có thêm field `error_code`, NestJS không có.

⚠️ `devapi.uniscore.vn` (không có gạch) **KHÔNG dùng được**: Cloudflare 301 mọi path sang
`postiz.xyopstsocial.com`. Phải là `dev-api.uniscore.vn`.

Hạ tầng staging/dev (PG, ES, Redis db nào chứa gì, credentials lấy ở đâu, bẫy ES 429):
[_shared/docs/docs/staging-environment.md](../../../../../_shared/docs/docs/staging-environment.md).

## Route (12)

| # | Path (sau `/api/v1`) | Query |
|---|---|---|
| 1 | `football/event/:sport_event_id/odds/half/:half/market/:market_id` | `included_zero` (chỉ `score`) |
| 2 | `football/event/:sport_event_id/odds/half/:half/market/:market_id/provider/:provider_id` | `included_zero` (chỉ `score`) |
| 3 | `event/:sport_event_id/odds/half/:half/market/:market_id` | — (bỏ qua mọi query) |
| 4 | `football/event/:sport_event_id/odds-changes/book/:provider_id/market/:market_id/half/:half` | `score` (chỉ `score`), `included_corners` (`cornerTx`/`cornerHdp`) |
| 5 | `event/:sport_event_id/odds-changes/book/:provider_id/market/:market_id/half/:half` | chỉ `score` |
| 6 | `football/event/:sport_event_id/odds/overview/provider/:provider_id` | `locale` |
| 7 | `football/event/:sport_event_id/odds/:provider_id/all` | — |
| 8 | `event/:sport_event_id/odds/:provider_id/all` | — |
| 9 | `football/event/:sport_event_id/provider/:provider_id/winning-odds` | — |
| 10 | `event/:sport_event_id/provider/:provider_id/winning-odds` | — |
| 11 | `sport/football/odd-live-change/:provider_id` | — |
| 12 | `sport/football/odds/:provider_id/:start_date/offset/:offset` | — |

Gồm 2 route top-level, 6 route prefix `football/event/…` và 4 route prefix bare `event/…`. Hai prefix
là **2 controller riêng bên NestJS**, Go giữ đúng 3 điểm khác nhau:

| | prefix `football/event/…` | prefix bare `event/…` |
|---|---|---|
| `odds-changes` code khi có data | `3` | **`1`** (cùng item) |
| `odds-changes` query nhận | `score`, `included_corners` | **chỉ `score`** |
| `market_all` query `included_zero` | có tác dụng | **bị bỏ qua** (luôn như mặc định `true`) |
| `winning-odds` | double-nest `data:{data:{home,away},code}` | **single-nest** `data:{home,away}` |

## Giá trị param

| Param | Hợp lệ | Bẫy |
|---|---|---|
| `sport_event_id` | id **đã mã hoá**, vd `go6v7ilsx08arxk` | id sai/không tồn tại ⇒ `200`, code `1`, `data:{}`; KHÔNG phải 4xx |
| `half` | `0` cả trận, `1` hiệp 1 | giá trị khác coi như `0` |
| `market_id` | 22 giá trị ở dưới | giá trị lạ: `market_all` code `-1`, `odds-changes` code `2` — KHÔNG phải 400 |
| `provider_id` | `1,3,4,7,8,9,12,14,17,18,19,22,23,24,31,35,42,45,47,48,49` (+`50`) | không phải số ⇒ rỗng, code `2`. Đây là company/bookmaker. Overview nhận thêm `all` |
| `start_date` | `YYYY-MM-DD` | sai format ⇒ code `1`, `odds` rỗng, không lỗi |
| `offset` | số | **bị bỏ qua**, không đổi kết quả |
| `locale` (overview) | `VN`, `INT`, `DE`, `BR`… | thiếu ⇒ header `X-Geo-Country-Code` ⇒ `INT` |
| `included_zero` | `true` / `false` | **mặc định `true`** khi không truyền. Truyền giá trị khác chuỗi `true` (kể cả `?included_zero=`) ⇒ `false` |
| `included_corners` | đúng chuỗi `true` | `1`/`TRUE` không bật |
| `score` (odds-changes `score`) | vd `1:0` | lọc tick theo tỉ số; tick không khớp không sinh item |

`included_inplay` **không còn tác dụng**: `odds-changes market=score` luôn trả cả prematch lẫn inplay
(port opta-api US-4170).

## market_id (22)

"✔" = route hỗ trợ market đó (theo code `dev`); trả dữ liệu khi trận có kèo của nhà cái được hỏi.
"rỗng" = market không có bản hiệp 1, luôn trả rỗng (code `2`). Probe dev 2026-10-05 (3 trận đá ngày
04/10, company `3`) thấy dữ liệu thật ở hdp/std1x2/tx/score/cornerTx/goalsOddEven/totalGoals/halfFull/
teamGoalTx*; các market còn lại các trận đó không có kèo nên chỉ xác nhận được code rỗng.

| `market_id` | market_all half=0 | market_all half=1 | odds-changes half=0 | odds-changes half=1 |
|---|---|---|---|---|
| `3in1` (gộp hdp+std1x2+tx) | ✔ | ✔ | ✖ luôn rỗng | ✖ luôn rỗng |
| `hdp` `std1x2` `tx` | ✔ | ✔ | ✔ | ✔ |
| `score` | ✔ | ✔ | ✔ | ✔ |
| `cornerTx` | ✔ | ✔ | ✔ | ✔ |
| `cornerHdp` | ✔ | rỗng | ✔ | rỗng |
| `doubleChance` | ✔ | rỗng (code `1`) | ✔ | rỗng |
| `firstTeamToScore` `lastTeamToScore` | ✔ | rỗng | ✔ | rỗng |
| `btts` | ✔ | rỗng | ✔ | rỗng |
| `goalsOddEven` `totalGoals` `halfFull` | ✔ | rỗng | ✔ | rỗng |
| `teamGoalTx` | ✔ (ra 2 card Home/Away) | rỗng | ✔ | rỗng |
| `teamGoalTxHome` `teamGoalTxAway` | ✔ (trả như `teamGoalTx`: cả 2 card) | rỗng | ✔ | rỗng |
| `euroHdp` `corner1x2` | ✔ | rỗng | ✔ | rỗng |
| `cardHdp` `cardStd1x2` `cardTx` | ✔ | rỗng | ✔ | rỗng |

Ngày 2026-10-05 đã xoá và tạo lại 9 index ES của market mới trên dev (mapping cũ sai làm `market_all`
của goalsOddEven/teamGoalTx/euroHdp/corner1x2/totalGoals/halfFull trả 400 và overview thiếu section).
Hệ quả cho QC: **lịch sử của 9 market này trên dev chỉ có từ 2026-10-05**. Với trận đá trước ngày đó,
`odds-changes` các market trên rỗng và `market_all` không có `iv` (giá mở cửa) — đúng dữ liệu, không
phải bug. Test bằng trận đá từ 05/10 trở đi.

## Envelope + code

Go luôn có thêm `error_code` (0 khi thành công) cạnh `code`/`message`/`data`.

| Route | Shape |
|---|---|
| `market_all` | `{code, data: {"<companyId>": {"<marketKey>": {…}}}, message}` |
| `odds-changes` | `{code, data: {"oddsList": […]}, message}` — **mọi** market đều bọc `oddsList` |
| `overview` | `{code, data: {locale, bookmakerDisplay, sections:[…]}, message}` |
| `odds/all` | **không envelope**: `{"markets":[…]}` |
| `winning-odds` | prefix football double-nest, prefix bare single-nest (xem bảng prefix) |
| `odd-live-change`, daily odds | `{code, data:{"odds":"<CSV>"}, message}` |

| Trường hợp | `code` |
|---|---|
| `odds-changes` prefix football có item / rỗng | `3` / `2` |
| `odds-changes` prefix bare có item / rỗng | `1` / `2` |
| `market_all` nhóm `3in1`,`hdp`,`std1x2`,`tx`,`doubleChance` | `1` (rỗng vẫn `1`) |
| `market_all` market khác, rỗng | `2` |
| `market_all` market lạ | `-1` |
| `winning-odds` có / không dữ liệu | `3` / `2` (prefix football: `data.code` cùng giá trị) |
| `odd-live-change` | `3` |
| daily odds | `1` (NestJS trả `3` khi đọc từ cache 3 giây của nó) |

HTTP luôn `200` cho các case trên; `4xx/5xx` chỉ khi lỗi hạ tầng.

CSV daily odds / odd-live-change: mỗi trận `id^status^<hdp>^<1x2>^<ou>^<euroHdp>^<btts>`, các trận
nối bằng `!` (7 segment, port opta-api US-4162).

## Chỗ Go CỐ Ý khác NestJS (đừng mở bug)

1. **`market_all …/provider/:id`**: NestJS lúc trả đúng 1 company, lúc trả HẾT company (nhánh Redis
   của nó quên lọc, phụ thuộc cache nóng/nguội). Go **luôn** lọc đúng 1 company. Ví dụ: trận chỉ có
   company `50`, gọi `provider/8` thì Go trả `{}` còn NestJS có lúc trả cả company `50`.
2. **Thứ tự item trong `odds-changes` hdp/std1x2/tx**: cả 2 bên không sort, thứ tự theo ES. So sánh
   theo tập hợp, không so theo vị trí.

Mục "std1x2/3in1 half=1 cột `v` bị hoán" trong bản cũ của file này **đã hết**: bg-job sửa nguồn
(UOB-611) và Go bỏ workaround (UTD-1178), hai bên giờ khớp.

## Đang sửa, chưa lên dev

- `odds-changes` `totalGoals`/`halfFull`/`goalsOddEven`: Go đang trả `type 3` cho row inplay; opta-api
  (US-3911) trả `type 2` cho mọi row. Bản sửa đã có ở local, chưa commit.
- `odd-live-change`: dev ra ít trận hơn staging (consumer chỉ giữ thay đổi của 1 giây, bg-job giữ 20
  giây). Bản sửa consumer đã có ở local, chưa commit.
- `goalsOddEven`/`totalGoals` inplay: cờ `close` có thể thiếu so với staging (consumer bỏ bản đính
  chính cùng giây). Bản sửa consumer đã có ở local, chưa commit.

## Script

[sweep.py](sweep.py) quét `market_all` + `odds-changes` toàn bộ market × half × company và so với
staging. Giữ throttle: ES staging trả 429 nếu bắn dày.
