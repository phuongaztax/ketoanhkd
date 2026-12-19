import sys
from datetime import date
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.comments import Comment
from openpyxl.utils import get_column_letter

OUT = sys.argv[1]
F = "Arial"
BLUE = Font(name=F, size=10, color="0000FF")
BLACK = Font(name=F, size=10)
GREEN = Font(name=F, size=10, color="008000")
BOLD = Font(name=F, size=10, bold=True)
TITLE = Font(name=F, size=13, bold=True)
ITAL = Font(name=F, size=9, italic=True)
RED = Font(name=F, size=10, bold=True, color="C00000")
YELLOW = PatternFill("solid", fgColor="FFFF00")
GRAY = PatternFill("solid", fgColor="D9D9D9")
ORANGE = PatternFill("solid", fgColor="FCE4D6")
thin = Side(style="thin", color="808080")
BOX = Border(left=thin, right=thin, top=thin, bottom=thin)
CENTER = Alignment(horizontal="center", vertical="center", wrap_text=True)
WRAP = Alignment(vertical="top", wrap_text=True)
NUM = '#,##0;(#,##0);"-"'
PCT = '0.0%;-0.0%;"-"'
DATE = "dd/mm/yyyy"

wb = Workbook()


def put(ws, ref, val, font=BLACK, fmt=None, fill=None, border=True, align=None):
    c = ws[ref]
    if type(c).__name__ != "MergedCell":
        c.value = val
    c.font = font
    if fmt:
        c.number_format = fmt
    if fill:
        c.fill = fill
    if border:
        c.border = BOX
    if align:
        c.alignment = align
    return c


def header_row(ws, row, labels, start_col=1, height=30):
    for i, lab in enumerate(labels):
        c = ws.cell(row=row, column=start_col + i, value=lab)
        c.font = BOLD
        c.fill = GRAY
        c.border = BOX
        c.alignment = CENTER
    ws.row_dimensions[row].height = height


