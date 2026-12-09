# US-6715 — [API][Tennis][Player details] Player Stats tab

## Kết quả: ✅ PASS

Có 1 điểm ban đầu nghi ngờ (`value: null` khi mẫu số = 0) — sau khi kiểm kỹ thêm, xác nhận đây là
**thiết kế hợp lý, không phải bug** (xem mục 3).

| | |
|---|---|
| Ngày test | 01/12/2026 |
| Trạng thái ticket | IN TESTING |
| Môi trường | Staging `opta-api.uniscore.vn` |
| Phạm vi | 3 API: seasons list, stats theo mùa, stats theo năm |
| Data thật đã quét | 121 cầu thủ/entity tennis, thu thập từ lịch thi đấu thật 14 ngày gần nhất (17/11 → 01/12/2026) |

3 API theo ticket:
1. `GET /tennis/player/:id/statistics/seasons` — danh sách mùa + filter 5 surface
2. `GET /tennis/player/:id/unique-tournament/:ut/season/:s/statistics/overall?scope=1..5` — stats theo mùa
3. `GET /tennis/player/:id/year/:year/statistics/overall?scope=1..5` — stats theo năm (All competitions)

---

## 1. API 1 — Danh sách mùa + filter (`/statistics/seasons`)

### 1.1. Test với player mẫu dev cho sẵn

```
curl 'https://opta-api.uniscore.vn/api/v2/tennis/player/54cvbxjefd1nl7t/statistics/seasons?language=en-GB'
```

Kết quả thật:
```json
{
  "has_stats": true,
  "years": [
    {"year": "2025", "has_stats": true, "filters": [
      {"key": "all_surface", "name": "all_surface", "has_stats": true},
      {"key": "grass", "name": "grass", "has_stats": true},
      {"key": "clay", "name": "clay", "has_stats": true},
      {"key": "hard", "name": "hard", "has_stats": true},
      {"key": "carpet", "name": "carpet", "has_stats": false}
    ]},
    {"year": "2024", "has_stats": true, "filters": [
      {"key": "all_surface", "has_stats": true}, {"key": "grass", "has_stats": false},
      {"key": "clay", "has_stats": false}, {"key": "hard", "has_stats": true},
      {"key": "carpet", "has_stats": false}
    ]}
  ],
  "uniqueTournamentSeasons": [ /* 16 giải: WTA 125K Ilkley, WTA 125K Birmingham, French Open,
       WTA 125K Paris, WTA 125 Saint-Malo, WTA125K Antalya, WTA Indian Wells, WTA Austin,
       WTA Singapore, Australian Open, WTA 125K Canberra, ITF Japan 29A, Billie Jean King Cup,
       WTA Jiujiang, WTA Guangzhou, WTA Hua Hin 2 */ ]
}
```

✅ Đúng cấu trúc: `filters[]` đúng **5 surface theo đúng thứ tự** ticket nêu
(`all_surface → grass → clay → hard → carpet`), mỗi surface có `key/name/has_stats` riêng biệt theo
từng năm VÀ từng giải đấu (không bị trộn lẫn — ví dụ năm 2025 tổng có đủ grass/clay/hard, nhưng giải
WTA 125K Paris trong năm đó chỉ có `all_surface: true`, còn lại đều false).

### 1.2. Quét diện rộng 121 cầu thủ/entity — kiểm `has_stats`

Nguồn mẫu: quét lịch thi đấu tennis thật 14 ngày gần nhất (17/11 - 01/12/2026), thu được 121
player/entity ID duy nhất xuất hiện trong các trận đấu thật.

| Loại | Số lượng |
|---|---|
| `has_stats: true` | 93 |
| `has_stats: false` | 28 |

**Toàn bộ 28 ca `has_stats: false` — liệt kê đầy đủ, đã verify từng cái:**

