# Quy định thuế & sổ kế toán hộ kinh doanh — tóm tắt dùng cho phần mềm

Tra cứu ngày 20/12/2026 từ **nguồn thứ cấp** (luatvietnam, thuehkd, misaeshop, hocketoanthue, meinvoice, xcyber). **Chưa đối chiếu văn bản gốc** — các mục đánh dấu ⚠ phải xác minh trước khi dùng thật.

File mẫu kèm theo: [mau-test-so-to-khai-HKD-Q4-2026.xlsx](mau-test-so-to-khai-HKD-Q4-2026.xlsx) (tạo lại bằng `python scripts/tao-mau-test-so-to-khai.py <đường dẫn xlsx>`).

## Căn cứ

| Văn bản | Nội dung dùng |
|---|---|
| Thông tư 152/2025/TT-BTC (31/12/2025, hiệu lực 01/01/2026, thay TT 88/2021) | Chế độ kế toán HKD, mẫu sổ S1a, S2a–S2e, S3a-HKD |
| Nghị quyết 198/2025/QH15 | Bỏ thuế khoán từ 01/01/2026 |
| Luật Thuế TNCN 109/2025/QH15; Luật Thuế GTGT 48/2024/QH15 Điều 12 | Phương pháp, tỷ lệ |
| Nghị định 68/2026/NĐ-CP, sửa bởi NĐ 141/2026/NĐ-CP | Ngưỡng doanh thu không chịu thuế ⚠ |
| Nghị định 174/2025/NĐ-CP | Giảm 20% mức tỷ lệ % GTGT đến 31/12/2026 (có loại trừ) |
| Thông tư 18/2026 hoặc 50/2026/TT-BTC ⚠ | Mẫu tờ khai 01/CNKD, 01/TKN-CNKD |

## Phân nhóm hộ → sổ → tờ khai

| Doanh thu năm | GTGT | TNCN | Sổ (TT 152) | Tờ khai, kỳ |
|---|---|---|---|---|
| ≤ ngưỡng (1 tỷ ⚠) | Không | Không | S1a-HKD | 01/TKN-CNKD, năm (hạn 31/01 ⚠ hoặc 20/01) |
| > 1 tỷ – 3 tỷ | % DT | Chọn: (DT − ngưỡng) × % ngành, **hoặc** (DT − CP) × 15% | S2a (PP tỷ lệ) hoặc S2b–S2e (PP thu nhập) | 01/CNKD, quý |
| > 3 tỷ – 50 tỷ | % DT | (DT − CP) × 17% bắt buộc | S2b–S2e | 01/CNKD, quý ⚠ (một nguồn ghi tháng); quyết toán 02/CNKD-TNCN-QTT |
| > 50 tỷ | % DT | (DT − CP) × 20% bắt buộc | S2b–S2e | 01/CNKD, tháng |

Có hoạt động chịu thuế khác (TTĐB, tài nguyên, BVMT, SDĐ…) → thêm S3a-HKD.
Hạn nộp: quý = ngày cuối tháng đầu quý sau; tháng = ngày 20 tháng sau.

## Tỷ lệ % theo nhóm ngành

| Nhóm | GTGT | TNCN (PP tỷ lệ) |
|---|---|---|
| Phân phối, cung cấp hàng hóa | 1% | 0,5% |
| Dịch vụ, xây dựng không bao thầu NVL | 5% | 2% |
| Cho thuê tài sản, đại lý BH, xổ số, đa cấp | 5% | 5% |
| Sản xuất, vận tải, DV gắn với hàng hóa, XD có bao thầu NVL (gồm ăn uống ⚠) | 3% | 1,5% |
| Nội dung thông tin số ⚠ | 5% | 5% |
| Khác | 2% | 1% |

## Điểm cần xác minh ⚠ (giả định đang dùng trong file mẫu)

1. Ngưỡng 1 tỷ hay 500 triệu → đang dùng **1 tỷ**.
2. Bố cục và mã chỉ tiêu tờ khai 01/CNKD, 01/TKN-CNKD → **mô phỏng**, phải thay bằng mẫu gốc.
3. PP tỷ lệ: TNCN tính trên phần doanh thu vượt ngưỡng → đang **tính lũy kế năm, trừ số đã kê khai các quý trước**.
4. Hộ nhiều nhóm ngành: ngưỡng phân bổ **theo tỷ trọng doanh thu** từng nhóm.
5. Ăn uống: 3% + 1,5% (một nguồn ghi 5% + 2%).
6. PP thu nhập theo quý: tạm tính (DT quý − CP quý) × thuế suất; chi phí mua vào lấy **giá đã gồm GTGT**.
7. Giảm GTGT 20%: áp dụng theo nhóm (thực tế loại trừ theo mặt hàng).
8. S1a-HKD: 3 cột hay 4 cột (có STT).

## Hệ quả cho thiết kế phần mềm

- Phải hỗ trợ **cả hai phương pháp** TNCN và **cả kỳ tháng lẫn quý** → hồ sơ khách cần trường: phương pháp TNCN, kỳ khai, nhóm ngành (có thể nhiều nhóm), số dư đầu kỳ (tiền, hàng tồn).
- PP tỷ lệ cần **doanh thu lũy kế năm** và **thuế đã kê khai các kỳ trước**.
- PP thu nhập cần phân loại **khoản mục chi phí a–f** cho mọi chứng từ chi, **sổ tiền** (tiền mặt/từng ngân hàng) và **sổ hàng tồn** theo từng mặt hàng (đơn giá xuất bình quân cả kỳ).
- Toàn bộ tỷ lệ, ngưỡng, bậc thuế suất, mức giảm để ở **bảng tham số có hiệu lực theo thời gian**, không viết cứng trong mã.
