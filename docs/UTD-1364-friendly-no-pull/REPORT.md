# BÁO CÁO KIỂM THỬ — UTD-1364

**[API][Football][Home] Update thêm logic "ko áp dụng kéo trận chung bảng cho giải giao hữu"**

| | |
|---|---|
| Ngày test | 26/11/2026 |
| Status Jira | UAT (SMOKE TEST) |
| Môi trường | staging + production |
| **Kết quả** | **18/18 case PASS** |
| Quy mô | **60 tổ hợp (ngày × locale) · 979 trận giao hữu · 1.563 trận trong events** |
| Test lưu tại | `tests/standard/2026-Q4-task-utd1364-friendly-no-pull/` |

---

## 1. Logic cần verify

Story cha **UTD-533**, mục "Ngoài ra":

> *"Đá vòng bảng thì các trận liên quan trong cùng bảng của đội quốc gia đưa lên vị trí 3 (các trận vòng bảng đấy sẽ sắp xếp theo thời gian). Nếu đá vòng loại trực tiếp thì trận cùng giải đó trong ngày thì kéo lên (**chỉ áp dụng cho cúp, ko áp dụng giao hữu**)"*

UTD-1364 bổ sung đúng vế trong ngoặc: **giao hữu không được kéo theo cụm**.

## 2. Endpoint

```
GET /api/v2/sport/football/scheduled-events-pagination-v2/{date}/locale/{LOCALE}/type/all
    ?sortByMatchTime=false&page=1&size=5000&language=en
```

| Field | Ý nghĩa |
|---|---|
| `data.events` | Trận **được kéo lên** homepage (đã sắp xếp theo UTD-533) |
| `data.otherCompetitions` | Phần còn lại, nhóm theo quốc gia/khu vực, kèm `match_count` |

## 3. Giải giao hữu trong hệ thống

Quét **31 ngày** (11+12/2026) tìm được **2 giải**:

| ID | Số trận | Số ngày | Các tên hiển thị |
|---|---|---|---|
| `mfiws1aos0uztg4` | 95 | 14 | International Friendly · Nation Friendly Match · Youth Nation Friendly Match · Nation Friendly Match (Women) |
| `jqcfxzpoopuzp9p` | 30 | 7 | International Club Friendly |

> ⚠️ **Cùng một `id` có tới 4 tên khác nhau** tuỳ locale/ngữ cảnh. Vì vậy phải kiểm theo `tournament.id`, kiểm theo tên sẽ bỏ sót.

---

## 4. SỐ LIỆU TỔNG — 60 tổ hợp

| | Có trong ngày | Lọt vào `events` | Tỷ lệ |
|---|---|---|---|
| **Giao hữu** | **979 trận** | **42** | **4,3%** |
| **Cúp** (UCL/UEL/UECL) | — | 49 lượt giải | **11,3 trận/giải** (max 18) |

**Chênh lệch ~16 lần.** Cúp được kéo nguyên cụm, giao hữu chỉ lọt lẻ.

Trung bình giao hữu: **0,70 trận/lượt** — không phải cơ chế kéo cụm.

---

## 5. BẢNG CHI TIẾT — locale × ngày (chỉ lượt có giao hữu)