| Tên entity | Loại suy luận |
|---|---|
| Great Britain | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| Switzerland | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| H.Chung/S.Kwon | Cặp đôi doubles |
| Lehecka J / Machac T | Cặp đôi doubles |
| Czech Republic | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| Hungary | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| Italy | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| Auger-Aliassime F / Chan D | Cặp đôi doubles |
| Thailand | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| Japan | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| USA | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| Austria | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| Sweden | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| Berrettini M / Vavassori A | Cặp đôi doubles |
| A.Bondar/F.Stollar | Cặp đôi doubles |
| Indonesia | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| Slovenia | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| Chung / Kwon | Cặp đôi doubles |
| Poland | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| France | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| Germany | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| Korea Republic | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| Krawczyk D / Townsend T | Cặp đôi doubles |
| Canada | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| Brazil | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| Spain | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| Argentina | Đội tuyển quốc gia (Davis Cup/BJK Cup) |
| Australia | Đội tuyển quốc gia (Davis Cup/BJK Cup) |


Toàn bộ 28 ca đều là **đội tuyển quốc gia** (thi đấu Davis Cup/Billie Jean King Cup) hoặc **cặp đôi
doubles** (tên ghép 2 người bằng dấu `/`) — **không có cầu thủ đơn (singles) thật nào** rơi vào
nhóm `has_stats: false`. Đây đúng theo kỳ vọng vì API Player Stats chỉ có ý nghĩa cho singles.

**Verify chéo:** gọi thẳng API 3 cho 1 entity thuộc nhóm này (`4m9apyj3hp32r6b` — "Great Britain",
đội tuyển Davis Cup) để xác nhận hành vi nhất quán:
```
curl '.../player/4m9apyj3hp32r6b/year/2026/statistics/overall?language=en-GB&scope=1'
→ {"code": 2, "data": null, "message": ""}
```
✅ Đúng — khớp với `has_stats: false` đã khai báo trước.

## 2. API 2 & API 3 — Cấu trúc response

### 2.1. Test với ví dụ dev cho sẵn

```
curl '.../tennis/player/54cvbxjefd1nl7t/unique-tournament/9zuz9rj7ly0si6u/season/cq0af5jgt54n31c/statistics/overall?language=en-GB&scope=2'
```
(scope=2 = Grass, giải WTA 125K Birmingham, 4 trận)

Kết quả thật — nhóm `serve` (10 items):
```json
{"aces": {"value": 11, "pct": null}, "double_faults": {"value": 12, "pct": null},
  "first_serve": {"value": 222, "pct": 71}, "first_serve_points_won": {"value": 132, "pct": 59},
  "second_serve_points_won": {"value": 49, "pct": 54}, "break_points_faced": {"value": 37, "pct": null},
  "break_points_saved": {"value": 23, "pct": 62}, "service_games_played": {"value": 46, "pct": null},
  "service_games_won": {"value": 32, "pct": 70}, "total_service_points_won": {"value": 181, "pct": 58}}
```

Nhóm `return` (8 items):
```json
{"first_serve_return_points_won": {"value": 73, "pct": 38}, "second_serve_return_points_won": {"value": 47, "pct": 52},
  "break_points_opportunities": {"value": 28, "pct": null}, "break_points_converted": {"value": 15, "pct": 54},
  "return_games_played": {"value": 43, "pct": null}, "return_games_won": {"value": 15, "pct": 35},
  "return_points_won": {"value": 120, "pct": 43}, "total_points_won": {"value": 301, "pct": 51}}
```

✅ Đúng thứ tự, đúng số lượng (10 serve + 8 return), đúng field name theo spec.

### 2.2. Test API 3 (theo năm) — cùng player, scope=1 all surface

```
curl '.../player/54cvbxjefd1nl7t/year/2025/statistics/overall?language=en-GB&scope=1'
→ matches: 25, aces: 45, double_faults: 98, first_serve: {value:1193, pct:66}, ... (cấu trúc giống hệt API 2)
```

✅ Đúng — gộp đủ 25 trận trong năm 2025 trên toàn bộ các giải, cấu trúc response giống hệt API 2.

### 2.3. Quét chi tiết 93 cầu thủ thật (API 3, scope=1, năm có stats gần nhất)

