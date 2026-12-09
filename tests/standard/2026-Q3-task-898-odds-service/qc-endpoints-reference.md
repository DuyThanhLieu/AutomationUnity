# api-football-odds — endpoint cho QC automation

Nguồn: `api-football-odds` @ `UTD-1032`. Tất cả **GET**, không body, không auth.

## Base URL

| Môi trường | Base | Service đang chạy |
|---|---|---|
| dev | `https://dev-api.uniscore.vn/api/v1` | **NestJS** (opta-api) — đã kiểm cả 10 route đều 200 |
| staging | `https://opta-api.uniscore.vn/api/v1` | NestJS |
| Go local | `http://localhost:8090/api/v1` (`APP_PORT`) | api-football-odds |

⚠️ `devapi.uniscore.vn` (không có gạch) **KHÔNG dùng được**: Cloudflare 301 mọi path sang
`postiz.xyopstsocial.com`. Phải là `dev-api.uniscore.vn`.

⚠️ Bản **Go trên dev chưa có host riêng** (dò `dev-odds`/`dev-api-odds`/`odds-dev`/
`dev-football-odds` + path phụ `/odds/api/v1` đều không tồn tại). Dev hiện trả về từ NestJS, và
`dev-api` đang phục vụ code NestJS mới nhất nên **đã có** `btts`/`goalsOddEven`/5 market mới. Bản Go
chỉ vào dev khi nhánh `dev` được merge — kiểm nhanh bằng cách xem envelope: Go **có field
`error_code`**, NestJS không có.

Go và NestJS cùng path, cùng response (trừ 2 chỗ cố ý ở cuối file).

## Route (11)

| Path (sau `/api/v1`) | Path param | Query |
|---|---|---|
| `football/event/:sport_event_id/odds/half/:half/market/:market_id` | sport_event_id, half, market_id | `included_zero` (chỉ `score`) |
| `football/event/:sport_event_id/odds/half/:half/market/:market_id/provider/:provider_id` | + provider_id | `included_zero` |
| `event/:sport_event_id/odds/half/:half/market/:market_id` | như dòng 1 (prefix bare) | `included_zero` |
| `football/event/:sport_event_id/odds-changes/book/:provider_id/market/:market_id/half/:half` | sport_event_id, provider_id, market_id, half | `score`, `included_inplay` (chỉ `score`), `included_corners` (chỉ `cornerTx`) |
| `event/:sport_event_id/odds-changes/book/:provider_id/market/:market_id/half/:half` | như trên (prefix bare) | như trên |
| `football/event/:sport_event_id/odds/:provider_id/all` | sport_event_id, provider_id | — |
| `event/:sport_event_id/odds/:provider_id/all` | như trên (prefix bare) | — |
| `football/event/:sport_event_id/provider/:provider_id/winning-odds` | sport_event_id, provider_id | — |
| `event/:sport_event_id/provider/:provider_id/winning-odds` | như trên (prefix bare) | — |
| `sport/football/odd-live-change/:provider_id` | provider_id | — |
| `sport/football/odds/:provider_id/:start_date/offset/:offset` | provider_id, start_date, offset | — |

`football/…` và `event/…` là **2 controller riêng bên NestJS**, khác nhau 3 điểm chứ không chỉ path
— đã đo trên dev, cùng trận/company:

| | prefix `football/event/…` | prefix bare `event/…` |
|---|---|---|
| `odds-changes` code khi có data | `3` | **`1`** (cùng 276 item) |
| `odds-changes` query nhận | `score`, `included_inplay`, `included_corners` | **chỉ `score`** |
| `market_all` query `included_zero` | có tác dụng (16 hàng) | **bị bỏ qua** (15 hàng) |
| `winning-odds` | double-nest `data:{data:{…},code}` | **single-nest** `data:{home,away}` |

Bare cũng có route `event/:sport_event_id/provider/:provider_id/winning-odds` (không có trong bảng
trên vì traffic ~0, nhưng vẫn 200 trên dev).

