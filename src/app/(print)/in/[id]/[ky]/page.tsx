import { requireCustomer } from "@/lib/auth";
import { getLedgers } from "@/lib/ledger-service";
import { buildDocs } from "@/lib/export/ledger-docs";
import { DocView } from "@/components/ledger/doc-view";
import { CoverView } from "@/components/ledger/cover-view";
import { buildCover } from "@/lib/export/cover";
import { PrintButton } from "./print-button";

export default async function PrintPage({ params }: PageProps<"/in/[id]/[ky]">) {
  const { id, ky } = await params;
  await requireCustomer(Number(id));
  const bundle = await getLedgers(Number(id), ky);
  const docs = buildDocs(bundle);
  return (
    <div className="mx-auto max-w-[900px] space-y-6 py-6 print:space-y-0 print:py-0">
      <div className="no-print flex items-center justify-between rounded-lg border border-line bg-white px-4 py-3 text-sm">
        <span><b>{bundle.customer.name}</b> · {bundle.period.label} · bìa + {docs.length} mẫu</span>
        <PrintButton />
      </div>
      <CoverView cover={buildCover(bundle, docs)} />
      {docs.map((d) => <DocView key={d.sheet} doc={d} />)}
    </div>
  );
}
