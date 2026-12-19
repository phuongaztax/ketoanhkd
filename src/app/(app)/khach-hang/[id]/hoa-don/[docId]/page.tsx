import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, gte, lte } from "drizzle-orm";
import { requireCustomer } from "@/lib/auth";
import { getDb, schema as s } from "@/db";
import { docOptions } from "@/lib/doc-options";
import { InvoiceEditor } from "@/components/documents/invoice-editor";
import { DeleteDocButton } from "@/components/documents/delete-button";
import type { EditorPayload } from "@/app/actions/documents";

export default async function EditDocPage({ params, searchParams }: PageProps<"/khach-hang/[id]/hoa-don/[docId]">) {
  const { id: idStr, docId: docStr } = await params;
  const id = Number(idStr), docId = Number(docStr);
  await requireCustomer(id);
  const ky = String((await searchParams).ky ?? "");
  const db = await getDb();
  const [d] = await db.select().from(s.documents).where(and(eq(s.documents.id, docId), eq(s.documents.customerId, id)));
  if (!d) notFound();
  const lines = await db.select().from(s.documentLines).where(eq(s.documentLines.documentId, docId));
  const options = await docOptions(id);
  const [locked] = await db.select().from(s.periods).where(and(eq(s.periods.customerId, id), eq(s.periods.status, "da_xong"), lte(s.periods.start, d.date), gte(s.periods.end, d.date)));
  const bank = options.banks.find((b) => `bank:${b.id}` === d.paymentMethod);
  const initial: EditorPayload = {
    templateCode: d.templateCode ?? "", series: d.series, number: d.number, date: d.date,
    sellerName: d.sellerName ?? "", sellerTaxCode: d.sellerTaxCode, sellerAddress: d.sellerAddress ?? "",
    buyerName: d.buyerName ?? "", buyerTaxCode: d.buyerTaxCode ?? "", description: d.description,
    subtotal: d.subtotal, vat: d.vat, total: d.total, kindHint: d.kind, kind: d.kind,
    industryGroup: d.industryGroup, costCategory: d.costCategory,
    payment: d.paymentMethod === "cash" ? "TM" : bank ? bank.code : "Không",
    errors: [], source: d.source === "seed" ? "manual" : d.source,
    lines: lines.map((l) => ({ itemName: l.itemName, unit: l.unit, qty: l.qty, unitPrice: l.unitPrice, amount: l.amount, vatRate: l.vatRate, vatAmount: l.vatAmount, inventoryItemId: l.inventoryItemId })),
  };
  const back = `/khach-hang/${id}/hoa-don${ky ? `?ky=${ky}` : ""}`;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link href={back} className="text-sm text-muted hover:text-ink">← Danh sách chứng từ</Link>
        {!locked && <DeleteDocButton customerId={id} docId={docId} redirectTo={back} />}
      </div>
      {locked && <p className="rounded-md bg-warn-soft px-3 py-2 text-sm text-warn">Chứng từ thuộc kỳ {locked.key} đã khóa — chỉ xem.</p>}
      <section className="card p-5"><InvoiceEditor customerId={id} options={options} initial={initial} docId={docId} readOnly={!!locked} /></section>
    </div>
  );
}
