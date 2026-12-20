import Image from "next/image";

/** Logo KT HKD kèm dòng mô tả "Phần mềm kế toán hộ kinh doanh". */
export function BrandLogo({ size = "md" }: { size?: "md" | "lg" }) {
  if (size === "lg") {
    return (
      <span className="flex flex-col items-center gap-4 text-center">
        <Image src="/logo-kthkd.png" alt="KT HKD — ketoan.net.vn" width={1200} height={382} priority className="h-24 w-auto" />
        <span className="text-[15px] font-bold tracking-[0.08em] text-wood">PHẦN MỀM KẾ TOÁN HỘ KINH DOANH</span>
      </span>
    );
  }
  return (
    <span className="flex items-center gap-3">
      <Image src="/logo-kthkd.png" alt="KT HKD — ketoan.net.vn" width={1200} height={382} priority className="h-11 w-auto" />
      <span className="hidden border-l-2 border-accent pl-3 text-[12px] font-bold leading-[1.35] tracking-[0.06em] sm:block">
        <span className="block text-wood">PHẦN MỀM KẾ TOÁN</span>
        <span className="block text-brand">HỘ KINH DOANH</span>
      </span>
    </span>
  );
}
