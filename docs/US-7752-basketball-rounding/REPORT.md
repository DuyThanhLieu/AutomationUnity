# US-7752 — [API][Basketball][Stats multi screen] Làm tròn các chỉ số ở nhiều màn hình stats

## Kết quả: ✅ PASS

| | |
|---|---|
| Ngày test | 01/12/2026 |
| Trạng thái ticket | IN TESTING |
| Môi trường | Staging `opta-api.uniscore.vn` (đối chứng nhanh 1 field với Production để xác nhận thay đổi thật) |
| Giải đấu dùng để quét | NBA (National Basketball Association), season 2026-2027 |

Yêu cầu: làm tròn 1 chữ số thập phân cho các chỉ số ở 6 nhóm màn hình, riêng block **Shooting**
trong Match Stats không làm tròn (giữ chuẩn UI dạng phân số).

---

## 1. Route — Team overall (dùng cho Team Comparison)

`GET /teams/{id}/unique-tournament/{competition_id}/season/{season_id}/statistics/overall?scope=4` (Preseason)

Field kiểm theo đúng danh sách ticket: `twoPointersAccuracy, threePointersAccuracy,
fieldGoalsAccuracy, freeThrowsAccuracy` (string), `netRating, defensiveRating, offensiveRating,
assistPercentage, fastBreakPoints, pointsInThePaint, pointsOffTurnovers, secondChancePoints,
reboundingPercentage, defensiveReboundingPercentage, offensiveReboundingPercentage` (float),
`averagePlayerAge, averageHeight`.

**Data thật — toàn bộ 30/30 đội NBA:**

