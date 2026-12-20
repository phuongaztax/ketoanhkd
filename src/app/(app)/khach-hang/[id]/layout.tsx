import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCustomer } from "@/lib/auth";
import { getCustomer } from "@/lib/customers-service";
import { CustomerTabs } from "@/components/customer-tabs";
import { METHOD_LABEL, FREQ_LABEL } from "@/lib/ui/format";

export default async function CustomerLayout({ children, params }: LayoutProps<"/khach-hang/[id]">) {
  const id = Number((await params).id);
  await requireCustomer(id);
  const c = await getCustomer(id);
  if (!c) notFound();
  return (
    <div className="space-y-4">
      <div className="no-print">
        <Link href="/" className="text-sm text-muted hover:text-ink">← Khách hàng</Link>
        <div className="mt-1 flex items-baseline gap-3">
          <h1 className="h1">{c.name}</h1>
          <span className="font-mono text-sm text-muted">MST {c.taxCode} · {c.code}</span>
        </div>
        <p className="text-sm text-muted">Nhóm hộ {c.revenueGroup} · {METHOD_LABEL[c.taxMethod]} · khai theo {FREQ_LABEL[c.filingFrequency].toLowerCase()} · nhóm ngành {c.industryGroups.join(", ")}</p>
      </div>
      <Suspense><CustomerTabs id={id} /></Suspense>
      {children}
    </div>
  );
}