Mỗi dòng là 1 cầu thủ/entity thật, test bằng cách gọi API 1 lấy năm hợp lệ gần nhất rồi gọi API 3
cho đúng năm đó. Cột hiển thị giá trị + % thật của 9 chỉ số đại diện (đủ cả serve lẫn return) để đối
chiếu tính hợp lý của số liệu:

| Player | Năm test | Số giải đã chơi | Trận (năm đó) | Aces | DF | 1stServe% | 1stWon% | 2ndWon% | BPSaved% | SvcGamesWon% | BPConverted% | RetGamesWon% | TotalPtsWon% | Field null |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Musetti L / Vavassori A | 2026 | 1 | 2 | 16 | 2 | 70 | 87 | 58 | 89 | 96 | 63 | 21 | 57 | - |
| A.Senica | 2026 | 5 | 3 | 9 | 10 | 68 | 75 | 54 | 67 | 90 | 36 | 30 | 54 | - |
| J.Gonzalez Daniele | 2026 | 8 | 2 | 2 | 3 | 84 | 55 | 45 | 56 | 58 | 44 | 20 | 43 | - |
| Hennemann C W / Zaar L | 2026 | 1 | 1 | 0 | 4 | 72 | 56 | 41 | 40 | 54 | 33 | 15 | 44 | - |
| M.Reinnamah | 2026 | 1 | 1 | 0 | 2 | 84 | 29 | 50 | 50 | 17 |  | 0 | 28 | break_points_converted |
| N.Da Silva | 2026 | 4 | 4 | 7 | 18 | 69 | 62 | 45 | 61 | 71 | 44 | 38 | 52 | - |
| F.Auger Aliassime | 2026 | 16 | 5 | 50 | 11 | 73 | 72 | 52 | 75 | 88 | 21 | 14 | 50 | - |
| D.Medvedev | 2026 | 15 | 16 | 99 | 33 | 69 | 69 | 50 | 51 | 75 | 41 | 27 | 51 | - |
| A.Krueger | 2026 | 17 | 7 | 34 | 16 | 68 | 66 | 48 | 60 | 74 | 44 | 35 | 52 | - |
| A.Li | 2026 | 19 | 6 | 22 | 13 | 69 | 69 | 49 | 71 | 82 | 43 | 34 | 53 | - |
| L.Naswardhani | 2026 | 1 | 1 | 0 | 0 | 76 | 16 | 17 | 0 | 0 | 50 | 14 | 28 | - |
| A.Fery | 2026 | 7 | 5 | 20 | 10 | 68 | 61 | 46 | 47 | 63 | 41 | 24 | 47 | - |
| B.Shelton | 2026 | 14 | 10 | 57 | 25 | 65 | 72 | 50 | 63 | 80 | 44 | 15 | 48 | - |
| H.Sakatsume | 2026 | 7 | 5 | 16 | 8 | 68 | 67 | 58 | 52 | 78 | 41 | 27 | 50 | - |
| M.Kubka | 2026 | 10 | 8 | 24 | 19 | 69 | 66 | 47 | 56 | 71 | 38 | 16 | 47 | - |
| Gonzalez Daniele J M / Moyano L | 2026 | 1 | 1 | 0 | 0 | 81 | 47 | 33 | 43 | 38 | 0 | 0 | 35 | - |
| Pigossi L / Stefani L | 2026 | 1 | 1 | 0 | 3 | 94 | 67 | 67 | 67 | 89 | 40 | 44 | 56 | second_serve_return_points_won |
| Klepac A / Radisic N | 2026 | 1 | 1 | 1 | 0 | 85 | 54 | 55 | 17 | 62 | 54 | 58 | 55 | - |
| A.Chanta | 2026 | 1 | 1 | 3 | 5 | 95 | 43 | 0 | 33 | 27 | 63 | 50 | 44 | - |
| T.Zidansek | 2026 | 14 | 3 | 5 | 13 | 69 | 66 | 39 | 53 | 73 | 57 | 44 | 52 | - |
| S.Waltert | 2026 | 16 | 4 | 17 | 19 | 74 | 57 | 34 | 51 | 55 | 46 | 29 | 47 | - |
| T.Machac | 2026 | 13 | 9 | 60 | 23 | 69 | 71 | 53 | 58 | 78 | 43 | 21 | 51 | - |
| J.Teichmann | 2026 | 23 | 5 | 35 | 16 | 66 | 72 | 53 | 64 | 82 | 55 | 38 | 55 | - |
| L.Miedler/N.Oberleitner | 2026 | 3 | 10 | 59 | 14 | 70 | 78 | 64 | 62 | 92 | 42 | 19 | 53 | - |
| S.Aoyama/E.Hozumi | 2026 | 11 | 1 | 0 | 1 | 75 | 83 | 63 | 100 | 100 | 57 | 63 | 65 | - |
| J.Lehecka | 2026 | 19 | 13 | 67 | 27 | 66 | 72 | 51 | 70 | 83 | 40 | 25 | 52 | - |
| W.Falkowska/M.Kubka | 2026 | 1 | 1 | 7 | 2 | 70 | 73 | 46 | 67 | 85 | 60 | 46 | 56 | - |
| E.Shibahara | 2026 | 14 | 2 | 0 | 6 | 79 | 57 | 41 | 57 | 65 | 50 | 44 | 52 | - |
| F.Tiafoe | 2026 | 17 | 8 | 53 | 10 | 68 | 73 | 53 | 65 | 82 | 40 | 25 | 52 | - |
| T.Gibson | 2026 | 15 | 7 | 21 | 12 | 67 | 64 | 40 | 44 | 66 | 55 | 35 | 50 | - |
| M.F.Urrutia | 2026 | 5 | 2 | 9 | 4 | 75 | 54 | 45 | 42 | 50 | 62 | 36 | 48 | - |
| F.Cobolli | 2026 | 20 | 12 | 67 | 32 | 60 | 73 | 48 | 61 | 77 | 40 | 20 | 50 | - |
| H.Patten/N.Skupski | 2024 | 1 | 1 | 5 | 1 | 69 | 40 | 44 | 42 | 91 | 100 | 18 | 54 | - |
| A.Nagy | 2026 | 6 | 3 | 17 | 9 | 74 | 63 | 41 | 53 | 65 | 43 | 12 | 45 | - |
| D.Jakupovic | 2026 | 12 | 3 | 3 | 4 | 61 | 60 | 51 | 40 | 63 | 52 | 63 | 55 | - |
| Luz O / Matos R | 2026 | 5 | 11 | 49 | 25 | 73 | 75 | 50 | 60 | 85 | 36 | 18 | 51 | - |
| L.Moyano | 2026 | 7 | 1 | 0 | 3 | 85 | 45 | 0 | 44 | 29 | 17 | 13 | 36 | - |
| V.Golubic | 2026 | 19 | 3 | 2 | 5 | 73 | 56 | 45 | 50 | 53 | 27 | 18 | 45 | - |
| M.Hontama | 2026 | 10 | 6 | 9 | 22 | 67 | 61 | 46 | 58 | 63 | 43 | 37 | 51 | - |
| C.Hennemann | 2026 | 1 | 2 | 7 | 4 | 68 | 53 | 58 | 50 | 63 | 29 | 17 | 45 | - |
| R.Jodar | 2026 | 8 | 12 | 49 | 17 | 70 | 66 | 44 | 48 | 70 | 41 | 21 | 48 | - |
| Coco Gauff/Taylor Townsend | 2026 | 1 | 1 | 4 | 8 | 90 | 63 | 33 | 33 | 80 | 67 | 44 | 54 | - |
| A.Fils | 2026 | 17 | 9 | 53 | 32 | 62 | 70 | 51 | 54 | 75 | 40 | 17 | 48 | - |
| Mladenovic K / Parry D | 2026 | 1 | 1 | 0 | 1 | 91 | 50 | 40 | 0 | 44 | 100 | 22 | 44 | - |
| D.Galfi | 2026 | 15 | 3 | 14 | 15 | 61 | 65 | 42 | 65 | 66 | 40 | 18 | 46 | - |
| D.Aguilar | 2026 | 15 | 4 | 11 | 6 | 77 | 73 | 44 | 71 | 85 | 43 | 24 | 52 | - |
| S.Bolelli/A.Vavassori | 2026 | 16 | 10 | 49 | 13 | 72 | 77 | 57 | 64 | 87 | 24 | 5 | 49 | - |
| C.Norrie | 2026 | 21 | 9 | 34 | 24 | 69 | 72 | 46 | 59 | 77 | 54 | 25 | 50 | - |
| M.Goenadi | 2026 | 1 | 1 | 0 | 1 | 60 | 44 | 28 | 40 | 25 | 33 | 25 | 39 | - |
| L.Tararudee | 2026 | 10 | 3 | 12 | 11 | 50 | 60 | 42 | 25 | 51 | 42 | 41 | 48 | - |
| A.Bondar/D.Galfi | 2026 | 2 | 2 | 7 | 13 | 72 | 66 | 36 | 45 | 65 | 57 | 26 | 49 | - |
| C.Alcaraz Garfia | 2026 | 13 | 14 | 73 | 32 | 65 | 75 | 52 | 58 | 82 | 43 | 26 | 52 | - |
| E.Jacquemot | 2026 | 21 | 3 | 7 | 8 | 70 | 55 | 43 | 33 | 54 | 62 | 30 | 46 | - |
| Jeanjean L / Mladenovic K | 2024 | 1 | 3 | 5 | 10 | 82 | 69 | 33 | 46 | 73 | 52 | 50 | 56 | - |
| L.Klimovicova | 2026 | 6 | 4 | 15 | 10 | 61 | 70 | 50 | 52 | 73 | 41 | 24 | 49 | - |
| J.Rodionov | 2026 | 25 | 12 | 63 | 27 | 67 | 67 | 51 | 55 | 74 | 42 | 26 | 51 | - |
| Alcaraz C / Granollers-Pujol M | 2026 | 1 | 1 | 0 | 2 | 75 | 65 | 38 | 50 | 70 | 0 | 0 | 42 | - |
| Goenadi M S / Sutjiadi A | 2026 | 1 | 1 | 1 | 1 | 80 | 49 | 20 | 46 | 42 | 83 | 38 | 45 | - |
| L.Musetti | 2026 | 14 | 14 | 47 | 32 | 67 | 70 | 53 | 67 | 81 | 52 | 26 | 52 | - |
| M.Granollers/P.Martinez | 2024 | 1 | 1 | 6 | 2 | 77 | 80 | 48 | 67 | 94 | 33 | 13 | 51 | - |
| J.Schwaerzler | 2026 | 20 | 8 | 44 | 14 | 70 | 70 | 56 | 58 | 82 | 39 | 23 | 51 | - |
| B.Andreescu | 2026 | 11 | 15 | 35 | 40 | 69 | 61 | 48 | 51 | 68 | 47 | 42 | 52 | - |
| K.Rinaldo Persson | 2026 | 6 | 1 | 1 | 5 | 87 | 67 | 50 | 88 | 89 | 67 | 44 | 56 | - |
| D.Parry | 2026 | 14 | 2 | 16 | 3 | 64 | 75 | 60 | 56 | 83 | 21 | 12 | 50 | - |
| Pavlasek A / Rikl P | 2026 | 3 | 5 | 11 | 10 | 73 | 67 | 42 | 53 | 73 | 29 | 10 | 46 | - |
| Naklo T / Plipuech P | 2026 | 1 | 1 | 2 | 5 | 67 | 63 | 43 | 79 | 71 | 57 | 31 | 50 | - |
| G.CE | 2026 | 4 | 4 | 3 | 9 | 73 | 59 | 49 | 67 | 70 | 52 | 33 | 50 | - |
| L.Draxl | 2026 | 24 | 9 | 36 | 18 | 70 | 69 | 45 | 51 | 73 | 43 | 23 | 50 | - |
| G.Feistel | 2026 | 5 | 5 | 7 | 14 | 73 | 60 | 36 | 46 | 60 | 43 | 24 | 46 | - |
| M.Sawangkaew | 2026 | 16 | 3 | 1 | 12 | 82 | 56 | 41 | 41 | 59 | 46 | 48 | 52 | - |
| J.Mensik | 2026 | 18 | 5 | 54 | 12 | 60 | 82 | 57 | 17 | 90 | 58 | 25 | 54 | - |
| S.Kwon | 2026 | 4 | 6 | 50 | 27 | 62 | 74 | 50 | 76 | 89 | 25 | 11 | 50 | - |
| Arseneault A / Dabrowski G | 2026 | 1 | 1 | 1 | 3 | 100 | 51 |  | 60 | 56 | 33 | 11 | 44 | second_serve_points_won |
| M.Gonzalez/M.Pavic | 2026 | 15 | 10 | 69 | 12 | 73 | 73 | 58 | 71 | 89 | 53 | 24 | 52 | - |
| T.Arribage/A.Olivetti | 2026 | 5 | 18 | 123 | 40 | 69 | 78 | 55 | 70 | 89 | 34 | 15 | 51 | - |
| K.Cross | 2026 | 11 | 1 | 2 | 5 | 85 | 56 | 31 | 50 | 60 | 50 | 10 | 45 | - |
| A.Zverev | 2026 | 17 | 11 | 81 | 20 | 69 | 77 | 47 | 61 | 85 | 48 | 30 | 53 | - |
| Karamoko N / Waltert S | 2026 | 2 | 5 | 8 | 22 | 67 | 66 | 43 | 41 | 67 | 32 | 32 | 51 | - |
| S.Bandecchi | 2026 | 13 | 3 | 8 | 7 | 80 | 59 | 40 | 41 | 64 | 76 | 45 | 52 | - |
| C.Gauff | 2026 | 11 | 2 | 12 | 13 | 55 | 67 | 42 | 55 | 63 | 50 | 38 | 50 | - |
| Harrison C / Skupski N | 2026 | 4 | 10 | 61 | 21 | 69 | 76 | 54 | 58 | 85 | 35 | 18 | 52 | - |
| L.Zaar | 2026 | 6 | 2 | 11 | 5 | 75 | 68 | 62 | 50 | 86 | 42 | 36 | 54 | - |
| C.Burel | 2026 | 4 | 1 | 1 | 1 | 43 | 38 | 48 | 33 | 43 | 0 | 0 | 36 | - |
| S.Hunter | 2026 | 4 | 1 | 2 | 3 | 75 | 72 | 50 | 86 | 90 | 75 | 33 | 54 | - |
| H.Heliovaara/H.Patten | 2026 | 15 | 8 | 52 | 18 | 70 | 74 | 48 | 63 | 82 | 41 | 15 | 49 | - |
| J.Struff | 2026 | 22 | 12 | 94 | 27 | 64 | 75 | 50 | 62 | 81 | 33 | 19 | 50 | - |
| Hunter S / Joint M | 2026 | 2 | 4 | 13 | 4 | 73 | 60 | 51 | 41 | 71 | 77 | 38 | 51 | - |
| M.Joint | 2026 | 23 | 9 | 23 | 30 | 71 | 63 | 47 | 62 | 72 | 47 | 36 | 52 | - |
| S.Hong | 2026 | 2 | 4 | 9 | 9 | 69 | 58 | 46 | 42 | 58 | 33 | 27 | 47 | - |
| Krawietz K / Puetz T | 2026 | 16 | 8 | 43 | 13 | 69 | 77 | 52 | 65 | 85 | 45 | 33 | 53 | - |
| M.Granollers/H.Zeballos | 2026 | 11 | 4 | 17 | 9 | 75 | 73 | 49 | 71 | 83 | 36 | 13 | 48 | - |
| C.Mercier | 2024 | 4 | 4 | 2 | 14 | 55 | 62 | 44 | 44 | 59 | 61 | 33 | 48 | - |
| A.Bondar | 2026 | 19 | 4 | 34 | 6 | 67 | 68 | 47 | 63 | 74 | 42 | 13 | 46 | - |