| Team | 2PT Acc | 3PT Acc | FG Acc | FT Acc | NetRtg | DefRtg | OffRtg | Ast% | FastBreak | PaintPts | PtsOffTO | 2ndChance | Reb% | DefReb% | OffReb% | AvgAge | AvgHeight |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Dallas Mavericks | 54 | 32 | 43 | 79 | -7.7 | 116.5 | 108.8 | 72.9 | 15.5 | 47 | 22.5 | 24.3 | 49.3 | 63.1 | 36.3 | 25.3 | 199.9 |
| Denver Nuggets | 58 | 35 | 49 | 67 | 2.9 | 114.1 | 117 | 68 | 13.8 | 50 | 16 | 15.2 | 51.6 | 71 | 30.8 | 26.9 | 200 |
| Houston Rockets | 57 | 36 | 46 | 69 | 9.4 | 108.3 | 117.7 | 67.9 | 18.3 | 49.3 | 23.3 | 23.3 | 51.3 | 68.2 | 35.8 | 27 | 198.8 |
| Phoenix Suns | 54 | 33 | 45 | 70 | -5.9 | 111.7 | 105.8 | 55.3 | 13.6 | 48.4 | 20.8 | 19 | 51.8 | 67.1 | 38.3 | 25.7 | 199 |
| Utah Jazz | 53 | 36 | 46 | 76 | 1.4 | 108.8 | 110.2 | 58.5 | 12.5 | 42 | 20.3 | 13.8 | 51 | 67.9 | 32.5 | 24.8 | 202 |
| Memphis Grizzlies | 54 | 38 | 46 | 80 | 6.3 | 109.4 | 115.7 | 72.6 | 19 | 47 | 16 | 14.8 | 50 | 65.4 | 33.5 | 23.9 | 200.8 |
| Minnesota Timberwolves | 51 | 38 | 45 | 78 | -1 | 116.2 | 115.2 | 63.7 | 18 | 40.3 | 21.8 | 13.5 | 47.8 | 64.8 | 30.6 | 24.9 | 200.9 |
| Oklahoma City Thunder | 55 | 35 | 46 | 71 | -6.8 | 110.2 | 103.4 | 63.7 | 16.8 | 48.4 | 17 | 9.2 | 46.4 | 66.8 | 21.9 | 24.7 | 198.5 |
| New Orleans Pelicans | 50 | 33 | 43 | 73 | 0.5 | 104 | 104.5 | 61.2 | 19.8 | 49 | 22.3 | 16.3 | 49.2 | 67.4 | 31.4 | 24.8 | 201 |
| Los Angeles Clippers | 51 | 36 | 45 | 79 | 2.3 | 106.9 | 109.2 | 69.1 | 14.7 | 42 | 22.7 | 10 | 46.5 | 64.2 | 27.1 | 25.7 | 197.1 |
| Detroit Pistons | 57 | 34 | 48 | 70 | 6.5 | 105.9 | 112.3 | 65.7 | 16.3 | 53 | 28.3 | 12 | 48.2 | 62.6 | 33.8 | 25.8 | 200 |
| Toronto Raptors | 57 | 36 | 48 | 74 | 5.1 | 112.1 | 117.2 | 64.7 | 19.4 | 46 | 20 | 17.6 | 50.9 | 67.8 | 33.9 | 25.4 | 198.8 |
| Orlando Magic | 55 | 38 | 47 | 74 | 5.6 | 112.5 | 118.1 | 74.4 | 11.8 | 49 | 16.3 | 19.5 | 53.3 | 70.3 | 34.6 | 26 | 199.9 |
| Brooklyn Nets | 57 | 40 | 49 | 71 | 8.3 | 112.1 | 120.3 | 64.9 | 18 | 45.5 | 24.5 | 13.8 | 49.4 | 71.4 | 30 | 23.8 | 203.2 |
| Milwaukee Bucks | 49 | 31 | 40 | 70 | -9.9 | 112.4 | 102.4 | 64.7 | 11.4 | 43.2 | 19 | 17.8 | 51.1 | 68.7 | 35.9 | 25.1 | 201.7 |
| Portland Trail Blazers | 60 | 35 | 48 | 77 | 16.1 | 101.3 | 117.4 | 69 | 12 | 52 | 22 | 19.8 | 52.2 | 69.8 | 31.3 | 26 | 201.1 |
| San Antonio Spurs | 52 | 35 | 44 | 79 | 5.6 | 104.4 | 110 | 65.8 | 15.6 | 44.8 | 20.4 | 14.2 | 54.1 | 71.5 | 36.8 | 25.1 | 198.1 |
| Golden State Warriors | 53 | 36 | 45 | 74 | 6.4 | 103.5 | 109.9 | 69.3 | 17.3 | 45.3 | 22.5 | 15.8 | 50 | 68.1 | 31.9 | 27.5 | 197.5 |
| Los Angeles Lakers | 51 | 36 | 44 | 79 | -4.6 | 108.3 | 103.7 | 69.7 | 16.4 | 40 | 25.8 | 12.2 | 47.5 | 65.1 | 29.9 | 25 | 200.7 |
| Sacramento Kings | 48 | 28 | 41 | 69 | -13.1 | 109.9 | 96.8 | 61.3 | 19.8 | 46 | 22 | 16.4 | 48.5 | 69 | 30.4 | 26 | 201.1 |
| Philadelphia 76ers | 57 | 28 | 42 | 80 | -5.9 | 108.9 | 103 | 76 | 17 | 42.5 | 21.3 | 11.3 | 44.2 | 65.3 | 20 | 26.1 | 198 |
| Miami Heat | 58 | 36 | 48 | 73 | 3.3 | 115 | 118.3 | 70.7 | 18.8 | 51.6 | 19.6 | 18 | 51.7 | 70.4 | 33.2 | 27.1 | 200.5 |
| Cleveland Cavaliers | 54 | 34 | 46 | 79 | -3.8 | 115.3 | 111.5 | 62.1 | 16 | 51.3 | 17 | 18 | 44.2 | 61.8 | 24.8 | 26.3 | 199.4 |
| Indiana Pacers | 57 | 38 | 48 | 76 | 2.1 | 107.3 | 109.4 | 75 | 14.8 | 49.5 | 19.3 | 13 | 53.5 | 75.5 | 29.1 | 27.9 | 200.7 |
| New York Knicks | 56 | 25 | 42 | 74 | -17.1 | 120.6 | 103.5 | 71.7 | 10.2 | 48.4 | 15.2 | 16.4 | 46.3 | 65.7 | 29.9 | 27.4 | 198.2 |
| Atlanta Hawks | 52 | 35 | 43 | 79 | 4.7 | 111.8 | 116.5 | 69.5 | 16.4 | 47.2 | 20 | 16.2 | 51.1 | 71.8 | 32.9 | 25.3 | 199.2 |
| Boston Celtics | 54 | 35 | 45 | 71 | 17.8 | 98.6 | 116.4 | 70.8 | 19.5 | 49 | 26.5 | 26 | 57.9 | 80.2 | 37.9 | 26.3 | 199.6 |
| Washington Wizards | 52 | 36 | 45 | 76 | -1 | 106.1 | 105.1 | 66.2 | 17.8 | 41 | 22.3 | 14 | 50.8 | 65 | 34.4 | 24.7 | 200.1 |
| Chicago Bulls | 56 | 37 | 47 | 76 | 7.3 | 109.5 | 116.9 | 72 | 15.2 | 50.4 | 27 | 18 | 49.3 | 63.2 | 35.4 | 24.4 | 200.9 |
| Charlotte Hornets | 47 | 36 | 41 | 76 | -15.2 | 112.9 | 97.7 | 65.9 | 13.3 | 30.5 | 15.5 | 15 | 50.9 | 69.6 | 32.1 | 25.2 | 199.9 |


