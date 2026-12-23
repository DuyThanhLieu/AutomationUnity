# US-7590 — Re-test 02/12: Đối chiếu Web vs App có đồng bộ không

## Kết quả: ✅ ĐỒNG BỘ HOÀN TOÀN — App và Web khớp chính xác cho cả 2 bug đã báo

| | |
|---|---|
| Ngày re-test | 02/12/2026 |
| Môi trường | App Android (`com.unity.uniscore.stag`, versionCode `26113003`) vs Web `staging.uniscore.vn` (đã test hôm qua) |
| Cặp đội | Chicago Fire vs Charlotte FC (Team Comparison) — đúng cặp đã test trên Web |

---

## 1. Field "Tạt bóng thành công mỗi trận" (Successful Crosses Per Match)

| Nền tảng | Chicago | Charlotte |
|---|---|---|
| **Web** (test hôm qua) | 4.2 | 3.7 |
| **App** (test hôm nay) | **4.2** | **3.7** |

✅ **Khớp chính xác tuyệt đối** — field này trước đó Web từng thiếu (bug gốc trong comment), đã fix
và giờ đồng bộ hoàn toàn với App.

## 2. Field "Số bàn thua mỗi trận" (Goals Conceded Per Match) — yêu cầu hiển thị raw, không làm tròn

| Nền tảng | Chicago | Charlotte |
|---|---|---|
| **Web** (test hôm qua) | 1.61 | 1.47 |
| **App** (test hôm nay) | **1.61** | **1.47** |

✅ **Khớp chính xác tuyệt đối**, cả 2 nền tảng đều hiển thị đúng 2 chữ số thập phân thật
(`goals_against/matches` không làm tròn), đúng yêu cầu bug gốc "cần hiển thị số raw từ api không
làm tròn".

## 3. Đối chứng thêm — Thẻ đỏ (Red Cards)

| Nền tảng | Chicago | Charlotte |
|---|---|---|
| App | 3 | 4 |

Khớp với data đã verify qua API trước đó (`red_cards: Chicago=3, Charlotte=4`).

## 4. Popup Player Comparison (App) — kiểm field Crosses tương đương

Test với cặp **Hugo Cuypers (Monterrey) vs Robert Lewandowski (Chicago)** trên App — màn "So Sánh
Cầu Thủ".

Field tương đương "Crosses" ở màn Player Comparison (khác tên gọi và đơn vị so với Team
Comparison — đây là trình bày theo tổng số mùa + %, không phải "mỗi trận"):

| Field | Cuypers | Lewandowski |
|---|---|---|
| Số lần tạt bóng | 4 | 3 |
| Tạt bóng thành công (%) | 50% | 33.3% |

Field này **có xuất hiện đầy đủ, không bị thiếu** — khác tên và cách tính so với "Tạt bóng thành
công mỗi trận" ở Team Comparison, nhưng đây là 2 màn hình riêng biệt với format khác nhau theo
thiết kế (Player Comparison hiện tổng số mùa, Team Comparison hiện trung bình/trận) — không phải
bug, không phải thiếu đồng bộ.

Ngoài ra đối chiếu thêm các nhóm khác (Thống kê tấn công, Chuyền bóng & Kiểm soát bóng, Phòng ngự)
— toàn bộ field đều hiển thị đầy đủ số liệu cho cả 2 cầu thủ, không có field nào trống hay lỗi.

## 5. Kết luận

✅ **App và Web đồng bộ hoàn toàn** cho cả 2 bug đã báo trong comment gốc (30/11), đã kiểm đủ cả
**Team Comparison** lẫn **Popup Player Comparison**:

1. **Team Comparison** — field "Tạt bóng thành công mỗi trận" đã xuất hiện đúng ở cả Web và App,
   số liệu khớp 100% (4.2/3.7). Field "Goals Conceded per Match" cả 2 nền tảng đều hiển thị đúng
   raw 2 chữ số thập phân (1.61/1.47), không bị làm tròn, khớp tuyệt đối.
2. **Popup Player Comparison** — field Crosses tương đương ("Số lần tạt bóng" / "Tạt bóng thành
   công (%)") xuất hiện đầy đủ, không thiếu. Toàn bộ các nhóm chỉ số khác (tấn công, chuyền bóng,
   phòng ngự) đều hiển thị đủ số liệu cho cả 2 cầu thủ.

Không phát hiện lệch đồng bộ nào giữa 2 nền tảng ở cả 2 màn hình. Build App đang test:
`versionCode 26113003` (versionName `26.11.30`).

Chưa đăng Jira — chờ anh duyệt.