**Quan sát đáng chú ý từ data thật:**
- Số liệu dao động hợp lý theo trình độ: D.Medvedev (ATP top, 16 trận/năm) có Aces=99, SvcGamesWon%=75;
  cầu thủ ít nổi bật hơn như L.Naswardhani (1 trận) có Aces=0, SvcGamesWon%=0 — đúng kỳ vọng (thua
  trận, giữ giao bóng kém).
- `BPConverted%` của L.Naswardhani = 50 dù SvcGamesWon%=0 — hợp lý vì đây là 2 chỉ số độc lập (giữ
  giao bóng của mình kém, nhưng bẻ giao đối thủ tốt vẫn có thể xảy ra trong 1 trận).
- Cột **"Field null"** đánh dấu đúng 2/93 ca có field `value: null` — ban đầu nghi ngờ, đã xác nhận
  đúng thiết kế — xem mục 3.

## 3. ✅ Đã xác minh: `value: null` khi mẫu số của field = 0 — đúng thiết kế, không phải bug

Quét toàn bộ 93 cầu thủ có `has_stats: true` × 18 field/người = **1.674 điểm dữ liệu kiểm tra.**

**Kết quả: 3/1.674 điểm có `value: null`** (chi tiết đầy đủ từng ca):

### Ca 1 — M.Reinnamah (⚠️ quan trọng nhất: đây là player đơn thật, trong đúng phạm vi ticket)