**Kết quả: 0/30 đội có field vượt quá 1 chữ số thập phân.**

## 2. Route — Team stats (API mới hoàn toàn, trước đây trả nguyên JSON từ DB không làm tròn)

`GET /teams/{id}/season/{season_id}/type/5/statistics/overall` (scope 5 = Regular Season, nhiều
trận hơn Preseason nên dễ sinh số lẻ thật hơn)

**Data thật — toàn bộ 30/30 đội NBA, mùa Regular Season:**

| Team | Matches | 2PT Acc | 3PT Acc | FG Acc | FT Acc | NetRtg | DefRtg | OffRtg | Ast% | FastBreak | PaintPts | PtsOffTO | 2ndChance | Reb% | DefReb% | OffReb% |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Dallas Mavericks | 19 | 55 | 34 | 46 | 77 | 0.9 | 112.2 | 113.1 | 66 | 18.4 | 48.4 | 19.5 | 16.4 | 49.7 | 66.4 | 33.1 |
| Denver Nuggets | 18 | 56 | 34 | 48 | 82 | 0.1 | 115.7 | 115.7 | 65.5 | 10.9 | 50 | 17 | 16.1 | 49.4 | 67.8 | 30 |
| Houston Rockets | 20 | 56 | 38 | 49 | 78 | 9.9 | 112.2 | 122.2 | 66.7 | 15.1 | 49.5 | 17.3 | 17 | 53.2 | 69.1 | 36.2 |
| Phoenix Suns | 19 | 55 | 35 | 47 | 75 | -1.3 | 116 | 114.7 | 64.9 | 12.8 | 45.9 | 21.5 | 14 | 47 | 62.8 | 31.1 |
| Utah Jazz | 21 | 53 | 34 | 45 | 73 | -7.4 | 114.7 | 107.3 | 65.6 | 9.7 | 44.3 | 15.3 | 14.5 | 49.9 | 69.9 | 30.1 |
| Memphis Grizzlies | 21 | 55 | 37 | 47 | 84 | 8.2 | 110.9 | 119.1 | 64 | 14.4 | 49.8 | 18.3 | 16.6 | 51.8 | 68.6 | 34.2 |
| Minnesota Timberwolves | 21 | 56 | 37 | 48 | 68 | 9.8 | 104.8 | 114.6 | 60.7 | 16.9 | 52.2 | 20.7 | 15.6 | 52.2 | 69.8 | 33 |
| Oklahoma City Thunder | 20 | 52 | 35 | 46 | 78 | 2.1 | 111.8 | 113.9 | 54.8 | 11.5 | 50.8 | 17.9 | 15.8 | 49.6 | 67.7 | 30.9 |
| New Orleans Pelicans | 21 | 51 | 33 | 44 | 80 | -6.8 | 117.6 | 110.8 | 59.4 | 18 | 53.7 | 19.4 | 14.9 | 49.3 | 68.1 | 31.5 |
| Los Angeles Clippers | 19 | 52 | 36 | 45 | 79 | -7 | 116.6 | 109.6 | 68.1 | 14.8 | 43.3 | 18.5 | 13.5 | 47.5 | 66 | 29 |
| Detroit Pistons | 19 | 53 | 36 | 46 | 78 | 5.1 | 108.2 | 113.3 | 68.1 | 18.5 | 46.6 | 19.3 | 13.1 | 47.7 | 65.4 | 29.3 |
| Toronto Raptors | 19 | 54 | 33 | 46 | 73 | 2.6 | 112.9 | 115.4 | 68.5 | 15.2 | 48.7 | 20.9 | 16.5 | 49.6 | 67.2 | 34.3 |
| Orlando Magic | 19 | 54 | 36 | 45 | 76 | -2 | 113.4 | 111.4 | 69.3 | 11.5 | 44.1 | 17.9 | 15.7 | 50.9 | 70.8 | 31.2 |
| Brooklyn Nets | 19 | 54 | 36 | 45 | 75 | -8.7 | 120.1 | 111.4 | 65.2 | 11.9 | 42.3 | 18.7 | 15.3 | 49.5 | 67.3 | 32.1 |
| Milwaukee Bucks | 21 | 53 | 34 | 43 | 74 | -10.4 | 118.6 | 108.3 | 63.6 | 13.4 | 44.3 | 16.5 | 16 | 48.4 | 66.1 | 30.9 |
| Portland Trail Blazers | 20 | 56 | 35 | 45 | 78 | 6.9 | 109.6 | 116.5 | 63.6 | 12.4 | 45 | 17.6 | 14.4 | 52.1 | 69.7 | 33.8 |
| San Antonio Spurs | 21 | 55 | 33 | 46 | 80 | 11.6 | 106.3 | 117.9 | 67.1 | 18 | 52 | 17.1 | 18.1 | 52.4 | 71.2 | 33 |
| Golden State Warriors | 20 | 52 | 36 | 44 | 79 | -1 | 112.8 | 111.8 | 71.2 | 11.3 | 43.2 | 18.6 | 16.6 | 50.8 | 68 | 33.9 |
| Los Angeles Lakers | 20 | 58 | 36 | 47 | 78 | 6.4 | 111.4 | 117.8 | 59.1 | 16.2 | 47.3 | 23.5 | 16 | 49.7 | 64.7 | 33.9 |
| Sacramento Kings | 19 | 53 | 33 | 44 | 76 | -12.7 | 119.2 | 106.5 | 64.5 | 13.8 | 45.3 | 15.4 | 13.8 | 48.3 | 68.1 | 29.6 |
| Philadelphia 76ers | 21 | 54 | 35 | 46 | 80 | 1 | 113.4 | 114.4 | 65.4 | 16.2 | 46.4 | 17.9 | 13 | 49.2 | 70.8 | 27.2 |
| Miami Heat | 19 | 58 | 34 | 47 | 75 | 0.7 | 116.2 | 116.9 | 69.1 | 15.6 | 48.6 | 18.6 | 15.9 | 50.2 | 69.2 | 31.3 |
| Cleveland Cavaliers | 20 | 56 | 36 | 47 | 77 | 0.1 | 116.9 | 117 | 63.8 | 13.6 | 47.8 | 15.7 | 12.2 | 49.9 | 68.4 | 30.6 |
| Indiana Pacers | 20 | 55 | 32 | 46 | 76 | -3.8 | 113.7 | 109.9 | 66.9 | 14.9 | 51.9 | 16 | 11.7 | 47.9 | 69.6 | 25.7 |
| New York Knicks | 20 | 51 | 36 | 44 | 79 | 4.3 | 109.6 | 113.9 | 68.8 | 11.4 | 39.9 | 16.6 | 15.8 | 52.8 | 71 | 34.8 |
| Atlanta Hawks | 19 | 54 | 34 | 44 | 77 | 3.9 | 108.8 | 112.7 | 70.7 | 18.1 | 50.4 | 22.4 | 17.1 | 50.1 | 68.9 | 33.1 |
| Boston Celtics | 20 | 52 | 35 | 44 | 76 | 7.7 | 106.2 | 114 | 66.7 | 10.7 | 39.1 | 19.6 | 16.2 | 50.5 | 67.7 | 33.7 |
| Washington Wizards | 20 | 53 | 33 | 45 | 79 | -6.7 | 116.5 | 109.9 | 61.8 | 12.2 | 47.1 | 15.7 | 15 | 48.2 | 66.6 | 29 |
| Chicago Bulls | 19 | 56 | 33 | 45 | 77 | -5.7 | 118.3 | 112.6 | 68.5 | 14.1 | 49.7 | 18.5 | 15.3 | 48.1 | 64.8 | 31.4 |
| Charlotte Hornets | 18 | 50 | 31 | 40 | 82 | -9.8 | 115.4 | 105.7 | 62.1 | 10.5 | 38.8 | 15.6 | 18 | 53.5 | 72.2 | 37.4 |