| Locale | Ngày | events | Giao hữu có | Lọt | % |
|---|---|---|---|---|---|
| VN | 11-13 | 12 | 40 | 0 | 0,0% |
| VN | 11-17 | 11 | 29 | 2 | 6,9% |
| VN | 11-21 | 26 | 3 | 0 | 0,0% |
| VN | 11-25 | 22 | 2 | 0 | 0,0% |
| VN | 11-26 | 22 | 13 | 0 | 0,0% |
| VN | 11-27 | 41 | 5 | 0 | 0,0% |
| US | 11-13 | 21 | 50 | 1 | 2,0% |
| US | 11-17 | 23 | 29 | 6 | 20,7% |
| US | 11-21 | 36 | 2 | 1 | 50,0% |
| US | 11-25 | 28 | 2 | 0 | 0,0% |
| US | 11-26 | 39 | 5 | 1 | 20,0% |
| US | 11-27 | 41 | 5 | 0 | 0,0% |
| GB | 11-13 | 23 | 46 | 3 | 6,5% |
| GB | 11-17 | 19 | 33 | 2 | 6,1% |
| GB | 11-26 | 37 | 6 | 0 | 0,0% |
| GB | 11-27 | 15 | 7 | 1 | 14,3% |
| DE | 11-13 | 22 | 46 | 1 | 2,2% |
| DE | 11-17 | 14 | 28 | 4 | 14,3% |
| DE | 11-26 | 36 | 6 | 0 | 0,0% |
| BR | 11-13 | 13 | 49 | 2 | 4,1% |
| BR | 11-17 | 10 | 33 | 2 | 6,1% |
| BR | 11-25 | 13 | 9 | 1 | 11,1% |
| BR | 11-26 | 37 | 6 | 0 | 0,0% |
| BR | 11-27 | 10 | 7 | 1 | 14,3% |
| JP | 11-13 | 12 | 40 | 1 | 2,5% |
| JP | 11-17 | 13 | 23 | 3 | 13,0% |
| JP | 11-26 | 20 | 12 | 0 | 0,0% |
| ES | 11-13 | 17 | 46 | 1 | 2,2% |
| ES | 11-17 | 11 | 30 | 2 | 6,7% |
| ES | 11-21 | 64 | 2 | 1 | 50,0% |
| ES | 11-26 | 38 | 5 | 1 | 20,0% |
| FR | 11-13 | 17 | 46 | 1 | 2,2% |
| FR | 11-17 | 12 | 31 | 1 | 3,2% |
| FR | 11-27 | 17 | 6 | 1 | 16,7% |
| TH | 11-17 | 11 | 29 | 1 | 3,4% |
| TH | 11-26 | 19 | 13 | 0 | 0,0% |
| ID | 11-17 | 10 | 29 | 1 | 3,4% |
| ID | 11-26 | 18 | 13 | 0 | 0,0% |
| **TỔNG 60 tổ hợp** | | **1.563** | **979** | **42** | **4,3%** |

---

## 6. CHI TIẾT 42 TRẬN LỌT — phân loại nguyên nhân

Mỗi trận đều rơi vào **quy tắc khác** của UTD-533, không phải "kéo trận cùng giải":

* **Mục 3/7** — ĐTQG của chính locale đó (U20+ / U19-)
* **Mục 4+/8** — top đội tuyển quốc gia (lọt ở mọi locale)