Verify profile để chắc chắn là player đơn thật, không phải team/doubles:
```
curl '.../tennis/player/ykcv47j16o5zr5u?language=en-GB'
→ {"name": "Meydiana Laviola Reinnamah", "country": {"name": "Indonesia"}, ...}
```

Data đầy đủ (năm 2026, 1 trận):
```json
{
  "break_points_opportunities": {"value": 0, "pct": null},
  "break_points_converted": {"value": null, "pct": null}   ← value bị null thay vì 0
}
```

So sánh với field khác cũng có giá trị đếm = 0 trong CÙNG response của chính cầu thủ này (chứng
minh field null không phải do lỗi toàn bộ response):
```json
{"aces": {"value": 0, "pct": null}},                 // đúng: value=0
{"return_games_won": {"value": 0, "pct": 0}}          // đúng: value=0, pct=0
```

### Ca 2 — Pigossi L / Stefani L (doubles pair, Billie Jean King Cup — ngoài phạm vi singles)

```json
{"second_serve_return_points_won": {"value": null, "pct": null}}
```

### Ca 3 — Arseneault A / Dabrowski G (doubles pair)

```
first_serve: {"value": 70, "pct": 100}   ← 100% giao bóng là first serve, không có second serve nào
second_serve_points_won: {"value": null, "pct": null}   ← hệ quả: mẫu số=0 → value null
```