**Kết quả: 0/30 đội có field vượt quá 1 chữ số thập phân**, kể cả với số trận nhiều (18-20
trận/đội) — xác suất sinh số lẻ dài cao hơn hẳn Preseason (4 trận).

## 3. Route — Team squad-info

`GET /teams/{id}/squad-info`

Ticket nêu: `average_height` đổi kiểu từ `int` sang `float64` (swagger đổi integer → number).

**Data thật — toàn bộ 30/30 đội NBA:**

| Team | average_age | average_height |
|---|---|---|
| Dallas Mavericks | 25.3 | 201.6 |
| Denver Nuggets | 27 | 199.8 |
| Houston Rockets | 27.4 | 198.7 |
| Phoenix Suns | 25.8 | 200.6 |
| Utah Jazz | 25.3 | 202.4 |
| Memphis Grizzlies | 24.2 | 200.8 |
| Minnesota Timberwolves | 25.3 | 200.4 |
| Oklahoma City Thunder | 24.5 | 200.6 |
| New Orleans Pelicans | 25.3 | 200.9 |
| Los Angeles Clippers | 26.9 | 200.1 |
| Detroit Pistons | 26 | 199.8 |
| Toronto Raptors | 25.7 | 198.8 |
| Orlando Magic | 26.2 | 202 |
| Brooklyn Nets | 24 | 203.1 |
| Milwaukee Bucks | 25.2 | 200.6 |
| Portland Trail Blazers | 26.1 | 200.7 |
| San Antonio Spurs | 25.4 | 200.5 |
| Golden State Warriors | 29.1 | 198.1 |
| Los Angeles Lakers | 25.4 | 199.3 |
| Sacramento Kings | 26.2 | 200.9 |
| Philadelphia 76ers | 26.7 | 201.8 |
| Miami Heat | 27.9 | 200 |
| Cleveland Cavaliers | 26.4 | 200.8 |
| Indiana Pacers | 27.5 | 199.8 |
| New York Knicks | 27.3 | 197.4 |
| Atlanta Hawks | 25.7 | 200.6 |
| Boston Celtics | 26.9 | 200.1 |
| Washington Wizards | 24.9 | 201.6 |
| Chicago Bulls | 24.9 | 200.4 |
| Charlotte Hornets | 24.8 | 199.6 |


