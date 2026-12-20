import type { Cover } from "@/lib/export/cover";

/** Trang bìa bộ sổ — khổ A4 đứng, in thành trang riêng. */
export function CoverView({ cover }: { cover: Cover }) {
  return (
    <article
      className="print-page mx-auto flex min-h-[1100px] flex-col bg-white p-10 text-[14px] leading-relaxed text-black shadow-sm print:h-[262mm] print:min-h-0 print:shadow-none"
      style={{ fontFamily: "'Times New Roman', serif" }}
    >
      <div className="flex flex-1 flex-col border-[3px] border-double border-black px-10 py-10 print:py-8">
        <dl className="space-y-1">
          <div><dt className="inline">Hộ, cá nhân kinh doanh: </dt><dd className="inline font-bold uppercase">{cover.holder}</dd></div>
          <div><dt className="inline">Mã số thuế: </dt><dd className="inline font-semibold tracking-wider">{cover.taxCode}</dd></div>
          {cover.owner && <div><dt className="inline">Chủ hộ: </dt><dd className="inline">{cover.owner}</dd></div>}
          <div><dt className="inline">Địa chỉ: </dt><dd className="inline">{cover.address || "...................................................."}</dd></div>
          {cover.location && cover.location !== cover.address && <div><dt className="inline">Địa điểm kinh doanh: </dt><dd className="inline">{cover.location}</dd></div>}
        </dl>

        <div className="mt-20 text-center print:mt-14">
          <h1 className="text-[40px] font-bold tracking-[0.12em]">SỔ KẾ TOÁN</h1>
          <p className="mt-2 text-lg font-bold">HỘ KINH DOANH, CÁ NHÂN KINH DOANH</p>
          <p className="mt-1 text-[13px] italic">{cover.circular}</p>
          <p className="mt-8 text-xl font-bold">Kỳ kế toán: {cover.periodLabel}</p>
          <p className="mt-1">{cover.range}</p>
          <p className="mt-1">Phương pháp tính thuế: {cover.method}</p>
        </div>

        <div className="mx-auto mt-12 w-full print:mt-8 max-w-[560px]">
          <p className="mb-2 text-center font-bold">DANH MỤC SỔ, TỜ KHAI TRONG BỘ</p>
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr>
                <th className="w-12 border border-black/70 px-2 py-1">STT</th>
                <th className="w-32 border border-black/70 px-2 py-1">Mẫu số</th>
                <th className="border border-black/70 px-2 py-1">Tên sổ, tờ khai</th>
              </tr>
            </thead>
            <tbody>
              {cover.books.map((b, i) => (
                <tr key={`${b.code}-${i}`}>
                  <td className="border border-black/70 px-2 py-1 text-center">{i + 1}</td>
                  <td className="border border-black/70 px-2 py-1 text-center">{b.code}</td>
                  <td className="border border-black/70 px-2 py-1">{b.title}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-auto flex items-end justify-between pt-10">
          <div className="space-y-1">
            <p>Ngày mở sổ: ...... / ...... / ............</p>
            <p>Ngày khóa sổ: ...... / ...... / ............</p>
          </div>
          <div className="w-80 text-center">
            <p className="italic">Ngày ...... tháng ...... năm ......</p>
            <p className="font-bold">NGƯỜI ĐẠI DIỆN HỘ KINH DOANH</p>
            <p className="text-[12px] italic">(Ký, họ tên, đóng dấu nếu có)</p>
            <div className="h-16" />
            <p className="font-bold">{cover.owner}</p>
          </div>
        </div>
      </div>
    </article>
  );
}