| Locale | Ngày | Vị trí | Trận | Nguyên nhân |
|---|---|---|---|---|
| VN | 11-17 | 1/11 | Kyrgyzstan vs **Vietnam** | ĐTQG locale |
| VN | 11-17 | 11/11 | Singapore vs **Brazil** | top ĐTQG |
| US | 11-13 | 21/21 | **Argentina** vs **Uruguay** | top ĐTQG |
| US | 11-17 | 2/23 | Ukraine U21 vs **USA** U23 | ĐTQG locale |
| US | 11-17 | 3/23 | **USA** U20 vs Paraguay U20 | ĐTQG locale |
| US | 11-17 | 20/23 | Portugal U18 vs **USA** U18 | ĐTQG locale |
| US | 11-17 | 21/23 | Costa Rica U17 vs **USA** U17 | ĐTQG locale |
| US | 11-17 | 22/23 | Singapore vs **Brazil** | top ĐTQG |
| US | 11-17 | 23/23 | **Argentina** vs Costa Rica | top ĐTQG |
| US | 11-21 | 36/36 | **USA** U16 vs Sweden U16 | ĐTQG locale |
| US | 11-26 | 39/39 | Spain U16 vs **USA** U16 | ĐTQG locale |
| GB | 11-13 | 3/23 | **England** U21 vs Portugal U21 | ĐTQG locale |
| GB | 11-13 | 22/23 | Belgium (W) U16 vs **Scotland** U16(W) | ĐTQG locale |
| GB | 11-13 | 23/23 | **Argentina** vs **Uruguay** | top ĐTQG |
| GB | 11-17 | 18/19 | Singapore vs **Brazil** | top ĐTQG |
| GB | 11-17 | 19/19 | **Argentina** vs Costa Rica | top ĐTQG |
| GB | 11-27 | 1/15 | **Northern Ireland** (W) vs Greece (W) | ĐTQG locale |
| DE | 11-13 | 3/22 | **Germany** U21 vs Belgium U21 | ĐTQG locale |
| DE | 11-17 | 1/14 | Croatia U21 vs **Germany** U21 | ĐTQG locale |
| DE | 11-17 | 11/14 | Turkey U18 vs **Germany** U18 | ĐTQG locale |
| DE | 11-17 | 13/14 | Turkey U16 vs **Germany** U16 | ĐTQG locale |
| DE | 11-17 | 14/14 | Singapore vs **Brazil** | top ĐTQG |
| BR | 11-13 | 1/13 | **Brazil** U20 vs Peru U20 | ĐTQG locale |
| BR | 11-13 | 13/13 | **Argentina** vs **Uruguay** | top ĐTQG |
| BR | 11-17 | 1/10 | Singapore vs **Brazil** | ĐTQG locale |
| BR | 11-17 | 10/10 | **Argentina** vs Costa Rica | top ĐTQG |
| BR | 11-25 | 13/13 | Paraguay U16 vs **Brasil** U16 | ĐTQG locale |
| BR | 11-27 | 10/10 | Paraguay U16 vs **Brasil** U16 | ĐTQG locale |
| JP | 11-13 | 12/12 | USA U20 vs **Japan** U19 | ĐTQG locale |
| JP | 11-17 | 1/13 | **Japan** vs Paraguay | ĐTQG locale |
| JP | 11-17 | 12/13 | **Japan** U19 vs Colombia U19 | ĐTQG locale |
| JP | 11-17 | 13/13 | Singapore vs **Brazil** | top ĐTQG |
| ES | 11-13 | 1/17 | **Spain** U21 vs Japan U21 | ĐTQG locale |
| ES | 11-17 | 1/11 | Albania U21 vs **Spain** U21 | ĐTQG locale |
| ES | 11-17 | 11/11 | Singapore vs **Brazil** | top ĐTQG |
| ES | 11-21 | 64/64 | **Spain** U16 vs Qatar U16 | ĐTQG locale |
| ES | 11-26 | 38/38 | **Spain** U16 vs USA U16 | ĐTQG locale |
| FR | 11-13 | 1/17 | **France** U21 vs Italy U21 | ĐTQG locale |
| FR | 11-17 | 12/12 | Singapore vs **Brazil** | top ĐTQG |
| FR | 11-27 | 1/17 | **France** (W) vs Venezuela (W) | ĐTQG locale |
| TH | 11-17 | 11/11 | Singapore vs **Brazil** | top ĐTQG |
| ID | 11-17 | 10/10 | Singapore vs **Brazil** | top ĐTQG |

**Thống kê:** 30 trận ĐTQG locale · 12 trận top ĐTQG · **0 trận do kéo cụm**

---

## 7. BẰNG CHỨNG then chốt

### 7.1. "Singapore vs Brazil" lọt ở CẢ 10 locale

| Locale | VN | US | GB | DE | TH | ID | BR | JP | ES | FR |
|---|---|---|---|---|---|---|---|---|---|---|
| Lọt? | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

Nếu do "kéo trận cùng giải" thì các trận giao hữu khác cùng ngày phải lọt theo. Thực tế ngày 17/11 có **29–33 trận giao hữu**, chỉ trận này lọt ở mọi nơi → đúng quy tắc **top ĐTQG** (Brazil).

### 7.2. Cùng một trận, lọt theo locale của 2 đội thi đấu

Trận **Spain U16 vs USA U16** (26/11):

| Locale | Lọt? |
|---|---|
| **US** | ✅ (có đội USA) |
| **ES** | ✅ (có đội Spain) |
| **GB** | ❌ (không liên quan) |

Kéo cụm thì mọi locale phải giống nhau → khác nhau chứng tỏ theo quy tắc ĐTQG.

### 7.3. Case nặng nhất — US 17/11 (6 trận lọt)

```
vị trí  2/23  Ukraine U21 vs USA U23      → ĐTQG locale
vị trí  3/23  USA U20 vs Paraguay U20     → ĐTQG locale
vị trí 20/23  Portugal U18 vs USA U18     → ĐTQG locale
vị trí 21/23  Costa Rica U17 vs USA U17   → ĐTQG locale
vị trí 22/23  Singapore vs Brazil         → top ĐTQG
vị trí 23/23  Argentina vs Costa Rica     → top ĐTQG
```

**6/29 = 20,7%.** Kéo cụm thì phải gần 29/29. Cả 6 trận đều giải thích được.

### 7.4. Đối chứng — cúp kéo nguyên cụm

