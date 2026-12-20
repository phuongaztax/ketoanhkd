"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function MainNav({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const links: [string, string][] = [
    ["/", "Khách hàng"],
    ["/so-ke-toan", "Sổ kế toán"],
    ...(isAdmin
      ? ([
          ["/quan-tri/khoa-so", "Khóa sổ"],
          ["/quan-tri/nhan-vien", "Nhân viên"],
          ["/quan-tri/tham-so", "Tham số thuế"],
          ["/quan-tri/quy-tac", "Quy tắc sao kê"],
          ["/quan-tri/email", "Email nhắc"],
        ] as [string, string][])
      : []),
  ];
  const isActive = (href: string) => (href === "/" ? path === "/" || path.startsWith("/khach-hang") : path.startsWith(href));
  return (
    <nav className="flex h-full items-stretch overflow-x-auto">
      {links.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(href) ? "page" : undefined}
          className={`nav-link whitespace-nowrap ${isActive(href) ? "nav-link-active" : ""}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
