# Thiết kế: KeToanHKD — phần mềm nội bộ làm sổ sách & khai thuế cho hộ kinh doanh

Ngày: 2026-12-20 · Trạng thái: chờ duyệt

## 1. Mục đích

Công ty dịch vụ kế toán cần một web app **nội bộ** để nhân viên làm sổ sách và chuẩn bị tờ khai thuế cho **nhiều hộ kinh doanh (HKD) khách hàng**, và tự động email nhắc khách gửi chứng từ mỗi quý.

Tham khảo chức năng từ một sản phẩm khai thuế HKD trên thị trường (tự lập sổ/tờ khai từ hóa đơn và sao kê, lịch hạn nộp), nhưng đây là sản phẩm riêng: **không dùng tên, logo, giao diện, nội dung của sản phẩm đó**.

**Thành công khi:** nhân viên mở app là thấy ngay khách nào sắp đến hạn và đang ở bước nào; nhập chứng từ nhanh (tự đọc file thay vì gõ tay); xuất được sổ và tờ khai; khách được nhắc gửi chứng từ đúng lịch mà không ai phải nhớ.

## 2. Mục tiêu / Ngoài phạm vi / Điều phải tránh

**Mục tiêu (bản đầu)**
- Quản lý danh sách khách hàng HKD, phân công nhân viên phụ trách.
- Nhập hóa đơn (mua vào, bán ra) bằng: Excel, XML, PDF (tự đọc), nhập tay.
- Nhập sao kê ngân hàng (Excel), phân loại giao dịch theo quy tắc, nhân viên duyệt.
- Tự tính sổ sách và số liệu tờ khai theo kỳ (quý), xuất Excel/PDF.
- Theo dõi trạng thái từng khách theo kỳ.
- Email tự động nhắc khách gửi chứng từ theo lịch cố định.

**Ngoài phạm vi**
- Cổng thanh toán, thu phí, bảng giá.
- Mục văn bản luật / cập nhật luật.
- Khách hàng đăng nhập; đăng ký công khai; OTP.
- Tự đăng nhập cổng hóa đơn điện tử / cổng dịch vụ công để kéo dữ liệu.
- Nộp tờ khai thay (app chỉ chuẩn bị; nhân viên nộp bằng công cụ của cơ quan thuế).
- Kho, công nợ.
- Xuất XML tờ khai để nộp — để bản sau, khi có mẫu XML chính xác.

**Điều phải tránh (thất bại dù "chạy được")**
- Số liệu sổ/tờ khai sai mà không ai phát hiện → mọi dữ liệu tự đọc (PDF, Excel, phân loại sao kê) phải qua bước **nhân viên kiểm tra/duyệt** trước khi vào sổ.
- Khách đã gửi chứng từ mà vẫn bị nhắc.
- Nhân viên thấy hoặc sửa khách không được giao.
- Giống sản phẩm tham khảo đến mức bị coi là sao chép.

## 3. Người dùng & phân quyền

| Vai trò | Quyền |
|---|---|
| Quản trị | Mọi quyền: thêm/sửa/khóa/xóa nhân viên (chỉ xóa được người chưa có dữ liệu; chuyển khách hàng loạt sang người khác), khóa sổ / mở lại kỳ, thêm khách, giao khách cho nhân viên, sửa mẫu email, sửa quy tắc phân loại dùng chung, xem nhật ký email. |
| Nhân viên | Chỉ thấy và làm việc trên khách được giao. |

Đăng nhập bằng email + mật khẩu. Tài khoản do quản trị tạo (không có tự đăng ký). Có chức năng quên mật khẩu qua email.

## 4. Màn hình & luồng chính

**4.1 Danh sách khách hàng (màn hình chính)**
```
Khách hàng          MST         Kỳ        Còn   Chứng từ   Trạng thái   Phụ trách
Tạp hóa Minh Anh    8xxxxxxxxx  Q4/2026   43n   Đã nhận    Đang làm     Lan
Quán cà phê Gió     8xxxxxxxxx  Q4/2026   43n   Chưa nhận  Chưa làm     Hùng
```
Lọc theo kỳ, trạng thái, nhân viên; tìm theo tên/MST. "Còn" = số ngày đến hạn nộp của kỳ.

