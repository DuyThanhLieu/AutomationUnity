# UOB-690 — [API][Popup Player] Bản đồ ném rổ

## Kết quả UAT: ✅ PASS

| | |
|---|---|
| Ngày UAT | 26/11/2026 |
| Trạng thái ticket | UAT (SMOKE TEST) |
| Môi trường | **production** (`api.uni-score.com`) + đối chứng staging |
| Phạm vi | 26 trận NBA đã kết thúc (22–25/11), **538 lượt cầu thủ có ném** |
| Playwright | staging 10/10 · production 14/14 |

---

## 1. Bug gốc đã hết hẳn

Ticket báo: *Doncic 9/18 — shotmap chỉ hiện 17 cú (8/17), thiếu 1 cú 2 điểm trúng Q2 05:23; API loại nhầm vì toạ độ nằm sau rổ.*

Quét 26 trận trên production:

```
khớp 535  |  lệch số 0  |  data=null 3
```

**Không còn một trường hợp nào shotmap thiếu cú ném so với thống kê.** Đây đúng là lỗi ticket mô tả, và nó đã được sửa.

`dropped = 0` ở mọi trận; tổng `attempted`/`made` cộng từ 9 vùng sân khớp đúng `field_goals` ở cả hai đội.

## 2. Production khớp staging từng con số

Chạy cùng bộ 26 trận trên hai host:

| Host | Khớp | Lệch số | data=null |
|---|---|---|---|
| `api.uni-score.com` (prod) | 535 | 0 | 3 |
| `opta-api.uniscore.vn` (staging) | 535 | 0 | 3 |

Giống hệt nhau, kể cả danh sách 3 ca null. Bản lên prod đúng bằng bản đã nghiệm thu trên staging.

## 3. Hai hiện tượng gặp khi test — đều KHÔNG phải bug của ticket này

### 3.1 Lệch trên trận đang diễn ra — dữ liệu live, tự khớp khi kết thúc

Lần chạy đầu (25/11, trận còn `inprogress`):

```
Jonathan Kuminga: shotmap 3/9  ≠ stats 3/8
```

Kiểm lại sau khi trận `finished`:

```
Jonathan Kuminga: shotmap 3/8  = stats 3/8   ✅
```

Trong lúc trận chạy, shotmap và box score cập nhật không cùng nhịp. Cú ném thừa nằm ở Q4 clock `00:00`. Khi chốt trận thì tự khớp. **Chỉ nên nghiệm thu trên trận đã kết thúc.**

### 3.2 Ba ca `data: null` — thiếu ở endpoint cầu thủ, KHÔNG mất dữ liệu

| Trận | Cầu thủ | Stats | Phút |
|---|---|---|---|
| `ykcv4zx293q5v5u` | Hannes Steinbach | 1/2 | 4 |
| `b1ta1ixgx6qovff` | Hannes Steinbach | 1/1 | 8 |
| `cq0afmx3s48pw78` | Baba Miller | 1/1 | 5 |

`GET /players/{id}/shotmap` trả `data: null` dù box score ghi có ném.

**Nhưng dữ liệu không mất.** Tổng mức đội vẫn khớp tuyệt đối với lineups:

| Trận | lineups (đội có cầu thủ đó) | team-shotmap |
|---|---|---|
| `ykcv4zx293q5v5u` | 37/92 | 37/92 ✅ |
| `b1ta1ixgx6qovff` | 36/87 | 36/87 ✅ |
| `cq0afmx3s48pw78` | 46/94 | 46/94 ✅ |

Cú ném **có** trong shotmap mức đội; chỉ endpoint theo cầu thủ không trả về. `dropped = 0` nên không phải API loại bỏ — khác hẳn cơ chế của bug gốc.

Cả ba đều là cầu thủ dự bị vào sân rất ngắn (4–8 phút). Hiện tượng **có trên cả staging lẫn production**, không phải do bản deploy prod.

→ Nên tách ticket riêng, không chặn UOB-690.

## 4. Case đã chạy

| ID | Case | Prod | Staging |
|---|---|---|---|
| SM-01 | Shotmap mỗi cầu thủ khớp stats | ✅ 6/6 trận | ✅ 4/4 trận |
| SM-02 | `dropped = 0`, areas khớp `field_goals` | ✅ | ✅ |
| SM-03 | Mỗi cú đủ `x, y, made, period, clock` | ✅ | ✅ |
| SM-04 | Tổng Q1–Q4 = ALL | ✅ | ✅ |

Spec: `tests/standard/2026-Q4-task-uob690-player-shotmap/01-player-shotmap.spec.ts`
(đã thêm biến `UOB690_HOST`, `UOB690_EVENTS` để chạy được cả hai môi trường)

```bash
UOB690_HOST=https://api.uni-score.com \
UOB690_EVENTS='sybad7xe2e88vhq,6hqacax06607vme,ykcv4zx293oxv5u,a8qv35x048c4w1c,54cvb3xw391zrp4,q69zr9xw810owee' \
npx playwright test tests/standard/2026-Q4-task-uob690-player-shotmap/
```

## 5. Kết luận

✅ **UOB-690 PASS trên production** — bug loại nhầm cú ném đã được sửa, 0/538 trường hợp tái phát, prod khớp staging từng con số.

Hai điểm ghi nhận ngoài phạm vi: lệch tạm thời trên trận live (tự khớp khi chốt trận), và 3 ca `data: null` ở cầu thủ dự bị vào sân ngắn (dữ liệu vẫn đủ ở mức đội).