def widths(ws, ws_widths):
    for i, w in enumerate(ws_widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w


def flag(ws, ref, text):
    ws[ref].comment = Comment(text, "KeToanHKD")


def so_header(ws, title, ma_mau, kh, ky, ncols, extra=None):
    """Header block common to TT152 ledgers. kh = customer code (row in KhachTest)."""
    r = KH_ROW[kh]
    ws["A1"] = "HỘ, CÁ NHÂN KINH DOANH:"
    ws["A1"].font = BOLD
    ws["C1"] = f"=KhachTest!B{r}"
    ws["C1"].font = GREEN
    ws["A2"] = "Địa chỉ:"
    ws["C2"] = f"=KhachTest!D{r}"
    ws["C2"].font = GREEN
    ws["A3"] = "Mã số thuế:"
    ws["C3"] = f"=KhachTest!C{r}"
    ws["C3"].font = GREEN
    last = get_column_letter(ncols)
    ws[f"{last}1"] = f"Mẫu số {ma_mau}"
    ws[f"{last}1"].font = BOLD
    ws[f"{last}1"].alignment = Alignment(horizontal="right")
    ws[f"{last}2"] = "(Kèm theo Thông tư số 152/2025/TT-BTC ngày 31/12/2025 của Bộ trưởng Bộ Tài chính)"
    ws[f"{last}2"].font = ITAL
    ws[f"{last}2"].alignment = Alignment(horizontal="right")
    ws.merge_cells(f"A5:{last}5")
    ws["A5"] = title
    ws["A5"].font = TITLE
    ws["A5"].alignment = CENTER
    ws.merge_cells(f"A6:{last}6")
    ws["A6"] = f"Địa điểm kinh doanh: {extra or '........'}    Kỳ kê khai: {ky}    Đơn vị tính: đồng"
    ws["A6"].alignment = CENTER


def signature(ws, row, ncols):
    last = get_column_letter(ncols)
    ws[f"{last}{row}"] = "Ngày ..... tháng ..... năm ......"
    ws[f"{last}{row}"].font = ITAL
    ws[f"{last}{row}"].alignment = Alignment(horizontal="right")
    ws[f"{last}{row+1}"] = "NGƯỜI ĐẠI DIỆN HỘ KINH DOANH/CÁ NHÂN KINH DOANH"
    ws[f"{last}{row+1}"].font = BOLD
    ws[f"{last}{row+1}"].alignment = Alignment(horizontal="right")
    ws[f"{last}{row+2}"] = "(Ký, ghi rõ họ tên và đóng dấu (nếu có))"
    ws[f"{last}{row+2}"].font = ITAL
    ws[f"{last}{row+2}"].alignment = Alignment(horizontal="right")


# ------------------------------------------------------------------ HuongDan
hd = wb.active
hd.title = "HuongDan"
widths(hd, [4, 110])
lines = [
    ("MẪU THỬ NGHIỆM SỔ KẾ TOÁN VÀ TỜ KHAI THUẾ HỘ KINH DOANH — QUÝ 4/2026", TITLE),
    ("Dùng để: (1) đối chiếu mẫu biểu trước khi lập trình; (2) làm dữ liệu kiểm thử — phần mềm nhập sheet ChungTu phải ra đúng các con số trong sổ và tờ khai ở đây.", BLACK),
    ("", BLACK),
    ("QUY ƯỚC MÀU", BOLD),
    ("Chữ xanh dương = số liệu nhập (dữ liệu thử, có thể sửa).  Chữ đen = công thức.  Chữ xanh lá = lấy từ sheet khác.", BLACK),
    ("Nền vàng = tham số thuế (sheet ThamSo) — sửa khi luật thay đổi.  Ô có tam giác đỏ góc trên = có ghi chú; nền cam = CẦN XÁC MINH với văn bản gốc.", BLACK),
    ("", BLACK),
    ("CÁC SHEET", BOLD),
    ("ThamSo — ngưỡng doanh thu, tỷ lệ % GTGT/TNCN theo nhóm ngành, thuế suất phương pháp thu nhập, giảm GTGT 20%.", BLACK),
    ("KhachTest — 3 hộ thử nghiệm: KH01 dưới ngưỡng (S1a); KH02 nộp theo tỷ lệ % (S2a); KH03 nộp TNCN theo thu nhập (S2b–S2e).", BLACK),
    ("ChungTu — toàn bộ chứng từ quý 4/2026 của 3 hộ (hóa đơn bán ra, mua vào, chứng từ khác). Đây là đầu vào duy nhất.", BLACK),
    ("S1a-HKD, S2a-HKD, S2b-HKD, S2c-HKD, S2d-HKD, S2e-HKD, S3a-HKD — sổ kế toán theo Thông tư 152/2025/TT-BTC.", BLACK),
    ("01-TKN-CNKD (KH01), 01-CNKD_KH02, 01-CNKD_KH03 — tờ khai thuế.", BLACK),
    ("", BLACK),
    ("CĂN CỨ (theo các nguồn thứ cấp đã tra cứu ngày 20/12/2026 — CHƯA đối chiếu văn bản gốc)", BOLD),
    ("• Thông tư 152/2025/TT-BTC ngày 31/12/2025 (hiệu lực 01/01/2026, thay Thông tư 88/2021/TT-BTC) — chế độ kế toán HKD: mẫu S1a, S2a–S2e, S3a-HKD.", BLACK),
    ("• Nghị quyết 198/2025/QH15 — bỏ thuế khoán từ 01/01/2026. Luật Quản lý thuế 108/2025/QH15. Luật Thuế TNCN 109/2025/QH15. Luật Thuế GTGT 48/2024/QH15 (Điều 12).", BLACK),
    ("• Nghị định 68/2026/NĐ-CP, sửa đổi bởi Nghị định 141/2026/NĐ-CP — ngưỡng doanh thu không chịu thuế 1 tỷ đồng/năm (theo nguồn thứ cấp).", BLACK),
    ("• Nghị định 174/2025/NĐ-CP — giảm 20% mức tỷ lệ % tính thuế GTGT đến hết 31/12/2026 (có danh mục loại trừ).", BLACK),
    ("• Mẫu 01/CNKD và 01/TKN-CNKD — các nguồn ghi Thông tư 18/2026/TT-BTC hoặc Thông tư 50/2026/TT-BTC (mâu thuẫn).", BLACK),
    ("Nguồn: luatvietnam.vn, thuehkd.vn, misaeshop.vn, hocketoanthue.vn, meinvoice.vn, xcyber.vn.", ITAL),
    ("", BLACK),
    ("ĐIỂM CẦN XÁC MINH TRƯỚC KHI DÙNG THẬT", RED),
    ("1. Ngưỡng không chịu thuế: 1 tỷ (NĐ 141/2026, theo xcyber/meinvoice) hay 500 triệu (một số bài khác). Đang đặt 1 tỷ ở ThamSo.", BLACK),
    ("2. Mẫu 01/CNKD: các nguồn KHÔNG công bố mã chỉ tiêu [01]…[n] đầy đủ. Bố cục tờ khai trong file này là MÔ PHỎNG theo các phần đã biết; phải thay bằng mẫu gốc.", BLACK),
    ("3. PP tỷ lệ: TNCN = (doanh thu năm − ngưỡng) × tỷ lệ (xcyber) hay doanh thu × tỷ lệ (meinvoice). Đang dùng cách trừ ngưỡng, tính lũy kế năm, trừ số đã kê khai các quý trước.", BLACK),
    ("4. Hộ nhiều nhóm ngành: phần ngưỡng 1 tỷ đang được phân bổ theo tỷ trọng doanh thu từng nhóm (giả định của mẫu này).", BLACK),
    ("5. Ngành ăn uống: xcyber xếp vào 'Sản xuất, vận tải, DV gắn với hàng hóa' (GTGT 3%, TNCN 1,5%); meinvoice ghi 5% + 2%. Đang dùng 3% / 1,5%.", BLACK),
    ("6. PP thu nhập theo quý: đang tạm tính TNCN quý = (DT quý − chi phí quý) × thuế suất; quyết toán năm theo 02/CNKD-TNCN-QTT. Chi phí mua vào lấy giá đã gồm thuế GTGT (HKD không khấu trừ).", BLACK),
    ("7. Giảm GTGT 20% (NĐ 174/2025): đang áp dụng cho nhóm N1, N4 trong quý 4/2026; cần đối chiếu danh mục loại trừ theo từng mặt hàng.", BLACK),
    ("8. Cột S1a-HKD: 3 cột (Ngày tháng, Diễn giải, Số tiền) hay có thêm 'Số thứ tự' — nguồn mâu thuẫn. Đang dùng 3 cột.", BLACK),
]
for i, (t, f) in enumerate(lines, start=1):
    hd.cell(row=i, column=2, value=t).font = f
    hd.cell(row=i, column=2).alignment = Alignment(wrap_text=True, vertical="top")

# ------------------------------------------------------------------ ThamSo
ts = wb.create_sheet("ThamSo")
widths(ts, [10, 62, 14, 16, 14, 40])
ts["A1"] = "THAM SỐ THUẾ HỘ KINH DOANH (áp dụng kỳ Q4/2026)"
ts["A1"].font = TITLE
put(ts, "A3", "Mã", BOLD, fill=GRAY)
put(ts, "B3", "Tham số", BOLD, fill=GRAY)
put(ts, "C3", "Giá trị", BOLD, fill=GRAY)
put(ts, "D3", "Ghi chú", BOLD, fill=GRAY)
put(ts, "A4", "NGUONG")
put(ts, "B4", "Ngưỡng doanh thu năm không chịu thuế GTGT, TNCN (đồng)")
put(ts, "C4", 1_000_000_000, BLUE, NUM, YELLOW)
put(ts, "D4", "Cần xác minh: 1 tỷ hay 500 triệu", fill=ORANGE)
put(ts, "A5", "GIAM_GTGT")
put(ts, "B5", "Áp dụng giảm thuế GTGT NĐ 174/2025 trong kỳ (1 = có, 0 = không)")
put(ts, "C5", 1, BLUE, "0", YELLOW)
put(ts, "D5", "Hết hiệu lực sau 31/12/2026")
put(ts, "A6", "MUC_GIAM")
put(ts, "B6", "Mức giảm tỷ lệ % GTGT")
put(ts, "C6", 0.2, BLUE, PCT, YELLOW)

ts["A8"] = "TỶ LỆ % TRÊN DOANH THU THEO NHÓM NGÀNH NGHỀ"
ts["A8"].font = BOLD
header_row(ts, 9, ["Mã nhóm", "Nhóm ngành nghề", "Tỷ lệ GTGT", "Tỷ lệ TNCN (PP tỷ lệ)", "Được giảm GTGT 20% (1/0)", "Ví dụ"])
groups = [
    ("N1", "Phân phối, cung cấp hàng hóa", 0.01, 0.005, 1, "Tạp hóa, bán lẻ, vật liệu xây dựng"),
    ("N2", "Dịch vụ, xây dựng không bao thầu nguyên vật liệu", 0.05, 0.02, 1, "Sửa chữa, tư vấn, môi giới"),
    ("N3", "Cho thuê tài sản, đại lý bảo hiểm, xổ số, bán hàng đa cấp", 0.05, 0.05, 0, "Cho thuê nhà"),
    ("N4", "Sản xuất, vận tải, dịch vụ có gắn với hàng hóa, xây dựng có bao thầu nguyên vật liệu", 0.03, 0.015, 1, "Quán ăn, nhà hàng, vận tải hàng hóa"),
    ("N5", "Cung cấp sản phẩm, dịch vụ nội dung thông tin số", 0.05, 0.05, 0, "Nội dung số"),
    ("N6", "Hoạt động kinh doanh khác", 0.02, 0.01, 1, ""),
]
for i, (m, n, g, t, giam, vd) in enumerate(groups):
    r = 10 + i
    put(ts, f"A{r}", m, BOLD)
    put(ts, f"B{r}", n, align=WRAP)
    put(ts, f"C{r}", g, BLUE, PCT, YELLOW)
    put(ts, f"D{r}", t, BLUE, PCT, YELLOW)
    put(ts, f"E{r}", giam, BLUE, "0", YELLOW)
    put(ts, f"F{r}", vd)
flag(ts, "C13", "Ăn uống: nguồn meinvoice ghi GTGT 5% + TNCN 2%; xcyber ghi 3% + 1,5%. Cần xác minh.")
flag(ts, "C14", "Tỷ lệ nhóm nội dung thông tin số lấy theo quy định cũ — cần xác minh.")
flag(ts, "E10", "Danh mục loại trừ của NĐ 174/2025 áp dụng theo mặt hàng, không theo nhóm — đây là giản lược.")
GR = "ThamSo!$A$10:$A$15"


def rate(code_ref, col):
    return f"INDEX(ThamSo!${col}$10:${col}$15,MATCH({code_ref},{GR},0))"


ts["A18"] = "THUẾ SUẤT TNCN THEO PHƯƠNG PHÁP THU NHẬP (doanh thu − chi phí)"
ts["A18"].font = BOLD
header_row(ts, 19, ["Bậc", "Doanh thu năm", "Từ (đồng)", "Thuế suất", "Bắt buộc?", ""])
bands = [
    ("B1", "Trên 1 tỷ đến 3 tỷ", 1_000_000_001, 0.15, "Tự chọn (thay PP tỷ lệ)"),
    ("B2", "Trên 3 tỷ đến 50 tỷ", 3_000_000_001, 0.17, "Bắt buộc"),
    ("B3", "Trên 50 tỷ", 50_000_000_001, 0.20, "Bắt buộc; khai tháng"),
]
for i, (m, n, tu, ts_, bb) in enumerate(bands):
    r = 20 + i
    put(ts, f"A{r}", m, BOLD)
    put(ts, f"B{r}", n)
    put(ts, f"C{r}", tu, BLUE, NUM, YELLOW)
    put(ts, f"D{r}", ts_, BLUE, PCT, YELLOW)
    put(ts, f"E{r}", bb)

ts["A25"] = "KHOẢN MỤC CHI PHÍ HỢP LÝ (dùng cho S2c-HKD)"
ts["A25"].font = BOLD
header_row(ts, 26, ["Mã", "Khoản mục", "", "", "", ""])
cps = [
    ("a", "Chi phí nguyên vật liệu, hàng hóa"),
    ("b", "Chi phí tiền lương, tiền công, bảo hiểm và các khoản trả cho người lao động"),
    ("c", "Chi phí khấu hao tài sản cố định"),
    ("d", "Chi phí dịch vụ mua ngoài (điện, nước, vận chuyển, thuê nhà, sửa chữa...)"),
    ("e", "Chi phí lãi vay"),
    ("f", "Chi phí khác trực tiếp phục vụ hoạt động kinh doanh"),
]
for i, (m, n) in enumerate(cps):
    put(ts, f"A{27+i}", m, BOLD)
    put(ts, f"B{27+i}", n)

# ------------------------------------------------------------------ KhachTest
kt = wb.create_sheet("KhachTest")
widths(kt, [8, 30, 14, 38, 14, 16, 18, 18, 18, 16])
kt["A1"] = "KHÁCH HÀNG THỬ NGHIỆM — KỲ QUÝ 4/2026 (hạn nộp tờ khai quý: 31/01/2027)"
kt["A1"].font = TITLE
header_row(kt, 3, ["Mã KH", "Tên hộ kinh doanh", "MST", "Địa chỉ", "Nhóm ngành chính",
                   "Phương pháp TNCN", "DT lũy kế Q1–Q3/2026", "DT năm (dự kiến) để xếp bậc", "Mẫu sổ", "Tờ khai"], height=42)
KH_ROW = {"KH01": 4, "KH02": 5, "KH03": 6}
khs = [
    ("KH01", "Tạp hóa An Bình", "8000000011", "12 Lê Lợi, P. Bến Thành, TP.HCM", "N1", "Không nộp (dưới ngưỡng)", 560_000_000, 752_000_000, "S1a-HKD", "01/TKN-CNKD"),
    ("KH02", "Quán ăn Phố Cũ", "8000000022", "45 Hàng Bạc, P. Hoàn Kiếm, Hà Nội", "N4", "Tỷ lệ % doanh thu", None, 1_586_000_000, "S2a-HKD", "01/CNKD"),
    ("KH03", "Vật liệu xây dựng Minh Phát", "8000000033", "88 QL1A, P. Tân Tạo, TP.HCM", "N1", "Thu nhập (DT − CP)", 4_580_000_000, 6_200_000_000, "S2b, S2c, S2d, S2e", "01/CNKD"),
]
for i, k in enumerate(khs):
    r = 4 + i
    for j, v in enumerate(k):
        col = get_column_letter(j + 1)
        if j in (6, 7):
            put(kt, f"{col}{r}", v, BLUE, NUM)
        else:
            put(kt, f"{col}{r}", v, BLUE if j < 5 else BLACK, align=WRAP)
kt["G5"] = "=SUM(C10:C11)"
kt["G5"].number_format = NUM
kt["G5"].font = BLACK
kt["G5"].border = BOX
kt["H5"] = "=G5"
kt["H5"].font = GREEN
kt["H5"].number_format = NUM
kt["H5"].border = BOX
flag(kt, "C4", "MST giả lập dùng cho thử nghiệm.")

kt["A8"] = "KH02 — doanh thu lũy kế Q1–Q3/2026 theo nhóm ngành và TNCN đã kê khai (dùng cho PP tỷ lệ lũy kế)"
kt["A8"].font = BOLD
header_row(kt, 9, ["Nhóm", "Tên nhóm", "DT lũy kế Q1–Q3", "Phân bổ ngưỡng", "Tỷ lệ TNCN", "TNCN đã kê khai Q1–Q3"], height=30)
for i, (g, dt) in enumerate([("N4", 950_000_000), ("N1", 180_000_000)]):
    r = 10 + i
    put(kt, f"A{r}", g, BLUE)
    put(kt, f"B{r}", f"=INDEX(ThamSo!$B$10:$B$15,MATCH(A{r},{GR},0))", GREEN)
    put(kt, f"C{r}", dt, BLUE, NUM)
    put(kt, f"D{r}", f"=IF(SUM($C$10:$C$11)=0,0,ThamSo!$C$4*C{r}/SUM($C$10:$C$11))", GREEN, NUM)
    put(kt, f"E{r}", f"={rate(f'A{r}', 'D')}", GREEN, PCT)
    put(kt, f"F{r}", f"=ROUND(MAX(0,C{r}-D{r})*E{r},0)", BLACK, NUM)
flag(kt, "D10", "Giả định: ngưỡng không chịu thuế được phân bổ theo tỷ trọng doanh thu lũy kế từng nhóm. Cần xác minh.")
flag(kt, "F10", "Số TNCN đã kê khai các quý trước = tính lại trên doanh thu lũy kế Q1–Q3 bằng cùng phương pháp.")

kt["A14"] = "KH03 — số dư đầu kỳ (01/10/2026)"
kt["A14"].font = BOLD
header_row(kt, 15, ["Mã", "Khoản", "Số dư"], height=20)
put(kt, "A16", "TM", BLUE)
put(kt, "B16", "Tiền mặt")
put(kt, "C16", 50_000_000, BLUE, NUM)
put(kt, "A17", "VCB", BLUE)
put(kt, "B17", "Tiền gửi không kỳ hạn — Ngân hàng Vietcombank")
put(kt, "C17", 300_000_000, BLUE, NUM)
put(kt, "A18", "XM", BLUE)
put(kt, "B18", "Tồn kho Xi măng PCB40 (bao) — số lượng")
put(kt, "C18", 500, BLUE, NUM)
put(kt, "A19", "XM_DG", BLUE)
put(kt, "B19", "Tồn kho Xi măng PCB40 — đơn giá")
put(kt, "C19", 85_000, BLUE, NUM)

# ------------------------------------------------------------------ ChungTu
ct = wb.create_sheet("ChungTu")
ct_cols = ["Mã KH", "Loại chứng từ", "Ký hiệu", "Số", "Ngày", "Đối tác", "MST đối tác", "Diễn giải",
           "Nhóm ngành (DT)", "Khoản mục CP", "Tiền hàng", "Thuế GTGT", "Tổng thanh toán", "Thanh toán qua"]
widths(ct, [7, 16, 11, 8, 11, 26, 13, 40, 10, 10, 15, 13, 15, 11])
ct["A1"] = "CHỨNG TỪ QUÝ 4/2026 — ĐẦU VÀO THỬ NGHIỆM"
ct["A1"].font = TITLE
ct["A2"] = "Loại: BR = hóa đơn bán ra; MV = hóa đơn mua vào; CTK = chứng từ khác (bảng lương, bảng tổng hợp doanh thu, khấu hao). Thanh toán qua: TM / VCB / Không (khoản không chi tiền)."
ct["A2"].font = ITAL
header_row(ct, 4, ct_cols)
D = lambda d, m: date(2026, m, d)
rows = [
    # KH01 — dưới ngưỡng, ghi doanh thu tổng hợp theo tháng
    ("KH01", "CTK", "", "BTH10", D(31, 10), "Khách lẻ", "", "Doanh thu bán lẻ tháng 10/2026", "N1", "", 62_500_000, 0, None, "TM"),
    ("KH01", "CTK", "", "BTH11", D(30, 11), "Khách lẻ", "", "Doanh thu bán lẻ tháng 11/2026", "N1", "", 58_200_000, 0, None, "TM"),
    ("KH01", "CTK", "", "BTH12", D(31, 12), "Khách lẻ", "", "Doanh thu bán lẻ tháng 12/2026", "N1", "", 71_300_000, 0, None, "TM"),
    # KH02 — tỷ lệ %
    ("KH02", "BR", "2K26HPC", "101", D(15, 10), "Khách lẻ (tổng hợp)", "", "Dịch vụ ăn uống 01–15/10", "N4", "", 62_400_000, 0, None, "VCB"),
    ("KH02", "BR", "2K26HPC", "102", D(31, 10), "Khách lẻ (tổng hợp)", "", "Dịch vụ ăn uống 16–31/10", "N4", "", 58_900_000, 0, None, "VCB"),
    ("KH02", "BR", "2K26HPC", "103", D(31, 10), "Khách lẻ (tổng hợp)", "", "Bán nước đóng chai mang đi tháng 10", "N1", "", 22_500_000, 0, None, "TM"),
    ("KH02", "BR", "2K26HPC", "104", D(15, 11), "Khách lẻ (tổng hợp)", "", "Dịch vụ ăn uống 01–15/11", "N4", "", 65_100_000, 0, None, "VCB"),
    ("KH02", "BR", "2K26HPC", "105", D(30, 11), "Công ty TNHH Sao Mai", "0101234567", "Đặt tiệc cuối năm", "N4", "", 60_300_000, 0, None, "VCB"),
    ("KH02", "BR", "2K26HPC", "106", D(30, 11), "Khách lẻ (tổng hợp)", "", "Bán nước đóng chai mang đi tháng 11", "N1", "", 24_000_000, 0, None, "TM"),
    ("KH02", "BR", "2K26HPC", "107", D(15, 12), "Khách lẻ (tổng hợp)", "", "Dịch vụ ăn uống 01–15/12", "N4", "", 70_800_000, 0, None, "VCB"),
    ("KH02", "BR", "2K26HPC", "108", D(31, 12), "Khách lẻ (tổng hợp)", "", "Dịch vụ ăn uống 16–31/12", "N4", "", 66_500_000, 0, None, "VCB"),
    ("KH02", "BR", "2K26HPC", "109", D(31, 12), "Khách lẻ (tổng hợp)", "", "Bán nước đóng chai mang đi tháng 12", "N1", "", 25_500_000, 0, None, "TM"),
    ("KH02", "MV", "1C26TPS", "2231", D(5, 10), "Công ty CP Thực phẩm Sạch", "0309876543", "Thịt, rau củ tháng 10", "", "a", 85_000_000, 6_800_000, None, "VCB"),
    ("KH02", "MV", "1C26TPS", "2675", D(5, 11), "Công ty CP Thực phẩm Sạch", "0309876543", "Thịt, rau củ tháng 11", "", "a", 88_000_000, 7_040_000, None, "VCB"),
    ("KH02", "MV", "1C26TPS", "3102", D(5, 12), "Công ty CP Thực phẩm Sạch", "0309876543", "Thịt, rau củ tháng 12", "", "a", 92_000_000, 7_360_000, None, "VCB"),
    # KH03 — thu nhập
    ("KH03", "BR", "2K26TMP", "0451", D(8, 10), "Công ty TNHH XD Phúc Hưng", "0312345678", "Xi măng PCB40 1.800 bao", "N1", "", 189_000_000, 0, None, "VCB"),
    ("KH03", "BR", "2K26TMP", "0452", D(20, 10), "Công ty TNHH XD Phúc Hưng", "0312345678", "Thép cuộn D8", "N1", "", 245_000_000, 0, None, "VCB"),
    ("KH03", "BR", "2K26TMP", "0453", D(28, 10), "Khách lẻ (tổng hợp)", "", "Bán lẻ vật liệu tháng 10", "N1", "", 96_500_000, 0, None, "TM"),
    ("KH03", "BR", "2K26TMP", "0454", D(12, 11), "Công ty CP Địa ốc Nam Long Xanh", "0314567890", "Xi măng PCB40 2.200 bao", "N1", "", 233_200_000, 0, None, "VCB"),
    ("KH03", "BR", "2K26TMP", "0455", D(25, 11), "Công ty CP Địa ốc Nam Long Xanh", "0314567890", "Thép thanh D16", "N1", "", 312_000_000, 0, None, "VCB"),
    ("KH03", "BR", "2K26TMP", "0456", D(30, 11), "Khách lẻ (tổng hợp)", "", "Bán lẻ vật liệu tháng 11", "N1", "", 88_300_000, 0, None, "TM"),
    ("KH03", "BR", "2K26TMP", "0457", D(10, 12), "Công ty TNHH XD Phúc Hưng", "0312345678", "Xi măng PCB40 1.000 bao", "N1", "", 108_000_000, 0, None, "VCB"),
    ("KH03", "BR", "2K26TMP", "0458", D(22, 12), "Công ty TNHH XD Phúc Hưng", "0312345678", "Thép cuộn D6, D8", "N1", "", 248_000_000, 0, None, "VCB"),
    ("KH03", "MV", "1C26XMH", "8812", D(2, 10), "Công ty CP Xi măng Hà Tiên Mới", "0301112223", "Xi măng PCB40 3.000 bao × 86.000", "", "a", 258_000_000, 20_640_000, None, "VCB"),
    ("KH03", "MV", "1C26XMH", "9930", D(5, 11), "Công ty CP Xi măng Hà Tiên Mới", "0301112223", "Xi măng PCB40 2.000 bao × 87.500", "", "a", 175_000_000, 14_000_000, None, "VCB"),
    ("KH03", "MV", "1C26THP", "5521", D(10, 10), "Công ty TNHH Thép Hòa Phát Nam", "0304445556", "Thép cuộn D8", "", "a", 198_000_000, 19_800_000, None, "VCB"),
    ("KH03", "MV", "1C26THP", "6034", D(15, 11), "Công ty TNHH Thép Hòa Phát Nam", "0304445556", "Thép thanh D16", "", "a", 255_000_000, 25_500_000, None, "VCB"),
    ("KH03", "MV", "1C26THP", "6611", D(14, 12), "Công ty TNHH Thép Hòa Phát Nam", "0304445556", "Thép cuộn D6, D8", "", "a", 190_000_000, 19_000_000, None, "VCB"),
    ("KH03", "CTK", "", "BL10", D(31, 10), "Người lao động", "", "Lương tháng 10 (3 người)", "", "b", 30_000_000, 0, None, "TM"),
    ("KH03", "CTK", "", "BL11", D(30, 11), "Người lao động", "", "Lương tháng 11 (3 người)", "", "b", 30_000_000, 0, None, "TM"),
    ("KH03", "CTK", "", "BL12", D(31, 12), "Người lao động", "", "Lương tháng 12 (3 người)", "", "b", 30_000_000, 0, None, "TM"),
    ("KH03", "CTK", "", "KH-Q4", D(31, 12), "", "", "Khấu hao xe tải quý 4", "", "c", 6_000_000, 0, None, "Không"),
    ("KH03", "MV", "1C26NKV", "301", D(1, 10), "Bà Trần Thị Kho", "8012223334", "Thuê kho tháng 10–12", "", "d", 45_000_000, 0, None, "VCB"),
    ("KH03", "MV", "1C26EVN", "77120", D(20, 10), "Tổng công ty Điện lực TP.HCM", "0300951119", "Tiền điện tháng 10", "", "d", 2_300_000, 184_000, None, "VCB"),
    ("KH03", "MV", "1C26EVN", "81455", D(20, 11), "Tổng công ty Điện lực TP.HCM", "0300951119", "Tiền điện tháng 11", "", "d", 2_450_000, 196_000, None, "VCB"),
    ("KH03", "MV", "1C26EVN", "86032", D(20, 12), "Tổng công ty Điện lực TP.HCM", "0300951119", "Tiền điện tháng 12", "", "d", 2_600_000, 208_000, None, "VCB"),
    ("KH03", "CTK", "", "LV-Q4", D(25, 12), "Ngân hàng Vietcombank", "0100112437", "Lãi vay quý 4", "", "e", 12_000_000, 0, None, "VCB"),
    ("KH03", "MV", "1C26VPP", "1209", D(18, 11), "Cửa hàng Văn phòng phẩm Hạnh", "8015556667", "Văn phòng phẩm, sổ sách", "", "f", 3_000_000, 0, None, "TM"),
]
CT_FIRST = 5
ct_row = {}
for i, rw in enumerate(rows):
    r = CT_FIRST + i
    for j, v in enumerate(rw):
        col = get_column_letter(j + 1)
        if j == 12:
            put(ct, f"{col}{r}", f"=K{r}+L{r}", BLACK, NUM)
        elif j == 4:
            put(ct, f"{col}{r}", v, BLUE, DATE)
        elif j in (10, 11):
            put(ct, f"{col}{r}", v, BLUE, NUM)
        else:
            put(ct, f"{col}{r}", v, BLUE)
    ct_row.setdefault(rw[0], []).append((r, rw))
CT_LAST = CT_FIRST + len(rows) - 1
flag(ct, "L17", "HKD nộp thuế theo PP trực tiếp không được khấu trừ thuế GTGT đầu vào: chi phí ghi theo Tổng thanh toán (đã gồm GTGT).")
RNG = lambda c: f"ChungTu!${c}${CT_FIRST}:${c}${CT_LAST}"

# ------------------------------------------------------------------ S1a-HKD (KH01)
s1 = wb.create_sheet("S1a-HKD")
widths(s1, [14, 50, 20])
so_header(s1, "SỔ DOANH THU BÁN HÀNG HÓA, DỊCH VỤ", "S1a-HKD", "KH01", "Quý 4/2026", 3, "12 Lê Lợi")
header_row(s1, 8, ["Ngày tháng", "Diễn giải", "Số tiền"])
for j, lab in enumerate(["A", "B", "1"]):
    put(s1, f"{get_column_letter(j+1)}9", lab, ITAL, align=CENTER)
r = 10
for (cr, rw) in ct_row["KH01"]:
    put(s1, f"A{r}", f"=ChungTu!E{cr}", GREEN, DATE)
    put(s1, f"B{r}", f"=ChungTu!H{cr}", GREEN)
    put(s1, f"C{r}", f"=ChungTu!M{cr}", GREEN, NUM)
    r += 1
put(s1, f"B{r}", "Tổng cộng", BOLD)
put(s1, f"C{r}", f"=SUM(C10:C{r-1})", BOLD, NUM)
put(s1, "A1", s1["A1"].value, BOLD, border=False)
S1A_TOTAL = f"'S1a-HKD'!C{r}"
signature(s1, r + 2, 3)

# ------------------------------------------------------------------ S2a-HKD (KH02)
s2a = wb.create_sheet("S2a-HKD")
widths(s2a, [12, 13, 46, 18, 4, 30, 18])
so_header(s2a, "SỔ DOANH THU BÁN HÀNG HÓA, DỊCH VỤ", "S2a-HKD", "KH02", "Quý 4/2026", 4, "45 Hàng Bạc")
s2a.merge_cells("A8:B8")
put(s2a, "A8", "Chứng từ", BOLD, fill=GRAY, align=CENTER)
put(s2a, "B8", None, fill=GRAY)
put(s2a, "C8", "Diễn giải", BOLD, fill=GRAY, align=CENTER)
put(s2a, "D8", "Số tiền", BOLD, fill=GRAY, align=CENTER)
header_row(s2a, 9, ["Số hiệu", "Ngày, tháng", "", ""])
for j, lab in enumerate(["A", "B", "C", "1"]):
    put(s2a, f"{get_column_letter(j+1)}10", lab, ITAL, align=CENTER)

S2A_GROUP_TOTAL = {}
S2A_GTGT = {}
S2A_TNCN = {}
r = 11
for g in ["N4", "N1"]:
    put(s2a, f"A{r}", g, BOLD)
    put(s2a, f"B{r}", None)
    put(s2a, f"C{r}", f'="Ngành nghề: "&INDEX(ThamSo!$B$10:$B$15,MATCH(A{r},{GR},0))', BOLD)
    put(s2a, f"D{r}", None)
    gcode = f"$A${r}"
    r += 1
    first = r
    for (cr, rw) in ct_row["KH02"]:
        if rw[1] == "BR" and rw[8] == g:
            put(s2a, f"A{r}", f"=ChungTu!C{cr}&\"-\"&ChungTu!D{cr}", GREEN)
            put(s2a, f"B{r}", f"=ChungTu!E{cr}", GREEN, DATE)
            put(s2a, f"C{r}", f"=ChungTu!H{cr}", GREEN)
            put(s2a, f"D{r}", f"=ChungTu!M{cr}", GREEN, NUM)
            r += 1
    put(s2a, f"C{r}", "Tổng cộng (1)" if g == "N4" else "Tổng cộng (2)", BOLD)
    put(s2a, f"D{r}", f"=SUM(D{first}:D{r-1})", BOLD, NUM)
    S2A_GROUP_TOTAL[g] = r
    tot = r
    r += 1
    put(s2a, f"C{r}", "Thuế GTGT")
    put(s2a, f"D{r}", f"=ROUND(D{tot}*{rate(gcode,'C')}*(1-ThamSo!$C$5*{rate(gcode,'E')}*ThamSo!$C$6),0)", BLACK, NUM)
    S2A_GTGT[g] = r
    r += 1
    put(s2a, f"C{r}", "Thuế TNCN")
    S2A_TNCN[g] = r
    r += 2
put(s2a, f"C{r}", "Tổng số thuế GTGT phải nộp", BOLD)
put(s2a, f"D{r}", "=" + "+".join(f"D{S2A_GTGT[g]}" for g in S2A_GTGT), BOLD, NUM)
S2A_SUM_GTGT = r
r += 1
put(s2a, f"C{r}", "Tổng số thuế TNCN phải nộp", BOLD)
put(s2a, f"D{r}", "=" + "+".join(f"D{S2A_TNCN[g]}" for g in S2A_TNCN), BOLD, NUM)
S2A_SUM_TNCN = r
signature(s2a, r + 2, 4)

kt["H5"] = f"=G5+'S2a-HKD'!D{S2A_GROUP_TOTAL['N4']}+'S2a-HKD'!D{S2A_GROUP_TOTAL['N1']}"
# bảng tính TNCN lũy kế (phụ)
s2a["F8"] = "Bảng tính TNCN PP tỷ lệ — lũy kế năm (phụ, không in)"
s2a["F8"].font = BOLD
labels = ["Nhóm", "DT lũy kế Q1–Q3", "DT quý 4", "DT lũy kế cả năm", "Phân bổ ngưỡng", "DT tính TNCN", "Tỷ lệ TNCN",
          "TNCN lũy kế", "Đã kê khai Q1–Q3", "TNCN phải nộp quý 4"]
put(s2a, "F9", "Chỉ tiêu", BOLD, fill=GRAY)
put(s2a, "G9", "N4", BOLD, fill=GRAY)
put(s2a, "H9", "N1", BOLD, fill=GRAY)
s2a.column_dimensions["H"].width = 18
kt_row = {"N4": 10, "N1": 11}
for i, lab in enumerate(labels[1:]):
    rr = 10 + i
    put(s2a, f"F{rr}", lab)
    for col, g in (("G", "N4"), ("H", "N1")):
        k = kt_row[g]
        f = {
            0: (f"=KhachTest!C{k}", GREEN, NUM),
            1: (f"=D{S2A_GROUP_TOTAL[g]}", BLACK, NUM),
            2: (f"={col}10+{col}11", BLACK, NUM),
            3: (f"=IF(($G$12+$H$12)=0,0,ThamSo!$C$4*{col}12/($G$12+$H$12))", GREEN, NUM),
            4: (f"=MAX(0,{col}12-{col}13)", BLACK, NUM),
            5: (f"=KhachTest!E{k}", GREEN, PCT),
            6: (f"=ROUND({col}14*{col}15,0)", BLACK, NUM),
            7: (f"=KhachTest!F{k}", GREEN, NUM),
            8: (f"=MAX(0,{col}16-{col}17)", BOLD, NUM),
        }[i]
        put(s2a, f"{col}{rr}", f[0], f[1], f[2])
flag(s2a, "F13", "Giả định: phân bổ ngưỡng 1 tỷ theo tỷ trọng doanh thu lũy kế năm của từng nhóm. Cần xác minh.")
for g, col in (("N4", "G"), ("N1", "H")):
    put(s2a, f"D{S2A_TNCN[g]}", f"={col}18", BLACK, NUM)

# ------------------------------------------------------------------ S2b-HKD (KH03)
s2b = wb.create_sheet("S2b-HKD")
widths(s2b, [14, 13, 46, 18])
so_header(s2b, "SỔ DOANH THU BÁN HÀNG HÓA, DỊCH VỤ", "S2b-HKD", "KH03", "Quý 4/2026", 4, "88 QL1A")
s2b.merge_cells("A8:B8")
put(s2b, "A8", "Chứng từ", BOLD, fill=GRAY, align=CENTER)
put(s2b, "B8", None, fill=GRAY)
put(s2b, "C8", "Diễn giải", BOLD, fill=GRAY, align=CENTER)
put(s2b, "D8", "Số tiền", BOLD, fill=GRAY, align=CENTER)
header_row(s2b, 9, ["Số hiệu", "Ngày, tháng", "", ""])
for j, lab in enumerate(["A", "B", "C", "1"]):
    put(s2b, f"{get_column_letter(j+1)}10", lab, ITAL, align=CENTER)
r = 11
put(s2b, f"A{r}", "N1", BOLD)
put(s2b, f"B{r}", None)
put(s2b, f"C{r}", f'="Ngành nghề: "&INDEX(ThamSo!$B$10:$B$15,MATCH(A{r},{GR},0))', BOLD)
put(s2b, f"D{r}", None)
r += 1
first = r
for (cr, rw) in ct_row["KH03"]:
    if rw[1] == "BR":
        put(s2b, f"A{r}", f"=ChungTu!C{cr}&\"-\"&ChungTu!D{cr}", GREEN)
        put(s2b, f"B{r}", f"=ChungTu!E{cr}", GREEN, DATE)
        put(s2b, f"C{r}", f"=ChungTu!H{cr}", GREEN)
        put(s2b, f"D{r}", f"=ChungTu!M{cr}", GREEN, NUM)
        r += 1
put(s2b, f"C{r}", "Tổng cộng (1)", BOLD)
put(s2b, f"D{r}", f"=SUM(D{first}:D{r-1})", BOLD, NUM)
S2B_TOTAL = r
r += 1
put(s2b, f"C{r}", "Thuế GTGT")
put(s2b, f"D{r}", f"=ROUND(D{S2B_TOTAL}*{rate('$A$11','C')}*(1-ThamSo!$C$5*{rate('$A$11','E')}*ThamSo!$C$6),0)", BLACK, NUM)
S2B_GTGT = r
r += 2
put(s2b, f"C{r}", "Tổng số thuế GTGT phải nộp", BOLD)
put(s2b, f"D{r}", f"=D{S2B_GTGT}", BOLD, NUM)
signature(s2b, r + 2, 4)

# ------------------------------------------------------------------ S2c-HKD (KH03)
s2c = wb.create_sheet("S2c-HKD")
widths(s2c, [12, 13, 70, 18])
so_header(s2c, "SỔ CHI TIẾT DOANH THU, CHI PHÍ", "S2c-HKD", "KH03", "Quý 4/2026", 4, "88 QL1A")
s2c.merge_cells("A8:B8")
put(s2c, "A8", "Chứng từ", BOLD, fill=GRAY, align=CENTER)
put(s2c, "B8", None, fill=GRAY)
put(s2c, "C8", "Diễn giải", BOLD, fill=GRAY, align=CENTER)
put(s2c, "D8", "Số tiền", BOLD, fill=GRAY, align=CENTER)
header_row(s2c, 9, ["Số hiệu", "Ngày, tháng", "", ""])
for j, lab in enumerate(["A", "B", "C", "1"]):
    put(s2c, f"{get_column_letter(j+1)}10", lab, ITAL, align=CENTER)
put(s2c, "C11", "1. Doanh thu bán hàng hóa, dịch vụ", BOLD)
put(s2c, "D11", f"='S2b-HKD'!D{S2B_TOTAL}", GREEN, NUM)
put(s2c, "C12", "2. Chi phí hợp lý", BOLD)
r = 13
cp_rows = []
for i, (m, n) in enumerate(cps):
    put(s2c, f"A{r}", m, BOLD)
    put(s2c, f"C{r}", f"{m}) {n}")
    put(s2c, f"D{r}", f'=SUMIFS({RNG("M")},{RNG("A")},"KH03",{RNG("J")},A{r})', GREEN, NUM)
    cp_rows.append(r)
    r += 1
put(s2c, "D12", f"=SUM(D13:D{r-1})", BOLD, NUM)
put(s2c, f"C{r}", "3. Chênh lệch (3) = (1) − (2)", BOLD)
put(s2c, f"D{r}", "=D11-D12", BOLD, NUM)
S2C_DIFF = r
r += 1
put(s2c, f"C{r}", "Thuế suất TNCN (theo bậc doanh thu năm)")
put(s2c, f"D{r}", "=IF(KhachTest!H6>=ThamSo!C22,ThamSo!D22,IF(KhachTest!H6>=ThamSo!C21,ThamSo!D21,ThamSo!D20))", GREEN, PCT)
S2C_RATE = r
r += 1
put(s2c, f"C{r}", "4. Tổng số thuế TNCN phải nộp (4) = (3) × thuế suất", BOLD)
put(s2c, f"D{r}", f"=ROUND(MAX(0,D{S2C_DIFF})*D{S2C_RATE},0)", BOLD, NUM)
S2C_TNCN = r
flag(s2c, f"D{S2C_TNCN}", "Tạm tính theo quý; quyết toán năm theo mẫu 02/CNKD-TNCN-QTT. Cần xác minh cách tạm nộp quý.")
signature(s2c, r + 2, 4)

# ------------------------------------------------------------------ S2d-HKD (KH03, Xi măng)
s2d = wb.create_sheet("S2d-HKD")
widths(s2d, [12, 12, 34, 8, 12, 10, 15, 10, 15, 10, 15, 12])
so_header(s2d, "SỔ CHI TIẾT VẬT LIỆU, DỤNG CỤ, SẢN PHẨM, HÀNG HÓA", "S2d-HKD", "KH03", "Quý 4/2026", 12, "88 QL1A")
s2d["A7"] = "Tên vật liệu, dụng cụ, sản phẩm, hàng hóa: Xi măng PCB40"
s2d["A7"].font = BOLD
s2d.merge_cells("A8:B8")
put(s2d, "A8", "Chứng từ", BOLD, fill=GRAY, align=CENTER)
put(s2d, "B8", None, fill=GRAY)
for col, lab in (("C", "Diễn giải"), ("D", "Đơn vị tính"), ("E", "Đơn giá"), ("L", "Ghi chú")):
    s2d.merge_cells(f"{col}8:{col}9")
    put(s2d, f"{col}8", lab, BOLD, fill=GRAY, align=CENTER)
    put(s2d, f"{col}9", None, fill=GRAY)
for c1, c2, lab in (("F", "G", "Nhập"), ("H", "I", "Xuất"), ("J", "K", "Tồn")):
    s2d.merge_cells(f"{c1}8:{c2}8")
    put(s2d, f"{c1}8", lab, BOLD, fill=GRAY, align=CENTER)
    put(s2d, f"{c2}8", None, fill=GRAY)
    put(s2d, f"{c1}9", "Số lượng", BOLD, fill=GRAY, align=CENTER)
    put(s2d, f"{c2}9", "Thành tiền", BOLD, fill=GRAY, align=CENTER)
put(s2d, "A9", "Số hiệu", BOLD, fill=GRAY, align=CENTER)
put(s2d, "B9", "Ngày tháng", BOLD, fill=GRAY, align=CENTER)
for j, lab in enumerate(["A", "B", "C", "D", "1", "2", "3", "4", "5", "6", "7", "8"]):
    put(s2d, f"{get_column_letter(j+1)}10", lab, ITAL, align=CENTER)
put(s2d, "C11", "Số dư đầu kỳ", BOLD)
put(s2d, "D11", "bao")
put(s2d, "E11", "=KhachTest!C19", GREEN, NUM)
put(s2d, "J11", "=KhachTest!C18", GREEN, NUM)
put(s2d, "K11", "=E11*J11", BLACK, NUM)
# nhập: from MV xi măng rows; xuất: from BR xi măng rows
xm_in = [(cr, q) for (cr, rw), q in zip([x for x in ct_row["KH03"] if x[1][1] == "MV" and "Xi măng" in x[1][7]], [3000, 2000])]
xm_out = [(cr, q) for (cr, rw), q in zip([x for x in ct_row["KH03"] if x[1][1] == "BR" and "Xi măng" in x[1][7]], [1800, 2200, 1000])]
events = sorted([("in", cr, q) for cr, q in xm_in] + [("out", cr, q) for cr, q in xm_out],
                key=lambda e: next(rw[4] for (c, rw) in ct_row["KH03"] if c == e[1]))
first = 12
r = first
in_rows, out_rows = [], []
for kind, cr, q in events:
    put(s2d, f"A{r}", f"=ChungTu!C{cr}&\"-\"&ChungTu!D{cr}", GREEN)
    put(s2d, f"B{r}", f"=ChungTu!E{cr}", GREEN, DATE)
    put(s2d, f"C{r}", f"=ChungTu!H{cr}", GREEN)
    put(s2d, f"D{r}", "bao")
    if kind == "in":
        put(s2d, f"E{r}", f"=ChungTu!K{cr}/F{r}", GREEN, NUM)
        put(s2d, f"F{r}", q, BLUE, NUM)
        put(s2d, f"G{r}", f"=E{r}*F{r}", BLACK, NUM)
        in_rows.append(r)
    else:
        put(s2d, "E{}".format(r), None)
        put(s2d, f"H{r}", q, BLUE, NUM)
        out_rows.append(r)
    put(s2d, f"J{r}", f"=J{r-1}+F{r}-H{r}", BLACK, NUM)
    r += 1
last = r - 1
# đơn giá xuất bình quân cả kỳ
put(s2d, f"C{r}", "Cộng phát sinh trong kỳ", BOLD)
put(s2d, f"F{r}", f"=SUM(F{first}:F{last})", BOLD, NUM)
put(s2d, f"G{r}", f"=SUM(G{first}:G{last})", BOLD, NUM)
put(s2d, f"H{r}", f"=SUM(H{first}:H{last})", BOLD, NUM)
put(s2d, f"I{r}", f"=SUM(I{first}:I{last})", BOLD, NUM)
SUMR = r
r += 1
put(s2d, f"C{r}", "Đơn giá xuất kho bình quân cả kỳ")
put(s2d, f"E{r}", f"=ROUND((K11+G{SUMR})/(J11+F{SUMR}),0)", BLACK, NUM)
AVG = r
flag(s2d, f"E{AVG}", "Đơn giá xuất = (Giá trị tồn đầu kỳ + Giá trị nhập trong kỳ) / (SL tồn đầu kỳ + SL nhập trong kỳ) — theo hướng dẫn TT 152.")
r += 1
put(s2d, f"C{r}", "Số dư cuối kỳ", BOLD)
put(s2d, f"J{r}", f"=J11+F{SUMR}-H{SUMR}", BOLD, NUM)
put(s2d, f"K{r}", f"=K11+G{SUMR}-I{SUMR}", BOLD, NUM)
for rr in out_rows:
    put(s2d, f"E{rr}", f"=$E${AVG}", BLACK, NUM)
    put(s2d, f"I{rr}", f"=E{rr}*H{rr}", BLACK, NUM)
for rr in range(first, last + 1):
    if rr not in in_rows:
        put(s2d, f"F{rr}", s2d[f"F{rr}"].value, BLACK, NUM)
        put(s2d, f"G{rr}", s2d[f"G{rr}"].value, BLACK, NUM)
    if rr not in out_rows:
        put(s2d, f"H{rr}", s2d[f"H{rr}"].value, BLACK, NUM)
        put(s2d, f"I{rr}", s2d[f"I{rr}"].value, BLACK, NUM)
    put(s2d, f"K{rr}", None, BLACK, NUM)
    put(s2d, f"L{rr}", None)
signature(s2d, r + 2, 12)

# ------------------------------------------------------------------ S2e-HKD (KH03)
s2e = wb.create_sheet("S2e-HKD")
widths(s2e, [14, 12, 50, 17, 17])
so_header(s2e, "SỔ CHI TIẾT TIỀN", "S2e-HKD", "KH03", "Quý 4/2026", 5, "88 QL1A")
s2e.merge_cells("A8:B8")
put(s2e, "A8", "Chứng từ", BOLD, fill=GRAY, align=CENTER)
put(s2e, "B8", None, fill=GRAY)
put(s2e, "C8", "Diễn giải", BOLD, fill=GRAY, align=CENTER)
s2e.merge_cells("D8:E8")
put(s2e, "D8", "Số tiền", BOLD, fill=GRAY, align=CENTER)
put(s2e, "E8", None, fill=GRAY)
header_row(s2e, 9, ["Số hiệu", "Ngày tháng", "", "Thu/Gửi vào", "Chi/Rút ra"])
for j, lab in enumerate(["A", "B", "C", "1", "2"]):
    put(s2e, f"{get_column_letter(j+1)}10", lab, ITAL, align=CENTER)
r = 11
S2E_END = {}
for acc, title, open_ref, rows_lbl in (
    ("TM", "1. Tiền mặt", "KhachTest!C16", ("Tiền mặt đầu kỳ", "Tổng tiền thu vào trong kỳ", "Tổng tiền chi ra trong kỳ", "Tiền mặt tồn cuối kỳ")),
    ("VCB", "2. Tiền gửi không kỳ hạn — Ngân hàng Vietcombank", "KhachTest!C17", ("Tiền gửi đầu kỳ", "Tổng gửi vào trong kỳ", "Tổng tiền rút ra trong kỳ", "Tiền gửi cuối kỳ")),
):
    put(s2e, f"C{r}", title, BOLD)
    r += 1
    put(s2e, f"C{r}", rows_lbl[0])
    put(s2e, f"D{r}", f"={open_ref}", GREEN, NUM)
    open_r = r
    r += 1
    first = r
    evs = sorted([x for x in ct_row["KH03"] if x[1][13] == acc], key=lambda x: x[1][4])
    for cr, rw in evs:
        put(s2e, f"A{r}", f"=ChungTu!C{cr}&\"-\"&ChungTu!D{cr}", GREEN)
        put(s2e, f"B{r}", f"=ChungTu!E{cr}", GREEN, DATE)
        put(s2e, f"C{r}", f"=ChungTu!H{cr}", GREEN)
        if rw[1] == "BR":
            put(s2e, f"D{r}", f"=ChungTu!M{cr}", GREEN, NUM)
            put(s2e, f"E{r}", None, BLACK, NUM)
        else:
            put(s2e, f"D{r}", None, BLACK, NUM)
            put(s2e, f"E{r}", f"=ChungTu!M{cr}", GREEN, NUM)
        r += 1
    last = r - 1
    put(s2e, f"C{r}", rows_lbl[1], BOLD)
    put(s2e, f"D{r}", f"=SUM(D{first}:D{last})", BOLD, NUM)
    tin = r
    r += 1
    put(s2e, f"C{r}", rows_lbl[2], BOLD)
    put(s2e, f"E{r}", f"=SUM(E{first}:E{last})", BOLD, NUM)
    tout = r
    r += 1
    put(s2e, f"C{r}", rows_lbl[3], BOLD)
    put(s2e, f"D{r}", f"=D{open_r}+D{tin}-E{tout}", BOLD, NUM)
    S2E_END[acc] = r
    r += 2
flag(s2e, "C11", "Giả định của dữ liệu thử: không có rút tiền mặt từ ngân hàng hay nộp tiền vào ngân hàng trong kỳ.")
signature(s2e, r, 5)

# ------------------------------------------------------------------ S3a-HKD (template)
s3 = wb.create_sheet("S3a-HKD")
widths(s3, [12, 30, 12, 12, 14, 9, 16, 16, 15, 14, 13, 14])
so_header(s3, "SỔ THEO DÕI NGHĨA VỤ THUẾ KHÁC", "S3a-HKD", "KH03", "Quý 4/2026", 12, "88 QL1A")
s3["A7"] = "Không phát sinh với 3 khách thử nghiệm. Dòng 12 là VÍ DỤ MINH HỌA công thức (thuế tài nguyên), không thuộc khách nào."
s3["A7"].font = ITAL
labs = ["Ngày tháng ghi sổ", "Diễn giải", "Lượng hàng hóa, dịch vụ chịu thuế", "Mức thuế tuyệt đối",
        "Giá tính thuế/01 đơn vị hàng hóa, dịch vụ", "Thuế suất", "Áp dụng phương pháp tính thuế theo tỷ lệ %",
        "Áp dụng phương pháp tính thuế tuyệt đối (nếu có)", "Số thuế phải nộp (XNK, TTĐB)",
        "Thuế bảo vệ môi trường", "Thuế tài nguyên", "Thuế sử dụng đất"]
header_row(s3, 9, labs, height=60)
for j, lab in enumerate(["A", "B", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]):
    put(s3, f"{get_column_letter(j+1)}10", lab, ITAL, align=CENTER)
put(s3, "B11", "Công thức:", ITAL)
for col, f in zip("GHIJKL", ["5 = 1×3×4", "6 = 1×2", "7 = 5+6", "8 = 1×2", "9 = 1×3×4", "10 = 1×3×4"]):
    put(s3, f"{col}11", f, ITAL, align=CENTER)
put(s3, "A12", date(2026, 12, 31), BLUE, DATE)
put(s3, "B12", "Ví dụ: khai thác cát 100 m³ (thuế tài nguyên)", BLUE)
put(s3, "C12", 100, BLUE, NUM)
put(s3, "D12", None)
put(s3, "E12", 150_000, BLUE, NUM)
put(s3, "F12", 0.15, BLUE, PCT)
for col in "GHIJ":
    put(s3, f"{col}12", None, BLACK, NUM)
put(s3, "K12", "=C12*E12*F12", BLACK, NUM)
put(s3, "L12", None, BLACK, NUM)
put(s3, "B13", "Tổng cộng", BOLD)
for col in "GHIJKL":
    put(s3, f"{col}13", f"=SUM({col}12:{col}12)", BOLD, NUM)
signature(s3, 15, 12)

# ------------------------------------------------------------------ Tờ khai helpers


def tk_header(ws, title, ma, kh, ky, sub):
    r = KH_ROW[kh]
    ws.merge_cells("A1:F1")
    ws["A1"] = "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM"
    ws["A1"].font = BOLD
    ws["A1"].alignment = CENTER
    ws.merge_cells("A2:F2")
    ws["A2"] = "Độc lập - Tự do - Hạnh phúc"
    ws["A2"].font = BOLD
    ws["A2"].alignment = CENTER
    ws["F3"] = f"Mẫu số: {ma}"
    ws["F3"].font = BOLD
    ws["F3"].alignment = Alignment(horizontal="right")
    ws.merge_cells("A4:F4")
    ws["A4"] = title
    ws["A4"].font = TITLE
    ws["A4"].alignment = CENTER
    ws.merge_cells("A5:F5")
    ws["A5"] = sub
    ws["A5"].alignment = CENTER
    ws.merge_cells("A6:F6")
    ws["A6"] = "BỐ CỤC MÔ PHỎNG — CHƯA ĐỐI CHIẾU MẪU GỐC; mã chỉ tiêu [..] là tạm đặt"
    ws["A6"].font = RED
    ws["A6"].fill = ORANGE
    ws["A6"].alignment = CENTER
    info = [
        ("[01] Kỳ tính thuế:", ky),
        ("[02] Lần đầu: [X]    [03] Bổ sung lần thứ: [   ]", ""),
        ("[04] Người nộp thuế:", f"=KhachTest!B{r}"),
        ("[05] Mã số thuế:", f"=KhachTest!C{r}"),
        ("[06] Địa chỉ kinh doanh:", f"=KhachTest!D{r}"),
        ("[07] Ngành nghề kinh doanh chính:", f"=INDEX(ThamSo!$B$10:$B$15,MATCH(KhachTest!E{r},{GR},0))"),
    ]
    for i, (a, b) in enumerate(info):
        ws[f"A{8+i}"] = a
        ws[f"A{8+i}"].font = BLACK
        ws[f"C{8+i}"] = b
        ws[f"C{8+i}"].font = GREEN if str(b).startswith("=") else BLUE
    return 15


def tk_sign(ws, row):
    ws[f"F{row}"] = "Ngày ..... tháng ..... năm ......"
    ws[f"F{row}"].font = ITAL
    ws[f"F{row}"].alignment = Alignment(horizontal="right")
    ws[f"F{row+1}"] = "NGƯỜI NỘP THUẾ / CHỦ HỘ KINH DOANH"
    ws[f"F{row+1}"].font = BOLD
    ws[f"F{row+1}"].alignment = Alignment(horizontal="right")
    ws[f"F{row+2}"] = "(Ký và ghi rõ họ tên)"
    ws[f"F{row+2}"].font = ITAL
    ws[f"F{row+2}"].alignment = Alignment(horizontal="right")


def tk_accounts(ws, row, kh_accounts):
    ws[f"A{row}"] = "B. THÔNG TIN TÀI KHOẢN GIAO DỊCH DÙNG CHO HOẠT ĐỘNG KINH DOANH"
    ws[f"A{row}"].font = BOLD
    header_row(ws, row + 1, ["STT", "Ngân hàng / Ví điện tử", "Số tài khoản", "", "", ""], height=20)
    for i, (bank, acc) in enumerate(kh_accounts):
        put(ws, f"A{row+2+i}", i + 1)
        put(ws, f"B{row+2+i}", bank, BLUE)
        put(ws, f"C{row+2+i}", acc, BLUE)
    return row + 3 + len(kh_accounts)


# ------------------------------------------------------------------ 01-CNKD KH02
t2 = wb.create_sheet("01-CNKD_KH02")
widths(t2, [8, 50, 10, 20, 12, 20])
r = tk_header(t2, "TỜ KHAI THUẾ ĐỐI VỚI HỘ KINH DOANH, CÁ NHÂN KINH DOANH", "01/CNKD", "KH02", "Quý 4 năm 2026",
              "Phương pháp: kê khai — thuế GTGT và TNCN theo tỷ lệ % trên doanh thu")
r = tk_accounts(t2, r, [("Vietcombank", "0011000123456")])
t2[f"A{r}"] = "C. KÊ KHAI DOANH THU VÀ TÍNH THUẾ (đơn vị: đồng)"
t2[f"A{r}"].font = BOLD
r += 1
header_row(t2, r, ["STT", "Nhóm ngành nghề", "Mã chỉ tiêu", "Doanh thu tính thuế GTGT", "Tỷ lệ GTGT", "Số thuế GTGT phải nộp"], height=32)
r += 1
first = r
for i, g in enumerate(["N4", "N1"]):
    put(t2, f"A{r}", i + 1)
    put(t2, f"B{r}", f"=INDEX(ThamSo!$B$10:$B$15,MATCH(\"{g}\",{GR},0))", GREEN, align=WRAP)
    put(t2, f"C{r}", f"[{28+i}]")
    put(t2, f"D{r}", f"='S2a-HKD'!D{S2A_GROUP_TOTAL[g]}", GREEN, NUM)
    put(t2, f"E{r}", f"={rate(chr(34)+g+chr(34),'C')}*(1-ThamSo!$C$5*{rate(chr(34)+g+chr(34),'E')}*ThamSo!$C$6)", GREEN, '0.00%')
    put(t2, f"F{r}", f"='S2a-HKD'!D{S2A_GTGT[g]}", GREEN, NUM)
    r += 1
put(t2, f"B{r}", "Tổng cộng", BOLD)
put(t2, f"C{r}", "[30]")
put(t2, f"D{r}", f"=SUM(D{first}:D{r-1})", BOLD, NUM)
put(t2, f"F{r}", f"=SUM(F{first}:F{r-1})", BOLD, NUM)
T2_GTGT = r
r += 2
header_row(t2, r, ["STT", "Nhóm ngành nghề", "Mã chỉ tiêu", "DT lũy kế năm tính TNCN (sau trừ ngưỡng)", "Tỷ lệ TNCN", "Số thuế TNCN phải nộp kỳ này"], height=42)
r += 1
first = r
for i, (g, col) in enumerate([("N4", "G"), ("N1", "H")]):
    put(t2, f"A{r}", i + 1)
    put(t2, f"B{r}", f"=INDEX(ThamSo!$B$10:$B$15,MATCH(\"{g}\",{GR},0))", GREEN, align=WRAP)
    put(t2, f"C{r}", f"[{31+i}]")
    put(t2, f"D{r}", f"='S2a-HKD'!{col}14", GREEN, NUM)
    put(t2, f"E{r}", f"='S2a-HKD'!{col}15", GREEN, PCT)
    put(t2, f"F{r}", f"='S2a-HKD'!D{S2A_TNCN[g]}", GREEN, NUM)
    r += 1
put(t2, f"B{r}", "Tổng cộng", BOLD)
put(t2, f"C{r}", "[33]")
put(t2, f"F{r}", f"=SUM(F{first}:F{r-1})", BOLD, NUM)
T2_TNCN = r
r += 2
put(t2, f"B{r}", "TỔNG SỐ THUẾ PHẢI NỘP KỲ NÀY", RED)
put(t2, f"F{r}", f"=F{T2_GTGT}+F{T2_TNCN}", RED, NUM)
T2_TOTAL = r
t2[f"B{r+1}"] = "Phụ lục kèm theo: 01-2/BK-HĐKD (bảng kê hoạt động kinh doanh) — nếu có"
t2[f"B{r+1}"].font = ITAL
tk_sign(t2, r + 3)

# ------------------------------------------------------------------ 01-CNKD KH03
t3 = wb.create_sheet("01-CNKD_KH03")
widths(t3, [8, 50, 10, 20, 12, 20])
r = tk_header(t3, "TỜ KHAI THUẾ ĐỐI VỚI HỘ KINH DOANH, CÁ NHÂN KINH DOANH", "01/CNKD", "KH03", "Quý 4 năm 2026",
              "Phương pháp: GTGT theo tỷ lệ % trên doanh thu; TNCN theo thu nhập tính thuế")
r = tk_accounts(t3, r, [("Vietcombank", "0071000654321")])
t3[f"A{r}"] = "C. KÊ KHAI DOANH THU VÀ TÍNH THUẾ (đơn vị: đồng)"
t3[f"A{r}"].font = BOLD
r += 1
header_row(t3, r, ["STT", "Nhóm ngành nghề", "Mã chỉ tiêu", "Doanh thu tính thuế GTGT", "Tỷ lệ GTGT", "Số thuế GTGT phải nộp"], height=32)
r += 1
put(t3, f"A{r}", 1)
put(t3, f"B{r}", f"=INDEX(ThamSo!$B$10:$B$15,MATCH(\"N1\",{GR},0))", GREEN, align=WRAP)
put(t3, f"C{r}", "[28]")
put(t3, f"D{r}", f"='S2b-HKD'!D{S2B_TOTAL}", GREEN, NUM)
put(t3, f"E{r}", f"={rate(chr(34)+'N1'+chr(34),'C')}*(1-ThamSo!$C$5*{rate(chr(34)+'N1'+chr(34),'E')}*ThamSo!$C$6)", GREEN, '0.00%')
put(t3, f"F{r}", f"='S2b-HKD'!D{S2B_GTGT}", GREEN, NUM)
T3_GTGT = r
r += 2
header_row(t3, r, ["STT", "Chỉ tiêu TNCN (phương pháp thu nhập)", "Mã chỉ tiêu", "Số tiền", "", ""], height=24)
r += 1
items = [
    ("Doanh thu tính thuế TNCN", "[31]", "='S2c-HKD'!D11", NUM),
    ("Chi phí hợp lý", "[32]", "='S2c-HKD'!D12", NUM),
    ("Thu nhập tính thuế ([31] − [32])", "[33]", f"='S2c-HKD'!D{S2C_DIFF}", NUM),
    ("Thuế suất", "[34]", f"='S2c-HKD'!D{S2C_RATE}", PCT),
    ("Số thuế TNCN phải nộp", "[35]", f"='S2c-HKD'!D{S2C_TNCN}", NUM),
]
for i, (lab, code, f, fmt) in enumerate(items):
    put(t3, f"A{r}", i + 1)
    put(t3, f"B{r}", lab, BOLD if i == 4 else BLACK)
    put(t3, f"C{r}", code)
    put(t3, f"D{r}", f, GREEN, fmt)
    r += 1
T3_TNCN = r - 1
r += 1
put(t3, f"B{r}", "TỔNG SỐ THUẾ PHẢI NỘP KỲ NÀY", RED)
put(t3, f"F{r}", f"=F{T3_GTGT}+D{T3_TNCN}", RED, NUM)
T3_TOTAL = r
tk_sign(t3, r + 3)

# ------------------------------------------------------------------ 01-TKN-CNKD KH01
t1 = wb.create_sheet("01-TKN-CNKD")
widths(t1, [8, 50, 10, 20, 12, 20])
r = tk_header(t1, "THÔNG BÁO DOANH THU CỦA HỘ KINH DOANH, CÁ NHÂN KINH DOANH", "01/TKN-CNKD", "KH01", "Năm 2026",
              "Dành cho hộ có doanh thu năm không vượt ngưỡng chịu thuế")
header_row(t1, r, ["STT", "Chỉ tiêu", "Mã chỉ tiêu", "Số tiền", "", ""], height=24)
r += 1
put(t1, f"A{r}", 1)
put(t1, f"B{r}", "Doanh thu lũy kế Q1–Q3/2026")
put(t1, f"C{r}", "[08]")
put(t1, f"D{r}", "=KhachTest!G4", GREEN, NUM)
r += 1
put(t1, f"A{r}", 2)
put(t1, f"B{r}", "Doanh thu quý 4/2026 (sổ S1a-HKD)")
put(t1, f"C{r}", "[09]")
put(t1, f"D{r}", f"={S1A_TOTAL}", GREEN, NUM)
r += 1
put(t1, f"A{r}", 3)
put(t1, f"B{r}", "Tổng doanh thu năm 2026", BOLD)
put(t1, f"C{r}", "[10]")
put(t1, f"D{r}", f"=D{r-2}+D{r-1}", BOLD, NUM)
T1_DT = r
r += 1
put(t1, f"A{r}", 4)
put(t1, f"B{r}", "Ngưỡng không chịu thuế")
put(t1, f"D{r}", "=ThamSo!C4", GREEN, NUM)
r += 1
put(t1, f"B{r}", "Kết luận", RED)
put(t1, f"D{r}", f'=IF(D{T1_DT}<=D{r-1},"Không phải nộp thuế GTGT, TNCN","VƯỢT NGƯỠNG — chuyển kê khai 01/CNKD")', RED)
T1_KL = r
t1[f"B{r+1}"] = "Hạn nộp: 31/01/2027 (một nguồn ghi 20/01 — cần xác minh)"
t1[f"B{r+1}"].font = ITAL
tk_sign(t1, r + 3)

# ------------------------------------------------------------------ KetQuaMongDoi
kq = wb.create_sheet("KetQua")
widths(kq, [8, 60, 20])
kq["A1"] = "KẾT QUẢ MONG ĐỢI — phần mềm nhập ChungTu phải ra đúng các số này"
kq["A1"].font = TITLE
header_row(kq, 3, ["Mã KH", "Chỉ tiêu", "Giá trị"])
checks = [
    ("KH01", "Doanh thu quý 4 (S1a)", f"={S1A_TOTAL}"),
    ("KH01", "Doanh thu năm 2026", f"='01-TKN-CNKD'!D{T1_DT}"),
    ("KH01", "Kết luận", f"='01-TKN-CNKD'!D{T1_KL}"),
    ("KH02", "Doanh thu quý 4 — nhóm N4 (ăn uống)", f"='S2a-HKD'!D{S2A_GROUP_TOTAL['N4']}"),
    ("KH02", "Doanh thu quý 4 — nhóm N1 (hàng hóa)", f"='S2a-HKD'!D{S2A_GROUP_TOTAL['N1']}"),
    ("KH02", "Thuế GTGT phải nộp quý 4", f"='S2a-HKD'!D{S2A_SUM_GTGT}"),
    ("KH02", "Thuế TNCN phải nộp quý 4", f"='S2a-HKD'!D{S2A_SUM_TNCN}"),
    ("KH02", "Tổng thuế phải nộp quý 4", f"='01-CNKD_KH02'!F{T2_TOTAL}"),
    ("KH03", "Doanh thu quý 4", f"='S2b-HKD'!D{S2B_TOTAL}"),
    ("KH03", "Chi phí hợp lý quý 4", "='S2c-HKD'!D12"),
    ("KH03", "Thu nhập tính thuế", f"='S2c-HKD'!D{S2C_DIFF}"),
    ("KH03", "Thuế GTGT phải nộp quý 4", f"='S2b-HKD'!D{S2B_GTGT}"),
    ("KH03", "Thuế TNCN phải nộp quý 4", f"='S2c-HKD'!D{S2C_TNCN}"),
    ("KH03", "Tổng thuế phải nộp quý 4", f"='01-CNKD_KH03'!F{T3_TOTAL}"),
    ("KH03", "Tồn kho xi măng cuối kỳ (bao)", f"='S2d-HKD'!J{AVG+1}"),
    ("KH03", "Giá trị tồn kho xi măng cuối kỳ", f"='S2d-HKD'!K{AVG+1}"),
    ("KH03", "Tiền mặt cuối kỳ", f"='S2e-HKD'!D{S2E_END['TM']}"),
    ("KH03", "Tiền gửi VCB cuối kỳ", f"='S2e-HKD'!D{S2E_END['VCB']}"),
]
for i, (k, lab, f) in enumerate(checks):
    rr = 4 + i
    put(kq, f"A{rr}", k, BOLD)
    put(kq, f"B{rr}", lab)
    put(kq, f"C{rr}", f, GREEN, NUM)

for ws in wb.worksheets:
    ws.sheet_view.showGridLines = ws.title in ("ChungTu",)
    for row in ws.iter_rows():
        for c in row:
            if c.value is not None and c.font.name != F:
                c.font = Font(name=F, size=10, bold=c.font.bold, italic=c.font.italic, color=c.font.color)
    ws.page_setup.orientation = "landscape"
    ws.page_setup.fitToWidth = 1

wb.save(OUT)
print("saved", OUT)
