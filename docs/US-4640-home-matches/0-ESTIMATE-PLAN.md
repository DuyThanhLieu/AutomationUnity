# Estimate & Test Plan — US-4640

**Task:** [Api][Football][Home] Soạn docs BE chi tiết cho phần show danh sách trận ở trang home
**Estimate:** 30 point = 10 ngày (3 point = 1 ngày làm việc 8 tiếng)
**Phạm vi:** 5 endpoint — scheduled-v2, scheduled-v1, live v1, live-v2, my-matches
**Quy tắc chia:** mỗi endpoint/doc = 2 ngày = 6 point, đồng nhất cho cả 5 doc (5 × 6 = 30 point)

## Ghi chú phương pháp

Phần **đọc hiểu 5 tài liệu doc** (do Vuong Phan viết, ~15 mục/doc) và **lên kế hoạch test** trong file này được thực hiện với sự hỗ trợ của AI (Claude):
- AI tóm tắt nội dung từng doc, trích xuất các bug/vấn đề đã được tác giả tự ghi nhận trong mục "Lưu ý & câu hỏi mở" của mỗi doc.
- AI đối chiếu các doc với nhau để tìm điểm khác biệt (V1 vs V2, live vs live-v2) cần test riêng.
- AI liệt kê các khác biệt giữa code và ticket UTD-533 mà tài liệu gốc đánh dấu "cần PO xác nhận" — các điểm này KHÔNG tự kết luận pass/fail, cần người quyết định.
- Việc **thực thi test thật** (gọi API, verify dữ liệu, đối chiếu domain) do QA thực hiện.

Toàn bộ 5 file doc gốc lưu tại cùng thư mục này (`1-5-scheduled-v2.md` → `5-5-my-matches.md`).

## Môi trường test chung

| | |
|---|---|
| Host production | `api.uni-score.com` (Go, service `api-football-home-matches`) — theo đúng xác nhận trong docs, KHÔNG dùng domain khác để đối chiếu |
| Phương pháp | Gọi trực tiếp API qua `curl`/script, đối chiếu response với mô tả logic + ví dụ dữ liệu thật trong doc |
| Locale test chuẩn | VN (UTC+7, có giờ hot list riêng), GB (UTC+0, không có giờ mùa hè trong tính toán ngày — nguồn bug đã biết), US (có `allowedOffsets` — test riêng offset) |
| Công cụ | curl, script Node.js đối chiếu JSON, Playwright cho phần verify UI cuối mỗi endpoint |

---

## Ngày 1-2 (6 point) — scheduled-v2

**Nội dung:** `POST /scheduled-events-pagination-v2` — endpoint chính của trang Home, 10 vị trí ưu tiên UTD-533.

**Kỹ thuật / data test:**
- Gọi với 3 locale (VN/GB/US) × 3 mốc ngày (ngày quá khứ, hôm nay buổi sáng, hôm nay buổi chiều, ngày tương lai) để cover đủ nhánh khung giờ (mục 04 doc).
- Test riêng 3 luồng: mặc định (`{}`), lọc giải (`competitionIds`, mở 1 nhóm trong otherCompetitions), sort giờ (`sortByMatchTime:true`).
- Verify thủ công case World Cup rạng sáng: cần đợi/canh đúng khung giờ ≥16:00 VN để trận WC 00:00-05:00 sáng mai xuất hiện (không có WC thật lúc test → ghi nhận "chưa verify được, cần dữ liệu WC thật").
- Verify UOB-613 (vòng bảng không kéo cả bảng vào khối gợi ý) bằng data thật có ĐTQG đá vòng bảng (OCA Asian Games là ví dụ có sẵn trong doc).
- Đối chiếu `otherCompetitions` — đếm số nhóm, verify thứ tự (quốc gia người dùng → châu lục theo thứ tự cố định → quốc gia A-Z).

**Output:** Bảng đối chiếu 10 vị trí ưu tiên có đúng thứ tự không, danh sách case lệch nếu có, câu trả lời cho 3/4 điểm "cần PO xác nhận" thuộc scope doc này (UOB-613 vị trí 3, giờ World Cup, VT6/VT9 gộp).

---

## Ngày 3-4 (6 point) — scheduled-v1

**Nội dung:** `POST /scheduled-events-pagination` — bản cũ, dùng chung pipeline với V2 nhưng đóng gói khác.