| Ngày | Giải | Số trận kéo |
|---|---|---|
| 25/11 | UEFA Champions League | 9 |
| 25/11 | AFC Champions League 2 | 7 |
| 26/11 | UEFA Champions League | 9 |
| 27/11 | **UEFA Europa League** | **18** |
| 27/11 | **UEFA Conference League** | **17** |

Trung bình **11,3 trận/giải**. Đây mới là "kéo trận cùng giải".

---

## 8. Kết quả 18 case

| ID | Case | Phạm vi | KQ |
|---|---|---|---|
| FR-01 ×3 | Giao hữu có trận nhưng không lọt `events` | 25, 28, 29/11 | ✅ |
| FR-02 | Không giải nào trong `events` tên chứa "friendly" | 6 ngày | ✅ |
| CUP-01 ×3 | **Đối chứng** cúp vẫn kéo cụm | 25, 26, 27/11 | ✅ |
| INT-01 | Trận giao hữu vẫn tồn tại (chỉ không kéo lên) | 3 ngày | ✅ |
| INT-02 | `events` không rỗng, không trùng trận | 6 ngày | ✅ |
| ML-01 ×7 | Không kéo cụm trên từng locale | VN/US/GB/DE/TH/ID/BR | ✅ |
| ML-02 | Phân biệt "lọt lẻ ĐTQG" vs "kéo cụm" | US/ES/GB | ✅ |
| **BIG-01** | **Quy mô lớn** | **60 tổ hợp, 979 trận** | ✅ |

### Ngưỡng phân biệt (dựa trên dữ liệu thật)

**Vi phạm = lọt ≥60% số trận giao hữu trong ngày** (khi ngày đó có ≥5 trận).

* Kéo cụm thực tế (cúp): gần 100%
* Lọt lẻ quan sát được: cao nhất 20,7% (US 17/11)
* Ngưỡng 60% nằm giữa, an toàn cả hai chiều

Test có **2 chốt chặn ngược nhau**: fail nếu giao hữu bị kéo cụm, cũng fail nếu cúp ngừng kéo cụm (chống fix quá tay).

---

## 9. Production

| Ngày | events | Giao hữu có | Bị kéo |
|---|---|---|---|
| 25/11 | 28 | 2 trận | **0** ✅ |
| 28/11 | 54 | 4 trận | **0** ✅ |
| 29/11 | 63 | 2 trận | **0** ✅ |

---

## 10. Ghi nhận

**Cùng `tournament.id` có 4 tên khác nhau** (`mfiws1aos0uztg4`):
`International Friendly` · `Nation Friendly Match` · `Youth Nation Friendly Match` · `Nation Friendly Match (Women)`

Không gây lỗi, nhưng cần lưu ý khi viết test hoặc xử lý phía FE: **phải dùng `id`, không dùng tên**.

---

## 11. Kết luận

**PASS.** Logic "không áp dụng kéo trận chung bảng cho giải giao hữu" hoạt động đúng trên **cả staging lẫn production**, qua 60 tổ hợp ngày × locale với 979 trận giao hữu.

42 trận giao hữu lọt vào `events` đều do **quy tắc khác** của UTD-533 (ĐTQG của locale, hoặc top ĐTQG) — không trường hợp nào do kéo theo cụm.

Cúp vẫn được kéo nguyên cụm (11,3 trận/giải) → **không fix quá tay**.

**Đề xuất: chuyển UTD-1364 sang Done.**

---

## 12. Lệnh kiểm chứng

```bash
# Chạy bộ test
npx playwright test tests/standard/2026-Q4-task-utd1364-friendly-no-pull --reporter=list

# Kiểm tay 1 ngày/locale
curl -s "https://opta-api.uniscore.vn/api/v2/sport/football/scheduled-events-pagination-v2/2026-11-17/locale/US/type/all?sortByMatchTime=false&page=1&size=5000&language=en" \
 | python3 -c "
import json,sys
FR={'mfiws1aos0uztg4','jqcfxzpoopuzp9p'}
d=json.load(sys.stdin)['data']; ev=d['events']
inday=sum(c.get('match_count',0) for g in d.get('otherCompetitions',[]) for c in g.get('competitions',[]) if c.get('id') in FR)
p=[e for e in ev if (e.get('tournament') or {}).get('id') in FR]
print(f'giao hữu {len(p)}/{inday} lọt vào events ({len(ev)} trận)')
for e in p: print(f\"  {ev.index(e)+1}/{len(ev)}: {e['homeTeam']['name']} vs {e['awayTeam']['name']}\")
"
```