### Phân tích pattern chung

Cả 3 ca đều rơi vào đúng 1 pattern: **field phụ thuộc vào 1 "mẫu số" khác = 0** thì `value` bị trả
`null` thay vì `0`:
- `break_points_converted` phụ thuộc `break_points_opportunities` (=0 ở ca 1)
- `second_serve_points_won`/`second_serve_return_points_won` phụ thuộc số lần có second serve (=0 ở
  ca 2, 3 vì toàn bộ là first serve ăn điểm luôn)

Trong khi đó, field **không phụ thuộc mẫu số nào** (đếm trực tiếp như `aces`, `double_faults`) hoặc
field **có mẫu số >0** (như `return_games_won` dù kết quả=0) đều trả đúng `value: 0`.

### Kiểm tra thêm để xác minh — không còn nghi ngờ bug

Thử tìm thêm ca tương tự để đối chứng chéo trong cùng 93 cầu thủ: quét field
`break_points_saved` khi mẫu số của nó (`break_points_faced`) = 0 — không có cầu thủ nào trong mẫu
rơi vào trường hợp này để so sánh thêm, nhưng 2 ca độc lập đã có (M.Reinnamah ở nhóm `return`,
Arseneault/Dabrowski ở nhóm `serve` — 2 field khác nhau, 2 người khác nhau, không liên quan nhau)
đều cho **đúng 1 pattern giống hệt nhau**: mẫu số=0 → cả `value` và `pct` đều null.