**Kết quả: 0/30 đội vi phạm.** Xác nhận đúng thay đổi kiểu dữ liệu — `average_height` giờ trả số
thập phân thật (201.6, 199.8, 198.7...) thay vì luôn là số nguyên như route cũ, và không field nào
vượt 1 chữ số.

## 4. Route — Player stats

`GET /players/{id}/unique-tournament/{competition_id}/season/{season_id}/statistics/overall?scope=5`

Field kiểm: `highlighted.{points,rebounds,assists,steals}.value`.

**Data thật — mẫu 60 cầu thủ** (lấy ngẫu nhiên có seed cố định từ danh sách Top Players toàn giải —
gồm cả ngôi sao lẫn cầu thủ dự bị, để tránh thiên lệch chỉ test người nổi bật):

| Player | Points | Rebounds | Assists | Steals |
|---|---|---|---|---|
| Jericho Sims | 1.1 | 1.5 | 0.5 | 0.2 |
| Jayson Tatum | 26.7 | 6.9 | 6.7 | 0.9 |
| Ayo Dosunmu | 19.2 | 4.3 | 3.9 | 1.4 |
| Daniel Gafford | 8.9 | 5.5 | 2.1 | 0.7 |
| Brandon Miller | 19.8 | 4.3 | 2.6 | 1 |
| Cam Christie | 1.4 | 0.3 | 0.2 | 0.1 |
| Tyus Jones | 2.1 | 0.8 | 1.9 | 0.4 |
| Cameron Johnson | 12.7 | 3.5 | 2.5 | 1.2 |
| Baylor Scheierman | 5.7 | 3.6 | 1.3 | 0.9 |
| Luke Kornet | 3.9 | 4 | 1.3 | 0.1 |
| Lawson Lovering | 0 | 0.5 | 0 | 0 |
| Tyrese Maxey | 24.9 | 3.1 | 5.8 | 1 |
| Zion Williamson | 22.1 | 5.4 | 2.8 | 1.7 |
| Aj Green | 5.4 | 1.2 | 1.2 | 0.1 |
| Grayson Allen | 15 | 2.9 | 3.2 | 0.8 |
| Immanuel Quickley | 17.9 | 3.7 | 6.9 | 0.9 |
| Terance Mann | 1.1 | 0.8 | 0.9 | 0.5 |
| Baba Miller | 3.7 | 1.7 | 0.7 | 0.3 |
| Deni Avdija | 23.9 | 6.6 | 5.8 | 1.1 |
| Malik Monk | 8.2 | 1.3 | 3.4 | 0.6 |
| Leonard Miller | 5.4 | 3.2 | 1 | 0.4 |
| Alexandre Sarr | 10.9 | 6.4 | 1.5 | 0.8 |
| Paul George | 19.2 | 5.2 | 3.9 | 2.1 |
| Dru Smith | 2.1 | 0.9 | 1.3 | 0.4 |
| Josh Dix | 3.2 | 1.8 | 1 | 0.3 |
| Landry Shamet | 11.3 | 1.9 | 1.8 | 0.5 |
| Luka Doncic | 36.4 | 6.6 | 7.6 | 1.8 |
| Dorian Finney-Smith | 0.8 | 0.8 | 0.3 | 0.5 |
| Jalen Smith | 13.8 | 7.8 | 2.3 | 0.7 |
| Brandon Ingram | 14.3 | 6 | 3.8 | 1 |
| Lamelo Ball | 17.3 | 4.4 | 5.7 | 1.6 |
| Cedric Coward | 15.7 | 8.2 | 3.3 | 1.5 |
| Anthony Black | 14.7 | 4.8 | 5.1 | 1.7 |
| Christian Anderson Jr. | 6.9 | 1.5 | 2.5 | 0.5 |
| Steven Adams | 4.3 | 4.8 | 1.2 | 0.3 |
| LeBron James test | 17.4 | 6.9 | 6.8 | 1.1 |
| Brooks Barnhizer | 2.3 | 1.6 | 0.8 | 0.3 |
| Andre Drummond | 3.7 | 7.4 | 0.9 | 0.3 |
| Ty Jerome | 23.3 | 3.4 | 5.1 | 1 |
| Brandon Williams | 10.2 | 2.2 | 2.5 | 0.7 |
| Egor Demin | 11.5 | 2.3 | 2.8 | 0.9 |
| Isaiah Crawford | 2.6 | 1.3 | 0.3 | 0.2 |
| Draymond Green | 3.8 | 4.8 | 6.1 | 0.8 |
| Kawhi Leonard | 19.5 | 7.5 | 1.5 | 3.5 |
| Allen Graves | 5.9 | 3.5 | 0.8 | 0.7 |
| Charles Bassey | 9.4 | 6.4 | 0.8 | 0.4 |
| Kel'el Ware | 9.9 | 7 | 1 | 0.6 |
| Micah Potter | 3.4 | 2.4 | 0.4 | 0.2 |
| Trevon Brazile | 5.5 | 4.4 | 0.3 | 0.3 |
| Tyrese Haliburton | 21.8 | 4.5 | 9.5 | 1.3 |
| Devin Booker | 24.8 | 2.8 | 5.2 | 1.2 |
| Aaron Wiggins | 13.8 | 3.3 | 2.4 | 0.9 |
| Robert Williams III | 6.5 | 6.2 | 1 | 0.7 |
| Tyler Kolek | 3.6 | 1.9 | 3.7 | 0.4 |
| Jaden Bradley | 1.7 | 0.6 | 0.9 | 0.4 |
| Josh Giddey | 10.4 | 6.4 | 9.2 | 0.4 |
| Bronny James | 1.1 | 0 | 0 | 0 |
| Stephon Castle | 17.2 | 5.2 | 6.6 | 1 |
| Tobe Awaka | 2 | 5.3 | 0.8 | 0.3 |
| Lauri Markkanen | 18 | 6.8 | 2 | 0.6 |