**4.2 Hồ sơ khách hàng** — các tab:
- *Thông tin:* tên hộ, MST, chủ hộ, địa chỉ, ngành nghề, email nhận nhắc (một hoặc nhiều), số điện thoại, nhân viên phụ trách, các thông số thuế (xem mục 6).
- *Hóa đơn:* danh sách theo kỳ, tách mua vào / bán ra; nút Nhập Excel / Tải XML / Tải PDF / Thêm thủ công.
- *Sao kê:* tải file, danh sách giao dịch với phân loại gợi ý, duyệt từng dòng hoặc hàng loạt.
- *Sổ sách & tờ khai:* chọn kỳ → xem số liệu → xuất Excel/PDF.
- *Kỳ & nhắc việc:* trạng thái theo từng kỳ, nút "Đã nhận chứng từ", lịch sử email đã gửi.

**4.3 Trạng thái theo kỳ** (mỗi khách × mỗi kỳ khai của khách đó: tháng, quý hoặc năm; email nhắc vẫn theo lịch quý ở mục 7):
`Chưa nhận chứng từ → Đã nhận chứng từ → Đang làm → Đã xong (đã nộp)`.
Nhân viên chuyển trạng thái thủ công đến "Đang làm"; chỉ **quản trị** chuyển sang "Đã xong" (khóa sổ). Ghi lại người và thời điểm.

**Khóa kỳ đã xong** *(quyết định của người thiết kế)*: khi kỳ ở trạng thái "Đã xong", mọi chứng từ và số liệu của kỳ đó bị khóa, không sửa được. Chỉ quản trị mở lại kỳ, phải ghi lý do; việc mở lại và các thay đổi sau đó được ghi nhật ký. Màn hình **Khóa sổ** (quản trị) liệt kê mọi khách theo kỳ, khóa hoặc mở lại hàng loạt (mở lại về "Đang làm", bắt buộc lý do).

## 5. Nhập chứng từ

**5.1 Hóa đơn — trường dữ liệu** (dùng chung cho mọi cách nhập):
loại (mua vào / bán ra), ký hiệu mẫu, ký hiệu hóa đơn, số hóa đơn, ngày lập, tên + MST + địa chỉ người bán, tên + MST người mua, các dòng hàng (tên hàng, đơn vị, số lượng, đơn giá, thành tiền, thuế suất, tiền thuế), tổng tiền hàng, tổng thuế, tổng thanh toán, ghi chú, file gốc đính kèm.

**5.2 Các cách nhập**
- **Excel:** theo file mẫu app cung cấp (tải về từ app); đồng thời nhận file "bảng kê hóa đơn" xuất từ cổng hóa đơn điện tử. Sau khi đọc, hiện bảng xem trước: dòng lỗi được đánh dấu, nhân viên sửa hoặc bỏ trước khi lưu.
- **XML:** đọc theo định dạng XML hóa đơn điện tử chuẩn của cơ quan thuế. Tải lên nhiều file một lần.
- **PDF:** gửi file cho mô hình AI để tách các trường ở 5.1 → hiện form đã điền sẵn cạnh bản xem PDF → nhân viên kiểm tra, sửa, lưu. Không bao giờ tự lưu thẳng.
- **Nhập tay:** form đủ các trường 5.1, thêm/xóa dòng hàng, tự cộng tổng.

**Dòng hàng không bắt buộc** *(quyết định của người thiết kế)*: bảng kê từ cổng hóa đơn chỉ có số tổng, nên hóa đơn hợp lệ khi có đủ thông tin đầu hóa đơn và các số tổng; dòng hàng có thì lưu (XML, PDF, nhập tay), không có thì thôi. Kiểm tra: nếu có dòng hàng thì tổng dòng phải khớp số tổng.

**5.3 Chống trùng:** hóa đơn trùng (cùng MST người bán + ký hiệu + số) với hóa đơn đã có của khách đó → cảnh báo, không lưu trùng.