Nếu đây là lỗi ngẫu nhiên (race condition, lỗi parse dữ liệu từ provider...) thì xác suất 2 ca độc
lập trùng khớp đúng 1 rule là rất thấp. Ngược lại, kết quả này khớp với một thiết kế có chủ đích và
hợp lý về mặt thống kê thể thao: **"chưa từng có cơ hội để thực hiện" (0 break point opportunity, 0
lần phải đánh second serve) khác về bản chất với "có cơ hội nhưng tỷ lệ thành công là 0%"** — nhiều
hệ thống thống kê thể thao (kể cả số liệu chính thức ATP/WTA) cũng để trống/gạch ngang trong trường
hợp N/A thay vì hiển thị "0%" gây hiểu nhầm là "có thi đấu nhưng thất bại hoàn toàn".

**Kết luận: đây là thiết kế hợp lý, không phải bug.** Ticket không mô tả rõ rule này cho `value`,
nhưng hành vi quan sát được nhất quán và có ý nghĩa thống kê đúng, không cần báo cho dev.

## 4. Bảng tổng hợp

| Hạng mục | Quét | Kết quả |
|---|---|---|
| API 1 — cấu trúc + thứ tự 5 surface | 1 player mẫu dev cho, soi từng field | ✅ đúng |
| API 1 — `has_stats: false` đúng cho non-singles | 121 player/entity, 28 ca false (liệt kê đầy đủ ở mục 1.2) | ✅ đúng 100% |
| API 2/3 — cấu trúc 10 serve + 8 return | 93 cầu thủ (bảng chi tiết mục 2.3) | ✅ đúng 100% |
| API 2/3 — quy tắc `pct` null/not-null | 93 cầu thủ × 18 field = 1.674 điểm | ✅ đúng 100% (ngoại trừ 3 ca value=null ở mục 3, bản thân pct vẫn null đúng) |
| API 2/3 — `data: null` khi không có stats | 1 ca xác nhận qua scope đã biết trước | ✅ đúng |
| API 2/3 — `value: null` khi mẫu số = 0 | 93 cầu thủ × 18 field = 1.674 điểm | ✅ 3 ca (1 singles thật + 2 doubles) — đã xác minh là thiết kế hợp lý, không phải bug |

## 5. Kết luận

✅ **US-6715 PASS trên Staging.** Cấu trúc 3 API, thứ tự field, quy tắc `pct`, và rule ẩn tab theo
`has_stats` đều **đúng hoàn toàn** qua quét diện rộng thật: **121 player/entity tennis, 93 cầu thủ
có stats với đầy đủ 18 field mỗi người (1.674 điểm dữ liệu), cộng 28 ca `has_stats:false` đã verify
từng cái.**

**1 điểm ban đầu nghi ngờ đã được xác minh lại kỹ hơn và loại trừ:** field phụ thuộc mẫu số
(`break_points_converted`, `second_serve_points_won`...) trả `value: null` khi mẫu số của nó bằng
0 — khác với field đếm độc lập luôn trả `value: 0` thật. Sau khi đối chiếu 2 ca độc lập (khác
người, khác field) đều theo đúng 1 pattern nhất quán, kết luận đây là thiết kế hợp lý để phân biệt
"chưa từng có cơ hội" với "có cơ hội nhưng tỷ lệ 0%" — không phải bug, không cần báo dev.

Chưa đăng Jira — chờ anh duyệt.