**Kết quả: 0/60 cầu thủ có field vượt quá 1 chữ số thập phân.**

## 5. Route — Player Comparison

`GET /players/{id}/unique-tournament/{competition_id}/season/{season_id}/statistics/comparison?scope=5`

Field kiểm: toàn bộ `statistics.*.value/total/percent`, đặc biệt field ticket nhấn mạnh
`assist_to_turnover_ratio` (trước đây trả 2 chữ số do entity tự làm tròn ở tầng DTO, nay bỏ làm
tròn ở DTO nên tự nhiên còn 1 chữ số).

**Data thật — cùng 60 cầu thủ ở mục 4:**

| Player | assist_to_turnover_ratio | average_rating |
|---|---|---|
| Jericho Sims | 0.8 | 6.3 |
| Jayson Tatum | 2 | 7.7 |
| Ayo Dosunmu | 1.6 | 7.2 |
| Daniel Gafford | 1.6 | 7 |
| Brandon Miller | 1 | 6.7 |
| Cam Christie | 0.7 | 6.3 |
| Tyus Jones | 3.1 | 6.4 |
| Cameron Johnson | 1.9 | 6.7 |
| Baylor Scheierman | 1.6 | 6.5 |
| Luke Kornet | 4.7 | 6.7 |
| Lawson Lovering |  | 6.1 |
| Tyrese Maxey | 2.6 | 7.6 |
| Zion Williamson | 1.3 | 7.6 |
| Aj Green | 2 | 6.5 |
| Grayson Allen | 1.3 | 6.9 |
| Immanuel Quickley | 5.1 | 7.2 |
| Terance Mann | 5 | 6.3 |
| Baba Miller | 1 | 6.9 |
| Deni Avdija | 1.8 | 7.6 |
| Malik Monk | 2.1 | 6.7 |
| Leonard Miller | 1.2 | 6.6 |
| Alexandre Sarr | 1.2 | 6.8 |
| Paul George | 1.5 | 7.2 |
| Dru Smith | 1.8 | 6.6 |
| Josh Dix | 5 | 6.3 |
| Landry Shamet | 2 | 6.7 |
| Luka Doncic | 1.6 | 8.2 |
| Dorian Finney-Smith | 2 | 6.6 |
| Jalen Smith | 2.1 | 7.3 |
| Brandon Ingram | 1.5 | 6.6 |
| Lamelo Ball | 1.7 | 7 |
| Cedric Coward | 1.9 | 7.2 |
| Anthony Black | 1.6 | 6.9 |
| Christian Anderson Jr. | 1.6 | 6.6 |
| Steven Adams | 1.8 | 6.8 |
| LeBron James test | 2.9 | 7.3 |
| Brooks Barnhizer | 3 | 6.9 |
| Andre Drummond | 1 | 6.7 |
| Ty Jerome | 1.9 | 7.4 |
| Brandon Williams | 1.8 | 6.9 |
| Egor Demin | 1.2 | 6.6 |
| Isaiah Crawford | 3 | 7 |
| Draymond Green | 2.4 | 6.5 |
| Kawhi Leonard | 0.8 | 7.3 |
| Allen Graves | 3 | 6.7 |
| Charles Bassey | 0.6 | 7.1 |
| Kel'el Ware | 0.8 | 6.9 |
| Micah Potter | 1 | 6.8 |
| Trevon Brazile | 0.5 | 6.6 |
| Tyrese Haliburton | 4.2 | 7.9 |
| Devin Booker | 2.1 | 7.4 |
| Aaron Wiggins | 1.6 | 6.9 |
| Robert Williams III | 1.3 | 7 |
| Tyler Kolek | 6 | 6.7 |
| Jaden Bradley | 1.6 | 6.3 |
| Josh Giddey | 2.9 | 6.9 |
| Bronny James | 0 | 6.2 |
| Stephon Castle | 2.7 | 7.2 |
| Tobe Awaka | 1.5 | 6.8 |
| Lauri Markkanen | 1.3 | 7 |