**5.4 Sao kê ngân hàng**
- Tải file Excel/CSV sao kê. Các ngân hàng có định dạng khác nhau → bước **ghép cột** (cột nào là ngày, nội dung, tiền vào, tiền ra); app nhớ cách ghép theo ngân hàng/khách cho lần sau.
- **Phân loại theo quy tắc**: quy tắc dạng "nội dung chứa X → loại Y" (ví dụ doanh thu bán hàng, chi mua hàng, chi phí khác, rút tiền cá nhân…). Có quy tắc dùng chung và quy tắc riêng từng khách. Không dùng AI ở bước này.
- Nhân viên duyệt / sửa phân loại; chỉ giao dịch đã duyệt mới vào sổ.
- **Nút "Đưa vào sổ doanh thu"** trên từng giao dịch tiền vào (và chọn hàng loạt): bật thì giao dịch được ghi vào sổ doanh thu như một khoản doanh thu (kèm nhóm ngành), tắt thì chỉ dùng để đối chiếu và lập sổ tiền. **Mặc định tắt.** Doanh thu ghi vào sổ = hóa đơn bán ra + giao dịch sao kê đã bật nút.
- **Cảnh báo trùng** *(quyết định của người thiết kế)*: khi bật nút cho một giao dịch có số tiền và ngày (±3 ngày) khớp với một hóa đơn bán ra của khách đó, app cảnh báo "có thể đã có hóa đơn" nhưng vẫn cho bật nếu nhân viên xác nhận.
- Sao kê cũng là nguồn cho **sổ chi tiết tiền (S2e-HKD)**: mọi giao dịch đã duyệt đều vào S2e, bất kể nút trên.

## 6. Sổ sách & tờ khai

**Mẫu tham chiếu:** [docs/specs/quy-dinh-thue-hkd-2026.md](../../specs/quy-dinh-thue-hkd-2026.md) và file Excel mẫu thử [docs/specs/mau-test-so-to-khai-HKD-Q4-2026.xlsx](../../specs/mau-test-so-to-khai-HKD-Q4-2026.xlsx). Sheet `KetQua` của file này là **bộ kiểm thử chấp nhận**: nhập sheet `ChungTu` vào app phải ra đúng các số đó.

**Hồ sơ thuế của khách** (bổ sung vào tab Thông tin): phương pháp TNCN (không nộp / tỷ lệ % / thu nhập), kỳ khai (tháng / quý / năm), một hoặc nhiều nhóm ngành, số dư đầu kỳ (tiền mặt, từng tài khoản ngân hàng, hàng tồn), doanh thu và thuế đã kê khai các kỳ trước trong năm (khi bắt đầu dùng app giữa năm).

**Sổ theo nhóm hộ** (Thông tư 152/2025/TT-BTC):

| Nhóm | Sổ |
|---|---|
| Dưới ngưỡng | S1a-HKD |
| Tỷ lệ % (GTGT + TNCN) | S2a-HKD |
| TNCN theo thu nhập | S2b, S2c, S2d (theo từng mặt hàng, giá xuất bình quân cả kỳ), S2e-HKD |
| Có thuế khác | thêm S3a-HKD |

Muốn có S2c và S2d, mọi chứng từ chi phải có **khoản mục chi phí a–f**, còn hóa đơn mua hàng hóa phải có **mặt hàng và số lượng**.

**Tờ khai:** 01/CNKD (tháng/quý) và 01/TKN-CNKD (năm), xuất Excel/PDF. Bố cục hiện tại là mô phỏng: phải thay bằng mẫu gốc trước khi dùng thật.

**Tham số thuế** (ngưỡng, tỷ lệ % theo nhóm ngành, bậc thuế suất PP thu nhập, mức giảm GTGT) lưu ở **bảng tham số có ngày hiệu lực**, quản trị sửa được, không viết cứng trong mã. Phần tính thuế là một module riêng, có kiểm thử theo file mẫu.

