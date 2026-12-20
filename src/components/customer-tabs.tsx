"use client";
import Link from "next/link";
import { usePathname, useSearchParams, useRouter } from "next/navigation";

export function CustomerTabs({ id }: { id: number }) {
  const path = usePathname();
  const sp = useSearchParams();
  const q = sp.get("ky") ? `?ky=${sp.get("ky")}` : "";
  const tabs = [
    ["", "Tổng quan"], ["/hoa-don", "Chứng từ"], ["/doanh-thu", "Doanh thu tiền mặt"], ["/sao-ke", "Sao kê"], ["/so-sach", "Sổ sách & tờ khai"], ["/thong-tin", "Thông tin"],
  ] as const;
  const base = `/khach-hang/${id}`;
  return (
    <nav className="no-print flex gap-1 border-b border-line">
      {tabs.map(([seg, label]) => {
        const active = seg === "" ? path === base : path.startsWith(base + seg);
        return <Link key={seg} href={`${base}${seg}${q}`} className={`tab ${active ? "tab-active" : ""}`}>{label}</Link>;
      })}
    </nav>
  );
}

export function PeriodSelect({ options, value }: { options: { key: string; label: string }[]; value: string }) {
  const router = useRouter();
  const path = usePathname();
  return (
    <select className="input w-44" value={value} onChange={(e) => router.push(`${path}?ky=${e.target.value}`)}>
      {!options.some((o) => o.key === value) && <option value={value}>{value}</option>}
      {options.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
    </select>
  );
}