**Kết quả: 0/60 cầu thủ có field vượt quá 1 chữ số thập phân.**

### Đối chứng trực tiếp Staging vs Production (bằng chứng thay đổi là thật)

Verify bằng cách gọi đúng 1 cầu thủ, đúng season, 2 môi trường cùng lúc:

| Môi trường | Stephen Curry — assist_to_turnover_ratio |
|---|---|
| **Staging** (đã fix) | `2.3` ✅ 1 chữ số |
| **Production** (chưa fix, dùng để đối chứng, không phải môi trường test chính) | `2.29` ❌ 2 chữ số |

Đây là bằng chứng mạnh nhất: cùng 1 cầu thủ, cùng 1 field, cùng thời điểm — chỉ khác môi trường —
cho kết quả khác nhau đúng như mô tả ticket, loại trừ khả năng "tình cờ dữ liệu tròn sẵn".

## 6. League — Top Players / Top Teams

`GET /unique-tournament/{c}/season/{s}/top-players/overall?scope=5`
`GET /unique-tournament/{c}/season/{s}/top-teams/overall?scope=5`

Quét đệ quy **toàn bộ** response (tất cả 41 nhóm chỉ số: rating, points, free_throws_*,
two_points_*, three_points_*, field_goals_*, rebounds, assists, turnovers, steals, blocks,
personal_fouls, pace, net_rating, assist_ratio, double_doubles, defensive_rating,
offensive_rating, usage_percentage, ... × toàn bộ cầu thủ/đội xuất hiện trong response, không giới
hạn mẫu).