**Các giả định đang mở** (ngưỡng 1 tỷ, cách trừ ngưỡng lũy kế, phân bổ ngưỡng nhiều nhóm ngành, tỷ lệ ăn uống, giảm 20%): lấy theo file mẫu, chờ bên dùng xác minh. Đổi giả định thì chỉ đổi tham số hoặc module tính thuế.

## 7. Email nhắc khách

**Lịch cố định mỗi quý** (giờ Việt Nam, gửi khoảng 8:00 sáng):

| Ngày | Email |
|---|---|
| Ngày cuối quý (31/3, 30/6, 30/9, 31/12) | Gửi lần đầu |
| Mùng 5 tháng kế tiếp | Nhắc lần 1 |
| Mùng 10 | Nhắc lần 2 |
| Mùng 15 | Nhắc lần 3 |

Gửi cả thứ Bảy, Chủ nhật, ngày lễ.

**Quy tắc**
- Chỉ gửi cho khách đang hoạt động, có email, và kỳ đó **chưa** ở trạng thái "Đã nhận chứng từ" trở đi. Nhân viên đánh dấu đã nhận → các lần nhắc còn lại tự dừng.
- Mỗi (khách, kỳ, lần gửi) chỉ gửi **một lần**, kể cả khi bộ hẹn giờ chạy lại (chống gửi trùng).
- Nếu hệ thống ngừng vào đúng ngày, lần chạy sau **không** gửi bù lần đã lỡ (tránh dồn nhiều email một lúc); ghi nhận vào nhật ký.
- Quản trị bật/tắt nhắc cho từng khách.

**Nội dung:** mẫu chung, quản trị sửa được (tiêu đề + thân). Biến: tên khách, MST, kỳ (ví dụ "Quý 4/2026"), lần nhắc, hạn gửi chứng từ, danh sách chứng từ cần gửi, thông tin liên hệ nhân viên phụ trách. Có thể có mẫu riêng cho lần đầu và các lần nhắc.

**Gửi:** qua SMTP từ hộp thư của công ty (Gmail/Google Workspace hoặc dịch vụ email khác). Nhật ký: người nhận, thời điểm, mẫu, kết quả (thành công/lỗi).

## 8. Các cách xây dựng đã cân nhắc

| Cách | Đánh đổi | Kết luận |
|---|---|---|
| A. Next.js + Postgres trên Vercel | Nhanh, có lịch chạy sẵn; dữ liệu ở máy chủ nước ngoài (gần nhất Singapore) | Chạy được |
| B. Cùng mã, đóng gói Docker trên máy chủ tại Việt Nam | Dữ liệu trong nước; tự lo vận hành | Chạy được |
| C. Tách backend riêng (Laravel/.NET) + giao diện riêng | Công gấp đôi, không lợi ích gì cho app nội bộ cỡ này | Loại |

**Đã chọn:** viết mã chạy được cả A và B — Next.js (App Router) + Postgres; email qua SMTP; việc gửi nhắc là một endpoint bảo vệ bằng khóa bí mật, gọi được từ bất kỳ bộ hẹn giờ nào (Vercel Schedules hoặc cron trên máy chủ). Đọc PDF qua một cổng AI cho phép đổi mô hình. Nơi đặt máy chủ chốt khi triển khai.

## 9. Ràng buộc

- Giao diện tiếng Việt, dùng trên máy tính để bàn; không cần tối ưu điện thoại ở bản đầu.
- Tiền tệ VND, số nguyên đồng; định dạng ngày dd/mm/yyyy; múi giờ Asia/Ho_Chi_Minh.
- Dữ liệu có thông tin cá nhân chủ hộ → mật khẩu băm, kết nối https, phân quyền chặt theo nhân viên được giao, file gốc lưu riêng tư.
- Gửi PDF hóa đơn tới dịch vụ AI bên ngoài: bên dùng đã đồng ý.

## 10. Để lại cho người xây dựng

- Thư viện UI, ORM, thư viện đọc Excel/PDF/XML, cách lưu file.
- Cấu trúc bảng dữ liệu chi tiết.
- Mô hình AI cụ thể cho đọc PDF.
- Bố cục và kiểu dáng giao diện (miễn khác sản phẩm tham khảo).
