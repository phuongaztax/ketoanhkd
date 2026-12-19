import { eq } from "drizzle-orm";
import { requireCustomer } from "@/lib/auth";
import { getCustomer, listStaff } from "@/lib/customers-service";
import { getTaxParams } from "@/lib/ledger-service";
import { getDb, schema as s } from "@/db";
import { todayVN } from "@/lib/tax/periods";
import { CustomerForm } from "@/components/customer-form";
import { ActionForm } from "@/components/action-form";
import { updateCustomer, addBankAccount, deleteBankAccount, addInventoryItem } from "@/app/actions/customers";
import { fmtMoney, fmtQty } from "@/lib/ui/format";

export default async function InfoPage({ params }: PageProps<"/khach-hang/[id]/thong-tin">) {
  const id = Number((await params).id);
  const user = await requireCustomer(id);
  const db = await getDb();
  const [c, staff, taxParams, banks, items] = await Promise.all([
    getCustomer(id), listStaff(), getTaxParams(todayVN()),
    db.select().from(s.bankAccounts).where(eq(s.bankAccounts.customerId, id)),
    db.select().from(s.inventoryItems).where(eq(s.inventoryItems.customerId, id)),
  ]);
  return (
    <div className="space-y-6">
      <CustomerForm action={updateCustomer} customer={c!} staff={staff} isAdmin={user.role === "admin"} params={taxParams} />

      <section className="card p-5">
        <h2 className="h2 mb-3">Tài khoản ngân hàng / ví điện tử</h2>
        <table className="tbl mb-4">
          <thead><tr><th>Mã</th><th>Ngân hàng</th><th>Số tài khoản</th><th className="text-right">Số dư tại ngày chốt</th><th></th></tr></thead>
          <tbody>{banks.map((b) => (
            <tr key={b.id}><td className="font-mono">{b.code}</td><td>{b.bankName}</td><td className="font-mono">{b.accountNo}</td><td className="num">{fmtMoney(b.openingBalance)}</td>
              <td className="text-right"><ActionForm action={deleteBankAccount} confirm="Xóa tài khoản này?"><input type="hidden" name="customerId" value={id} /><input type="hidden" name="accountId" value={b.id} /><button className="btn btn-sm btn-danger">Xóa</button></ActionForm></td></tr>
          ))}</tbody>
        </table>
        <ActionForm action={addBankAccount} className="grid grid-cols-5 items-end gap-3">
          <input type="hidden" name="customerId" value={id} />
          <div><label className="label">Mã (VD: VCB)</label><input className="input" name="code" /></div>
          <div><label className="label">Ngân hàng</label><input className="input" name="bankName" /></div>
          <div><label className="label">Số tài khoản</label><input className="input" name="accountNo" /></div>
          <div><label className="label">Số dư tại ngày chốt</label><input className="input num" name="openingBalance" defaultValue={0} /></div>
          <button className="btn">+ Thêm tài khoản</button>
        </ActionForm>
      </section>

      <section className="card p-5">
        <h2 className="h2 mb-1">Hàng tồn kho theo dõi (sổ S2d-HKD)</h2>
        <p className="mb-3 text-xs text-muted">Chỉ cần với hộ nộp TNCN theo thu nhập. Gắn mặt hàng vào dòng hàng của hóa đơn mua/bán để vào sổ kho.</p>
        <table className="tbl mb-4">
          <thead><tr><th>Mặt hàng</th><th>ĐVT</th><th className="text-right">Tồn tại ngày chốt</th><th className="text-right">Đơn giá</th></tr></thead>
          <tbody>{items.map((i) => <tr key={i.id}><td>{i.name}</td><td>{i.unit}</td><td className="num">{fmtQty(Number(i.openingQty))}</td><td className="num">{fmtMoney(i.openingUnitPrice)}</td></tr>)}</tbody>
        </table>
        <ActionForm action={addInventoryItem} className="grid grid-cols-5 items-end gap-3">
          <input type="hidden" name="customerId" value={id} />
          <div className="col-span-2"><label className="label">Tên mặt hàng</label><input className="input" name="name" /></div>
          <div><label className="label">Đơn vị tính</label><input className="input" name="unit" /></div>
          <div><label className="label">Tồn đầu / Đơn giá</label><div className="flex gap-1"><input className="input num" name="openingQty" defaultValue={0} /><input className="input num" name="openingUnitPrice" defaultValue={0} /></div></div>
          <button className="btn">+ Thêm mặt hàng</button>
        </ActionForm>
      </section>
    </div>
  );
}