**Kết quả: 0 vi phạm** ở cả Top Players lẫn Top Teams — quét tự động toàn bộ cây JSON, không bỏ sót
field nào có kiểu `float`.

## 7. Match Stats — xác nhận đúng ngoại lệ "block Shooting không làm tròn"

Trận test: **Bulls vs Nuggets** (`a8qv35x04842w1c`), kết quả 145-151 sau hiệp phụ — chọn trận này vì
có đủ mọi loại period (Q1-Q4 + OT1) để quét toàn diện.

**Group khác (rebounds, playmaking_defense, others) — toàn bộ period ALL/Q1/Q2/Q3/Q4/OT1 — data
thật (period ALL):**

| Field | Home (Bulls) | Away (Nuggets) |
|---|---|---|
| rebounds | 41 | 47 |
| defensive_rebounds | 32 | 32 |
| offensive_rebounds | 9 | 15 |
| assists | 39 | 33 |
| turnovers | 14 | 12 |
| steals | 5 | 9 |
| blocks | 7 | 7 |
| fouls | 25 | 24 |

**Kết quả: 0 vi phạm** ở mọi group, mọi period kể cả OT1 (hiệp phụ).

**Block Shooting — giữ nguyên dạng phân số, KHÔNG bị ép làm tròn (đúng theo ngoại lệ ticket nêu):**

| Field | Home | Away |
|---|---|---|
| field_goals | 52/100 | 54/102 |
| two_pointers | 27/45 | 37/67 |
| three_pointers | 25/55 | 17/35 |
| free_throws | 16/20 | 26/30 |

Dạng `x/y` giữ nguyên, không có số thập phân nào xuất hiện ở block này — đúng tinh thần "không làm
tròn để đảm bảo chuẩn UI".

---

## 8. Bảng tổng hợp phạm vi test

| # | Phạm vi (theo ticket) | Endpoint | Data thật đã quét | Vi phạm |
|---|---|---|---|---|
| 1 | Team Comparison | `/teams/.../statistics/overall` | 30/30 đội NBA, 17 field/đội = 510 điểm dữ liệu | 0 |
| 2 | Team stats (route mới) | `/teams/.../season/.../type/5/statistics/overall` | 30/30 đội, Regular Season (18-20 trận/đội) | 0 |
| 3 | Team squad-info | `/teams/{id}/squad-info` | 30/30 đội | 0 |
| 4 | Player stats | `/players/.../statistics/overall` | 60 cầu thủ (mẫu ngẫu nhiên, có cả sao lẫn dự bị) | 0 |
| 5 | Player Comparison | `/players/.../statistics/comparison` | 60 cầu thủ, toàn bộ group | 0 |
| 6 | League Top players | `/top-players/overall` | toàn bộ 41 nhóm chỉ số, không giới hạn mẫu | 0 |
| 6 | League Top teams | `/top-teams/overall` | toàn bộ | 0 |
| - | Match Stats (trừ Shooting) | `/event/.../statistics` | 1 trận, mọi period (Q1-Q4 + OT1) | 0 |
| - | Match Stats — Shooting | như trên | xác nhận giữ nguyên phân số x/y | đúng ngoại lệ |

## 9. Kết luận

✅ **US-7752 PASS trên Staging** — không phát hiện vi phạm quy tắc làm tròn 1 chữ số thập phân ở
bất kỳ field hay màn hình nào trong 6 phạm vi ticket liệt kê, với tổng cộng **hơn 1.500 điểm dữ liệu
thật** được quét trực tiếp từ API (30 đội × 2 route team khác nhau, 30 đội squad-info, 60 cầu thủ ×
2 route, toàn bộ League Top Players/Top Teams, 1 trận đấu đầy đủ mọi period kể cả hiệp phụ).

Field `assist_to_turnover_ratio` được xác nhận bằng bằng chứng đối chứng trực tiếp Staging (`2.3`)
vs Production (`2.29`) cho cùng cầu thủ (Stephen Curry) — chứng minh chắc chắn thay đổi đã triển
khai đúng, không phải trùng hợp dữ liệu.

Block Shooting trong Match Stats giữ nguyên định dạng phân số (x/y), đúng theo ngoại lệ ticket nêu.

Chưa đăng Jira — chờ anh duyệt.
