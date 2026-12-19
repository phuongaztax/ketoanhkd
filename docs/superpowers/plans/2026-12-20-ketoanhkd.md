# KeToanHKD Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web app nội bộ để nhân viên công ty kế toán quản lý nhiều hộ kinh doanh: nhập chứng từ, sao kê, lập sổ TT152 và tờ khai, tự email nhắc khách gửi chứng từ.

**Architecture:** Next.js App Router full-stack (server components + server actions + route handlers). Drizzle ORM trên Postgres; chạy local bằng PGlite (Postgres nhúng, file `./data/pglite`) khi không có `DATABASE_URL`, dùng `pg` khi có. Module tính thuế thuần (không I/O) trong `src/lib/tax/`, kiểm thử bằng file Excel mẫu. Gửi email qua SMTP (nodemailer), local không cấu hình SMTP thì ghi ra log. Nhắc việc là route `/api/cron/reminders` bảo vệ bằng `CRON_SECRET`.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, Drizzle ORM + PGlite/pg, bcryptjs, exceljs, fast-xml-parser, AI SDK 7 qua Vercel AI Gateway (đọc PDF), nodemailer, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-20-ketoanhkd-design.md`, `docs/specs/quy-dinh-thue-hkd-2026.md`, `docs/specs/mau-test-so-to-khai-HKD-Q4-2026.xlsx`.

## Global Constraints

- Giao diện tiếng Việt, desktop. Tiền VND số nguyên; ngày dd/mm/yyyy; múi giờ Asia/Ho_Chi_Minh.
- Không dùng tên/logo/giao diện của sản phẩm tham khảo.
- Không đăng ký công khai, không thanh toán, không mục văn bản luật.
- Mọi dữ liệu tự đọc (Excel, XML, PDF, phân loại sao kê) phải qua bước xem/duyệt trước khi vào sổ.
- Nhân viên chỉ thấy khách được giao; quản trị thấy tất cả.
- Tham số thuế lưu DB có `effectiveFrom`, không viết cứng (giá trị khởi tạo = sheet ThamSo).
- Kỳ "Đã xong" khóa mọi ghi; chỉ quản trị mở lại kèm lý do, ghi audit log.
- Email nhắc: ngày cuối quý, mùng 5, 10, 15 tháng kế; ~08:00 giờ VN; mỗi (khách, kỳ quý, lần) gửi một lần; không gửi bù; dừng khi kỳ quý ≥ "Đã nhận chứng từ"; quản trị bật/tắt từng khách.
- Sao kê: nút "Đưa vào sổ doanh thu" mặc định tắt; cảnh báo khi khớp hóa đơn bán ra cùng số tiền, ngày ±3.

## Quyết định của người lập kế hoạch

- Xuất PDF = trang in (print stylesheet) + nút "In / Lưu PDF" của trình duyệt (tránh vấn đề font tiếng Việt khi tạo PDF phía server).
- Sổ tiền S2e: phần tiền mặt lấy từ chứng từ thanh toán tiền mặt; phần mỗi tài khoản ngân hàng lấy từ giao dịch sao kê đã duyệt nếu kỳ đó có sao kê của tài khoản, ngược lại lấy từ chứng từ thanh toán qua tài khoản đó.
- Chi phí S2c chỉ lấy từ chứng từ (sao kê không tạo chi phí).
- Giá xuất kho S2d = bình quân cả kỳ theo từng mặt hàng; nhập từ dòng hàng mua vào, xuất từ dòng hàng bán ra có gắn mặt hàng kho.

## Review Focus

1. File Excel/sao kê có số dạng chuỗi "1.234.567" hoặc ô trống/dòng tổng cuối file → phải đọc đúng số kiểu VN và bỏ dòng không phải giao dịch. (Task 6, 7: test `parseVnNumber`, bỏ dòng thiếu ngày.)
2. Nhập trùng hóa đơn (cùng MST bán + ký hiệu + số) qua hai cách nhập khác nhau → chặn, báo trùng. (Task 6.)
3. Cron chạy 2 lần cùng ngày hoặc chạy trễ sang ngày khác → không gửi trùng, không gửi bù. (Task 9.)
4. Nhân viên mở URL khách không được giao → 404. (Task 4.)
5. Sửa chứng từ của kỳ đã khóa (kể cả qua form gửi thẳng) → từ chối phía server. (Task 5.)

---

### Task 1: Khung dự án

**Files:** `package.json`, `next.config.ts`, `tsconfig.json`, `vitest.config.ts`, `src/app/layout.tsx`, `src/app/globals.css`, `.env.example`, `.gitignore`, `CLAUDE.md`

- [ ] `git init`, scaffold Next.js (TypeScript, Tailwind, App Router, `src/`), thêm vitest; đọc `node_modules/next/dist/docs` cho proxy/server actions trước khi viết code.
- [ ] Verify: `npm run build` thành công; `npx vitest run` chạy (0 test).
- [ ] Commit.

### Task 2: Schema DB, kết nối, seed

**Files:** `src/db/schema.ts`, `src/db/index.ts`, `src/db/seed.ts`, `drizzle.config.ts`, `src/lib/tax/default-params.ts`

**Produces:** `db` (drizzle instance), bảng: `users, sessions, customers, bankAccounts, customerOpenings, periods, documents, documentLines, inventoryItems, bankStatements, bankTransactions, categoryRules, bankMappings, taxParams, emailTemplates, emailLogs, auditLogs, files`. `defaultTaxParams: TaxParams` (giá trị sheet ThamSo).

- [ ] Schema như danh sách trên; `emailLogs` unique `(customerId, periodKey, seq)`; `documents` unique `(customerId, kind, sellerTaxCode, series, number)` với kind sale/purchase.
- [ ] `npm run db:push` tạo bảng trên PGlite; `npm run db:seed` tạo admin `admin@ketoanhkd.local` / `Admin@123`, 1 nhân viên, tham số, mẫu email, quy tắc phân loại mẫu, và 3 khách + chứng từ đọc từ sheet ChungTu của file Excel mẫu.
- [ ] Commit.

### Task 3: Module tính thuế (TDD với file mẫu)

**Files:** `src/lib/tax/types.ts`, `src/lib/tax/engine.ts`, `src/lib/tax/periods.ts`, `tests/tax/engine.test.ts`, `tests/fixtures/load-sample.ts`

**Produces:**
- `periodRange(kind:'M'|'Q'|'Y', year, index) => {start: string, end: string, key: string}` (key `2026-Q4`, `2026-M01`, `2026`)
- `computeLedgers(input: EngineInput, params: TaxParams) => LedgerResult` với `LedgerResult = { s1a, s2a, s2b, s2c, s2d, s2e, form01 }` (mỗi sổ có rows + totals), `vatTotal`, `pitTotal`.
- `EngineInput = { customer: {taxMethod, expectedAnnualRevenue, groups}, period, docs: Doc[], bankTxns: BankTxn[], opening: {revenueByGroup, pitByGroup, cash, banks, inventory}, priorDocsInYear: Doc[], priorBankTxnsInYear: BankTxn[] }`

- [ ] Test `engine.test.ts`: nạp sheet ChungTu + KhachTest bằng exceljs, chạy engine cho KH01/KH02/KH03 Q4/2026 và so với KetQua: KH01 DT 192.000.000, năm 752.000.000, exempt; KH02 N4 384.000.000, N1 72.000.000, GTGT 9.792.000, TNCN 6.115.982, tổng 15.907.982; KH03 DT 1.520.000.000, CP 1.338.878.000, TNTT 181.122.000, GTGT 12.160.000, TNCN 30.790.740, tổng 42.950.740, tồn XM 500 bao / 43.225.000, TM cuối 141.800.000, VCB cuối 395.322.000.
- [ ] Test bổ sung: giảm GTGT không áp dụng khi kỳ sau 31/12/2026; giao dịch sao kê `includeInRevenue` cộng vào doanh thu S2a; `periodRange('Q',2026,4).end === '2026-12-31'`.
- [ ] Implement theo công thức trong file Excel (ROUND từng nhóm; TNCN PP tỷ lệ = lũy kế năm, phân bổ ngưỡng theo tỷ trọng, trừ số tính trên lũy kế trước kỳ; PP thu nhập = (DT−CP)×thuế suất bậc theo `expectedAnnualRevenue`).
- [ ] Verify `npx vitest run` PASS. Commit.

### Task 4: Đăng nhập, phân quyền, khung giao diện

**Files:** `src/lib/auth.ts`, `src/proxy.ts`, `src/app/login/page.tsx`, `src/app/(app)/layout.tsx`, `src/lib/access.ts`

**Produces:** `getSession(): Promise<{user}|null>`, `requireUser()`, `requireAdmin()`, `assertCustomerAccess(user, customerId)` (ném notFound), `audit(userId, action, entity, entityId, data)`.

- [ ] Session cookie httpOnly (token ngẫu nhiên, lưu DB, 7 ngày); bcrypt. Proxy chuyển hướng chưa đăng nhập về `/login`.
- [ ] Test `tests/access.test.ts`: staff không được giao → `assertCustomerAccess` ném lỗi; admin qua.
- [ ] Commit.

### Task 5: Khách hàng, kỳ, trạng thái, khóa kỳ

**Files:** `src/app/(app)/page.tsx` (danh sách), `src/app/(app)/khach-hang/[id]/layout.tsx` + tab `thong-tin`, `ky`, `src/lib/periods-service.ts`

**Produces:** `ensurePeriod(customerId, kind, year, index)`, `setPeriodStatus(user, periodId, status, reason?)`, `assertPeriodWritable(customerId, date)` (ném lỗi nếu kỳ chứa ngày đã "Đã xong").

- [ ] Danh sách: tên, MST, kỳ hiện hành, số ngày còn đến hạn nộp, trạng thái chứng từ/kỳ, phụ trách; lọc kỳ/trạng thái/nhân viên; tìm tên/MST.
- [ ] Form thông tin khách + tài khoản ngân hàng + số dư đầu kỳ + số liệu đầu năm; admin giao nhân viên.
- [ ] Test `tests/periods.test.ts`: hạn nộp Q4/2026 = 31/01/2027, M12/2026 = 20/01/2027; `assertPeriodWritable` ném khi kỳ done.
- [ ] Commit.

### Task 6: Nhập hóa đơn (Excel, XML, PDF-AI, tay)

**Files:** `src/lib/import/vn-number.ts`, `src/lib/import/invoice-excel.ts`, `src/lib/import/invoice-xml.ts`, `src/lib/import/invoice-pdf.ts`, `src/app/(app)/khach-hang/[id]/hoa-don/*`, `src/app/api/mau-excel/route.ts`

**Produces:** `parseVnNumber(s): number|null`, `parseInvoiceExcel(buf): ParsedInvoice[]` (nhận mẫu app và bảng kê cổng HĐĐT), `parseInvoiceXml(xml: string): ParsedInvoice`, `extractInvoicePdf(buf): Promise<ParsedInvoice>`, `saveInvoices(user, customerId, invoices) => {saved, duplicates}`.

- [ ] Test: `parseVnNumber("1.234.567")===1234567`, `("1,234,567")===1234567`, `("")===null`; XML mẫu (HDon/DLHDon/TTChung, NDHDon/NBan, NMua, DSHHDVu, TToan) → đúng số, ký hiệu, MST, tổng; Excel mẫu app → đúng số dòng, bỏ dòng thiếu số HĐ; nhập trùng → `duplicates=1`.
- [ ] Màn hình: danh sách theo kỳ (tab bán ra/mua vào), tải Excel → bảng xem trước có đánh dấu lỗi → lưu; tải nhiều XML → xem trước → lưu; tải PDF → form điền sẵn cạnh khung xem PDF → lưu; form nhập tay có dòng hàng, khoản mục CP, nhóm ngành, mặt hàng kho, thanh toán qua.
- [ ] PDF: AI SDK `generateObject`/`Output.object` với schema zod, model `anthropic/claude-sonnet-5-5` qua AI Gateway; thiếu `AI_GATEWAY_API_KEY` → báo "Chưa cấu hình AI" và mở form trống.
- [ ] Commit.

### Task 7: Sao kê ngân hàng

**Files:** `src/lib/import/bank-statement.ts`, `src/lib/bank/rules.ts`, `src/app/(app)/khach-hang/[id]/sao-ke/*`

**Produces:** `readSheetRows(buf): string[][]`, `applyMapping(rows, mapping) => ParsedTxn[]`, `classify(txn, rules) => {category, costCategory?, industryGroup?}`, `findInvoiceMatch(txn, saleDocs) => Doc|null` (cùng số tiền, ngày ±3).

- [ ] Test: mapping bỏ dòng thiếu ngày/không có tiền; quy tắc riêng khách ưu tiên hơn chung; match ±3 ngày đúng, 4 ngày không.
- [ ] Màn hình: tải file → chọn tài khoản → ghép cột (nhớ theo khách+ngân hàng) → danh sách giao dịch có phân loại gợi ý, duyệt từng dòng/hàng loạt, nút "Đưa vào sổ doanh thu" + chọn nhóm ngành, cảnh báo trùng cần xác nhận.
- [ ] Commit.

### Task 8: Sổ sách & tờ khai, xuất Excel, in

**Files:** `src/lib/ledger-service.ts` (đọc DB → `EngineInput`), `src/lib/export/excel.ts`, `src/app/(app)/khach-hang/[id]/so-sach/page.tsx`, `src/app/(print)/in/[id]/[ky]/[mau]/page.tsx`, `src/app/api/xuat/[id]/[ky]/route.ts`

- [ ] Trang sổ: chọn kỳ, hiện các sổ đúng nhóm hộ (S1a / S2a / S2b–S2e, S3a nếu có) và tờ khai (01/CNKD hoặc 01/TKN-CNKD với nhãn "bố cục mô phỏng"); số tổng khớp module thuế.
- [ ] Xuất Excel: mỗi sổ một sheet, tiêu đề/mẫu số/chữ ký như file mẫu; trang in mỗi sổ.
- [ ] Verify bằng dữ liệu seed: trang sổ KH02 Q4/2026 hiện tổng thuế 15.907.982; KH03 42.950.740.
- [ ] Commit.

### Task 9: Email nhắc tự động

**Files:** `src/lib/reminders/schedule.ts`, `src/lib/reminders/run.ts`, `src/lib/mail.ts`, `src/app/api/cron/reminders/route.ts`, `src/app/(app)/quan-tri/email/*`, `vercel.json` hoặc ghi chú cron

**Produces:** `dueReminder(today: string) => {periodKey, seq: 0|1|2|3}|null`, `runReminders(today: string) => {sent, skipped, failed}`, `renderTemplate(tpl, vars)`.

- [ ] Test: `dueReminder('2026-12-31')→{2026-Q4,0}`, `('2027-01-05')→{2026-Q4,1}`, `('2027-01-10')→seq 2`, `('2027-01-15')→seq 3`, `('2027-01-06')→null`; chạy 2 lần cùng ngày chỉ gửi 1; khách có kỳ quý "Đã nhận chứng từ" → bỏ qua; khách tắt nhắc/không email → bỏ qua.
- [ ] Biến mẫu: `{ten_khach} {mst} {ky} {lan_nhac} {han_gui} {danh_sach_chung_tu} {nhan_vien} {sdt_nhan_vien}`.
- [ ] Route GET yêu cầu `Authorization: Bearer $CRON_SECRET`; admin có nút "Chạy thử cho ngày…" và xem nhật ký.
- [ ] Commit.

### Task 10: Quản trị

**Files:** `src/app/(app)/quan-tri/{nhan-vien,tham-so,quy-tac,email}/*`

- [ ] Nhân viên: thêm, khóa, đặt lại mật khẩu. Tham số thuế: sửa bộ tham số mới với ngày hiệu lực (JSON form theo bảng). Quy tắc phân loại chung. Mẫu email.
- [ ] Commit.

### Task 11: Kiểm tra cuối & chạy local

- [ ] `npx vitest run` PASS, `npm run build` PASS.
- [ ] Chạy `npm run dev`, đăng nhập, đi qua: danh sách → KH02 → sổ Q4 → xuất Excel; nhập XML mẫu; tải sao kê mẫu; chạy thử nhắc ngày 31/12/2026 → nhật ký có email.
- [ ] Cập nhật `CLAUDE.md` (stack, lệnh), commit; để dev server chạy.