## Giá trị param

| Param | Hợp lệ | Bẫy |
|---|---|---|
| `sport_event_id` | id **đã mã hoá**, vd `o6jamrl14v24w7q` | gửi uuid thô → trả rỗng, không phải 4xx |
| `half` | `0` cả trận, `1` hiệp 1 | giá trị khác coi như `0` |
| `market_id` | 17 giá trị ở dưới | giá trị lạ KHÔNG phải 400 (xem bảng `code`) |
| `provider_id` | `1,3,4,7,8,9,12,14,17,18,19,22,23,24,31,35,42,45,47,48,49` (+`50`) | không phải số → `{}` + code 2. Đây là company/bookmaker |
| `start_date` | `YYYY-MM-DD` | sai format → `{"odds":""}`, không lỗi |
| `offset` | số | **bị bỏ qua**, không đổi kết quả |
| query `included_*` | đúng chuỗi `true` | `1`/`TRUE` không bật |

## market_id (17)

| `market_id` | market_all | odds-changes | `half=1` |
|---|---|---|---|
| `3in1` | ✔ gộp hdp+std1x2+tx | ✖ | ✔ |
| `hdp` `std1x2` `tx` | ✔ | ✔ | ✔ |
| `cornerTx` `score` | ✔ | ✔ | ✔ |
| `doubleChance` `firstTeamToScore` `btts` `goalsOddEven` | ✔ | ✔ | rỗng |
| `teamGoalTx` | ✔ (ra 2 card Home/Away) | ✔ | rỗng |
| `teamGoalTxHome` `teamGoalTxAway` | ✖ | ✔ | rỗng |
| `euroHdp` `corner1x2` `totalGoals` `halfFull` | ✔ | ✔ | rỗng |

## Envelope + code

| Route | Shape |
|---|---|
| `market_all` | `{code, data: {"<companyId>": {"<marketKey>": {…}}}, message}` |
| `odds-changes` | `{code, data: {"oddsList": […]}, message}` — **mọi** market đều bọc `oddsList` |
| `odds/all` | **không envelope**: `{"markets":[…]}` |
| `winning-odds` | **double-nest**: `{code, data:{data:{home,away}, code}, message}` |
| `odd-live-change`, daily odds | `{code, data:{"odds":"<CSV>"}, message}` |

| Trường hợp | `code` |
|---|---|
| `odds-changes` có item / rỗng | `3` / `2` |
| `market_all` nhóm `3in1`,`hdp`,`std1x2`,`tx`,`doubleChance` | `1` (rỗng vẫn `1`) |
| `market_all` market khác, rỗng | `2` |
| `market_all` market lạ | `-1` |
| `winning-odds` (prefix football) có / không dữ liệu | `3` (`data.code` `3`) / `1` (`data.code` `2`) |
| `winning-odds` (bare) có / không dữ liệu | `3` / `2`, body `data:{home,away}` hoặc `{}` |

HTTP luôn `200` cho các case trên; `4xx/5xx` chỉ khi lỗi hạ tầng.

## 2 chỗ Go CỐ Ý khác NestJS (đừng mở bug)

1. **`/provider/:id` nhóm main**: NestJS lúc trả đúng 1 company lúc trả HẾT (đường Redis của nó quên
   lọc company, phụ thuộc cache nóng/nguội). Go **luôn** lọc đúng 1 company.
2. **`std1x2`/`3in1` `half=1`, cột `v`**: NestJS hoán home↔draw khi cache của nó hit (rơi xuống PG
   thì đúng). Go luôn khớp `odds_european_half` trong PG.

Đo 2026-08-25: ngoài 2 chỗ trên, `market_all` **60/60 response giống hệt** (15 market × 2 half ×
2 trận). Script quét: [api/sweep.py](sweep.py) — giữ throttle, ES staging trả 429 nếu bắn dày.
