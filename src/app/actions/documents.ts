"use server";
import { revalidatePath } from "next/cache";
import { requireCustomer } from "@/lib/auth";
import { parseInvoiceExcel } from "@/lib/import/invoice-excel";
import { parseInvoiceXml } from "@/lib/import/invoice-xml";
import { extractInvoicePdf } from "@/lib/import/invoice-pdf";
import { validateInvoice, type ParsedInvoice } from "@/lib/import/types";
import { toDocInput, saveDocuments, updateDocument, deleteDocument, findDuplicate, type DocKind, type DocSource, type DocInput } from "@/lib/documents-service";
import { PeriodLockedError } from "@/lib/periods-service";

export type PreviewRow = ParsedInvoice & { kind: DocKind | null; duplicate: boolean; problem: string | null };
const MAX_FILE = 10 * 1024 * 1024;

async function preview(customerId: number, invs: ParsedInvoice[], defaultKind: DocKind, source: DocSource): Promise<PreviewRow[]> {
  const rows: PreviewRow[] = [];
  for (const inv of invs) {
    let kind: DocKind | null = null, duplicate = false, problem: string | null = inv.errors.join("; ") || null;
    try {
      const d = await toDocInput(customerId, inv, { defaultKind, source });
      kind = d.kind;
      duplicate = !!(await findDuplicate(customerId, d));
    } catch (e) {
      problem = [problem, e instanceof Error ? e.message : String(e)].filter(Boolean).join("; ");
    }
    rows.push({ ...inv, kind, duplicate, problem });
  }
  return rows;
}

function fileOf(f: FormData, key = "file"): File {
  const file = f.get(key);
  if (!(file instanceof File) || file.size === 0) throw new Error("Chưa chọn file.");
  if (file.size > MAX_FILE) throw new Error("File quá lớn (tối đa 10 MB).");
  return file;
}

export async function previewInvoiceFiles(customerId: number, f: FormData): Promise<{ rows?: PreviewRow[]; error?: string }> {
  await requireCustomer(customerId);
  try {
    const mode = String(f.get("mode"));
    const defaultKind = (String(f.get("defaultKind") || "purchase")) as DocKind;
    if (mode === "excel") {
      const file = fileOf(f);
      const invs = await parseInvoiceExcel(Buffer.from(await file.arrayBuffer()), file.name);
      if (!invs.length) return { error: "Không có dòng hóa đơn nào trong file." };
      const fixed = defaultKind && String(f.get("forceKind")) === "1" ? invs.map((i) => ({ ...i, kindHint: i.kindHint ?? defaultKind })) : invs;
      return { rows: await preview(customerId, fixed, defaultKind, "excel") };
    }
    if (mode === "xml") {
      const files = f.getAll("file").filter((x): x is File => x instanceof File && x.size > 0);
      if (!files.length) return { error: "Chưa chọn file XML." };
      const invs: ParsedInvoice[] = [];
      for (const file of files) {
        try { invs.push(parseInvoiceXml(await file.text())); }
        catch (e) { invs.push({ ...parseFail(file.name), errors: [e instanceof Error ? e.message : String(e)] }); }
      }
      return { rows: await preview(customerId, invs, defaultKind, "xml") };
    }
    return { error: "Chế độ không hợp lệ" };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

function parseFail(name: string): ParsedInvoice {
  return { templateCode: "", series: "", number: name, date: null, sellerName: "", sellerTaxCode: "", sellerAddress: "", buyerName: "", buyerTaxCode: "", description: "", subtotal: 0, vat: 0, total: 0, lines: [], kindHint: null, industryGroup: null, costCategory: null, payment: null, errors: [] };
}

export async function readPdfInvoice(customerId: number, f: FormData): Promise<{ invoice?: ParsedInvoice; kind?: DocKind; error?: string }> {
  await requireCustomer(customerId);
  try {
    const file = fileOf(f);
    const inv = await extractInvoicePdf(Buffer.from(await file.arrayBuffer()));
    let kind: DocKind | undefined;
    try { kind = (await toDocInput(customerId, inv, { defaultKind: "purchase", source: "pdf" })).kind; } catch { /* người dùng chọn */ }
    return { invoice: inv, kind };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

export type EditorPayload = Omit<ParsedInvoice, "lines"> & { kind: DocKind; source: DocSource; lines: (ParsedInvoice["lines"][number] & { inventoryItemId?: number | null })[] };

async function payloadToDoc(customerId: number, p: EditorPayload): Promise<DocInput> {
  const errors = validateInvoice(p).filter((e) => !(p.kind === "other" && /số hóa đơn/.test(e)));
  if (errors.length) throw new Error(errors.join("; "));
  const d = await toDocInput(customerId, { ...p, kindHint: p.kind }, { defaultKind: p.kind, source: p.source });
  return { ...d, lines: p.lines.map((l) => ({ ...l, inventoryItemId: l.inventoryItemId ?? null })) };
}

export async function saveImportedRows(customerId: number, rows: EditorPayload[]): Promise<{ saved?: number; duplicates?: string[]; errors?: string[]; error?: string }> {
  const user = await requireCustomer(customerId);
  try {
    const docs: DocInput[] = [];
    const errors: string[] = [];
    for (const r of rows) {
      try { docs.push(await payloadToDoc(customerId, r)); }
      catch (e) { errors.push(`${r.series}-${r.number}: ${e instanceof Error ? e.message : e}`); }
    }
    const res = await saveDocuments(user, customerId, docs);
    revalidatePath(`/khach-hang/${customerId}`, "layout");
    return { ...res, errors: [...errors, ...res.errors] };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

export async function saveEditedDocument(customerId: number, docId: number | null, p: EditorPayload): Promise<{ ok?: boolean; error?: string }> {
  const user = await requireCustomer(customerId);
  try {
    const d = await payloadToDoc(customerId, p);
    if (docId) await updateDocument(user, customerId, docId, d);
    else {
      const r = await saveDocuments(user, customerId, [d]);
      if (r.duplicates.length) return { error: `Hóa đơn ${r.duplicates[0]} đã có trong hệ thống.` };
      if (r.errors.length) return { error: r.errors.join("; ") };
    }
    revalidatePath(`/khach-hang/${customerId}`, "layout");
    return { ok: true };
  } catch (e) {
    return { error: e instanceof PeriodLockedError || e instanceof Error ? e.message : String(e) };
  }
}

export async function removeDocument(customerId: number, docId: number): Promise<{ error?: string }> {
  const user = await requireCustomer(customerId);
  try {
    await deleteDocument(user, customerId, docId);
    revalidatePath(`/khach-hang/${customerId}`, "layout");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}