**Kỹ thuật / data test:**
- Đối chiếu `events` giữa V1 và V2 cùng 1 request (cùng ngày/locale/type) — phải trùng 100% id và thứ tự (theo đúng cam kết trong doc).
- **Verify riêng bug cache đã biết:** gọi `{"competitionId": "<id>"}` nhiều lần liên tiếp trên cùng 1 giải, kiểm tra có bị trả nhầm dữ liệu trang chủ hay không (do `isCacheable` không loại trừ `competitionId` — mục 12 doc). Đây là bug ưu tiên cao, cần test kỹ vì ảnh hưởng dữ liệu chéo giữa user.
- Test 3 case minh hoạ (World Cup không sắp theo bảng, 2 bảng xen kẽ không gom, hasBracket không lan) — cần data thật có 2 bảng đấu cùng ngày để verify được (không có sẵn ⇒ ghi nhận cần chờ ngày có dữ liệu phù hợp).
- So sánh `otherCompetitions` dạng phẳng (mỗi dòng 1 giải) với V2 dạng nhóm — verify tổng `match_count` giữa 2 bên (V1 và V2 có thể lệch vài trận do giải thiếu quốc gia/châu lục).

**Output:** Xác nhận có tái hiện được bug cache không (nếu có, báo dev gấp vì mức độ Cao); bảng đối chiếu match_count V1 vs V2.

---

## Ngày 5-6 (6 point) — live v1

**Nội dung:** `POST /events/live/locale/{locale}` — tab Live, chọn 10 giải rồi sắp lại theo giải.

**Kỹ thuật / data test:**
- Gọi tại nhiều thời điểm trong ngày (giờ cao điểm nhiều trận live ở châu Âu, giờ thấp điểm) để có đủ mẫu trận live thật — do đây là dữ liệu real-time, không cố định được ngày.
- **Verify bug `competitionId` giải mã 2 lần:** gọi cùng 1 giải bằng cả `competitionIds:["id"]` và `competitionId:"id"`, xác nhận trường số ít luôn trả rỗng (bug Cao, đã có bằng chứng cụ thể trong doc với Liga III).
- Test locale GB để bắt case "top 10 rơi về hot list GB" khi locale gốc không có hot list (case đã minh hoạ trong doc).
- Verify việc sắp lại theo giải có phá thứ tự gợi ý không — so sánh với live-v2 cùng thời điểm (trận gợi ý phải đứng đầu ở live-v2, nhưng KHÔNG chắc đứng đầu ở v1 — đây là hành vi đã biết, không phải bug mới).

**Output:** Xác nhận bug `competitionId` tái hiện đúng như doc; bảng so sánh thứ tự trận giữa v1 và live-v2 cùng 1 thời điểm.

---

## Ngày 7-8 (6 point) — live-v2

**Nội dung:** `POST /events/live-v2/locale/{locale}` — nguồn chính tab Live, giữ nguyên thứ tự xếp hạng + gom bảng.

**Kỹ thuật / data test:**
- Đối chiếu với live v1 cùng thời điểm — các trận trong top 10 giải của v1 phải khớp thứ tự với đoạn tương ứng trong live-v2.
- Verify gom bảng (`group_id`): cần tìm thời điểm có ≥2 trận cùng bảng đang live để verify chúng đứng liền nhau (ví dụ CAF U20 nếu đang diễn ra, hoặc giải châu lục có vòng bảng khác).
- Verify case "1 giải xuất hiện ở nhiều vị trí không bị gom nhầm" — tìm trận có đội trẻ quốc gia (vào nhóm 6) cùng lúc với trận khác cùng giải ở nhóm 8 (case Sweden U17/Finland U17 trong doc, locale GB).
- **Verify pass World Cup không hoạt động (ENCODE_ID):** không thể test trực tiếp nếu không có World Cup đang diễn ra — ghi nhận là rủi ro cần theo dõi ở kỳ World Cup tới, không chặn release task này.
- Test `aggHomeScore/aggAwayScore` — cần tìm trận lượt về (hai lượt đấu) đang live để có giá trị ≠ -1 (hiếm, có thể không tìm được mẫu thật lúc test).

**Output:** Bảng đối chiếu live v1 vs live-v2; xác nhận gom bảng hoạt động đúng (nếu có mẫu); ghi nhận rủi ro World Cup cần theo dõi riêng.

---

## Ngày 9-10 (6 point) — my-matches

**Nội dung:** `POST /sport-events/my-matches/locale/{locale}/type/{type}` — tab "Trận của tôi", lưu lượng lớn nhất (1.73 triệu request/ngày), không có cache.

**Kỹ thuật / data test:**
- Chuẩn bị 1 bộ `teamsFavorite`/`matchesFavorite` cố định (8 đội + 1 trận, dùng đúng bộ mẫu có trong doc: Arsenal, Liverpool, Real Madrid, Barcelona, Bayern, Inter, Hà Nội, Vancouver FC) để test nhất quán qua các type.
- Test đủ 4 type (`all`/`upcoming`/`live`/`finish`) × 2 locale (VN, GB) × 3 mốc ngày (quá khứ có trận hoãn/huỷ nếu tìm được, hôm nay sáng, hôm nay chiều) để cover bảng khung giờ nới 7h (mục 04 doc).
- **Verify bug GB không tính giờ mùa hè:** gọi với locale GB vào ngày có trận đá quanh nửa đêm giờ Anh (BST), kiểm tra trận có bị xếp nhầm ngày theo UTC không.
- **Verify bug trận hoãn/huỷ ngày cũ bị ẩn:** cần tìm 1 đội yêu thích có trận bị hoãn/huỷ cách đây vài ngày, gọi `type=all` cho đúng ngày đó, xác nhận trận không xuất hiện.
- Test case không cache: gọi liên tiếp nhiều lần cùng request, xác nhận độ trễ p50/p95 gần với số liệu doc đã ghi (4.5ms/24ms) — không bắt buộc nhưng hữu ích để xác nhận môi trường ổn định.
- Verify response rỗng khi không gửi favorite (`size:50`) khác với có favorite nhưng không có trận (`size:5000`) — đúng như 2 case đặc biệt trong doc.

**Output:** Bảng kết quả theo 4 type; xác nhận/phủ nhận 2 bug GB và trận hoãn ẩn; danh sách trường hợp đặc biệt đã verify.

---

## Tổng hợp: 5 bug/vấn đề đã biết cần verify riêng (ưu tiên cao)

| # | Endpoint | Vấn đề | Mức độ | Ngày verify |
|---|---|---|---|---|
| 1 | scheduled-v1 | Lỗi cache: mở giải bằng `competitionId` lẫn cache với trang chủ | Cao | 3-4 |
| 2 | live v1 | `competitionId` bị giải mã 2 lần → luôn trả rỗng | Cao | 5-6 |
| 3 | live-v2 | Pass xử lý World Cup không chạy do `ENCODE_ID` | Trung bình (không verify được lúc không có WC) | 7-8 |
| 4 | my-matches | GB không tính giờ mùa hè (BST) đúng | Trung bình | 9-10 |
| 5 | my-matches | Trận hoãn/huỷ ngày cũ bị ẩn hoàn toàn sau 2 giờ | Trung bình | 9-10 |

## 4 điểm khác biệt với ticket UTD-533 — cần PO xác nhận, không tự kết luận pass/fail

1. Vòng bảng ĐTQG có nên lên vị trí 3 hay không (ticket yêu cầu, code cố ý không làm — UOB-613)
2. Giờ World Cup rạng sáng: ticket ghi "trước end_today−8h", code làm "sau mốc đó"
3. Top list derby/single: ticket yêu cầu 100 CLB + 50 ĐTQG, code chỉ có 30 đội cố định
4. VT6 (giải khu vực) và VT9 (giải thế giới) bị gộp làm 1 trong code

## Rủi ro / giới hạn khi thực thi

- Một số case (World Cup rạng sáng, 2 bảng xen kẽ, trận lượt về live, trận hoãn ngày cũ) phụ thuộc dữ liệu thật đang diễn ra — không chủ động tạo được, có thể cần dời sang khi có dữ liệu phù hợp thay vì test được ngay trong 10 ngày.
- Estimate 30 point là giờ công thật; không tính thời gian chờ nếu dùng AI tự động hoá và bị gián đoạn giữa chừng bởi giới hạn phiên.
- Kết quả test lưu kèm theo từng file doc tương ứng trong thư mục này.
